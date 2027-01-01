"""Menü yönetimi, servis, mutfak, kasa, müşteriler ve raporlar."""
from collections import Counter, defaultdict
from datetime import date, datetime, time, timedelta
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select

from ..db import now
from ..deps import PERMISSIONS, BranchContext, Id, RestaurantContext, branch_access, restaurant_access
from ..models import (Customer, DiningTable, MenuCategory, MenuItem, Order, OrderLine, Payment, Reservation,
                      ServiceRequest, TableSession)
from ..services.booking import local
from ..services.tabs import ZERO, bill, close_session, money, open_table, order_out, place_order
from .workspace import Name, Url

router = APIRouter(prefix="/api")
Menu = Annotated[RestaurantContext, restaurant_access("menu")]


# --- Menü ---

class CategoryIn(BaseModel):
    name: Name
    sort: int = Field(default=0, ge=0, le=999)


class ItemIn(BaseModel):
    category_id: Id
    name: Name
    description: str = Field(default="", max_length=600)
    allergens: str = Field(default="", max_length=200)
    price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    image_url: Url = ""
    model_url: Url = ""
    available: bool = True
    sort: int = Field(default=0, ge=0, le=999)


def menu_out(db, restaurant_id: str) -> list[dict]:
    items = defaultdict(list)
    for i in db.scalars(select(MenuItem).where(MenuItem.restaurant_id == restaurant_id, MenuItem.archived.is_(False))
                        .order_by(MenuItem.sort, MenuItem.name)):
        items[i.category_id].append({"id": i.id, "category_id": i.category_id, "name": i.name,
                                     "description": i.description, "allergens": i.allergens, "price": money(i.price),
                                     "image_url": i.image_url, "model_url": i.model_url, "available": i.available,
                                     "sort": i.sort})
    rows = db.scalars(select(MenuCategory).where(
        MenuCategory.restaurant_id == restaurant_id, MenuCategory.archived.is_(False))
        .order_by(MenuCategory.sort, MenuCategory.name))
    return [{"id": c.id, "name": c.name, "sort": c.sort, "items": items[c.id]} for c in rows]


def own(ctx: RestaurantContext, model, key: str):
    row = ctx.db.get(model, key)
    if not row or row.restaurant_id != ctx.restaurant.id or row.archived:
        raise HTTPException(404, "Kayıt bulunamadı")
    return row


@router.get("/restaurants/{restaurant_id}/menu", tags=["Menü"])
def menu(ctx: Menu):
    return menu_out(ctx.db, ctx.restaurant.id)


@router.post("/restaurants/{restaurant_id}/categories", status_code=201, tags=["Menü"])
def add_category(data: CategoryIn, ctx: Menu):
    row = MenuCategory(**ctx.scope, **data.model_dump())
    ctx.db.add(row)
    ctx.db.commit()
    return {"id": row.id}


@router.put("/restaurants/{restaurant_id}/categories/{category_id}", tags=["Menü"])
def edit_category(category_id: Id, data: CategoryIn, ctx: Menu):
    row = own(ctx, MenuCategory, category_id)
    row.name, row.sort = data.name, data.sort
    ctx.db.commit()
    return {"id": row.id}


@router.delete("/restaurants/{restaurant_id}/categories/{category_id}", tags=["Menü"])
def archive_category(category_id: Id, ctx: Menu):
    row = own(ctx, MenuCategory, category_id)
    if ctx.db.scalar(select(MenuItem.id).where(MenuItem.category_id == row.id, MenuItem.archived.is_(False)).limit(1)):
        raise HTTPException(409, "Kategoride ürün var. Önce ürünleri taşıyın veya kaldırın.")
    row.archived = True
    ctx.db.commit()
    return {"ok": True}


@router.post("/restaurants/{restaurant_id}/items", status_code=201, tags=["Menü"])
def add_item(data: ItemIn, ctx: Menu):
    own(ctx, MenuCategory, data.category_id)
    row = MenuItem(**ctx.scope, **data.model_dump())
    ctx.db.add(row)
    ctx.db.commit()
    return {"id": row.id}


