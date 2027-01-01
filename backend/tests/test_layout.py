import uuid

from conftest import Place, table


def test_layout_survives_and_drives_booking_ids(place):
    a, b = place.hall("Salon"), place.hall("Teras", kind="terrace", surface="stone")
    zone = {"hall_id": a, "kind": "zone", "x": 0, "z": 0, "width": 9, "depth": 7, "height": 0.01,
            "props": {"zone_id": str(uuid.uuid4()), "name": "Pencere"}}
    rows = [zone, table(a, "1", 2), table(b, "T1", 6, 1.5, -2, shape="rect", accessible=True)]
    rows[2]["rotation"] = 45
    assert place.save(rows).status_code == 200
    assert place.http.get(f"{place.url}/layout").json()["objects"] == []  # taslak yayına sızmaz
    assert place.book(rows[1]["table_id"]).status_code == 409
    assert place.publish().status_code == 200
    shown = place.http.get(f"/api/public/r/{place.slug}/{place.branch}/layout").json()
    moved = next(o for o in shown["objects"] if o["table_id"] == rows[2]["table_id"])
    assert (moved["x"], moved["z"], moved["rotation"], moved["hall_id"]) == (1.5, -2, 45, b)
    live = {t["id"]: t for t in place.http.get(f"{place.url}/tables").json()}
    assert set(live) == {rows[1]["table_id"], rows[2]["table_id"]}
    assert live[rows[1]["table_id"]]["zone_name"] == "Pencere"
    assert live[rows[2]["table_id"]]["accessible"]


def test_booked_table_cannot_be_removed_shrunk_or_closed(ready):
    booking = ready.book(ready.one, guests=4).json()
    assert ready.save([ready.tables[1]]).status_code == 409
    for change in ({"capacity": 3}, {"active": False}, {"merged_into": ready.two}):
        edited = ready.tables[0] | {"props": ready.tables[0]["props"] | change}
        assert ready.save([edited, ready.tables[1]]).status_code == 200
        assert ready.publish().status_code == 409, change
    assert ready.http.post(f"{ready.url}/reservations/{booking['id']}/cancel").status_code == 200
    assert ready.save([ready.tables[1]]).status_code == 200
    assert ready.publish().status_code == 200
    assert ready.book(ready.one).status_code == 409
    # geri alma: planda yeniden kullanılan masa aynı kimlikle döner
    assert ready.save(ready.tables).status_code == 200
    assert ready.publish().status_code == 200
    assert ready.book(ready.one).status_code == 201


def test_merge_adds_capacity_and_split_restores(ready):
    assert ready.book(ready.one, guests=6).status_code == 409
    joined = ready.tables[1] | {"props": ready.tables[1]["props"] | {"merged_into": ready.one}}
    assert ready.save([ready.tables[0], joined]).status_code == 200
    assert ready.publish().status_code == 200
    booked = ready.book(ready.one, guests=6)
    assert booked.status_code == 201
    assert ready.book(ready.two, "13:00").status_code == 409
    assert ready.save(ready.tables).status_code == 200
    assert ready.publish().status_code == 409  # ayırma, 6 kişilik rezervasyonu sığdırmaz


def test_stale_revision_and_bad_plans(ready):
    old = ready.draft()["revision"]
    assert ready.save(ready.tables, old).status_code == 200
    assert ready.save(ready.tables, old).status_code == 409
    twin = ready.tables[1] | {"props": ready.tables[1]["props"] | {"number": "1"}}
    assert ready.save([ready.tables[0], twin]).status_code == 200
    assert ready.publish().status_code == 422
    assert ready.save([ready.tables[0] | {"x": 30}]).status_code == 200
    assert ready.publish().status_code == 422


def test_foreign_ids_are_rejected(ready):
    other = Place("Başka Lokanta")
    hall = other.hall()
    assert other.save([ready.tables[0]]).status_code == 422
    stolen = ready.tables[0] | {"hall_id": hall}
    assert other.save([stolen]).status_code == 422
    assert other.http.put(f"{other.url}/halls/{ready.tables[0]['hall_id']}", json={
        "floor_id": str(uuid.uuid4()), "name": "Ele geçirildi", "width": 5, "depth": 5}).status_code == 404
