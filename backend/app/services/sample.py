"""İsteğe bağlı örnek işletme. Kullanıcı başına bir kez oluşturulur; tekrar çağrıldığında mevcut olan döner."""
import json
import secrets
from datetime import datetime, time, timedelta
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import ROOT
from ..db import now
from ..models import (Branch, Business, Customer, DiningTable, Floor, Hall, Layout, Membership, MenuCategory, MenuItem,
                      Order, OrderLine, Payment, Reservation, TableSession, User, WaitEntry, new_id)
from . import layouts
from .booking import local, opening, phone_key, save_reservation

MENU = [
    ("Pizzalar", [("Fesleğenli pizza", "İtalyan usulü ince hamur, domates sosu, mozzarella ve taze fesleğen.", "Gluten, süt",
                   "420", "photo-margherita-pizza.webp", "/models/vento-pizza.glb")]),
    ("Burgerler", [("Klasik cheeseburger", "Izgara köfte, cheddar, domates ve marul; kızarmış ekşi maya ekmeğinde.",
                    "Gluten, süt, susam", "465", "photo-classic-cheeseburger.webp", "/models/vento-burger.glb")]),
    ("Fırından", [("Tereyağlı kruvasan", "Kat kat açılan hamur, günlük pişirilir.", "Gluten, süt, yumurta", "145",
                   "dish-croissant.webp", "/models/poly/croissant/croissant.gltf")]),
    ("Tatlılar", [("Havuçlu kek", "Havuç, ceviz ve hafif baharatlı kek üzerinde krema.", "Ceviz, gluten, süt, yumurta",
                   "245", "dish-carrot-cake.webp", "/models/vento-cake.glb"),
                  ("Çilekli çikolatalı pasta", "Yoğun çikolata katları ve taze çilek.", "Gluten, süt, yumurta", "275",
                   "dish-strawberry-cake.webp", "/models/poly/strawberry_chocolate_cake/strawberry_chocolate_cake.gltf"),
                  ("Elmalı tart", "İnce dilimlenmiş elma, çıtır hamur ve tarçın.", "Gluten, süt", "230",
                   "dish-apple-tart.webp", "")]),
]
PEOPLE = ["Ayşe Kaya", "Mehmet Yılmaz", "Deniz Arslan", "Can Aksoy", "Elif Demir", "Zeynep Şahin", "Emre Koç", "Selin Aydın"]


def load_sample(db: Session, user: User) -> Branch:
    found = db.scalar(select(Branch).join(Business, Branch.business_id == Business.id).join(
        Membership, Membership.business_id == Business.id).where(
        Membership.user_id == user.id, Membership.role == "owner", Business.is_sample).limit(1))
    if found:
        return found
    from ..routers.workspace import create_branch, create_restaurant
    business = Business(name="Vento Örnek İşletme", is_sample=True)
    db.add(business)
    db.flush()
    db.add(Membership(user_id=user.id, business_id=business.id, role="owner"))
    restaurant = create_restaurant(
        db, business, "Vento", tagline="Kitchen & Bistro", cover_url="/images/vento-interior.webp",
        description="Akdeniz mutfağını pencere kenarı masalar ve sakin bir terasla buluşturan örnek restoran.")
    branch = create_branch(db, restaurant, "Karaköy", "Örnek adres, İstanbul")
    db.flush()
    place_layout(db, branch)
    items = place_menu(db, branch)
    place_activity(db, branch, user, items)
    return branch


def place_layout(db: Session, branch: Branch) -> None:
    floor = db.scalar(select(Floor).where(Floor.branch_id == branch.id))
    source = json.loads((ROOT / "shared" / "vento.json").read_text("utf-8"))
    objects = []
    for n, h in enumerate(source["halls"]):
        hall = Hall(business_id=branch.business_id, branch_id=branch.id, floor_id=floor.id, sort=n,
                    **{k: h[k] for k in ("name", "kind", "surface", "width", "depth")})
        db.add(hall)
        db.flush()
        for o in h["objects"]:
            extra = {"zone_id": new_id()} if o["kind"] == "zone" else {}
            objects.append(layouts.ObjectIn(**{**o, "props": o["props"] | extra}, hall_id=hall.id,
                                            table_id=new_id() if o["kind"] == "table" else None))
    draft = layouts.layout_of(db, branch.id, "draft")
    layouts.save_draft(db, branch, draft.version, objects)
    db.flush()
    layouts.publish(db, branch, draft.version)
    db.flush()


