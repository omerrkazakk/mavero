"""python -m app.cli sample --email ...         örnek işletmeyi hesaba ekler (tekrar çalıştırılabilir)
python -m app.cli import-legacy --email ...  eski mavero-dev.sqlite3 rezervasyonlarını örnek işletmeye aktarır"""
import argparse
import sqlite3
from datetime import datetime, timedelta

from sqlalchemy import select

from .config import ROOT
from .db import SessionLocal
from .models import DiningTable, Reservation, User
from .services.booking import find_customer
from .services.sample import load_sample


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["sample", "import-legacy"])
    parser.add_argument("--email", required=True)
    args = parser.parse_args()
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == args.email.lower()))
        if not user:
            raise SystemExit("Hesap bulunamadı. Önce /kayit sayfasından hesap açın.")
        branch = load_sample(db, user)
        db.commit()
        print(f"Örnek işletme: /r/{branch.restaurant.slug}")
        if args.command == "sample":
            return
        # Kaynak salt okunur açılır; aktarılan kayıt tekrar aktarılmaz.
        source = sqlite3.connect(f"file:{(ROOT / 'backend' / 'mavero-dev.sqlite3').as_posix()}?mode=ro", uri=True)
        source.row_factory = sqlite3.Row
        tables = {t.number: t for t in db.scalars(select(DiningTable).where(DiningTable.branch_id == branch.id))}
        added = 0
        for old in source.execute("SELECT * FROM reservations ORDER BY id"):
            key = f"legacy-{branch.id}-{old['id']}"[:64]
            if db.scalar(select(Reservation.id).where(Reservation.manage_hash == key)):
                continue
            start, end = datetime.fromisoformat(old["start"]), datetime.fromisoformat(old["end"])
            phone = old["phone"] if sum(c.isdigit() for c in old["phone"]) >= 7 else f"0000000{old['id']:03d}"
            customer = find_customer(db, branch.restaurant, old["customer"], phone)
            db.flush()
            db.add(Reservation(business_id=branch.business_id, branch_id=branch.id,
                               table_id=tables[f"{old['table_id']:02d}"].id, customer_id=customer.id,
                               guest_name=old["customer"], guests=old["guests"], starts_at=start, ends_at=end,
                               busy_until=end + timedelta(minutes=15), status=old["status"], manage_hash=key))
            db.flush()
            added += 1
        db.commit()
        print(f"{added} eski rezervasyon aktarıldı. Kaynak dosya değiştirilmedi.")


if __name__ == "__main__":
    main()
