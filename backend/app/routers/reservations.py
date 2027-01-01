from datetime import date, datetime, time, timedelta

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import or_, select

from ..db import now
from ..deps import BranchContext, Id, branch_access
from ..models import Customer, DiningTable, Reservation, ReservationEvent, ServiceRequest, TableSession, User, WaitEntry
from ..services.booking import (ACTIVE, availability, capacities, live_tables, local, log, opening, rules_of,
                                save_reservation)
from ..services.tabs import open_table
from .workspace import Name

router = APIRouter(prefix="/api/branches/{branch_id}", tags=["Rezervasyon"])


class Slot(BaseModel):
    date: date
    time: time
    guests: int = Field(ge=1, le=60)
    duration: int = Field(default=120, ge=30, le=480)


class Booking(Slot):
    table_id: Id
    name: Name
    phone: str = Field(min_length=7, max_length=40)
    email: str = Field(default="", max_length=254)
    note: str = Field(default="", max_length=500)


def out(r: Reservation) -> dict:
    return {"id": r.id, "table_id": r.table_id, "table_number": r.table.number, "name": r.guest_name,
            "phone": r.customer.phone, "email": r.customer.email, "guests": r.guests, "starts_at": r.starts_at,
            "ends_at": r.ends_at, "status": r.status, "source": r.source, "note": r.note,
            "customer_id": r.customer_id, "created_at": r.created_at}


def day_range(ctx: BranchContext, day: date) -> tuple[datetime, datetime]:
    return local(day, time(), ctx.tz), local(day + timedelta(days=1), time(), ctx.tz)


def get(ctx: BranchContext, key: str) -> Reservation:
    row = ctx.db.scalar(select(Reservation).where(Reservation.id == key, Reservation.branch_id == ctx.branch.id)
                        .with_for_update(of=Reservation))
    if not row:
        raise HTTPException(404, "Rezervasyon bulunamadı")
    return row


@router.get("/reservations")
def listing(ctx=branch_access("reservations", "floor"), day: date | None = None, until: date | None = None,
            status: str = "", q: str = Query(default="", max_length=80)):
    query = select(Reservation).join(Customer).where(Reservation.branch_id == ctx.branch.id)
    if day:
        query = query.where(Reservation.ends_at > day_range(ctx, day)[0],
                            Reservation.starts_at < day_range(ctx, until or day)[1])
    if status:
        query = query.where(Reservation.status == status)
    if q:
        like = f"%{q.strip()}%"
        query = query.where(or_(Reservation.guest_name.ilike(like), Customer.phone.ilike(like)))
    return [out(r) for r in ctx.db.scalars(query.order_by(Reservation.starts_at).limit(500))]


@router.post("/availability")
def check(data: Slot, ctx=branch_access("reservations")):
    start = local(data.date, data.time, ctx.tz)
    return availability(ctx.db, ctx.branch, start, start + timedelta(minutes=data.duration), data.guests)


def write(ctx: BranchContext, data: Booking, existing: Reservation | None = None) -> dict:
    start = local(data.date, data.time, ctx.tz)
    if start < now() - timedelta(minutes=15) and (not existing or start != existing.starts_at):
        raise HTTPException(422, "Geçmiş bir saate rezervasyon yapılamaz")
    row, _ = save_reservation(ctx.db, ctx.branch, table_id=data.table_id, name=data.name, phone=data.phone,
                              email=data.email, guests=data.guests, start=start,
                              end=start + timedelta(minutes=data.duration), source="staff", note=data.note,
                              user_id=ctx.user.id, existing=existing)
    return out(row)


@router.post("/reservations", status_code=201)
def create(data: Booking, ctx=branch_access("reservations")):
    return write(ctx, data)


@router.put("/reservations/{reservation_id}")
def update(reservation_id: Id, data: Booking, ctx=branch_access("reservations")):
    row = get(ctx, reservation_id)
    if row.status != "confirmed":
        raise HTTPException(409, "Yalnızca onaylı rezervasyon düzenlenebilir")
    return write(ctx, data, row)


