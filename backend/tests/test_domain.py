from datetime import datetime, timedelta, timezone
import pytest
from app.domain import Booking, Table, recommend

START = datetime(2026, 1, 1, 17, tzinfo=timezone.utc)
END = START + timedelta(hours=2)
TABLES = [Table(1, 4, 'Pencere', True), Table(2, 6, 'Teras'), Table(3, 2, 'Pencere')]

def test_ranking_and_capacity():
    result = recommend(TABLES, [], START, END, 4, 'Pencere')
    assert [r['table_id'] for r in result] == [1, 2]
    assert 'tam uyumlu' in result[0]['reason']

def test_conflicts_include_cleaning_buffer():
    booking = Booking(1, END + timedelta(minutes=10), END + timedelta(hours=1))
    assert [r['table_id'] for r in recommend(TABLES, [booking], START, END, 4)] == [2]
    booking = Booking(1, END + timedelta(minutes=15), END + timedelta(hours=1))
    assert [r['table_id'] for r in recommend(TABLES, [booking], START, END, 4)] == [1, 2]

def test_accessibility_filter():
    assert [r['table_id'] for r in recommend(TABLES, [], START, END, 4, accessible=True)] == [1]

def test_rejects_naive_and_invalid_dates():
    with pytest.raises(ValueError):
        recommend(TABLES, [], START.replace(tzinfo=None), END, 4)
    with pytest.raises(ValueError):
        recommend(TABLES, [], END, START, 4)
