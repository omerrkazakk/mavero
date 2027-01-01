"""Kimlik, üyelik ve rol denetimi. Üye olunmayan kaynak 404 döner; varlığı sızdırılmaz."""
from dataclasses import dataclass
from typing import Annotated
from zoneinfo import ZoneInfo

from fastapi import Cookie, Depends, HTTPException
from pydantic import StringConstraints
from sqlalchemy import select
from sqlalchemy.orm import Session

from .db import get_db, now
from .models import Branch, LoginSession, Membership, Restaurant, User
from .security import token_hash

Id = Annotated[str, StringConstraints(pattern=r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")]
Db = Annotated[Session, Depends(get_db)]

ROLES = {"owner": "İşletme sahibi", "manager": "Müdür", "host": "Karşılama", "waiter": "Garson",
         "kitchen": "Mutfak", "cashier": "Kasa"}
_all = {"floor", "reservations", "design", "menu", "orders", "kitchen", "service", "cash", "customers",
        "staff", "reports", "settings"}
PERMISSIONS = {
    "owner": _all,
    "manager": _all,
    "host": {"floor", "reservations", "customers"},
    "waiter": {"floor", "service", "orders"},
    "kitchen": {"kitchen", "orders"},
    "cashier": {"floor", "cash", "orders"},
}


def current_user(db: Db, mavero_session: Annotated[str | None, Cookie()] = None) -> User:
    if mavero_session:
        row = db.scalar(select(LoginSession).where(LoginSession.token_hash == token_hash(mavero_session)))
        if row and not row.revoked and row.expires_at > now():
            return row.user
    raise HTTPException(401, "Oturum açmanız gerekiyor")


CurrentUser = Annotated[User, Depends(current_user)]


def membership(db: Session, user: User, business_id: str) -> Membership:
    row = db.scalar(select(Membership).where(
        Membership.user_id == user.id, Membership.business_id == business_id, Membership.active))
    if not row:
        raise HTTPException(404, "Kayıt bulunamadı")
    return row


def allow(row: Membership, permission: str) -> None:
    if permission not in PERMISSIONS[row.role]:
        raise HTTPException(403, "Bu işlem için yetkiniz yok")


@dataclass
class BranchContext:
    db: Session
    user: User
    member: Membership
    branch: Branch

    @property
    def restaurant(self) -> Restaurant:
        return self.branch.restaurant

    @property
    def tz(self) -> ZoneInfo:
        return ZoneInfo(self.restaurant.timezone)

    @property
    def scope(self) -> dict:
        return {"business_id": self.branch.business_id, "branch_id": self.branch.id}


def branch_access(*permissions: str):
    """Verilen yetkilerden en az biri gerekir."""

    def dependency(branch_id: Id, db: Db, user: CurrentUser) -> BranchContext:
        branch = db.get(Branch, branch_id)
        if not branch:
            raise HTTPException(404, "Kayıt bulunamadı")
        row = membership(db, user, branch.business_id)
        if row.branch_id and row.branch_id != branch.id:
            raise HTTPException(404, "Kayıt bulunamadı")
        if not PERMISSIONS[row.role] & set(permissions):
            raise HTTPException(403, "Bu işlem için yetkiniz yok")
        return BranchContext(db, user, row, branch)

    return Depends(dependency)


@dataclass
class RestaurantContext:
    db: Session
    user: User
    member: Membership
    restaurant: Restaurant

    @property
    def scope(self) -> dict:
        return {"business_id": self.restaurant.business_id, "restaurant_id": self.restaurant.id}


def restaurant_access(permission: str):
    def dependency(restaurant_id: Id, db: Db, user: CurrentUser) -> RestaurantContext:
        restaurant = db.get(Restaurant, restaurant_id)
        if not restaurant:
            raise HTTPException(404, "Kayıt bulunamadı")
        row = membership(db, user, restaurant.business_id)
        if row.branch_id and db.get(Branch, row.branch_id).restaurant_id != restaurant.id:
            raise HTTPException(404, "Kayıt bulunamadı")
        allow(row, permission)
        return RestaurantContext(db, user, row, restaurant)

    return Depends(dependency)
