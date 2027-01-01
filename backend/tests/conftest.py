"""Testler ayrı bir veritabanında çalışır: varsayılan olarak .env sunucusundaki mavero_test,
MAVERO_TEST_SQLITE=1 ile geçici SQLite dosyası. Uygulama verisine dokunulmaz."""
import os
import subprocess
import sys
import tempfile
import uuid
from pathlib import Path

from sqlalchemy.engine import make_url

from app import config

BACKEND = Path(__file__).resolve().parents[1]
if os.environ.get("MAVERO_TEST_SQLITE") or not config.DATABASE_URL.startswith("postgresql"):
    target = f"sqlite:///{Path(tempfile.mkdtemp(prefix='mavero-')).as_posix()}/test.sqlite3"
else:
    target = make_url(config.DATABASE_URL).set(database="mavero_test").render_as_string(hide_password=False)
os.environ["DATABASE_URL"] = config.DATABASE_URL = target
for module in (["scripts.prepare_db"], ["alembic", "upgrade", "head"]):
    subprocess.run([sys.executable, "-m", *module], cwd=BACKEND, env=os.environ, check=True, capture_output=True)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402
from app.security import limiter  # noqa: E402

PASSWORD = uuid.uuid4().hex


def new_client() -> TestClient:
    return TestClient(app, headers={"X-Mavero": "1"})


class Place:
    """Kayıtlı bir sahip ve boş bir işletme."""

    def __init__(self, name="Test Lokantası"):
        self.http = new_client()
        self.email = f"{uuid.uuid4().hex}@example.com"
        assert self.http.post("/api/auth/register", json={"name": "Test Sahibi", "email": self.email,
                                                          "password": PASSWORD}).status_code == 201
        made = self.http.post("/api/businesses", json={"business_name": name, "restaurant_name": name}).json()
        self.business, self.branch = made["business_id"], made["branch_id"]
        place = self.http.get("/api/auth/me").json()["places"][0]
        self.restaurant, self.slug = place["restaurant_id"], place["slug"]
        self.url = f"/api/branches/{self.branch}"

    def hall(self, name="Salon", **extra):
        floor = self.http.get(f"{self.url}/floors").json()[0]["id"]
        made = self.http.post(f"{self.url}/halls", json={"floor_id": floor, "name": name, "width": 10, "depth": 8} | extra)
        assert made.status_code == 201, made.text
        return made.json()["id"]

    def draft(self):
        return self.http.get(f"{self.url}/layout/draft").json()

    def save(self, objects, revision=None):
        return self.http.put(f"{self.url}/layout/draft", json={
            "revision": revision or self.draft()["revision"], "objects": objects})

    def publish(self):
        return self.http.post(f"{self.url}/layout/publish", json={"revision": self.draft()["revision"]})

    def book(self, table_id, clock="19:00", guests=2, day=None, **extra):
        return self.http.post(f"{self.url}/reservations", json={
            "table_id": table_id, "date": (day or tomorrow()).isoformat(), "time": clock, "guests": guests,
            "duration": 120, "name": "Ada Deneme", "phone": "0555 111 22 33"} | extra)


def tomorrow():
    from datetime import datetime, timedelta
    from zoneinfo import ZoneInfo
    return (datetime.now(ZoneInfo("Europe/Istanbul")) + timedelta(days=1)).date()


def table(hall, number, capacity=4, x=0.0, z=0.0, **props):
    return {"hall_id": hall, "table_id": str(uuid.uuid4()), "kind": "table", "x": x, "z": z, "width": 1.1, "depth": 1.1,
            "height": 0.76, "props": {"number": number, "capacity": capacity} | props}


@pytest.fixture(autouse=True)
def fresh_limits():
    limiter.hits.clear()


@pytest.fixture
def place():
    return Place()


@pytest.fixture
def ready():
    """Yayınlanmış iki masalı restoran."""
    p = Place()
    hall = p.hall()
    p.tables = [table(hall, "1", 4, -2), table(hall, "2", 2, 2)]
    assert p.save(p.tables).status_code == 200
    assert p.publish().status_code == 200
    p.one, p.two = (t["table_id"] for t in p.tables)
    return p
