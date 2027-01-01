"""Local-only SQLite development store; PostgreSQL and auth are not implemented."""
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path

DB = os.environ.get('MAVERO_DB', str(Path(__file__).resolve().parents[1] / 'mavero-dev.sqlite3'))

def connect():
    db = sqlite3.connect(DB, timeout=10)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA foreign_keys=ON')
    return db

@contextmanager
def transaction():
    db = connect()
    try:
        db.execute('BEGIN IMMEDIATE')
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()

def init():
    with transaction() as db:
        db.executescript('''
        CREATE TABLE IF NOT EXISTS tables (id INTEGER PRIMARY KEY, capacity INTEGER NOT NULL, area TEXT NOT NULL, accessible INTEGER NOT NULL DEFAULT 0, x REAL NOT NULL, z REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS reservations (id INTEGER PRIMARY KEY, table_id INTEGER NOT NULL REFERENCES tables(id), customer TEXT NOT NULL, phone TEXT NOT NULL, guests INTEGER NOT NULL CHECK(guests > 0), start TEXT NOT NULL, end TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'confirmed' CHECK(status IN ('confirmed','cancelled')), created_at TEXT NOT NULL);
        CREATE INDEX IF NOT EXISTS ix_reservation_table_time ON reservations(table_id,start,end,status);
        CREATE TABLE IF NOT EXISTS reservation_events (id INTEGER PRIMARY KEY, reservation_id INTEGER NOT NULL REFERENCES reservations(id), event TEXT NOT NULL, at TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS waitlist (id INTEGER PRIMARY KEY, customer TEXT NOT NULL, phone TEXT NOT NULL, guests INTEGER NOT NULL CHECK(guests>0), created_at TEXT NOT NULL);
        ''')
        if not db.execute('SELECT 1 FROM tables LIMIT 1').fetchone():
            areas = ['Pencere', 'İç salon', 'Teras', 'VIP']
            for i in range(1, 13):
                db.execute('INSERT INTO tables VALUES (?,?,?,?,?,?)', (i, 2 if i <= 3 else 4 if i <= 9 else 6, areas[(i-1)//3], int(i in (1,4,7,10)), ((i-1)%4)*2.4-3.6, ((i-1)//4)*2.5-2.5))

def stamp(value):
    if value.tzinfo is None or value.utcoffset() is None:
        raise ValueError('Saat dilimi gereklidir')
    return value.astimezone(timezone.utc).isoformat(timespec='seconds')

def reserve(db, table_id, customer, phone, guests, start, end, reservation_id=None):
    s, e = stamp(start), stamp(end)
    if end <= start or not customer.strip() or not phone.strip() or guests < 1:
        raise ValueError('Rezervasyon bilgileri geçersiz')
    table = db.execute('SELECT * FROM tables WHERE id=?', (table_id,)).fetchone()
    if table is None:
        raise ValueError('Masa bulunamadı')
    if guests > table['capacity']:
        raise ValueError('Kişi sayısı masa kapasitesini aşıyor')
    before = stamp(start - timedelta(minutes=15)); after = stamp(end + timedelta(minutes=15))
    conflict = db.execute("SELECT 1 FROM reservations WHERE table_id=? AND status='confirmed' AND start<? AND end>? AND id<>? LIMIT 1", (table_id, after, before, reservation_id or -1)).fetchone()
    if conflict:
        raise ValueError('Masa seçilen zaman aralığında uygun değil')
    now = stamp(datetime.now(timezone.utc))
    if reservation_id:
        existing = db.execute("SELECT id FROM reservations WHERE id=? AND status='confirmed'", (reservation_id,)).fetchone()
        if not existing:
            raise ValueError('Aktif rezervasyon bulunamadı')
        db.execute('UPDATE reservations SET table_id=?,customer=?,phone=?,guests=?,start=?,end=? WHERE id=?', (table_id,customer.strip(),phone.strip(),guests,s,e,reservation_id))
        rid = reservation_id; event = 'updated'
    else:
        cur = db.execute('INSERT INTO reservations(table_id,customer,phone,guests,start,end,created_at) VALUES (?,?,?,?,?,?,?)', (table_id,customer.strip(),phone.strip(),guests,s,e,now))
        rid = cur.lastrowid; event = 'created'
    db.execute('INSERT INTO reservation_events(reservation_id,event,at) VALUES (?,?,?)', (rid,event,now))
    return dict(db.execute('SELECT * FROM reservations WHERE id=?',(rid,)).fetchone())
