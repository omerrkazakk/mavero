"""Masa oturumu, sipariş ve adisyon."""
import secrets
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..db import now
from ..models import (Branch, DiningTable, MenuItem, Order, OrderLine, Payment, Reservation, ServiceRequest,
                      TableSession)

ZERO = Decimal("0.00")


def money(value: Decimal) -> str:
    return f"{value:.2f}"


def open_table(db: Session, branch: Branch, table: DiningTable, guests: int, reservation: Reservation | None) -> TableSession:
    if table.status != "live" or not table.active or table.merged_into_id:
        raise HTTPException(409, "Masa kullanıma açık değil")
    row = TableSession(business_id=branch.business_id, branch_id=branch.id, table_id=table.id, guests=guests,
                       reservation_id=reservation.id if reservation else None,
                       join_code=f"{secrets.randbelow(10_000):04d}")
    db.add(row)
    try:
        db.flush()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(409, f"Masa {table.number} için zaten açık bir adisyon var") from error
    return row


def order_out(o: Order) -> dict:
    return {"id": o.id, "number": o.number, "status": o.status, "source": o.source, "note": o.note,
            "created_at": o.created_at, "updated_at": o.updated_at,
            "total": money(sum((l.unit_price * l.quantity for l in o.lines), ZERO)),
            "lines": [{"name": l.name, "quantity": l.quantity, "unit_price": money(l.unit_price),
                       "total": money(l.unit_price * l.quantity), "image_url": l.item.image_url} for l in o.lines]}


def place_order(db: Session, session: TableSession, lines: list[tuple[str, int]], note: str, key: str, source: str) -> Order:
    # Şube satırı kilidi sipariş numaralarını sıralı tutar.
    branch = db.scalar(select(Branch).where(Branch.id == session.branch_id).with_for_update())
    db.refresh(session, with_for_update=True)
    if session.closed_at:
        raise HTTPException(409, "Bu masanın adisyonu kapatılmış")
    repeated = db.scalar(select(Order).where(Order.session_id == session.id, Order.client_key == key))
    if repeated:
        return repeated
    items = {i.id: i for i in db.scalars(select(MenuItem).where(
        MenuItem.id.in_([i for i, _ in lines]), MenuItem.restaurant_id == branch.restaurant_id,
        MenuItem.archived.is_(False)))}
    for item_id, _ in lines:
        if item_id not in items:
            raise HTTPException(422, "Menüde bulunmayan bir ürün seçildi")
        if not items[item_id].available:
            raise HTTPException(409, f"{items[item_id].name} şu anda tükendi")
    number = (db.scalar(select(func.max(Order.number)).where(Order.branch_id == branch.id)) or 0) + 1
    row = Order(business_id=branch.business_id, branch_id=branch.id, session_id=session.id, number=number,
                source=source, note=note, client_key=key,
                lines=[OrderLine(business_id=branch.business_id, item_id=i, position=n, name=items[i].name,
                                 unit_price=items[i].price, quantity=q) for n, (i, q) in enumerate(lines)])
    db.add(row)
    db.flush()
    return row


def bill(db: Session, session: TableSession) -> dict:
    orders = db.scalars(select(Order).where(Order.session_id == session.id).order_by(Order.number)).all()
    payments = db.scalars(select(Payment).where(Payment.session_id == session.id).order_by(Payment.created_at)).all()
    total = sum((l.unit_price * l.quantity for o in orders if o.status != "cancelled" for l in o.lines), ZERO)
    paid = sum((p.amount for p in payments), ZERO)
    return {"orders": [order_out(o) for o in orders], "total": money(total), "paid": money(paid),
            "due": money(total - paid),
            "payments": [{"id": p.id, "method": p.method, "amount": money(p.amount), "created_at": p.created_at}
                         for p in payments]}


def close_session(db: Session, session: TableSession) -> None:
    db.refresh(session, with_for_update=True)
    if session.closed_at:
        raise HTTPException(409, "Adisyon zaten kapalı")
    state = bill(db, session)
    if Decimal(state["due"]) > 0:
        raise HTTPException(409, f"Adisyonda {state['due']} ödenmemiş tutar var")
    orders = db.scalars(select(Order).where(Order.session_id == session.id)).all()
    if any(o.status in ("received", "preparing") for o in orders):
        raise HTTPException(409, "Mutfakta bekleyen sipariş var")
    for o in orders:
        if o.status == "ready":
            o.status = "served"
    session.closed_at = now()
    for r in db.scalars(select(ServiceRequest).where(ServiceRequest.session_id == session.id,
                                                     ServiceRequest.done_at.is_(None))):
        r.done_at = session.closed_at
    if session.reservation_id:
        db.get(Reservation, session.reservation_id).status = "completed"
