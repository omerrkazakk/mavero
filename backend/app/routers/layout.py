from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select

from ..deps import Id, branch_access
from ..models import DiningTable, Floor, Hall, LayoutObject
from ..services import layouts
from ..services.booking import future_load, open_session_tables
from .workspace import Name

router = APIRouter(prefix="/api/branches/{branch_id}", tags=["Yerleşim"])


class Draft(BaseModel):
    revision: int
    objects: list[layouts.ObjectIn] = Field(max_length=800)


class Revision(BaseModel):
    revision: int


class FloorIn(BaseModel):
    name: Name
    level: int = Field(ge=-5, le=50)


class HallIn(BaseModel):
    floor_id: Id
    name: Name
    kind: Literal["indoor", "terrace", "vip"] = "indoor"
    surface: Literal["parquet", "oak", "stone", "tile", "concrete"] = "parquet"
    width: float = Field(ge=3, le=60)
    depth: float = Field(ge=3, le=60)


@router.get("/layout")
def published(ctx=branch_access("floor", "design", "service", "cash")):
    return layouts.published_out(ctx.db, ctx.branch.id)


@router.get("/layout/draft")
def draft(ctx=branch_access("design")):
    return layouts.draft_out(ctx.db, ctx.branch)


@router.put("/layout/draft")
def save(data: Draft, ctx=branch_access("design")):
    layouts.save_draft(ctx.db, ctx.branch, data.revision, data.objects)
    ctx.db.commit()
    return layouts.draft_out(ctx.db, ctx.branch)


@router.post("/layout/publish")
def publish(data: Revision, ctx=branch_access("design")):
    layouts.publish(ctx.db, ctx.branch, data.revision)
    ctx.db.commit()
    return layouts.draft_out(ctx.db, ctx.branch)


@router.get("/floors")
def floors(ctx=branch_access("design")):
    rows = ctx.db.scalars(select(Floor).where(Floor.branch_id == ctx.branch.id, Floor.archived.is_(False))
                          .order_by(Floor.level))
    return [{"id": f.id, "name": f.name, "level": f.level} for f in rows]


@router.post("/floors", status_code=201)
def add_floor(data: FloorIn, ctx=branch_access("design")):
    row = Floor(**ctx.scope, **data.model_dump())
    ctx.db.add(row)
    ctx.db.commit()
    return {"id": row.id}


def own(ctx, model, key: str):
    row = ctx.db.get(model, key)
    if not row or row.branch_id != ctx.branch.id or row.archived:
        raise HTTPException(404, "Kayıt bulunamadı")
    return row


@router.put("/floors/{floor_id}")
def edit_floor(floor_id: Id, data: FloorIn, ctx=branch_access("design")):
    row = own(ctx, Floor, floor_id)
    row.name, row.level = data.name, data.level
    ctx.db.commit()
    return {"id": row.id}


@router.delete("/floors/{floor_id}")
def archive_floor(floor_id: Id, ctx=branch_access("design")):
    row = own(ctx, Floor, floor_id)
    if ctx.db.scalar(select(Hall.id).where(Hall.floor_id == row.id, Hall.archived.is_(False)).limit(1)):
        raise HTTPException(409, "Katta salon var. Önce salonları kaldırın.")
    row.archived = True
    ctx.db.commit()
    return {"ok": True}


@router.post("/halls", status_code=201)
def add_hall(data: HallIn, ctx=branch_access("design")):
    own(ctx, Floor, data.floor_id)
    row = Hall(**ctx.scope, **data.model_dump(), sort=len(layouts.halls_of(ctx.db, ctx.branch.id)))
    ctx.db.add(row)
    touch(ctx)
    ctx.db.commit()
    return {"id": row.id}


@router.put("/halls/{hall_id}")
def edit_hall(hall_id: Id, data: HallIn, ctx=branch_access("design")):
    row = own(ctx, Hall, hall_id)
    own(ctx, Floor, data.floor_id)
    for key, value in data.model_dump().items():
        setattr(row, key, value)
    touch(ctx)
    ctx.db.commit()
    return {"id": row.id}


@router.delete("/halls/{hall_id}")
def archive_hall(hall_id: Id, ctx=branch_access("design")):
    row = own(ctx, Hall, hall_id)
    used = future_load(ctx.db, ctx.branch.id).keys() | open_session_tables(ctx.db, ctx.branch.id)
    blocked = [t for t in ctx.db.scalars(select(DiningTable).where(
        DiningTable.hall_id == row.id, DiningTable.status == "live")) if t.id in used]
    if blocked:
        raise HTTPException(409, layouts.locked_message(blocked))
    row.archived = True
    layout = touch(ctx)
    layout.version += 1
    layout.objects = [o for o in layout.objects if o.hall_id != row.id]
    ctx.db.commit()
    return {"ok": True}


def touch(ctx):
    """Salon değişikliği de yayınlanmayı bekleyen bir taslak değişikliğidir."""
    layout = layouts.layout_of(ctx.db, ctx.branch.id, "draft", lock=True)
    layout.updated_at = layouts.now()
    return layout


@router.get("/tables")
def tables(ctx=branch_access("design", "floor", "service")):
    from ..services.booking import capacities, live_tables
    from ..models import Zone
    rows = live_tables(ctx.db, ctx.branch.id)
    total = capacities(rows)
    halls = {h.id: h.name for h in ctx.db.scalars(select(Hall).where(Hall.branch_id == ctx.branch.id))}
    zones = {z.id: z.name for z in ctx.db.scalars(select(Zone).where(Zone.branch_id == ctx.branch.id))}
    return [{"id": t.id, "number": t.number, "capacity": total.get(t.id, t.capacity), "own_capacity": t.capacity,
             "shape": t.shape, "accessible": t.accessible, "active": t.active, "hall_id": t.hall_id,
             "hall_name": halls[t.hall_id], "zone_name": zones.get(t.zone_id, ""),
             "merged_into_id": t.merged_into_id, "qr_code": t.qr_code} for t in rows]
