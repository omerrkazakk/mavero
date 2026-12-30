from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import pytest
from app import store
from app.domain import Booking, Table, recommend

@pytest.fixture
def database(tmp_path, monkeypatch):
    monkeypatch.setattr(store, 'DB', str(tmp_path / 'test.sqlite3'))
    store.init()
    return store.DB

def make(table_id=4, guests=4):
    start = datetime(2027, 1, 1, 19, tzinfo=timezone.utc)
    with store.transaction() as db:
        return store.reserve(db, table_id, 'Test Misafir', '555', guests, start, start+timedelta(hours=2))

def test_persistence_and_capacity(database):
    r = make()
    with store.connect() as db:
        assert db.execute('SELECT customer FROM reservations WHERE id=?',(r['id'],)).fetchone()[0] == 'Test Misafir'
    with pytest.raises(ValueError, match='kapasitesini'):
        make(1, 4)

def test_conflict_and_cancellation(database):
    r=make()
    with pytest.raises(ValueError, match='uygun değil'):
        make()
    with store.transaction() as db:
        db.execute("UPDATE reservations SET status='cancelled' WHERE id=?",(r['id'],))
    assert make()['id'] != r['id']

def test_concurrent_same_table(database):
    def attempt(_):
        try:
            make()
            return True
        except ValueError:
            return False
    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(attempt,range(2))) == [False, True]

def test_recommendations_use_saved_bookings(database):
    r=make()
    with store.connect() as db:
        bookings=[Booking(row['table_id'],datetime.fromisoformat(row['start']),datetime.fromisoformat(row['end'])) for row in db.execute("SELECT * FROM reservations WHERE status='confirmed'")]
    s=datetime.fromisoformat(r['start']); e=datetime.fromisoformat(r['end'])
    assert recommend([Table(4,4,'İç salon')],bookings,s,e,4) == []
