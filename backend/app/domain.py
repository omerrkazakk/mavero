from dataclasses import dataclass
from datetime import datetime, timedelta

@dataclass(frozen=True)
class Table:
    id: str
    capacity: int
    area: str
    accessible: bool = False

@dataclass(frozen=True)
class Booking:
    table_id: str
    start: datetime
    end: datetime

def recommend(tables: list[Table], bookings: list[Booking], start: datetime, end: datetime, guests: int, area: str | None = None, accessible: bool = False, buffer_minutes: int = 15) -> list[dict]:
    if start.utcoffset() is None or end.utcoffset() is None:
        raise ValueError('Saat dilimi zorunludur')
    if end <= start or guests < 1 or buffer_minutes < 0:
        raise ValueError('Geçersiz rezervasyon aralığı veya kişi sayısı')
    buffer = timedelta(minutes=buffer_minutes)
    results = []
    for table in tables:
        if table.capacity < guests or (accessible and not table.accessible):
            continue
        if any(b.table_id == table.id and start < b.end + buffer and end + buffer > b.start for b in bookings):
            continue
        extra = table.capacity - guests
        preferred = bool(area and area.casefold() == table.area.casefold())
        score = 100 - extra * 10 + (20 if preferred else 0)
        reason = f'{table.capacity} kişilik kapasite' + (' talebinizle tam uyumlu' if extra == 0 else f'; {extra} boş yer kalıyor')
        if preferred:
            reason += f', {table.area} tercihinizle eşleşiyor'
        results.append({'table_id': table.id, 'score': score, 'reason': reason + ' ve seçilen aralıkta uygun.'})
    return sorted(results, key=lambda x: (-x['score'], x['table_id']))
