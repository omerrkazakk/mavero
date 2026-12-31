from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app import store
from app.main import app


def test_public_booking_rechecks_slot_and_limits_guest_data(monkeypatch, tmp_path):
    monkeypatch.setattr(store, "DB", str(tmp_path / "guest.sqlite3"))
    with TestClient(app) as client:
        start = datetime.now(timezone.utc) + timedelta(days=1)
        slot = {"guests": 2, "start": start.isoformat(), "end": (start + timedelta(hours=2)).isoformat()}
        table = client.post("/api/recommendations", json=slot).json()[0]["table_id"]
        payload = dict(slot, table_id=table, customer="Demo", phone="000")
        response = client.post("/api/public/reservations", json=payload)
        assert response.status_code == 201
        assert set(response.json()) == {"id", "table_id", "guests", "start", "end", "status"}
        assert client.post("/api/public/reservations", json=payload).status_code == 409
        schedule = client.get("/api/public/schedule").json()
        assert len(schedule) == 1
        assert set(schedule[0]) == {"table_id", "start", "end", "status"}
        payload["start"] = (start - timedelta(days=2)).isoformat()
        assert client.post("/api/public/reservations", json=payload).status_code == 422

