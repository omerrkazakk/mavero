"""Mavero API. Modüler monolit: routers HTTP katmanı, services iş kuralları, models veri."""
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .config import PRODUCTION, VERSION
from .routers import auth, layout, operations, public, reservations, workspace

app = FastAPI(title="Mavero API", version=VERSION, docs_url=None if PRODUCTION else "/docs", redoc_url=None,
              openapi_url=None if PRODUCTION else "/openapi.json")


@app.middleware("http")
async def guard(request: Request, call_next):
    """CSRF: özel başlık, başka siteden gelen istekte CORS ön denetimine takılır; CORS açık değildir."""
    if request.method not in ("GET", "HEAD", "OPTIONS") and request.headers.get("x-mavero") != "1":
        return JSONResponse({"detail": "Geçersiz istek"}, 403)
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Cache-Control", "no-store")
    return response


@app.exception_handler(RequestValidationError)
async def invalid(_: Request, error: RequestValidationError):
    first = error.errors()[0]
    field = ".".join(str(p) for p in first["loc"] if p not in ("body", "query", "path"))
    message = first["msg"].removeprefix("Value error, ")
    # Gönderilen değerler yanıtta yinelenmez; parola gibi alanlar günlüklere sızmaz.
    return JSONResponse({"detail": f"Bilgileri kontrol edin: {field or 'istek'} ({message})"}, 422)


for module in (auth, workspace, layout, reservations, operations, public):
    app.include_router(module.router)
