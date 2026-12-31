"""Mavero local development API. No authentication; bind to loopback only."""
from datetime import datetime, timezone
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from . import store
from .domain import Booking, Table, recommend

@asynccontextmanager
async def lifespan(app):
    store.init()
    yield

app = FastAPI(title='Mavero yerel geliştirme API', version='0.2.0', lifespan=lifespan, description='Kimlik doğrulamasız yerel demo. Üretimde kullanmayın.')
app.add_middleware(CORSMiddleware, allow_origins=['http://127.0.0.1:5173','http://localhost:5173'], allow_methods=['GET','POST','PUT','DELETE'], allow_headers=['Content-Type'])

class ReservationInput(BaseModel):
    table_id: int
    customer: str = Field(min_length=1, max_length=100)
    phone: str = Field(min_length=1, max_length=40)
    guests: int = Field(ge=1, le=20)
    start: datetime
    end: datetime

class SuggestionRequest(BaseModel):
    start: datetime
    end: datetime
    guests: int = Field(ge=1, le=20)
    area: str | None = Field(default=None, max_length=100)
    accessible: bool = False

class WaitInput(BaseModel):
    customer: str = Field(min_length=1, max_length=100)
    phone: str = Field(min_length=1, max_length=40)
    guests: int = Field(ge=1, le=20)

@app.get('/health')
def health(): return {'status':'ok','mode':'local-sqlite-demo'}

@app.get('/api/tables')
def tables():
    with store.connect() as db: return [dict(row) for row in db.execute('SELECT * FROM tables ORDER BY id')]

@app.get('/api/reservations')
def reservations():
    with store.connect() as db: return [dict(row) for row in db.execute('SELECT * FROM reservations ORDER BY start')]

@app.post('/api/reservations', status_code=201)
def create(data: ReservationInput):
    try:
        with store.transaction() as db: return store.reserve(db, **data.model_dump())
    except ValueError as e: raise HTTPException(409, str(e)) from e

@app.put('/api/reservations/{rid}')
def update(rid: int, data: ReservationInput):
    try:
        with store.transaction() as db: return store.reserve(db, **data.model_dump(), reservation_id=rid)
    except ValueError as e: raise HTTPException(409, str(e)) from e

@app.delete('/api/reservations/{rid}')
def cancel(rid: int):
    with store.transaction() as db:
        cur = db.execute("UPDATE reservations SET status='cancelled' WHERE id=? AND status='confirmed'", (rid,))
        if not cur.rowcount: raise HTTPException(404,'Aktif rezervasyon bulunamadı')
        db.execute('INSERT INTO reservation_events(reservation_id,event,at) VALUES (?,?,?)',(rid,'cancelled',store.stamp(datetime.now(timezone.utc))))
    return {'ok':True}

@app.post('/api/recommendations')
def suggestions(data: SuggestionRequest):
    with store.connect() as db:
        tables = [Table(r['id'],r['capacity'],r['area'],bool(r['accessible'])) for r in db.execute('SELECT * FROM tables')]
        bookings = [Booking(r['table_id'],datetime.fromisoformat(r['start']),datetime.fromisoformat(r['end'])) for r in db.execute("SELECT * FROM reservations WHERE status='confirmed'")]
    try: return recommend(tables,bookings,data.start,data.end,data.guests,data.area,data.accessible)
    except ValueError as e: raise HTTPException(422,str(e)) from e

@app.get('/api/waitlist')
def waitlist():
    with store.connect() as db: return [dict(r) for r in db.execute('SELECT * FROM waitlist ORDER BY id')]

@app.post('/api/waitlist',status_code=201)
def add_wait(data: WaitInput):
    with store.transaction() as db:
        cur=db.execute('INSERT INTO waitlist(customer,phone,guests,created_at) VALUES (?,?,?,?)',(data.customer.strip(),data.phone.strip(),data.guests,store.stamp(datetime.now(timezone.utc))))
        return dict(db.execute('SELECT * FROM waitlist WHERE id=?',(cur.lastrowid,)).fetchone())

@app.get('/api/public/schedule')
def public_schedule():
    """Anonymous occupancy intervals for the legacy venue tour."""
    with store.connect() as db:
        rows = db.execute(
            "SELECT table_id, start, end, status FROM reservations "
            "WHERE status = 'confirmed' AND end > ? ORDER BY start",
            (store.stamp(datetime.now(timezone.utc)),),
        )
        return [dict(row) for row in rows]

@app.post('/api/public/reservations', status_code=201)
def guest_reservation(data: ReservationInput):
    if data.start.utcoffset() is None or data.end.utcoffset() is None:
        raise HTTPException(422, 'Saat dilimi gereklidir')
    if data.start <= datetime.now(timezone.utc):
        raise HTTPException(422, 'İleri bir tarih ve saat seçin')
    row = create(data)
    return {key: row[key] for key in ('id', 'table_id', 'guests', 'start', 'end', 'status')}
