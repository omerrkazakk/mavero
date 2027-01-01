"""Ortam ayarları. Parolalar yalnızca ortam değişkeninden veya .env dosyasından okunur."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def _read_env_file() -> dict[str, str]:
    path = ROOT / ".env"
    if not path.exists():
        return {}
    pairs = (line.split("=", 1) for line in path.read_text("utf-8-sig").splitlines()
             if "=" in line and not line.lstrip().startswith("#"))
    return {key.strip(): value.strip() for key, value in pairs}


_file = _read_env_file()


def setting(name: str, default: str = "") -> str:
    return os.environ.get(name) or _file.get(name) or default


DATABASE_URL = setting("DATABASE_URL", f"sqlite:///{(ROOT / 'backend' / 'mavero.sqlite3').as_posix()}")
ENV = setting("MAVERO_ENV", "development")
PRODUCTION = ENV == "production"
INSTANCE = setting("MAVERO_INSTANCE", "")
VERSION = "1.0.0"