def place_menu(db: Session, branch: Branch) -> list[MenuItem]:
    scope = {"business_id": branch.business_id, "restaurant_id": branch.restaurant_id}
    items = []
    for n, (name, rows) in enumerate(MENU):
        category = MenuCategory(**scope, name=name, sort=n)
        db.add(category)
        db.flush()
        for m, (title, text, allergens, price, image, model) in enumerate(rows):
            items.append(MenuItem(**scope, category_id=category.id, name=title, description=text, allergens=allergens,
                                  price=Decimal(price), image_url=f"/images/{image}", model_url=model, sort=m))
    db.add_all(items)
    db.flush()
    return items


def place_activity(db: Session, branch: Branch, user: User, items: list[MenuItem]) -> None:
    """Son yedi günün kapanmış adisyonları, yaklaşan rezervasyonlar ve bir bekleyen grup."""
    scope = {"business_id": branch.business_id, "branch_id": branch.id}
    tables = sorted(db.scalars(select(DiningTable).where(DiningTable.branch_id == branch.id)), key=lambda t: t.number)
    people = []
    for n, name in enumerate(PEOPLE):
        phone = f"0555 000 00 {n + 1:02d}"
        people.append(Customer(business_id=branch.business_id, restaurant_id=branch.restaurant_id, name=name, phone=phone,
                               phone_key=phone_key(phone)))
    db.add_all(people)
    db.flush()
    tz = opening(branch.restaurant, now().date())[0].tzinfo
    today, number = datetime.now(tz).date(), 0
    for back in range(7, 0, -1):
        for slot in range(2 + back % 3):
            n = back * 3 + slot
            table, person = tables[(n * 5) % len(tables)], people[n % len(people)]
            start = local(today - timedelta(days=back), time(18 + slot % 3, 0), tz)
            end, guests = start + timedelta(hours=2), min(table.capacity, 2 + n % 3)
            booking = Reservation(**scope, table_id=table.id, customer_id=person.id, guest_name=person.name, guests=guests,
                                  starts_at=start, ends_at=end, busy_until=end + timedelta(minutes=15), status="completed",
                                  manage_hash=secrets.token_hex(32), created_at=start - timedelta(days=1))
            db.add(booking)
            db.flush()
            tab = TableSession(**scope, table_id=table.id, reservation_id=booking.id, guests=guests, join_code="0000",
                               opened_at=start, closed_at=end)
            db.add(tab)
            db.flush()
            picks = [(items[n % len(items)], guests), (items[(n + 3) % len(items)], 1)]
            number += 1
            db.add(Order(**scope, session_id=tab.id, number=number, status="served", client_key=new_id(),
                         created_at=start + timedelta(minutes=15), updated_at=start + timedelta(minutes=45),
                         lines=[OrderLine(business_id=branch.business_id, item_id=i.id, position=p, name=i.name,
                                          unit_price=i.price, quantity=q) for p, (i, q) in enumerate(picks)]))
            db.add(Payment(**scope, session_id=tab.id, user_id=user.id, method="card" if n % 2 else "cash", created_at=end,
                           amount=sum((i.price * q for i, q in picks), Decimal(0))))
    db.add(WaitEntry(**scope, name="Burak Çelik", phone="0555 000 00 20", guests=2, note="Pencere kenarı olursa sevinirler"))
    for day in range(3):
        for n, (number_, hour, who) in enumerate([("01", 18, 0), ("02", 19, 1), ("06", 20, 4), ("09", 19, 3), ("12", 20, 5)]):
            start = local(today + timedelta(days=day), time(hour, 30 * (n % 2)), tz)
            if start <= now():
                continue
            person = people[(who + day) % len(people)]
            table = next(t for t in tables if t.number == number_)
            save_reservation(db, branch, table_id=table.id, name=person.name, phone=person.phone,
                             guests=min(table.capacity, 2 + n), start=start, end=start + timedelta(hours=2),
                             source="staff", user_id=user.id)
