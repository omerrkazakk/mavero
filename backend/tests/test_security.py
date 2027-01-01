import uuid

from conftest import PASSWORD, Place, new_client, table


def test_other_business_sees_nothing(ready):
    other = Place("Komşu Lokanta")
    booking = ready.book(ready.one).json()
    for path in ("live", "layout", "layout/draft", "tables", "reservations", "waitlist", "floors", "menu", "sessions",
                 "orders", "customers", "reports?start=2027-01-01&end=2027-01-02"):
        assert other.http.get(f"{ready.url}/{path}").status_code == 404, path
    assert other.http.post(f"{other.url}/reservations/{booking['id']}/cancel").status_code == 404
    assert other.book(ready.one).status_code == 409
    for path in (f"restaurants/{ready.restaurant}/settings", f"restaurants/{ready.restaurant}/menu",
                 f"businesses/{ready.business}/staff"):
        assert other.http.get(f"/api/{path}").status_code == 404, path
    assert other.http.get(f"{other.url}/reservations").json() == []
    assert other.http.get(f"{other.url}/customers").json() == []


def test_authentication_and_csrf(ready):
    stranger = new_client()
    assert stranger.get(f"{ready.url}/live").status_code == 401
    assert stranger.post("/api/auth/login", json={"email": ready.email, "password": "yanlis-parola"}).status_code == 401
    assert stranger.post("/api/auth/login", json={"email": ready.email, "password": PASSWORD}).status_code == 200
    assert ready.http.post("/api/auth/logout", headers={"X-Mavero": ""}).status_code == 403
    token = ready.http.cookies["mavero_session"]
    ready.http.post("/api/auth/logout")
    stolen = new_client()
    stolen.cookies.set("mavero_session", token)
    assert stolen.get("/api/auth/me").status_code == 401


def test_login_is_rate_limited(ready):
    http = new_client()
    codes = [http.post("/api/auth/login", json={"email": ready.email, "password": "x"}).status_code for _ in range(10)]
    assert codes == [401] * 8 + [429] * 2


def hire(place, role, branch=None):
    email = f"{uuid.uuid4().hex}@example.com"
    made = place.http.post(f"/api/businesses/{place.business}/staff", json={
        "name": "Ekip Üyesi", "email": email, "password": PASSWORD, "role": role, "branch_id": branch})
    assert made.status_code == 201, made.text
    http = new_client()
    assert http.post("/api/auth/login", json={"email": email, "password": PASSWORD}).status_code == 200
    return http


def test_roles(ready):
    allowed = {
        "waiter": {"live": 200, "sessions": 200, "reservations": 200, "customers": 403, "layout/draft": 403},
        "kitchen": {"orders": 200, "live": 403, "sessions": 403, "customers": 403},
        "cashier": {"sessions": 200, "orders": 200, "customers": 403, "waitlist": 403},
        "host": {"reservations": 200, "waitlist": 200, "customers": 200, "sessions": 403, "layout/draft": 403},
    }
    for role, paths in allowed.items():
        http = hire(ready, role)
        for path, code in paths.items():
            assert http.get(f"{ready.url}/{path}").status_code == code, (role, path)
        assert http.get(f"/api/businesses/{ready.business}/staff").status_code == 403
    manager = hire(ready, "manager")
    assert manager.post(f"/api/businesses/{ready.business}/staff", json={
        "name": "Yeni Sahip", "email": "x@example.com", "password": PASSWORD, "role": "owner"}).status_code == 403


def test_branch_limited_manager(ready):
    second = ready.http.post(f"/api/restaurants/{ready.restaurant}/branches", json={"name": "İkinci şube"}).json()["branch_id"]
    manager = hire(ready, "manager", second)
    assert manager.get(f"/api/branches/{second}/live").status_code == 200
    assert manager.get(f"{ready.url}/live").status_code == 404
    assert manager.post(f"/api/businesses/{ready.business}/staff", json={
        "name": "Diğer Şube", "email": "y@example.com", "password": PASSWORD, "role": "waiter",
        "branch_id": ready.branch}).status_code == 403


def test_upload_accepts_only_real_images(ready):
    url = f"/api/restaurants/{ready.restaurant}/media"
    assert ready.http.post(url, content=b"<svg onload=alert(1)>").status_code == 422
    made = ready.http.post(url, content=b"\x89PNG\r\n\x1a\n" + b"0" * 20)
    assert made.status_code == 201
    assert new_client().get(made.json()["url"]).headers["content-type"] == "image/png"


def test_sample_is_repeatable_and_separate(place):
    first = place.http.post("/api/businesses/sample").json()
    assert place.http.post("/api/businesses/sample").json() == first
    url = f"/api/branches/{first['branch_id']}"
    assert len(place.http.get(f"{url}/tables").json()) == 17
    assert place.http.get(f"{place.url}/tables").json() == []
    assert float(place.http.get(f"{url}/reports", params={"start": "2026-01-01", "end": "2026-12-31"}).json()["revenue"]) >= 0
    assert table("x", "1")["props"]["capacity"] == 4
