import os
import hmac
import hashlib
import base64
import json
import time
import logging
from typing import Optional, Dict, Any
from fastapi import HTTPException, Depends, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from database import get_db
from models.user import User

logger = logging.getLogger(__name__)

DEFAULT_INSECURE_SECRET = "securebuild-super-secret-key-entropy-9941a87b"
DEFAULT_PLACEHOLDER_RUNNER_KEY = "your_api_key_here"
ALLOWED_ROLES = {"owner", "admin", "security_engineer", "developer", "viewer"}

SECRET_KEY = os.getenv("SECRET_KEY", DEFAULT_INSECURE_SECRET)

if SECRET_KEY == DEFAULT_INSECURE_SECRET or len(SECRET_KEY) < 32:
    if os.getenv("ENV") == "production":
        raise RuntimeError(
            "FATAL SECURITY ERROR: Insecure or weak SECRET_KEY detected in production environment! "
            "Set a strong SECRET_KEY (>= 32 chars) in your environment."
        )
    else:
        logger.warning("SECURITY WARNING: Using default development SECRET_KEY. Configure a strong SECRET_KEY in production.")

TOKEN_EXPIRY_SECONDS = 86400 * 7  # 7 days

security_bearer = HTTPBearer(auto_error=False)

def hash_password(password: str) -> str:
    salt = os.urandom(16)
    iterations = 100_000
    key = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
    return f"pbkdf2_sha256${iterations}${salt.hex()}${key.hex()}"

def verify_password(password: str, hashed: str) -> bool:
    try:
        parts = hashed.split("$")
        if len(parts) != 4 or parts[0] != "pbkdf2_sha256":
            return False
        iterations = int(parts[1])
        salt = bytes.fromhex(parts[2])
        expected_key = bytes.fromhex(parts[3])
        key = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
        return hmac.compare_digest(key, expected_key)
    except Exception:
        return False

def _b64encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode("utf-8").rstrip("=")

def _b64decode(s: str) -> bytes:
    padding = "=" * ((4 - len(s) % 4) % 4)
    return base64.urlsafe_b64decode(s + padding)

def create_access_token(data: Dict[str, Any], expires_in: int = TOKEN_EXPIRY_SECONDS) -> str:
    header = {"alg": "HS256", "typ": "JWT"}
    payload = data.copy()
    payload["exp"] = int(time.time()) + expires_in
    payload["iat"] = int(time.time())

    h_bytes = _b64encode(json.dumps(header).encode("utf-8"))
    p_bytes = _b64encode(json.dumps(payload).encode("utf-8"))
    sig_input = f"{h_bytes}.{p_bytes}".encode("utf-8")
    sig = _b64encode(hmac.new(SECRET_KEY.encode("utf-8"), sig_input, hashlib.sha256).digest())
    return f"{h_bytes}.{p_bytes}.{sig}"

def verify_access_token(token: str) -> Optional[Dict[str, Any]]:
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return None
        h_bytes, p_bytes, sig = parts
        header = json.loads(_b64decode(h_bytes).decode("utf-8"))
        if not isinstance(header, dict) or header.get("alg") != "HS256":
            return None
        sig_input = f"{h_bytes}.{p_bytes}".encode("utf-8")
        expected_sig = _b64encode(hmac.new(SECRET_KEY.encode("utf-8"), sig_input, hashlib.sha256).digest())
        if not hmac.compare_digest(sig, expected_sig):
            return None
        payload = json.loads(_b64decode(p_bytes).decode("utf-8"))
        if not isinstance(payload, dict):
            return None
        exp = payload.get("exp")
        if not isinstance(exp, (int, float)) or exp < time.time():
            return None
        return payload
    except Exception:
        return None

async def get_optional_user(
    auth: Optional[HTTPAuthorizationCredentials] = Depends(security_bearer),
    db: AsyncSession = Depends(get_db)
) -> Optional[User]:
    if not auth or not auth.credentials:
        return None
    payload = verify_access_token(auth.credentials)
    if not payload or "sub" not in payload:
        return None
    user_id = payload["sub"]
    result = await db.execute(select(User).filter(User.id == user_id))
    user = result.scalar_one_or_none()
    if user and not user.is_active:
        return None
    return user

async def get_current_user(
    auth: Optional[HTTPAuthorizationCredentials] = Depends(security_bearer),
    db: AsyncSession = Depends(get_db)
) -> User:
    user = await get_optional_user(auth, db)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required or token expired")
    return user

def require_roles(*roles: str):
    async def role_checker(user: User = Depends(get_current_user)) -> User:
        if user.role != "owner" and user.role not in roles:
            raise HTTPException(status_code=403, detail=f"Operation requires one of roles: {', '.join(roles)}")
        return user
    return role_checker


def _extract_bearer_token(request: Request) -> str:
    auth_raw = request.headers.get("authorization", "").strip()
    if auth_raw.lower().startswith("bearer "):
        return auth_raw[7:].strip()
    return ""


async def verify_runner_or_auth(
    request: Request,
    user: Optional[User] = Depends(get_optional_user),
) -> str:
    """Authenticate either a configured CI/CD runner API key or an authenticated user."""
    configured_key = os.getenv("SECUREBUILD_API_KEY", "").strip()
    if configured_key and configured_key != DEFAULT_PLACEHOLDER_RUNNER_KEY:
        bearer_candidate = _extract_bearer_token(request)
        key_hdr = request.headers.get("x-securebuild-key", "").strip()
        if (bearer_candidate and hmac.compare_digest(bearer_candidate, configured_key)) or (
            key_hdr and hmac.compare_digest(key_hdr, configured_key)
        ):
            return "runner"
    if user:
        return user.email
    raise HTTPException(
        status_code=401,
        detail="Authentication required: Provide a valid SECUREBUILD_API_KEY or Bearer token.",
    )
