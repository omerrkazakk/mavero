"""Veri modeli. İşletmeye ait her kayıt business_id taşır; şube kaynakları ayrıca branch_id taşır."""
import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (JSON, Boolean, CheckConstraint, Float, ForeignKey, Index, Integer, LargeBinary, Numeric,
                        String, Text, UniqueConstraint, Uuid, text)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base, now

Json = JSON().with_variant(JSONB(), "postgresql")
Money = Numeric(12, 2)


def new_id() -> str:
    return str(uuid.uuid4())


def pk() -> Mapped[str]:
    return mapped_column(Uuid(as_uuid=False), primary_key=True, default=new_id)


def fk(target: str, **kw) -> Mapped[str]:
    return mapped_column(Uuid(as_uuid=False), ForeignKey(target), index=True, **kw)


def created() -> Mapped[datetime]:
    return mapped_column(default=now)


class User(Base):
    __tablename__ = "users"
    id: Mapped[str] = pk()
    email: Mapped[str] = mapped_column(String(254), unique=True)
    name: Mapped[str] = mapped_column(String(100))
    password_hash: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = created()


class LoginSession(Base):
    __tablename__ = "login_sessions"
    id: Mapped[str] = pk()
    user_id: Mapped[str] = fk("users.id")
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime]
    revoked: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = created()
    user: Mapped[User] = relationship()


class Business(Base):
    __tablename__ = "businesses"
    id: Mapped[str] = pk()
    name: Mapped[str] = mapped_column(String(120))
    is_sample: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = created()


class Restaurant(Base):
    __tablename__ = "restaurants"
    id: Mapped[str] = pk()
    business_id: Mapped[str] = fk("businesses.id")
    name: Mapped[str] = mapped_column(String(120))
    slug: Mapped[str] = mapped_column(String(60), unique=True)
    tagline: Mapped[str] = mapped_column(String(160), default="")
    description: Mapped[str] = mapped_column(Text, default="")
    phone: Mapped[str] = mapped_column(String(40), default="")
    email: Mapped[str] = mapped_column(String(254), default="")
    logo_url: Mapped[str] = mapped_column(String(300), default="")
    cover_url: Mapped[str] = mapped_column(String(300), default="")
    timezone: Mapped[str] = mapped_column(String(60), default="Europe/Istanbul")
    currency: Mapped[str] = mapped_column(String(3), default="TRY")
    language: Mapped[str] = mapped_column(String(5), default="tr")
    brand: Mapped[dict] = mapped_column(Json, default=dict)
    hours: Mapped[list] = mapped_column(Json, default=list)
    rules: Mapped[dict] = mapped_column(Json, default=dict)
    listed: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = created()
    business: Mapped[Business] = relationship()


class Branch(Base):
    __tablename__ = "branches"
    id: Mapped[str] = pk()
    business_id: Mapped[str] = fk("businesses.id")
    restaurant_id: Mapped[str] = fk("restaurants.id")
    name: Mapped[str] = mapped_column(String(120))
    address: Mapped[str] = mapped_column(String(300), default="")
    phone: Mapped[str] = mapped_column(String(40), default="")
    created_at: Mapped[datetime] = created()
    restaurant: Mapped[Restaurant] = relationship()


class Membership(Base):
    __tablename__ = "memberships"
    __table_args__ = (UniqueConstraint("user_id", "business_id"),)
    id: Mapped[str] = pk()
    user_id: Mapped[str] = fk("users.id")
    business_id: Mapped[str] = fk("businesses.id")
    branch_id: Mapped[str | None] = fk("branches.id", nullable=True)
    role: Mapped[str] = mapped_column(String(20))
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = created()
    user: Mapped[User] = relationship()


class Floor(Base):
    __tablename__ = "floors"
    id: Mapped[str] = pk()
    business_id: Mapped[str] = fk("businesses.id")
    branch_id: Mapped[str] = fk("branches.id")
    name: Mapped[str] = mapped_column(String(80))
    level: Mapped[int] = mapped_column(Integer, default=0)
    archived: Mapped[bool] = mapped_column(Boolean, default=False)


