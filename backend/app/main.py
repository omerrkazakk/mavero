from datetime import datetime
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from .domain import Booking, Table, recommend

app = FastAPI(title='Mavero geli?tirme API', version='0.1.0', description='Yaln?zca ?rnek veriler; ?retimde kullanmay?n.')
TABLES = [Table(i, 2 if i <= 4 else 4 if i <= 10 else 6, 'Pencere' if i <= 4 else '?? salon' if i <= 10 else 'Teras', i in (1, 5, 11)) for i in range(1, 13)]
BOOKINGS: list[Booking] = []

class SuggestionRequest(BaseModel):
    start: datetime
    end: datetime
    guests: int = Field(ge=1, le=20)
    area: str | None = Field(default=None, max_length=100)
    accessible: bool = False

@app.get('/health')
def health():
    return {'status': 'ok', 'mode': 'demo'}

@app.get('/api/demo/tables')
def tables():
    return {'demo': True, 'tables': TABLES}

@app.post('/api/demo/recommendations')
def suggestions(request: SuggestionRequest):
    try:
        return {'demo': True, 'recommendations': recommend(TABLES, BOOKINGS, request.start, request.end, request.guests, request.area, request.accessible)}
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
