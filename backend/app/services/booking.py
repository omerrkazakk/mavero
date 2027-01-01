"""Rezervasyon kuralları. Çakışma hem burada hem PostgreSQL exclusion kısıtında denetlenir."""
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..db import now
from ..domain import Table, recommend
from ..models import (Branch, Customer, DiningTable, Reservation, ReservationEvent, Restaurant, TableSession, Zone,
                      Hall)
from ..security import new_token

ACTIVE = ("confirmed", "seated")
DEFAULT_RULES = {"online_enabled": True, "duration_minutes": 120, "buffer_minutes": 15, "slot_minutes": 30,
                 "min_notice_minutes": 60, "max_days_ahead": 60, "max_guests": 10}
DEFAULT_HOURS = [{"open": "12:00", "close": "23:00", "closed": False} for _ in range(7)]  # pazartesi = 0


def rules_of(restaurant: Restaurant) -> dict:
    return DEFAULT_RULES | (restaurant.rules or {})


def phone_key(phone: str) -> str:
    digits = "".join(c for c in phone if c.isdigit())
    if len(digits) < 7:
        raise HTTPException(422, "Geçerli bir telefon numarası girin")
    return digits[-10:]


def local(day: date, clock: time, tz: ZoneInfo) -> datetime:
    return datetime.combine(day, clock, tzinfo=tz)


def opening(restaurant: Restaurant, day: date) -> tuple[datetime, datetime] | None:
    row = (restaurant.hours or DEFAULT_HOURS)[day.weekday()]
    if row["closed"]:
        return None
    tz = ZoneInfo(restaurant.timezone)
    start, end = time.fromisoformat(row["open"]), time.fromisoformat(row["close"])
    return local(day, start, tz), local(day + timedelta(days=int(end <= start)), end, tz)


def check_public_slot(restaurant: Restaurant, start: datetime, end: datetime, guests: int) -> None:
    rules = rules_of(restaurant)
    if not rules["online_enabled"]:
        raise HTTPException(409, "Bu restoran şu anda çevrimiçi rezervasyon almıyor")
    if guests > rules["max_guests"]:
        raise HTTPException(422, f"Çevrimiçi rezervasyon en fazla {rules['max_guests']} kişi içindir")
    if start < now() + timedelta(minutes=rules["min_notice_minutes"]):
        raise HTTPException(422, f"Rezervasyon en az {rules['min_notice_minutes']} dakika önceden yapılmalıdır")
    if start > now() + timedelta(days=rules["max_days_ahead"]):
        raise HTTPException(422, f"En fazla {rules['max_days_ahead']} gün sonrasına rezervasyon yapılabilir")
    for offset in (0, 1):  # gece yarısını aşan servis önceki güne aittir
        span = opening(restaurant, start.date() - timedelta(days=offset))
        if span and span[0] <= start and end <= span[1]:
            return
    raise HTTPException(422, "Restoran seçilen saatte kapalı")


def live_tables(db: Session, branch_id: str) -> list[DiningTable]:
    rows = db.scalars(select(DiningTable).where(
        DiningTable.branch_id == branch_id, DiningTable.status == "live")).all()
    return sorted(rows, key=lambda t: (len(t.number), t.number))


def capacities(tables: list[DiningTable]) -> dict[str, int]:
    """Birleştirilen masaların kapasitesi ana masaya eklenir."""
    total = {t.id: t.capacity for t in tables if t.active and not t.merged_into_id}
    for t in tables:
        if t.active and t.merged_into_id in total:
            total[t.merged_into_id] += t.capacity
    return total


def busy_tables(db: Session, branch: Branch, start: datetime, busy_until: datetime, skip: str | None = None) -> set[str]:
    query = select(Reservation.table_id).where(
        Reservation.branch_id == branch.id, Reservation.status.in_(ACTIVE),
        Reservation.starts_at < busy_until, Reservation.busy_until > start)
    if skip:
        query = query.where(Reservation.id != skip)
    busy = set(db.scalars(query))
    rules = rules_of(branch.restaurant)
    for row in db.scalars(select(TableSession).where(
            TableSession.branch_id == branch.id, TableSession.closed_at.is_(None))):
        expected = max(row.opened_at + timedelta(minutes=rules["duration_minutes"]), now()) + timedelta(
            minutes=rules["buffer_minutes"])
        if start < expected and not (skip and row.reservation_id == skip):
            busy.add(row.table_id)
    return busy