def finish(ctx: BranchContext, key: str, status: str) -> dict:
    row = get(ctx, key)
    if row.status != "confirmed":
        raise HTTPException(409, "Rezervasyon bu işlem için uygun değil")
    row.status = status
    log(ctx.db, row, status, ctx.user.id)
    ctx.db.commit()
    return out(row)


@router.post("/reservations/{reservation_id}/cancel")
def cancel(reservation_id: Id, ctx=branch_access("reservations")):
    return finish(ctx, reservation_id, "cancelled")


@router.post("/reservations/{reservation_id}/no-show")
def no_show(reservation_id: Id, ctx=branch_access("reservations")):
    return finish(ctx, reservation_id, "no_show")


@router.post("/reservations/{reservation_id}/seat")
def seat(reservation_id: Id, ctx=branch_access("reservations", "service")):
    row = get(ctx, reservation_id)
    if row.status != "confirmed":
        raise HTTPException(409, "Rezervasyon bu işlem için uygun değil")
    if row.starts_at > now() + timedelta(hours=2):
        raise HTTPException(409, "Misafir en erken iki saat önce masaya alınabilir")
    session = open_table(ctx.db, ctx.branch, row.table, row.guests, row)
    row.status = "seated"
    log(ctx.db, row, "seated", ctx.user.id)
    ctx.db.commit()
    return out(row) | {"session_id": session.id, "join_code": session.join_code}


@router.get("/reservations/{reservation_id}/events")
def events(reservation_id: Id, ctx=branch_access("reservations")):
    get(ctx, reservation_id)
    rows = ctx.db.execute(select(ReservationEvent, User.name).outerjoin(User, ReservationEvent.user_id == User.id).where(
        ReservationEvent.reservation_id == reservation_id).order_by(ReservationEvent.at))
    return [{"event": e.event, "at": e.at, "by": name or "Misafir"} for e, name in rows]


# --- Bekleme listesi ---

class WaitIn(BaseModel):
    name: Name
    phone: str = Field(min_length=7, max_length=40)
    guests: int = Field(ge=1, le=60)
    note: str = Field(default="", max_length=300)


class SeatWait(BaseModel):
    table_id: Id


def wait_out(w: WaitEntry) -> dict:
    return {"id": w.id, "name": w.name, "phone": w.phone, "guests": w.guests, "note": w.note, "status": w.status,
            "created_at": w.created_at}


def waiting(ctx: BranchContext) -> list[WaitEntry]:
    return list(ctx.db.scalars(select(WaitEntry).where(
        WaitEntry.branch_id == ctx.branch.id, WaitEntry.status == "waiting").order_by(WaitEntry.created_at)))


@router.get("/waitlist")
def waitlist(ctx=branch_access("reservations")):
    """Her grup için şu anda uygun masalar, öneri sırasıyla."""
    moment = now()
    end = moment + timedelta(minutes=rules_of(ctx.restaurant)["duration_minutes"])
    numbers = {t.id: t.number for t in live_tables(ctx.db, ctx.branch.id)}
    return [wait_out(w) | {"suggestions": [s | {"number": numbers[s["table_id"]]} for s in
                                           availability(ctx.db, ctx.branch, moment, end, w.guests)[:4]]}
            for w in waiting(ctx)]


@router.post("/waitlist", status_code=201)
def add_wait(data: WaitIn, ctx=branch_access("reservations")):
    row = WaitEntry(**ctx.scope, **data.model_dump())
    ctx.db.add(row)
    ctx.db.commit()
    return wait_out(row)


def get_wait(ctx, key: str) -> WaitEntry:
    row = ctx.db.scalar(select(WaitEntry).where(WaitEntry.id == key, WaitEntry.branch_id == ctx.branch.id,
                                                WaitEntry.status == "waiting").with_for_update())
    if not row:
        raise HTTPException(404, "Bekleyen grup bulunamadı")
    return row


@router.post("/waitlist/{entry_id}/cancel")
def drop_wait(entry_id: Id, ctx=branch_access("reservations")):
    get_wait(ctx, entry_id).status = "cancelled"
    ctx.db.commit()
    return {"ok": True}