@router.put("/restaurants/{restaurant_id}/items/{item_id}", tags=["Menü"])
def edit_item(item_id: Id, data: ItemIn, ctx: Menu):
    row = own(ctx, MenuItem, item_id)
    own(ctx, MenuCategory, data.category_id)
    for key, value in data.model_dump().items():
        setattr(row, key, value)
    ctx.db.commit()
    return {"id": row.id}


@router.delete("/restaurants/{restaurant_id}/items/{item_id}", tags=["Menü"])
def archive_item(item_id: Id, ctx: Menu):
    own(ctx, MenuItem, item_id).archived = True
    ctx.db.commit()
    return {"ok": True}


# --- Servis ---

class OpenIn(BaseModel):
    guests: int = Field(ge=1, le=60)


class LineIn(BaseModel):
    item_id: Id
    quantity: int = Field(ge=1, le=50)


class OrderIn(BaseModel):
    lines: list[LineIn] = Field(min_length=1, max_length=40)
    note: str = Field(default="", max_length=300)
    key: str = Field(min_length=8, max_length=64)


class StatusIn(BaseModel):
    status: Literal["preparing", "ready", "served", "cancelled"]


class PaymentIn(BaseModel):
    method: Literal["cash", "card", "other"]
    amount: Decimal = Field(gt=0, max_digits=10, decimal_places=2)


def session_of(ctx: BranchContext, key: str) -> TableSession:
    row = ctx.db.get(TableSession, key)
    if not row or row.branch_id != ctx.branch.id:
        raise HTTPException(404, "Adisyon bulunamadı")
    return row


def session_out(ctx: BranchContext, s: TableSession) -> dict:
    return {"id": s.id, "table_id": s.table_id, "table_number": s.table.number, "guests": s.guests,
            "opened_at": s.opened_at, "closed_at": s.closed_at, "join_code": None if s.closed_at else s.join_code,
            "requests": [{"id": r.id, "kind": r.kind, "created_at": r.created_at} for r in ctx.db.scalars(
                select(ServiceRequest).where(ServiceRequest.session_id == s.id, ServiceRequest.done_at.is_(None))
                .order_by(ServiceRequest.created_at))]} | bill(ctx.db, s)


@router.get("/branches/{branch_id}/menu", tags=["Servis"])
def branch_menu(ctx=branch_access("service", "cash")):
    return menu_out(ctx.db, ctx.restaurant.id)


@router.get("/branches/{branch_id}/sessions", tags=["Servis"])
def sessions(ctx=branch_access("service", "cash")):
    rows = ctx.db.scalars(select(TableSession).where(
        TableSession.branch_id == ctx.branch.id, TableSession.closed_at.is_(None)).order_by(TableSession.opened_at))
    return [session_out(ctx, s) for s in rows]


@router.post("/branches/{branch_id}/tables/{table_id}/open", status_code=201, tags=["Servis"])
def open_walk_in(table_id: Id, data: OpenIn, ctx=branch_access("service", "reservations")):
    table = ctx.db.scalar(select(DiningTable).where(
        DiningTable.id == table_id, DiningTable.branch_id == ctx.branch.id).with_for_update())
    if not table:
        raise HTTPException(404, "Masa bulunamadı")
    row = open_table(ctx.db, ctx.branch, table, data.guests, None)
    ctx.db.commit()
    return {"session_id": row.id, "join_code": row.join_code}


@router.post("/branches/{branch_id}/sessions/{session_id}/orders", status_code=201, tags=["Servis"])
def staff_order(session_id: Id, data: OrderIn, ctx=branch_access("service")):
    row = place_order(ctx.db, session_of(ctx, session_id), [(l.item_id, l.quantity) for l in data.lines], data.note,
                      data.key, "staff")
    ctx.db.commit()
    return order_out(row)