def availability(db: Session, branch: Branch, start: datetime, end: datetime, guests: int,
                 area: str | None = None, accessible: bool = False) -> list[dict]:
    tables = live_tables(db, branch.id)
    total = capacities(tables)
    names = dict(db.execute(select(Zone.id, Zone.name).where(Zone.branch_id == branch.id)).all())
    halls = dict(db.execute(select(Hall.id, Hall.name).where(Hall.branch_id == branch.id)).all())
    busy = busy_tables(db, branch, start, end + timedelta(minutes=rules_of(branch.restaurant)["buffer_minutes"]))
    free = [Table(t.id, total[t.id], names.get(t.zone_id) or halls[t.hall_id], t.accessible)
            for t in tables if t.id in total and t.id not in busy]
    return recommend(free, [], start, end, guests, area, accessible)


def find_customer(db: Session, restaurant: Restaurant, name: str, phone: str, email: str = "") -> Customer:
    key = phone_key(phone)
    row = db.scalar(select(Customer).where(Customer.restaurant_id == restaurant.id, Customer.phone_key == key))
    if row:
        if email and not row.email:
            row.email = email
        return row
    row = Customer(business_id=restaurant.business_id, restaurant_id=restaurant.id, name=name, phone=phone,
                   phone_key=key, email=email)
    db.add(row)
    return row


def log(db: Session, row: Reservation, event: str, user_id: str | None) -> None:
    db.add(ReservationEvent(business_id=row.business_id, reservation_id=row.id, user_id=user_id, event=event))


def save_reservation(db: Session, branch: Branch, *, table_id: str, name: str, phone: str, guests: int,
                     start: datetime, end: datetime, source: str, note: str = "", email: str = "",
                     user_id: str | None = None, existing: Reservation | None = None) -> tuple[Reservation, str]:
    if end <= start:
        raise HTTPException(422, "Bitiş saati başlangıçtan sonra olmalıdır")
    # Masa satırı kilidi, yerleşim yayını ile rezervasyonun aynı anda ilerlemesini önler.
    table = db.scalar(select(DiningTable).where(
        DiningTable.id == table_id, DiningTable.branch_id == branch.id).with_for_update())
    total = capacities(live_tables(db, branch.id))
    if not table or table.id not in total:
        raise HTTPException(409, "Masa rezervasyona açık değil")
    if guests > total[table.id]:
        raise HTTPException(409, f"Masa {table.number} en fazla {total[table.id]} kişiliktir")
    busy_until = end + timedelta(minutes=rules_of(branch.restaurant)["buffer_minutes"])
    conflict = HTTPException(409, f"Masa {table.number} seçilen saatte dolu. Başka bir masa veya saat seçin.")
    if table.id in busy_tables(db, branch, start, busy_until, existing.id if existing else None):
        raise conflict
    token, digest = new_token()
    try:
        customer = find_customer(db, branch.restaurant, name, phone, email)
        db.flush()
        row = existing or Reservation(business_id=branch.business_id, branch_id=branch.id, source=source,
                                      manage_hash=digest)
        row.table_id, row.customer_id, row.guest_name, row.guests = table.id, customer.id, name, guests
        row.starts_at, row.ends_at, row.busy_until, row.note = start, end, busy_until, note
        db.add(row)
        db.flush()
        log(db, row, "updated" if existing else "created", user_id)
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise conflict from error
    return row, token


def future_load(db: Session, branch_id: str) -> dict[str, tuple[int, int]]:
    """Masa başına aktif/gelecek rezervasyon sayısı ve en kalabalık grup."""
    rows = db.execute(select(Reservation.table_id, func.count(), func.max(Reservation.guests)).where(
        Reservation.branch_id == branch_id, Reservation.status.in_(ACTIVE), Reservation.busy_until > now()
    ).group_by(Reservation.table_id))
    return {table: (count, guests) for table, count, guests in rows}


def open_session_tables(db: Session, branch_id: str) -> set[str]:
    return set(db.scalars(select(TableSession.table_id).where(
        TableSession.branch_id == branch_id, TableSession.closed_at.is_(None))))
