"""Bağlantıyı doğrular; sunucuda yoksa veritabanını oluşturur. Var olan veritabanına dokunmaz."""
import sys
import time

from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import OperationalError

from app.config import DATABASE_URL

url = make_url(DATABASE_URL)
if url.get_backend_name() == "postgresql":
    last = None
    for _ in range(20):
        try:
            with create_engine(url).connect() as db:
                db.execute(text("SELECT 1"))
            sys.exit(0)
        except OperationalError as error:
            last = error
            if "does not exist" in str(error) or getattr(error.orig, "sqlstate", "") == "3D000":
                admin = create_engine(url.set(database="postgres"), isolation_level="AUTOCOMMIT")
                with admin.connect() as db:
                    name = url.database.replace('"', "")
                    db.execute(text(f'CREATE DATABASE "{name}"'))
                continue
            if "password" in str(error):
                break
            time.sleep(0.5)
    print(str(last.orig) if last else "Veritabanına bağlanılamadı", file=sys.stderr)
    sys.exit(1)