@router.post("/branches/{branch_id}/requests/{request_id}/done", tags=["Servis"])
def request_done(request_id: Id, ctx=branch_access("service", "cash")):
    row = ctx.db.get(ServiceRequest, request_id)
    if not row or row.branch_id != ctx.branch.id:
        raise HTTPException(404, "Talep bulunamadı")
    row.done_at = row.done_at or now()
    ctx.db.commit()
    return {"ok": True}


# --- Siparişler ve mutfak ---

STEPS = {("received", "preparing"): "kitchen", ("preparing", "ready"): "kitchen", ("ready", "served"): "service",
         ("received", "cancelled"): "service", ("preparing", "cancelled"): "service"}


@router.get("/branches/{branch_id}/orders", tags=["Siparişler"])
def orders(ctx=branch_access("orders"), day: date | None = None, open_only: bool = False):
    query = select(Order).where(Order.branch_id == ctx.branch.id)
    if day:
        query = query.where(Order.created_at >= local(day, time(), ctx.tz),
                            Order.created_at < local(day + timedelta(days=1), time(), ctx.tz))
    if open_only:
        query = query.where(Order.status.in_(("received", "preparing", "ready")))
    return [order_out(o) | {"table_number": o.session.table.number}
            for o in ctx.db.scalars(query.order_by(Order.number.desc()).limit(400))]


@router.post("/branches/{branch_id}/orders/{order_id}/status", tags=["Siparişler"])
def order_status(order_id: Id, data: StatusIn, ctx=branch_access("kitchen", "service")):
    row = ctx.db.scalar(select(Order).where(Order.id == order_id, Order.branch_id == ctx.branch.id).with_for_update())
    if not row:
        raise HTTPException(404, "Sipariş bulunamadı")
    needed = STEPS.get((row.status, data.status))
    if not needed:
        raise HTTPException(409, "Sipariş bu adıma geçirilemez. Ekranı yenileyin.")
    if needed not in PERMISSIONS[ctx.member.role]:
        raise HTTPException(403, "Bu işlem için yetkiniz yok")
    row.status, row.updated_at = data.status, now()
    ctx.db.commit()
    return {"ok": True}


# --- Kasa ---

@router.post("/branches/{branch_id}/sessions/{session_id}/payments", status_code=201, tags=["Kasa"])
def pay(session_id: Id, data: PaymentIn, ctx=branch_access("cash")):
    row = session_of(ctx, session_id)
    ctx.db.refresh(row, with_for_update=True)
    if row.closed_at:
        raise HTTPException(409, "Adisyon kapalı")
    if data.amount > Decimal(bill(ctx.db, row)["due"]):
        raise HTTPException(422, "Tutar kalan hesaptan fazla olamaz")
    ctx.db.add(Payment(**ctx.scope, session_id=row.id, user_id=ctx.user.id, method=data.method, amount=data.amount))
    ctx.db.commit()
    return session_out(ctx, row)


@router.post("/branches/{branch_id}/sessions/{session_id}/close", tags=["Kasa"])
def close(session_id: Id, ctx=branch_access("cash", "service")):
    close_session(ctx.db, session_of(ctx, session_id))
    ctx.db.commit()
    return {"ok": True}


# --- Müşteriler ---

class CustomerIn(BaseModel):
    name: Name
    email: str = Field(default="", max_length=254)
    note: str = Field(default="", max_length=2000)


