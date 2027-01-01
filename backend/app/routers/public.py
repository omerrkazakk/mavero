"""Misafir tarafı: restoran portalı, rezervasyon, QR masa oturumu."""
from datetime import date, datetime, time, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import select

from ..config import ENV, INSTANCE, PRODUCTION, VERSION
from ..db import now
from ..deps import Db, Id
from ..models import Branch, Business, DiningTable, GuestToken, Layout, Media, Reservation, Restaurant, ServiceRequest, TableSession
from ..security import client_ip, limiter, new_token, token_hash
from ..services.booking import availability, check_public_slot, local, log, opening, rules_of, save_reservation, DEFAULT_HOURS
from ..services.layouts import published_out
from ..services.tabs import bill, place_order
from .operations import LineIn, menu_out
from .workspace import DEFAULT_BRAND, Name

router = APIRouter(prefix="/api", tags=["Misafir"])


@router.get("/health")
def health(db: Db):
    db.execute(select(1))
    return {"app": "mavero", "version": VERSION, "env": ENV, "instance": INSTANCE, "database": db.bind.dialect.name}


@router.get("/media/{media_id}")
def media(media_id: Id, db: Db):
    row = db.get(Media, media_id)
    if not row:
        raise HTTPException(404, "Dosya bulunamadı")
    return Response(row.data, media_type=row.mime, headers={
        "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox"})


def find(db, slug: str) -> Restaurant:
    row = db.scalar(select(Restaurant).where(Restaurant.slug == slug))
    if not row:
        raise HTTPException(404, "Restoran bulunamadı")
    return row


def find_branch(db, slug: str, branch_id: str) -> Branch:
    row = db.get(Branch, branch_id)
    if not row or row.restaurant.slug != slug:
        raise HTTPException(404, "Şube bulunamadı")
    return row


def card(r: Restaurant) -> dict:
    return {"name": r.name, "slug": r.slug, "tagline": r.tagline, "cover_url": r.cover_url, "logo_url": r.logo_url,
            "brand": DEFAULT_BRAND | r.brand, "is_sample": r.business.is_sample}


@router.get("/public/restaurants")
def discover(db: Db):
    """Keşifte yalnızca yayınlanmış yerleşimi olan ve listelenmeyi seçen restoranlar görünür."""
    rows = db.scalars(select(Restaurant).where(Restaurant.listed, Restaurant.id.in_(
        select(Branch.restaurant_id).join(Layout, Layout.branch_id == Branch.id).where(Layout.status == "published")))
        .order_by(Restaurant.name).limit(200))
    return [card(r) | {"address": db.scalar(select(Branch.address).where(Branch.restaurant_id == r.id)
                                             .order_by(Branch.created_at).limit(1))} for r in rows]


@router.get("/public/r/{slug}")
def portal(slug: str, db: Db):
    r = find(db, slug)
    branches = db.scalars(select(Branch).where(Branch.restaurant_id == r.id).order_by(Branch.created_at)).all()
    live = set(db.scalars(select(Layout.branch_id).where(Layout.status == "published",
                                                         Layout.branch_id.in_([b.id for b in branches]))))
    return card(r) | {
        "description": r.description, "phone": r.phone, "email": r.email, "timezone": r.timezone,
        "currency": r.currency, "language": r.language, "hours": r.hours or DEFAULT_HOURS, "rules": rules_of(r),
        "today": datetime.now(local(date.today(), time(), _zone(r)).tzinfo).date(),
        "branches": [{"id": b.id, "name": b.name, "address": b.address, "phone": b.phone or r.phone,
                      "bookable": b.id in live and rules_of(r)["online_enabled"]} for b in branches]}


def _zone(r: Restaurant):
    from zoneinfo import ZoneInfo
    return ZoneInfo(r.timezone)


@router.get("/public/r/{slug}/menu")
def public_menu(slug: str, db: Db):
    return [c for c in menu_out(db, find(db, slug).id) if c["items"]]


@router.get("/public/r/{slug}/{branch_id}/layout")
def public_layout(slug: str, branch_id: Id, db: Db):
    return published_out(db, find_branch(db, slug, branch_id).id)


class PublicSlot(BaseModel):
    date: date
    time: time
    guests: int = Field(ge=1, le=60)


