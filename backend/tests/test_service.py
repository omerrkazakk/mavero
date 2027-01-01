import uuid

from conftest import new_client, tomorrow


def menu(place, price="120.50"):
    url = f"/api/restaurants/{place.restaurant}"
    category = place.http.post(f"{url}/categories", json={"name": "Ana yemek"}).json()["id"]
    return place.http.post(f"{url}/items", json={"category_id": category, "name": "Mantı", "price": price}).json()["id"]


def qr(place, table_id):
    return next(t["qr_code"] for t in place.http.get(f"{place.url}/tables").json() if t["id"] == table_id)


def test_table_from_open_to_paid(ready):
    item, code = menu(ready), qr(ready, ready.one)
    guest = new_client()
    assert guest.post("/api/guest/join", json={"qr": code, "code": "0000"}).status_code == 409
    tab = ready.http.post(f"{ready.url}/tables/{ready.one}/open", json={"guests": 2}).json()
    assert ready.http.post(f"{ready.url}/tables/{ready.one}/open", json={"guests": 2}).status_code == 409
    wrong = f"{(int(tab['join_code']) + 1) % 10000:04d}"
    assert guest.post("/api/guest/join", json={"qr": code, "code": wrong}).status_code == 422
    assert guest.get("/api/guest/session").status_code == 401
    assert guest.post("/api/guest/join", json={"qr": code, "code": tab["join_code"]}).status_code == 200
    body = {"lines": [{"item_id": item, "quantity": 2}], "key": uuid.uuid4().hex}
    assert guest.post("/api/guest/orders", json=body).json()["total"] == "241.00"
    assert len(guest.post("/api/guest/orders", json=body).json()["orders"]) == 1  # çift tıklama tek sipariş
    guest.post("/api/guest/requests", json={"kind": "bill"})
    alerts = ready.http.get(f"{ready.url}/live").json()["alerts"]
    assert [(a["kind"], a["table_number"]) for a in alerts] == [("bill", "1")]

    order = ready.http.get(f"{ready.url}/orders", params={"open_only": True}).json()[0]
    step = f"{ready.url}/orders/{order['id']}/status"
    assert ready.http.post(step, json={"status": "served"}).status_code == 409
    url = f"{ready.url}/sessions/{tab['session_id']}"
    assert ready.http.post(f"{url}/payments", json={"method": "card", "amount": "500"}).status_code == 422
    assert ready.http.post(f"{url}/close").status_code == 409
    assert ready.http.post(f"{url}/payments", json={"method": "cash", "amount": "41"}).json()["due"] == "200.00"
    assert ready.http.post(f"{url}/payments", json={"method": "card", "amount": "200"}).json()["due"] == "0.00"
    assert ready.http.post(f"{url}/close").status_code == 409  # mutfakta sipariş var
    for status in ("preparing", "ready", "served"):
        assert ready.http.post(step, json={"status": status}).status_code == 200
    assert ready.http.post(f"{url}/close").status_code == 200
    assert guest.get("/api/guest/session").status_code == 401
    today = (tomorrow()).isoformat()
    report = ready.http.get(f"{ready.url}/reports", params={"start": "2026-12-20", "end": today}).json()
    assert (report["revenue"], report["methods"], report["closed_tabs"]) == ("241.00", {"cash": "41.00", "card": "200.00"}, 1)


def test_price_and_menu_come_from_own_restaurant(ready):
    from conftest import Place
    foreign = menu(Place("Komşu"))
    tab = ready.http.post(f"{ready.url}/tables/{ready.one}/open", json={"guests": 1}).json()["session_id"]
    assert ready.http.post(f"{ready.url}/sessions/{tab}/orders", json={
        "lines": [{"item_id": foreign, "quantity": 1}], "key": uuid.uuid4().hex}).status_code == 422
    assert ready.http.post(f"{ready.url}/sessions/{tab}/close").status_code == 200


def test_settings_change_public_portal(ready):
    url = f"/api/restaurants/{ready.restaurant}/settings"
    data = ready.http.get(url).json()
    data.pop("branches")
    data["name"], data["brand"]["accent"] = "Yeni Ad", "#225544"
    data["rules"]["online_enabled"] = False
    assert ready.http.put(url, json=data).status_code == 200
    shown = new_client().get(f"/api/public/r/{ready.slug}").json()
    assert (shown["name"], shown["brand"]["accent"], shown["branches"][0]["bookable"]) == ("Yeni Ad", "#225544", False)
    assert ready.http.put(url, json=data | {"timezone": "Mars/Base"}).status_code == 422
