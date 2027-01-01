"""Taslak ve yayın yerleşimleri. Yayın, masaları rezervasyon motoruna tek işlemde aktarır."""
import secrets
from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import now
from ..deps import Id
from ..models import Branch, DiningTable, Floor, Hall, Layout, LayoutObject, Zone
from .booking import future_load, open_session_tables

Kind = Literal["table", "chair", "sofa", "banquette", "bar", "counter", "partition", "plant", "decor", "wall",
               "window", "door", "light", "zone"]


class TableProps(BaseModel):
    model_config = ConfigDict(extra="forbid")
    number: str = Field(min_length=1, max_length=12, pattern=r"^[\w\-]+$")
    capacity: int = Field(ge=1, le=30)
    shape: Literal["round", "square", "rect"] = "square"
    seating: Literal["around", "sides", "one_side", "none"] = "around"
    chair: Literal["barrel", "classic", "lounge"] = "barrel"
    color: str = Field(default="ivory", max_length=20)
    accessible: bool = False
    active: bool = True
    merged_into: Id | None = None


class ZoneProps(BaseModel):
    model_config = ConfigDict(extra="forbid")
    zone_id: Id
    name: str = Field(min_length=1, max_length=80)
    color: str = Field(default="gold", max_length=20)


class PlainProps(BaseModel):
    model_config = ConfigDict(extra="forbid")
    variant: str = Field(default="", max_length=30)
    color: str = Field(default="", max_length=20)


class ObjectIn(BaseModel):
    hall_id: Id
    table_id: Id | None = None
    kind: Kind
    x: float = Field(ge=-60, le=60, allow_inf_nan=False)
    y: float = Field(default=0, ge=0, le=6, allow_inf_nan=False)
    z: float = Field(ge=-60, le=60, allow_inf_nan=False)
    rotation: float = Field(default=0, ge=-360, le=360, allow_inf_nan=False)
    width: float = Field(gt=0.04, le=60, allow_inf_nan=False)
    depth: float = Field(gt=0.04, le=60, allow_inf_nan=False)
    height: float = Field(gt=0.009, le=8, allow_inf_nan=False)
    props: dict = Field(default_factory=dict)

    @model_validator(mode="after")
    def check(self):
        model = {"table": TableProps, "zone": ZoneProps}.get(self.kind, PlainProps)
        try:
            self.props = model(**self.props).model_dump()
        except ValidationError as error:
            raise ValueError(error.errors()[0]["msg"]) from error
        if (self.kind == "table") != bool(self.table_id):
            raise ValueError("Masa kimliği eksik veya hatalı")
        return self


def object_out(o: LayoutObject) -> dict:
    return {k: getattr(o, k) for k in ("id", "hall_id", "table_id", "kind", "x", "y", "z", "rotation", "width",
                                       "depth", "height", "props")}


def hall_out(h: Hall, floor: Floor | None = None) -> dict:
    return {"id": h.id, "name": h.name, "kind": h.kind, "surface": h.surface, "width": h.width, "depth": h.depth,
            "floor_id": h.floor_id, "floor_name": floor.name if floor else ""}


def halls_of(db: Session, branch_id: str) -> list[tuple[Hall, Floor]]:
    return list(db.execute(select(Hall, Floor).join(Floor, Hall.floor_id == Floor.id).where(
        Hall.branch_id == branch_id, Hall.archived.is_(False)).order_by(Floor.level, Hall.sort, Hall.name)).tuples())


def layout_of(db: Session, branch_id: str, status: str, lock: bool = False) -> Layout | None:
    query = select(Layout).where(Layout.branch_id == branch_id, Layout.status == status)
    return db.scalar(query.with_for_update() if lock else query)


def published_out(db: Session, branch_id: str) -> dict:
    row = layout_of(db, branch_id, "published")
    return {"version": row.version if row else 0, "published_at": row.published_at if row else None,
            "halls": row.halls if row else [], "objects": [object_out(o) for o in row.objects] if row else []}


def draft_out(db: Session, branch: Branch) -> dict:
    row = layout_of(db, branch.id, "draft")
    live = layout_of(db, branch.id, "published")
    load = future_load(db, branch.id)
    seated = open_session_tables(db, branch.id)
    return {"revision": row.version, "updated_at": row.updated_at,
            "published_at": live.published_at if live else None,
            "changed": not live or row.updated_at > live.published_at,
            "halls": [hall_out(h, f) for h, f in halls_of(db, branch.id)],
            "objects": [object_out(o) for o in row.objects],
            "locked": {t: load.get(t, (0, 0))[0] for t in load.keys() | seated}}


def locked_message(tables: list[DiningTable]) -> str:
    names = ", ".join(sorted(t.number for t in tables))
    return f"Masa {names}: aktif veya gelecek rezervasyonu ya da açık adisyonu var. Önce bunları taşıyın veya iptal edin."


def _locked_draft(db: Session, branch: Branch, revision: int) -> Layout:
    row = layout_of(db, branch.id, "draft", lock=True)
    if row.version != revision:
        raise HTTPException(409, "Taslak başka bir oturumda değişti. Son sürümü yükleyip tekrar deneyin.")
    return row