class PublicBooking(PublicSlot):
    table_id: Id
    name: Name
    phone: str = Field(min_length=7, max_length=40)
    email: str = Field(default="", max_length=254)
    note: str = Field(default="", max_length=500)


@router.get("/public/r/{slug}/{branch_id}/times")
def times(slug: str, branch_id: Id, day: date, guests: int, db: Db, request: Request):
    """Günün uygun saatleri ve her saatte boş masa sayısı."""
    limiter.check(f"times:{client_ip(request)}", 240, 60)
    branch = find_branch(db, slug, branch_id)
    r, rules, span = branch.restaurant, rules_of(branch.restaurant), opening(branch.restaurant, day)
    rows = []
    if span and guests >= 1:
        cursor, length = span[0], timedelta(minutes=rules["duration_minutes"])
        while cursor + length <= span[1]:
            if cursor.date() == day:
                try:
                    check_public_slot(r, cursor, cursor + length, guests)
                    rows.append({"time": cursor.strftime("%H:%M"),
                                 "free": len(availability(db, branch, cursor, cursor + length, guests))})
                except HTTPException:
                    pass
            cursor += timedelta(minutes=rules["slot_minutes"])
    return {"closed": span is None, "times": rows}


@router.post("/public/r/{slug}/{branch_id}/availability")
def public_availability(slug: str, branch_id: Id, data: PublicSlot, db: Db, request: Request):
    limiter.check(f"availability:{client_ip(request)}", 240, 60)
    branch = find_branch(db, slug, branch_id)
    start = local(data.date, data.time, _zone(branch.restaurant))
    end = start + timedelta(minutes=rules_of(branch.restaurant)["duration_minutes"])
    check_public_slot(branch.restaurant, start, end, data.guests)
    return availability(db, branch, start, end, data.guests)


def receipt(r: Reservation, db) -> dict:
    branch = db.get(Branch, r.branch_id)
    return {"restaurant": branch.restaurant.name, "slug": branch.restaurant.slug, "branch": branch.name,
            "address": branch.address, "phone": branch.phone or branch.restaurant.phone,
            "timezone": branch.restaurant.timezone, "table_number": r.table.number, "guests": r.guests,
            "name": r.guest_name, "starts_at": r.starts_at, "ends_at": r.ends_at, "status": r.status,
            "branch_id": r.branch_id, "table_id": r.table_id,
            "can_cancel": r.status == "confirmed" and r.starts_at > now()}


@router.post("/public/r/{slug}/{branch_id}/reservations", status_code=201)
def book(slug: str, branch_id: Id, data: PublicBooking, db: Db, request: Request):
    limiter.check(f"book:{client_ip(request)}", 12, 600)
    branch = find_branch(db, slug, branch_id)
    start = local(data.date, data.time, _zone(branch.restaurant))
    end = start + timedelta(minutes=rules_of(branch.restaurant)["duration_minutes"])
    check_public_slot(branch.restaurant, start, end, data.guests)
    row, token = save_reservation(db, branch, table_id=data.table_id, name=data.name, phone=data.phone,
                                  email=data.email, guests=data.guests, start=start, end=end, source="online",
                                  note=data.note)
    return receipt(row, db) | {"token": token}


def by_token(db, token: str, lock: bool = False) -> Reservation:
    query = select(Reservation).where(Reservation.manage_hash == token_hash(token))
    row = db.scalar(query.with_for_update() if lock else query)
    if not row:
        raise HTTPException(404, "Rezervasyon bulunamadı")
    return row


@router.get("/public/reservations/{token}")
def view_booking(token: str, db: Db, request: Request):
    limiter.check(f"receipt:{client_ip(request)}", 120, 60)
    return receipt(by_token(db, token), db)


@router.post("/public/reservations/{token}/cancel")
def cancel_booking(token: str, db: Db):
    row = by_token(db, token, lock=True)
    if row.status != "confirmed" or row.starts_at <= now():
        raise HTTPException(409, "Bu rezervasyon artık iptal edilemez")
    row.status = "cancelled"
    log(db, row, "cancelled", None)
    db.commit()
    return receipt(row, db)


# --- QR masa oturumu ---

class Join(BaseModel):
    qr: str = Field(max_length=32)
    code: str = Field(pattern=r"^\d{4}$")