@router.get("/branches/{branch_id}/customers", tags=["Müşteriler"])
def customers(ctx=branch_access("customers"), q: str = Query(default="", max_length=80)):
    visits = select(Reservation.customer_id, func.count().label("n"), func.max(Reservation.starts_at).label("last")).where(
        Reservation.status.in_(("completed", "seated"))).group_by(Reservation.customer_id).subquery()
    total = select(Reservation.customer_id, func.count().label("n")).group_by(Reservation.customer_id).subquery()
    query = (select(Customer, visits.c.n, visits.c.last, total.c.n).outerjoin(visits, visits.c.customer_id == Customer.id)
             .outerjoin(total, total.c.customer_id == Customer.id).where(Customer.restaurant_id == ctx.restaurant.id))
    if q:
        like = f"%{q.strip()}%"
        query = query.where(or_(Customer.name.ilike(like), Customer.phone.ilike(like)))
    return [{"id": c.id, "name": c.name, "phone": c.phone, "email": c.email, "note": c.note, "visits": v or 0,
             "last_visit": last, "reservations": n or 0}
            for c, v, last, n in ctx.db.execute(query.order_by(Customer.name).limit(500))]


@router.put("/branches/{branch_id}/customers/{customer_id}", tags=["Müşteriler"])
def edit_customer(customer_id: Id, data: CustomerIn, ctx=branch_access("customers")):
    row = ctx.db.get(Customer, customer_id)
    if not row or row.restaurant_id != ctx.restaurant.id:
        raise HTTPException(404, "Müşteri bulunamadı")
    row.name, row.email, row.note = data.name, data.email, data.note
    ctx.db.commit()
    return {"ok": True}


# --- Raporlar ---

@router.get("/branches/{branch_id}/reports", tags=["Raporlar"])
def reports(start: date, end: date, ctx=branch_access("reports")):
    if end < start or (end - start).days > 366:
        raise HTTPException(422, "En fazla bir yıllık geçerli bir tarih aralığı seçin")
    a, b = local(start, time(), ctx.tz), local(end + timedelta(days=1), time(), ctx.tz)
    db, branch = ctx.db, ctx.branch.id

    def day_of(value: datetime) -> str:
        return value.astimezone(ctx.tz).date().isoformat()

    days = {(start + timedelta(days=n)).isoformat(): {"reservations": 0, "guests": 0, "revenue": ZERO}
            for n in range((end - start).days + 1)}
    statuses, hours = Counter(), Counter()
    for status, guests, moment in db.execute(select(Reservation.status, Reservation.guests, Reservation.starts_at).where(
            Reservation.branch_id == branch, Reservation.starts_at >= a, Reservation.starts_at < b)):
        statuses[status] += 1
        if status not in ("cancelled", "no_show"):
            days[day_of(moment)]["reservations"] += 1
            days[day_of(moment)]["guests"] += guests
            hours[moment.astimezone(ctx.tz).hour] += 1
    methods = defaultdict(lambda: ZERO)
    for method, amount, moment in db.execute(select(Payment.method, Payment.amount, Payment.created_at).where(
            Payment.branch_id == branch, Payment.created_at >= a, Payment.created_at < b)):
        methods[method] += amount
        days[day_of(moment)]["revenue"] += amount
    closed = db.scalar(select(func.count()).select_from(TableSession).where(
        TableSession.branch_id == branch, TableSession.closed_at >= a, TableSession.closed_at < b)) or 0
    revenue = sum(methods.values(), ZERO)
    top = db.execute(select(OrderLine.name, func.sum(OrderLine.quantity), func.sum(OrderLine.quantity * OrderLine.unit_price))
                     .join(Order).where(Order.branch_id == branch, Order.status != "cancelled", Order.created_at >= a,
                                        Order.created_at < b).group_by(OrderLine.name)
                     .order_by(func.sum(OrderLine.quantity).desc()).limit(8))
    return {"days": [{"date": d, **v, "revenue": money(v["revenue"])} for d, v in days.items()],
            "statuses": statuses, "hours": [{"hour": h, "count": hours[h]} for h in sorted(hours)],
            "revenue": money(revenue), "methods": {k: money(v) for k, v in methods.items()}, "closed_tabs": closed,
            "average_tab": money(revenue / closed) if closed else None,
            "top_items": [{"name": n, "quantity": int(q), "total": money(Decimal(t))} for n, q, t in top]}
