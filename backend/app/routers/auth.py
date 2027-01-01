from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Cookie, HTTPException, Request, Response
from pydantic import BaseModel, EmailStr, Field, field_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from ..config import PRODUCTION
from ..db import now
from ..deps import PERMISSIONS, ROLES, CurrentUser, Db
from ..models import Branch, Business, LoginSession, Membership, Restaurant, User
from ..security import DUMMY_HASH, client_ip, hash_password, limiter, new_token, token_hash, verify_password

router = APIRouter(prefix="/api/auth", tags=["Oturum"])
LIFETIME = timedelta(days=14)


class Credentials(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=200)

    @field_validator("email")
    @classmethod
    def lower(cls, value: str) -> str:
        return value.lower()


class Registration(Credentials):
    name: str = Field(min_length=2, max_length=100)
    password: str = Field(min_length=10, max_length=200)


class PasswordChange(BaseModel):
    current: str = Field(max_length=200)
    new: str = Field(min_length=10, max_length=200)


def start_session(db, user: User, response: Response) -> None:
    token, digest = new_token()
    db.add(LoginSession(user_id=user.id, token_hash=digest, expires_at=now() + LIFETIME))
    response.set_cookie("mavero_session", token, max_age=int(LIFETIME.total_seconds()), httponly=True,
                        samesite="lax", secure=PRODUCTION, path="/")


@router.post("/register", status_code=201)
def register(data: Registration, db: Db, request: Request, response: Response):
    limiter.check(f"register:{client_ip(request)}", 20, 3600)
    user = User(email=data.email, name=data.name.strip(), password_hash=hash_password(data.password))
    db.add(user)
    try:
        db.flush()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(409, "Bu e-posta ile hesap açılamıyor. Hesabınız varsa giriş yapın.") from error
    start_session(db, user, response)
    db.commit()
    return profile(db, user)


@router.post("/login")
def login(data: Credentials, db: Db, request: Request, response: Response):
    keys = (f"login:{data.email}", 8), (f"login-ip:{client_ip(request)}", 40)
    for key, limit in keys:
        limiter.check(key, limit, 900, record=False)
    user = db.scalar(select(User).where(User.email == data.email))
    valid = verify_password(data.password, user.password_hash if user else DUMMY_HASH)
    if not user or not valid:
        for key, _ in keys:
            limiter.record(key)
        raise HTTPException(401, "E-posta veya parola hatalı")
    start_session(db, user, response)
    db.commit()
    return profile(db, user)


@router.post("/logout")
def logout(db: Db, response: Response, mavero_session: Annotated[str | None, Cookie()] = None):
    if mavero_session:
        row = db.scalar(select(LoginSession).where(LoginSession.token_hash == token_hash(mavero_session)))
        if row:
            row.revoked = True
            db.commit()
    response.delete_cookie("mavero_session", path="/")
    return {"ok": True}


@router.post("/password")
def change_password(data: PasswordChange, db: Db, user: CurrentUser, response: Response):
    limiter.check(f"password:{user.id}", 8, 900)
    if not verify_password(data.current, user.password_hash):
        raise HTTPException(422, "Mevcut parola hatalı")
    user.password_hash = hash_password(data.new)
    for row in db.scalars(select(LoginSession).where(LoginSession.user_id == user.id)):
        row.revoked = True
    start_session(db, user, response)
    db.commit()
    return {"ok": True}


@router.get("/me")
def me(db: Db, user: CurrentUser):
    return profile(db, user)


def profile(db, user: User) -> dict:
    places = []
    for m in db.scalars(select(Membership).where(Membership.user_id == user.id, Membership.active)
                        .order_by(Membership.created_at)):
        business = db.get(Business, m.business_id)
        branches = db.execute(select(Branch, Restaurant).join(Restaurant, Branch.restaurant_id == Restaurant.id)
                              .where(Branch.business_id == m.business_id)
                              .order_by(Restaurant.created_at, Branch.created_at)).tuples()
        for branch, restaurant in branches:
            if m.branch_id in (None, branch.id):
                places.append({"business_id": business.id, "business_name": business.name,
                               "is_sample": business.is_sample, "restaurant_id": restaurant.id,
                               "restaurant_name": restaurant.name, "slug": restaurant.slug,
                               "timezone": restaurant.timezone, "currency": restaurant.currency,
                               "branch_id": branch.id, "branch_name": branch.name, "role": m.role,
                               "role_name": ROLES[m.role], "permissions": sorted(PERMISSIONS[m.role])})
    return {"id": user.id, "name": user.name, "email": user.email, "places": places}