class GuestOrder(BaseModel):
    lines: list[LineIn] = Field(min_length=1, max_length=40)
    note: str = Field(default="", max_length=300)
    key: str = Field(min_length=8, max_length=64)


class GuestRequest(BaseModel):
    kind: Literal["waiter", "water", "napkin", "service", "bill"]


def by_qr(db, qr: str) -> DiningTable:
    row = db.scalar(select(DiningTable).where(DiningTable.qr_code == qr, DiningTable.status == "live"))
    if not row:
        raise HTTPException(404, "Masa kodu tanınmadı")
    # Birleştirilmiş masanın kodu ana masayı açar.
    return db.get(DiningTable, row.merged_into_id) if row.merged_into_id else row


@router.get("/public/table/{qr}")
def table_info(qr: str, db: Db):
    table = by_qr(db, qr)
    opened = db.scalar(select(TableSession.id).where(TableSession.table_id == table.id, TableSession.closed_at.is_(None)))
    return {"slug": db.get(Branch, table.branch_id).restaurant.slug, "table_number": table.number, "open": bool(opened)}


@router.post("/guest/join")
def join(data: Join, db: Db, request: Request, response: Response):
    table = by_qr(db, data.qr)
    limiter.check(f"join:{table.id}:{client_ip(request)}", 6, 300)
    session = db.scalar(select(TableSession).where(TableSession.table_id == table.id, TableSession.closed_at.is_(None)))
    if not session:
        raise HTTPException(409, "Masa henüz açılmadı. Ekibimizden masayı açmasını isteyin.")
    limiter.check(f"join-session:{session.id}", 40, 3600)
    if session.join_code != data.code:
        raise HTTPException(422, "Masa kodu hatalı. Ekibimizden dört haneli kodu isteyin.")
    token, digest = new_token()
    db.add(GuestToken(session_id=session.id, token_hash=digest))
    db.commit()
    response.set_cookie("mavero_table", token, max_age=12 * 3600, httponly=True, samesite="lax", secure=PRODUCTION,
                        path="/api/guest")
    return {"ok": True}


def find_session(db: Db, mavero_table: Annotated[str | None, Cookie()] = None) -> TableSession | None:
    if mavero_table:
        row = db.scalar(select(TableSession).join(GuestToken, GuestToken.session_id == TableSession.id).where(
            GuestToken.token_hash == token_hash(mavero_table)))
        if row and not row.closed_at:
            return row
    return None


def guest_session(row: Annotated[TableSession | None, Depends(find_session)]) -> TableSession:
    if not row:
        raise HTTPException(401, "Açık masa oturumu yok")
    return row


Guest = Annotated[TableSession, Depends(guest_session)]


@router.get("/guest/session")
def current_session(db: Db, session: Annotated[TableSession | None, Depends(find_session)]):
    """Masaya bağlı olmamak misafir için olağandır; hata yerine boş yanıt döner."""
    return table_session(db, session) if session else None


def table_session(db, session: TableSession):
    branch = db.get(Branch, session.branch_id)
    pending = db.scalars(select(ServiceRequest).where(
        ServiceRequest.session_id == session.id, ServiceRequest.done_at.is_(None)).order_by(ServiceRequest.created_at))
    return {"slug": branch.restaurant.slug, "table_number": session.table.number,
            "requests": [{"id": r.id, "kind": r.kind, "created_at": r.created_at} for r in pending]} | bill(db, session)


@router.post("/guest/orders", status_code=201)
def guest_order(data: GuestOrder, db: Db, session: Guest):
    limiter.check(f"guest-order:{session.id}", 30, 600)
    place_order(db, session, [(l.item_id, l.quantity) for l in data.lines], data.note, data.key, "guest")
    db.commit()
    return table_session(db, session)


@router.post("/guest/requests", status_code=201)
def guest_request(data: GuestRequest, db: Db, session: Guest):
    limiter.check(f"guest-request:{session.id}", 30, 600)
    waiting = db.scalar(select(ServiceRequest.id).where(
        ServiceRequest.session_id == session.id, ServiceRequest.kind == data.kind, ServiceRequest.done_at.is_(None)))
    if not waiting:
        db.add(ServiceRequest(business_id=session.business_id, branch_id=session.branch_id, session_id=session.id,
                              kind=data.kind))
        db.commit()
    return table_session(db, session)