class Hall(Base):
    __tablename__ = "halls"
    __table_args__ = (CheckConstraint("width > 0 AND depth > 0", name="ck_hall_size"),)
    id: Mapped[str] = pk()
    business_id: Mapped[str] = fk("businesses.id")
    branch_id: Mapped[str] = fk("branches.id")
    floor_id: Mapped[str] = fk("floors.id")
    name: Mapped[str] = mapped_column(String(80))
    kind: Mapped[str] = mapped_column(String(20), default="indoor")
    surface: Mapped[str] = mapped_column(String(20), default="parquet")
    width: Mapped[float] = mapped_column(Float)
    depth: Mapped[float] = mapped_column(Float)
    sort: Mapped[int] = mapped_column(Integer, default=0)
    archived: Mapped[bool] = mapped_column(Boolean, default=False)


class Zone(Base):
    __tablename__ = "zones"
    id: Mapped[str] = pk()
    business_id: Mapped[str] = fk("businesses.id")
    branch_id: Mapped[str] = fk("branches.id")
    hall_id: Mapped[str] = fk("halls.id")
    name: Mapped[str] = mapped_column(String(80))
    archived: Mapped[bool] = mapped_column(Boolean, default=False)


class DiningTable(Base):
    """Rezervasyon motorunun masası. Yerleşim objesi aynı kimliğe table_id ile bağlanır."""

    __tablename__ = "dining_tables"
    __table_args__ = (CheckConstraint("capacity > 0", name="ck_table_capacity"),)
    id: Mapped[str] = pk()
    business_id: Mapped[str] = fk("businesses.id")
    branch_id: Mapped[str] = fk("branches.id")
    hall_id: Mapped[str] = fk("halls.id")
    zone_id: Mapped[str | None] = fk("zones.id", nullable=True)
    merged_into_id: Mapped[str | None] = fk("dining_tables.id", nullable=True)
    number: Mapped[str] = mapped_column(String(12))
    capacity: Mapped[int] = mapped_column(Integer)
    shape: Mapped[str] = mapped_column(String(10), default="square")
    accessible: Mapped[bool] = mapped_column(Boolean, default=False)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    # draft: yalnızca taslakta; live: yayında; archived: planda yok, geçmiş kayıtlar korunur
    status: Mapped[str] = mapped_column(String(10), default="draft")
    qr_code: Mapped[str] = mapped_column(String(32), unique=True)


class Layout(Base):
    __tablename__ = "layouts"
    __table_args__ = (
        Index("uq_layout_live", "branch_id", "status", unique=True,
              postgresql_where=text("status <> 'archived'"), sqlite_where=text("status <> 'archived'")),
    )
    id: Mapped[str] = pk()
    business_id: Mapped[str] = fk("businesses.id")
    branch_id: Mapped[str] = fk("branches.id")
    status: Mapped[str] = mapped_column(String(10))  # draft | published | archived
    version: Mapped[int] = mapped_column(Integer, default=1)
    halls: Mapped[list] = mapped_column(Json, default=list)  # yayın anındaki salon ölçüleri
    updated_at: Mapped[datetime] = created()
    published_at: Mapped[datetime | None]
    objects: Mapped[list["LayoutObject"]] = relationship(order_by="LayoutObject.position", cascade="all, delete-orphan")


class LayoutObject(Base):
    __tablename__ = "layout_objects"
    id: Mapped[str] = pk()
    business_id: Mapped[str] = fk("businesses.id")
    layout_id: Mapped[str] = fk("layouts.id")
    hall_id: Mapped[str] = fk("halls.id")
    table_id: Mapped[str | None] = fk("dining_tables.id", nullable=True)
    position: Mapped[int] = mapped_column(Integer, default=0)
    kind: Mapped[str] = mapped_column(String(30))
    x: Mapped[float] = mapped_column(Float)
    y: Mapped[float] = mapped_column(Float, default=0)
    z: Mapped[float] = mapped_column(Float)
    rotation: Mapped[float] = mapped_column(Float, default=0)
    width: Mapped[float] = mapped_column(Float)
    depth: Mapped[float] = mapped_column(Float)
    height: Mapped[float] = mapped_column(Float)
    props: Mapped[dict] = mapped_column(Json, default=dict)


