import hashlib
import hmac
import secrets
import time
from collections import defaultdict, deque
from threading import Lock

from fastapi import HTTPException, Request

N, R, P = 2**15, 8, 1


def _scrypt(password: str, salt: bytes) -> bytes:
    return hashlib.scrypt(password.encode(), salt=salt, n=N, r=R, p=P, maxmem=64 * 1024 * 1024, dklen=32)


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    return f"scrypt${salt.hex()}${_scrypt(password, salt).hex()}"


def verify_password(password: str, stored: str) -> bool:
    _, salt, digest = stored.split("$")
    return hmac.compare_digest(_scrypt(password, bytes.fromhex(salt)).hex(), digest)


# Var olmayan hesapta da aynı süre harcanır; yanıt süresi hesabın varlığını göstermez.
DUMMY_HASH = hash_password(secrets.token_hex(16))


def new_token() -> tuple[str, str]:
    token = secrets.token_urlsafe(32)
    return token, token_hash(token)


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


class RateLimiter:
    """Süreç içi sınırlayıcı. Birden fazla API süreci çalıştırılırsa ortak depoya taşınmalıdır."""

    def __init__(self):
        self.hits: dict[str, deque[float]] = defaultdict(deque)
        self.lock = Lock()

    def check(self, key: str, limit: int, seconds: int, record: bool = True) -> None:
        moment = time.monotonic()
        with self.lock:
            if len(self.hits) > 20_000:
                self.hits = defaultdict(deque, {k: v for k, v in self.hits.items() if v and v[-1] > moment - 3600})
            row = self.hits[key]
            while row and row[0] <= moment - seconds:
                row.popleft()
            if len(row) >= limit:
                raise HTTPException(429, "Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar deneyin.")
            if record:
                row.append(moment)

    def record(self, key: str) -> None:
        with self.lock:
            self.hits[key].append(time.monotonic())


limiter = RateLimiter()


def client_ip(request: Request) -> str:
    return request.client.host if request.client else "?"