@router.post("/waitlist/{entry_id}/seat")
def seat_wait(entry_id: Id, data: SeatWait, ctx=branch_access("reservations")):
    row = get_wait(ctx, entry_id)
    table = ctx.db.scalar(select(DiningTable).where(
        DiningTable.id == data.table_id, DiningTable.branch_id == ctx.branch.id).with_for_update())
    moment = now()
    end = moment + timedelta(minutes=rules_of(ctx.restaurant)["duration_minutes"])
    if not table or table.id not in {s["table_id"] for s in availability(ctx.db, ctx.branch, moment, end, row.guests)}:
        raise HTTPException(409, "Masa artık uygun değil. Başka bir masa seçin.")
    session = open_table(ctx.db, ctx.branch, table, row.guests, None)
    row.status = "seated"
    ctx.db.commit()
    return {"session_id": session.id, "join_code": session.join_code, "table_number": table.number}


# --- Canlı durum ---

@router.get("/live")
def live(ctx=branch_access("floor", "service", "cash", "reservations", "design")):
    """Göstergeler ve masa durumları; tamamı kayıtlardan hesaplanır."""
    db, moment = ctx.db, now()
    tables = live_tables(db, ctx.branch.id)
    total = capacities(tables)
    sessions = {s.table_id: s for s in db.scalars(select(TableSession).where(
        TableSession.branch_id == ctx.branch.id, TableSession.closed_at.is_(None)))}
    upcoming = list(db.scalars(select(Reservation).where(
        Reservation.branch_id == ctx.branch.id, Reservation.status == "confirmed", Reservation.ends_at > moment)
        .order_by(Reservation.starts_at).limit(1000)))
    today = datetime.now(ctx.tz).date()
    day_start, day_end = day_range(ctx, today)
    count = len(list(db.scalars(select(Reservation.id).where(
        Reservation.branch_id == ctx.branch.id, Reservation.starts_at >= day_start, Reservation.starts_at < day_end,
        Reservation.status.in_((*ACTIVE, "completed"))))))
    states, queue = {}, waiting(ctx)
    for t in tables:
        if t.id not in total:
            states[t.id] = {"state": "merged" if t.merged_into_id else "closed"}
            continue
        own = [r for r in upcoming if r.table_id == t.id]
        session, following = sessions.get(t.id), own[0] if own else None
        state = "occupied" if session else "reserved" if following and following.starts_at <= moment + timedelta(
            minutes=30) else "free"
        seated = db.get(Reservation, session.reservation_id) if session and session.reservation_id else None
        states[t.id] = {
            "state": state, "capacity": total[t.id],
            "session": {"id": session.id, "opened_at": session.opened_at, "guests": session.guests,
                        "name": seated.guest_name if seated else ""} if session else None,
            "next": {"id": following.id, "name": following.guest_name, "guests": following.guests,
                     "starts_at": following.starts_at, "ends_at": following.ends_at} if following else None,
            "waiting": sum(1 for w in queue if w.guests <= total[t.id])}
    used = sum(1 for s in states.values() if s["state"] == "occupied")
    free = sum(1 for s in states.values() if s["state"] == "free")
    alerts = [{"id": r.id, "kind": r.kind, "table_number": r.session.table.number, "at": r.created_at}
              for r in db.scalars(select(ServiceRequest).where(
                  ServiceRequest.branch_id == ctx.branch.id, ServiceRequest.done_at.is_(None)).order_by(
                  ServiceRequest.created_at))]
    alerts += [{"id": r.id, "kind": "online_booking", "table_number": r.table.number, "at": r.created_at}
               for r in upcoming if r.source == "online" and r.created_at > moment - timedelta(hours=24)]
    span = opening(ctx.restaurant, today)
    return {"today": today, "now": moment, "opening": span,
            "kpis": {"reservations": count, "occupancy": round(used / len(total) * 100) if total else 0,
                     "free": free, "tables": len(total), "waiting": len(queue)},
            "tables": states, "alerts": alerts}