class Customer(Base):
    __tablename__ = "customers"
    __table_args__ = (UniqueConstraint("restaurant_id", "phone_key"),)
    id: Mapped[str] = pk()
    business_id: Mapped[str] = fk("businesses.id")
    restaurant_id: Mapped[str] = fk("restaurants.id")
    name: Mapped[str] = mapped_column(String(100))
    phone: Mapped[str] = mapped_column(String(40))
    phone_key: Mapped[str] = mapped_column(String(40))
    email: Mapped[str] = mapped_column(String(254), default="")
    note: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = created()


class Reservation(Base):
    """PostgreSQL'de ex_reservation_overlap kısıtı aynı masanın çakışmasını engeller (migration 0001)."""

    __tablename__ = "reservations"
    __table_args__ = (
        CheckConstraint("guests > 0", name="ck_reservation_guests"),
        CheckConstraint("ends_at > starts_at AND busy_until >= ends_at", name="ck_reservation_range"),
        Index("ix_reservation_branch_time", "branch_id", "starts_at"),
    )
    id: Mapped[str] = pk()
    business_id: Mapped[str] = fk("businesses.id")
    branch_id: Mapped[str] = fk("branches.id")
    table_id: Mapped[str] = fk("dining_tables.id")
    customer_id: Mapped[str] = fk("customers.id")
    guest_name: Mapped[str] = mapped_column(String(100))
    guests: Mapped[int] = mapped_column(Integer)
    starts_at: Mapped[datetime]
    ends_at: Mapped[datetime]
    busy_until: Mapped[datetime]  # bitiş + hazırlık süresi
    status: Mapped[str] = mapped_column(String(12), default="confirmed")
    source: Mapped[str] = mapped_column(String(10), default="staff")
    note: Mapped[str] = mapped_column(String(500), default="")
    manage_hash: Mapped[str] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = created()
    customer: Mapped[Customer] = relationship()
    table: Mapped[DiningTable] = relationship()


class ReservationEvent(Base):
    __tablename__ = "reservation_events"
    id: Mapped[str] = pk()
    business_id: Mapped[str] = fk("businesses.id")
    reservation_id: Mapped[str] = fk("reservations.id")
    user_id: Mapped[str | None] = fk("users.id", nullable=True)
    event: Mapped[str] = mapped_column(String(20))
    at: Mapped[datetime] = created()


class WaitEntry(Base):
    __tablename__ = "wait_entries"
    id: Mapped[str] = pk()
    business_id: Mapped[str] = fk("businesses.id")
    branch_id: Mapped[str] = fk("branches.id")
    name: Mapped[str] = mapped_column(String(100))
    phone: Mapped[str] = mapped_column(String(40))
    guests: Mapped[int] = mapped_column(Integer)
    note: Mapped[str] = mapped_column(String(300), default="")
    status: Mapped[str] = mapped_column(String(10), default="waiting")
    created_at: Mapped[datetime] = created()


class MenuCategory(Base):
    __tablename__ = "menu_categories"
    id: Mapped[str] = pk()
    business_id: Mapped[str] = fk("businesses.id")
    restaurant_id: Mapped[str] = fk("restaurants.id")
    name: Mapped[str] = mapped_column(String(80))
    sort: Mapped[int] = mapped_column(Integer, default=0)
    archived: Mapped[bool] = mapped_column(Boolean, default=False)


class MenuItem(Base):
    __tablename__ = "menu_items"
    __table_args__ = (CheckConstraint("price >= 0", name="ck_item_price"),)
    id: Mapped[str] = pk()
    business_id: Mapped[str] = fk("businesses.id")
    restaurant_id: Mapped[str] = fk("restaurants.id")
    category_id: Mapped[str] = fk("menu_categories.id")
    name: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(String(600), default="")
    allergens: Mapped[str] = mapped_column(String(200), default="")
    price: Mapped[Decimal] = mapped_column(Money)
    image_url: Mapped[str] = mapped_column(String(300), default="")
    model_url: Mapped[str] = mapped_column(String(300), default="")
    available: Mapped[bool] = mapped_column(Boolean, default=True)
    archived: Mapped[bool] = mapped_column(Boolean, default=False)
    sort: Mapped[int] = mapped_column(Integer, default=0)


