from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

import pytest
from conftest import new_client, tomorrow
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from app.db import SessionLocal, engine


def public(place, path):
    return f"/api/public/r/{place.slug}/{place.branch}/{path}"


def guest_booking(table_id, clock="19:00", guests=2):
    return {"table_id": table_id, "date": tomorrow().isoformat(), "time": clock, "guests": guests,
            "name": "Misafir Deneme", "phone": "05551112233"}


def test_guest_booking_reaches_panel_and_cancel_frees_table(ready):
    guest = new_client()
    slot = {"date": tomorrow().isoformat(), "time": "19:00", "guests": 2}
    assert {r["table_id"] for r in guest.post(public(ready, "availability"), json=slot).json()} == {ready.one, ready.two}
    made = guest.post(public(ready, "reservations"), json=guest_booking(ready.one))
    assert made.status_code == 201
    assert "phone" not in made.json() or made.json()["phone"] != "05551112233"
    listed = ready.http.get(f"{ready.url}/reservations", params={"day": tomorrow().isoformat()}).json()
    assert [(r["name"], r["source"]) for r in listed] == [("Misafir Deneme", "online")]
    assert guest.post(public(ready, "reservations"), json=guest_booking(ready.one, "20:30")).status_code == 409
    assert guest.post(public(ready, "reservations"), json=guest_booking(ready.one, "21:00")).status_code == 409  # 15 dk hazırlık
    assert {r["table_id"] for r in guest.post(public(ready, "availability"), json=slot).json()} == {ready.two}
    token = made.json()["token"]
    seen = guest.get(f"/api/public/reservations/{token}").json()
    assert seen["can_cancel"] and seen["table_id"] == ready.one and seen["branch_id"] == ready.branch
    assert "email" not in seen and "note" not in seen
    assert guest.post(f"/api/public/reservations/{token}/cancel").status_code == 200
    assert len(guest.post(public(ready, "availability"), json=slot).json()) == 2
    assert guest.post(public(ready, "reservations"), json=guest_booking(ready.one)).status_code == 201


def test_public_rules(ready):
    guest = new_client()
    for change in ({"time": "03:00"}, {"guests": 11}, {"date": (tomorrow() - timedelta(days=3)).isoformat()},
                   {"date": (tomorrow() + timedelta(days=90)).isoformat()}):
        assert guest.post(public(ready, "reservations"), json=guest_booking(ready.one) | change).status_code == 422, change
    assert guest.post(public(ready, "reservations"), json=guest_booking(ready.two, guests=3)).status_code == 409


def test_simultaneous_bookings_have_one_winner(ready):
    with ThreadPoolExecutor(6) as pool:
        codes = list(pool.map(lambda _: new_client().post(public(ready, "reservations"),
                                                          json=guest_booking(ready.one)).status_code, range(6)))
    assert sorted(codes) == [201] + [409] * 5


@pytest.mark.skipif(engine.dialect.name != "postgresql", reason="Exclusion kısıtı PostgreSQL'e özgü")
def test_database_itself_rejects_overlap(ready):
    row = ready.book(ready.one).json()
    with SessionLocal() as db, pytest.raises(IntegrityError, match="ex_reservation_overlap"):
        db.execute(text("""INSERT INTO reservations (id, business_id, branch_id, table_id, customer_id, guest_name, guests,
            starts_at, ends_at, busy_until, status, source, note, manage_hash, created_at)
            SELECT gen_random_uuid(), business_id, branch_id, table_id, customer_id, guest_name, guests, starts_at, ends_at,
            busy_until, status, source, note, left('x' || manage_hash, 64), created_at FROM reservations WHERE id = :id"""),
            {"id": row["id"]})


def test_staff_edit_and_waitlist(ready):
    row = ready.book(ready.one).json()
    moved = ready.http.put(f"{ready.url}/reservations/{row['id']}", json={
        "table_id": ready.two, "date": tomorrow().isoformat(), "time": "20:00", "guests": 2, "duration": 90,
        "name": "Ada Deneme", "phone": "0555 111 22 33"})
    assert moved.status_code == 200 and moved.json()["table_id"] == ready.two
    assert ready.http.get(f"{ready.url}/reservations/{row['id']}/events").json()[1]["event"] == "updated"
    ready.http.post(f"{ready.url}/waitlist", json={"name": "Bekleyen Grup", "phone": "05550001122", "guests": 3})
    entry = ready.http.get(f"{ready.url}/waitlist").json()[0]
    assert [s["table_id"] for s in entry["suggestions"]] == [ready.one]
    assert ready.http.post(f"{ready.url}/waitlist/{entry['id']}/seat", json={"table_id": ready.one}).status_code == 200
    live = ready.http.get(f"{ready.url}/live").json()
    assert live["kpis"] == {"reservations": 0, "occupancy": 50, "free": 1, "tables": 2, "waiting": 0}
    assert datetime.fromisoformat(live["now"]) <= datetime.now(timezone.utc)