def save_draft(db: Session, branch: Branch, revision: int, objects: list[ObjectIn]) -> None:
    layout = _locked_draft(db, branch, revision)
    halls = {h.id for h, _ in halls_of(db, branch.id)}
    if any(o.hall_id not in halls for o in objects):
        raise HTTPException(422, "Yerleşimde bulunmayan bir salon var")
    wanted = {o.table_id: o for o in objects if o.table_id}
    if len(wanted) != sum(1 for o in objects if o.table_id):
        raise HTTPException(422, "Aynı masa planda iki kez kullanılamaz")
    for key, o in wanted.items():
        parent = o.props["merged_into"]
        if parent and (parent == key or parent not in wanted or wanted[parent].props["merged_into"]):
            raise HTTPException(422, f"Masa {o.props['number']} geçersiz bir masayla birleştirilmiş")
    existing = {t.id: t for t in db.scalars(select(DiningTable).where(DiningTable.id.in_(wanted)))}
    if any(t.branch_id != branch.id for t in existing.values()):
        raise HTTPException(422, "Masa kimliği kullanılamıyor")
    load, seated = future_load(db, branch.id), open_session_tables(db, branch.id)
    removed = [t for t in db.scalars(select(DiningTable).where(
        DiningTable.branch_id == branch.id, DiningTable.status == "live"))
        if t.id not in wanted and (t.id in load or t.id in seated)]
    if removed:
        raise HTTPException(409, locked_message(removed))
    for key, o in wanted.items():
        if key not in existing:
            db.add(DiningTable(id=key, business_id=branch.business_id, branch_id=branch.id, hall_id=o.hall_id,
                               number=o.props["number"], capacity=o.props["capacity"], shape=o.props["shape"],
                               qr_code=secrets.token_urlsafe(9)))
    db.flush()
    layout.objects = [LayoutObject(business_id=branch.business_id, position=i, **o.model_dump())
                      for i, o in enumerate(objects)]
    layout.version += 1
    layout.updated_at = now()


def publish(db: Session, branch: Branch, revision: int) -> None:
    draft = _locked_draft(db, branch, revision)
    halls = {h.id: (h, f) for h, f in halls_of(db, branch.id)}
    objects = [o for o in draft.objects if o.hall_id in halls]
    placed = {o.table_id: o for o in objects if o.table_id}
    if not placed:
        raise HTTPException(422, "Yayınlamak için plana en az bir masa ekleyin")
    numbers = [o.props["number"].casefold() for o in placed.values()]
    repeated = sorted({n for n in numbers if numbers.count(n) > 1})
    if repeated:
        raise HTTPException(422, f"Masa numarası birden fazla kullanılmış: {', '.join(repeated)}")
    for o in placed.values():
        hall = halls[o.hall_id][0]
        if abs(o.x) > hall.width / 2 or abs(o.z) > hall.depth / 2:
            raise HTTPException(422, f"Masa {o.props['number']}, {hall.name} sınırlarının dışında")

    tables = {t.id: t for t in db.scalars(select(DiningTable).where(
        DiningTable.branch_id == branch.id).order_by(DiningTable.id).with_for_update())}
    load, seated = future_load(db, branch.id), open_session_tables(db, branch.id)
    usable = {k: o.props["capacity"] for k, o in placed.items() if o.props["active"] and not o.props["merged_into"]}
    for o in placed.values():
        if o.props["active"] and o.props["merged_into"] in usable:
            usable[o.props["merged_into"]] += o.props["capacity"]
    blocked = [t for t in tables.values() if t.id not in usable and (t.id in load or t.id in seated)]
    if blocked:
        raise HTTPException(409, locked_message(blocked))
    for key, (_, guests) in load.items():
        if guests > usable[key]:
            raise HTTPException(409, f"Masa {placed[key].props['number']} için {guests} kişilik rezervasyon var; "
                                     "kapasite bunun altına düşürülemez.")

    zones = {z.id: z for z in db.scalars(select(Zone).where(Zone.branch_id == branch.id))}
    areas = [o for o in objects if o.kind == "zone"]
    for z in zones.values():
        z.archived = True
    for o in areas:
        key = o.props["zone_id"]
        row = zones.get(key)
        if not row:
            if db.get(Zone, key):
                raise HTTPException(422, "Bölge kimliği kullanılamıyor")
            row = Zone(id=key, business_id=branch.business_id, branch_id=branch.id)
            zones[key] = row
            db.add(row)
        row.hall_id, row.name, row.archived = o.hall_id, o.props["name"], False
    db.flush()

    for key, row in tables.items():
        o = placed.get(key)
        if not o:
            if row.status == "live":
                row.status, row.merged_into_id = "archived", None
            continue
        inside = [a for a in areas if a.hall_id == o.hall_id
                  and abs(o.x - a.x) <= a.width / 2 and abs(o.z - a.z) <= a.depth / 2]
        inside.sort(key=lambda a: a.width * a.depth)
        row.hall_id, row.zone_id = o.hall_id, inside[0].props["zone_id"] if inside else None
        row.number, row.capacity, row.shape = o.props["number"], o.props["capacity"], o.props["shape"]
        row.accessible, row.active, row.merged_into_id = (o.props["accessible"], o.props["active"],
                                                          o.props["merged_into"])
        row.status = "live"

    previous = layout_of(db, branch.id, "published", lock=True)
    if previous:
        previous.status = "archived"
        db.flush()
    moment = now()
    db.add(Layout(business_id=branch.business_id, branch_id=branch.id, status="published",
                  version=previous.version + 1 if previous else 1, updated_at=moment, published_at=moment,
                  halls=[hall_out(h, f) for h, f in halls.values()],
                  objects=[LayoutObject(business_id=branch.business_id, hall_id=o.hall_id, table_id=o.table_id,
                                        position=i, kind=o.kind, x=o.x, y=o.y, z=o.z, rotation=o.rotation,
                                        width=o.width, depth=o.depth, height=o.height, props=o.props)
                           for i, o in enumerate(objects)]))
    draft.updated_at = moment
