"""İşletme, restoran, şube, personel ve marka ayarları."""
import re
import unicodedata
from typing import Annotated, Literal
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, EmailStr, Field, StringConstraints, field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..deps import (PERMISSIONS, ROLES, CurrentUser, Db, Id, RestaurantContext, allow, branch_access, membership,
                    restaurant_access)
from ..models import Branch, Business, Floor, Layout, LoginSession, Media, Membership, Restaurant, User
from ..security import hash_password
from ..services.booking import DEFAULT_HOURS, rules_of

router = APIRouter(prefix="/api", tags=["İşletme"])
Name = Annotated[str, StringConstraints(min_length=2, max_length=120, strip_whitespace=True)]
Hex = Annotated[str, StringConstraints(pattern=r"^#[0-9a-fA-F]{6}$")]
Url = Annotated[str, StringConstraints(max_length=300, pattern=r"^(/api/media/[0-9a-f-]{36}|/images/[\w./-]+|/models/[\w./-]+)?$")]
Clock = Annotated[str, StringConstraints(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")]
DEFAULT_BRAND = {"primary": "#14201b", "accent": "#b87546", "theme": "light", "menu_view": "showcase"}


def slugify(text: str) -> str:
    text = text.lower().replace("ı", "i")
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")[:50] or "restoran"


def free_slug(db: Session, name: str) -> str:
    base = slugify(name)
    used = set(db.scalars(select(Restaurant.slug).where(Restaurant.slug.startswith(base))))
    return next(s for s in [base, *(f"{base}-{n}" for n in range(2, 10_000))] if s not in used)


def create_restaurant(db: Session, business: Business, name: str, **extra) -> Restaurant:
    row = Restaurant(business_id=business.id, name=name, slug=free_slug(db, name), brand=DEFAULT_BRAND,
                     hours=DEFAULT_HOURS, rules={}, **extra)
    db.add(row)
    db.flush()
    return row


def create_branch(db: Session, restaurant: Restaurant, name: str, address: str = "", phone: str = "") -> Branch:
    row = Branch(business_id=restaurant.business_id, restaurant_id=restaurant.id, name=name, address=address, phone=phone)
    db.add(row)
    db.flush()
    db.add(Floor(business_id=row.business_id, branch_id=row.id, name="Zemin kat", level=0))
    db.add(Layout(business_id=row.business_id, branch_id=row.id, status="draft"))
    return row


class NewBusiness(BaseModel):
    business_name: Name
    restaurant_name: Name
    branch_name: Name = "Ana şube"


class NewPlace(BaseModel):
    name: Name
    address: str = Field(default="", max_length=300)
    phone: str = Field(default="", max_length=40)


class Hours(BaseModel):
    open: Clock
    close: Clock
    closed: bool = False


class Rules(BaseModel):
    online_enabled: bool = True
    duration_minutes: int = Field(ge=30, le=360)
    buffer_minutes: int = Field(ge=0, le=120)
    slot_minutes: Literal[15, 30, 60]
    min_notice_minutes: int = Field(ge=0, le=10_080)
    max_days_ahead: int = Field(ge=1, le=365)
    max_guests: int = Field(ge=1, le=30)


class Brand(BaseModel):
    primary: Hex
    accent: Hex
    theme: Literal["light", "dark"]
    menu_view: Literal["showcase", "list"]


class Settings(BaseModel):
    name: Name
    slug: Annotated[str, StringConstraints(pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$", min_length=2, max_length=60)]
    tagline: str = Field(default="", max_length=160)
    description: str = Field(default="", max_length=2000)
    phone: str = Field(default="", max_length=40)
    email: EmailStr | Literal[""] = ""
    logo_url: Url = ""
    cover_url: Url = ""
    timezone: str
    currency: Literal["TRY", "EUR", "USD", "GBP"]
    language: Literal["tr", "en"]
    listed: bool
    brand: Brand
    hours: list[Hours] = Field(min_length=7, max_length=7)
    rules: Rules

    @field_validator("timezone")
    @classmethod
    def known_zone(cls, value: str) -> str:
        try:
            ZoneInfo(value)
        except Exception as error:
            raise ValueError("Bilinmeyen saat dilimi") from error
        return value


@router.post("/businesses", status_code=201)
def new_business(data: NewBusiness, db: Db, user: CurrentUser):
    business = Business(name=data.business_name)
    db.add(business)
    db.flush()
    db.add(Membership(user_id=user.id, business_id=business.id, role="owner"))
    branch = create_branch(db, create_restaurant(db, business, data.restaurant_name), data.branch_name)
    db.commit()
    return {"business_id": business.id, "branch_id": branch.id}


@router.post("/businesses/sample", status_code=201)
def sample_business(db: Db, user: CurrentUser):
    from ..services.sample import load_sample
    branch = load_sample(db, user)
    db.commit()
    return {"business_id": branch.business_id, "branch_id": branch.id}


@router.post("/businesses/{business_id}/restaurants", status_code=201)
def new_restaurant(business_id: Id, data: NewPlace, db: Db, user: CurrentUser):
    member = membership(db, user, business_id)
    allow(member, "settings")
    if member.branch_id:
        raise HTTPException(403, "Bu işlem için yetkiniz yok")
    restaurant = create_restaurant(db, db.get(Business, business_id), data.name, phone=data.phone)
    branch = create_branch(db, restaurant, "Ana şube", data.address, data.phone)
    db.commit()
    return {"restaurant_id": restaurant.id, "branch_id": branch.id}


@router.post("/restaurants/{restaurant_id}/branches", status_code=201)
def new_branch(data: NewPlace, ctx: Annotated[RestaurantContext, restaurant_access("settings")]):
    if ctx.member.branch_id:
        raise HTTPException(403, "Bu işlem için yetkiniz yok")
    branch = create_branch(ctx.db, ctx.restaurant, data.name, data.address, data.phone)
    ctx.db.commit()
    return {"branch_id": branch.id}


@router.put("/branches/{branch_id}")
def edit_branch(data: NewPlace, ctx=branch_access("settings")):
    ctx.branch.name, ctx.branch.address, ctx.branch.phone = data.name, data.address, data.phone
    ctx.db.commit()
    return {"ok": True}


@router.get("/restaurants/{restaurant_id}/settings")
def get_settings(ctx: Annotated[RestaurantContext, restaurant_access("settings")]):
    r = ctx.restaurant
    fields = ("name", "slug", "tagline", "description", "phone", "email", "logo_url", "cover_url", "timezone",
              "currency", "language", "listed")
    branches = ctx.db.scalars(select(Branch).where(Branch.restaurant_id == r.id).order_by(Branch.created_at))
    return {f: getattr(r, f) for f in fields} | {
        "brand": DEFAULT_BRAND | r.brand, "hours": r.hours or DEFAULT_HOURS, "rules": rules_of(r),
        "branches": [{"id": b.id, "name": b.name, "address": b.address, "phone": b.phone} for b in branches]}


@router.put("/restaurants/{restaurant_id}/settings")
def put_settings(data: Settings, ctx: Annotated[RestaurantContext, restaurant_access("settings")]):
    taken = ctx.db.scalar(select(Restaurant.id).where(Restaurant.slug == data.slug, Restaurant.id != ctx.restaurant.id))
    if taken:
        raise HTTPException(409, "Bu bağlantı adresi kullanılıyor")
    for key, value in data.model_dump().items():
        setattr(ctx.restaurant, key, value)
    ctx.db.commit()
    return {"ok": True}


# --- Personel ---

Role = Literal["owner", "manager", "host", "waiter", "kitchen", "cashier"]


class NewMember(BaseModel):
    name: Name
    email: EmailStr
    password: str = Field(default="", max_length=200)
    role: Role
    branch_id: Id | None = None


class EditMember(BaseModel):
    role: Role
    branch_id: Id | None = None
    active: bool


def staff_gate(db: Session, user: User, business_id: str, role: str | None = None, target: Membership | None = None,
               branch_id: str | None = None) -> Membership:
    me = membership(db, user, business_id)
    allow(me, "staff")
    if me.role != "owner" and ("owner" in (role, target.role if target else None)):
        raise HTTPException(403, "İşletme sahibi rolünü yalnızca işletme sahibi yönetebilir")
    if me.branch_id and (role or target) and (branch_id != me.branch_id or (target and target.branch_id != me.branch_id)):
        raise HTTPException(403, "Yalnızca kendi şubenizin personelini yönetebilirsiniz")
    if branch_id:
        branch = db.get(Branch, branch_id)
        if not branch or branch.business_id != business_id:
            raise HTTPException(404, "Şube bulunamadı")
    return me


@router.get("/businesses/{business_id}/staff")
def staff(business_id: Id, db: Db, user: CurrentUser):
    me = staff_gate(db, user, business_id)
    query = select(Membership).where(Membership.business_id == business_id).order_by(Membership.created_at)
    if me.branch_id:
        query = query.where(Membership.branch_id == me.branch_id)
    names = dict(db.execute(select(Branch.id, Branch.name).where(Branch.business_id == business_id)).all())
    return {"roles": ROLES, "branches": [{"id": k, "name": v} for k, v in names.items()],
            "permissions": {r: sorted(p) for r, p in PERMISSIONS.items()},
            "members": [{"id": m.id, "name": m.user.name, "email": m.user.email, "role": m.role, "active": m.active,
                         "branch_id": m.branch_id, "branch_name": names.get(m.branch_id, "Tüm şubeler"),
                         "is_me": m.user_id == user.id} for m in db.scalars(query)]}


@router.post("/businesses/{business_id}/staff", status_code=201)
def add_member(business_id: Id, data: NewMember, db: Db, user: CurrentUser):
    staff_gate(db, user, business_id, data.role, branch_id=data.branch_id)
    email = data.email.lower()
    person = db.scalar(select(User).where(User.email == email))
    if person and db.scalar(select(Membership.id).where(
            Membership.user_id == person.id, Membership.business_id == business_id)):
        raise HTTPException(409, "Bu kişi zaten ekipte")
    linked = person is not None
    if not person:
        if len(data.password) < 10:
            raise HTTPException(422, "Yeni hesap için en az 10 karakterlik geçici parola girin")
        person = User(email=email, name=data.name, password_hash=hash_password(data.password))
        db.add(person)
        db.flush()
    db.add(Membership(user_id=person.id, business_id=business_id, role=data.role, branch_id=data.branch_id))
    db.commit()
    return {"linked": linked}


@router.put("/businesses/{business_id}/staff/{member_id}")
def edit_member(business_id: Id, member_id: Id, data: EditMember, db: Db, user: CurrentUser):
    target = db.get(Membership, member_id)
    if not target or target.business_id != business_id:
        membership(db, user, business_id)
        raise HTTPException(404, "Kişi bulunamadı")
    staff_gate(db, user, business_id, data.role, target, data.branch_id)
    if target.user_id == user.id:
        raise HTTPException(409, "Kendi rolünüzü değiştiremezsiniz")
    target.role, target.branch_id, target.active = data.role, data.branch_id, data.active
    db.commit()
    return {"ok": True}


# --- Görsel ve 3D model yükleme ---

LIMITS = {"image/png": 4, "image/jpeg": 4, "image/webp": 4, "model/gltf-binary": 15}


def sniff(data: bytes) -> str | None:
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    if data[:4] == b"glTF":
        return "model/gltf-binary"
    return None


async def upload_body(request: Request) -> bytes:
    data = bytearray()
    async for chunk in request.stream():
        data += chunk
        if len(data) > 15 * 1024 * 1024:
            raise HTTPException(413, "Dosya en fazla 15 MB olabilir")
    return bytes(data)


@router.post("/restaurants/{restaurant_id}/media", status_code=201)
def upload(ctx: Annotated[RestaurantContext, restaurant_access("menu")], data: bytes = Depends(upload_body)):
    mime = sniff(data)
    if not mime:
        raise HTTPException(422, "PNG, JPG, WebP görsel veya GLB model yükleyin")
    if len(data) > LIMITS[mime] * 1024 * 1024:
        raise HTTPException(413, f"Bu dosya türü en fazla {LIMITS[mime]} MB olabilir")
    row = Media(business_id=ctx.restaurant.business_id, mime=mime, data=data)
    ctx.db.add(row)
    ctx.db.commit()
    return {"url": f"/api/media/{row.id}", "mime": mime}