class TableSession(Base):
    """Masanın açık adisyonu. Bir masada aynı anda tek açık oturum olabilir."""

    __tablename__ = "table_sessions"
    __table_args__ = (
        Index("uq_open_session", "table_id", unique=True,
              postgresql_where=text("closed_at IS NULL"), sqlite_where=text("closed_at IS NULL")),
    )
    id: Mapped[str] = pk()
    business_id: Mapped[str] = fk("businesses.id")
    branch_id: Mapped[str] = fk("branches.id")
    table_id: Mapped[str] = fk("dining_tables.id")
    reservation_id: Mapped[str | None] = fk("reservations.id", nullable=True)
    guests: Mapped[int] = mapped_column(Integer, default=1)
    join_code: Mapped[str] = mapped_column(String(6))
    opened_at: Mapped[datetime] = created()
    closed_at: Mapped[datetime | None]
    table: Mapped[DiningTable] = relationship()


class GuestToken(Base):
    __tablename__ = "guest_tokens"
    id: Mapped[str] = pk()
    session_id: Mapped[str] = fk("table_sessions.id")
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = created()


class Order(Base):
    __tablename__ = "orders"
    __table_args__ = (UniqueConstraint("session_id", "client_key"), Index("ix_order_branch_time", "branch_id", "created_at"))
    id: Mapped[str] = pk()
    business_id: Mapped[str] = fk("businesses.id")
    branch_id: Mapped[str] = fk("branches.id")
    session_id: Mapped[str] = fk("table_sessions.id")
    number: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(10), default="received")
    source: Mapped[str] = mapped_column(String(10), default="staff")
    note: Mapped[str] = mapped_column(String(300), default="")
    client_key: Mapped[str] = mapped_column(String(64))
    created_at: Mapped[datetime] = created()
    updated_at: Mapped[datetime] = created()
    lines: Mapped[list["OrderLine"]] = relationship(order_by="OrderLine.position")
    session: Mapped[TableSession] = relationship()


class OrderLine(Base):
    __tablename__ = "order_lines"
    __table_args__ = (CheckConstraint("quantity > 0", name="ck_line_quantity"),)
    id: Mapped[str] = pk()
    business_id: Mapped[str] = fk("businesses.id")
    order_id: Mapped[str] = fk("orders.id")
    item_id: Mapped[str] = fk("menu_items.id")
    position: Mapped[int] = mapped_column(Integer, default=0)
    name: Mapped[str] = mapped_column(String(120))
    unit_price: Mapped[Decimal] = mapped_column(Money)
    quantity: Mapped[int] = mapped_column(Integer)
    item: Mapped[MenuItem] = relationship()


class ServiceRequest(Base):
    __tablename__ = "service_requests"
    id: Mapped[str] = pk()
    business_id: Mapped[str] = fk("businesses.id")
    branch_id: Mapped[str] = fk("branches.id")
    session_id: Mapped[str] = fk("table_sessions.id")
    kind: Mapped[str] = mapped_column(String(12))
    created_at: Mapped[datetime] = created()
    done_at: Mapped[datetime | None]
    session: Mapped[TableSession] = relationship()


class Payment(Base):
    """Kasada alınan ödemenin kaydı. Çevrimiçi tahsilat yapılmaz."""

    __tablename__ = "payments"
    __table_args__ = (CheckConstraint("amount > 0", name="ck_payment_amount"),)
    id: Mapped[str] = pk()
    business_id: Mapped[str] = fk("businesses.id")
    branch_id: Mapped[str] = fk("branches.id")
    session_id: Mapped[str] = fk("table_sessions.id")
    user_id: Mapped[str] = fk("users.id")
    method: Mapped[str] = mapped_column(String(10))
    amount: Mapped[Decimal] = mapped_column(Money)
    created_at: Mapped[datetime] = created()


class Media(Base):
    __tablename__ = "media"
    id: Mapped[str] = pk()
    business_id: Mapped[str] = fk("businesses.id")
    mime: Mapped[str] = mapped_column(String(40))
    data: Mapped[bytes] = mapped_column(LargeBinary)
    created_at: Mapped[datetime] = created()
