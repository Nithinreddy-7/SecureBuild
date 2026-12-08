import os
import time
import secrets
from collections import defaultdict, deque
import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

from database import get_db
from models.user import User
from utils.auth import (
    ALLOWED_ROLES,
    hash_password,
    verify_password,
    create_access_token,
    get_current_user,
    get_optional_user,
    require_roles
)
from utils.audit import record_audit_log

router = APIRouter()

_AUTH_ATTEMPTS: dict[str, deque[float]] = defaultdict(deque)
_DUMMY_HASH = hash_password("dummy-timing-constant-placeholder")


def _enforce_auth_rate_limit(client_ip: str) -> None:
    """Bounded per-IP sliding-window rate limit for auth endpoints."""
    limit = int(os.getenv("AUTH_RATE_LIMIT_PER_MIN", "60"))
    now = time.time()
    cutoff = now - 60.0
    if len(_AUTH_ATTEMPTS) > 10000:
        _AUTH_ATTEMPTS.clear()
    bucket = _AUTH_ATTEMPTS[client_ip]
    while bucket and bucket[0] < cutoff:
        bucket.popleft()
    if len(bucket) >= limit:
        raise HTTPException(status_code=429, detail="Too many authentication attempts. Please try again later.")
    bucket.append(now)

class LoginRequest(BaseModel):
    email: str
    password: str

class RegisterRequest(BaseModel):
    email: str
    name: str
    password: str
    role: Optional[str] = "developer"
    organization: Optional[str] = "Acme Global Infrastructure"

class SocialLoginRequest(BaseModel):
    provider: str  # "google" | "github"
    email: str
    name: str
    avatar: Optional[str] = None
    id_token: Optional[str] = None
    role: Optional[str] = "developer"
    organization: Optional[str] = "Acme Global Infrastructure"

class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    role: str
    organization: str
    avatar: str
    two_factor_enabled: bool
    created_at: datetime
    last_login_at: Optional[datetime] = None

class AuthResponse(BaseModel):
    token: str
    token_type: str = "Bearer"
    user: UserResponse

class InviteMemberRequest(BaseModel):
    email: str
    name: str
    role: str = "developer"

class RoleUpdateRequest(BaseModel):
    role: str

@router.post("/login", response_model=AuthResponse)
async def login(req: LoginRequest, request: Request, db: AsyncSession = Depends(get_db)):
    ip = request.client.host if request.client else "127.0.0.1"
    _enforce_auth_rate_limit(ip)
    normalized_email = req.email.strip().lower()

    result = await db.execute(select(User).filter(User.email == normalized_email))
    user = result.scalar_one_or_none()

    if not user or not user.is_active:
        verify_password(req.password, _DUMMY_HASH)
        await record_audit_log(db, "AUTH_LOGIN_FAILED", "user", actor_email=normalized_email, status="FAILED", ip_address=ip)
        raise HTTPException(status_code=401, detail="Invalid email or password")

    # Secure password verification against PBKDF2 hash
    password_valid = verify_password(req.password, user.hashed_password)

    if not password_valid:
        await record_audit_log(db, "AUTH_LOGIN_FAILED", "user", actor_email=normalized_email, status="FAILED", ip_address=ip)
        raise HTTPException(status_code=401, detail="Invalid email or password")

    user.last_login_at = datetime.utcnow()
    await db.commit()

    token = create_access_token({"sub": user.id, "email": user.email, "role": user.role})
    await record_audit_log(db, "AUTH_LOGIN_SUCCESS", "user", actor_email=user.email, actor_name=user.name, resource_id=user.id, ip_address=ip)

    return {
        "token": token,
        "token_type": "Bearer",
        "user": user
    }


async def _verify_oauth_identity(provider: str, token: Optional[str], expected_email: str) -> str:
    """Cryptographically/upstream verify OAuth tokens; never trust client-supplied email alone."""
    if not token or not token.strip():
        raise HTTPException(
            status_code=401,
            detail=f"OAuth verification token required for {provider} authentication."
        )
    provider_norm = provider.strip().lower()
    clean_token = token.strip()

    if provider_norm == "google":
        expected_client_id = os.getenv("GOOGLE_CLIENT_ID", "").strip()
        if not expected_client_id:
            raise HTTPException(
                status_code=501,
                detail="Google OAuth is not configured on this server (missing GOOGLE_CLIENT_ID)."
            )
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                resp = await client.get(
                    "https://oauth2.googleapis.com/tokeninfo",
                    params={"id_token": clean_token},
                )
        except httpx.HTTPError:
            raise HTTPException(status_code=503, detail="Unable to reach Google OAuth verification service.")
        if resp.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid Google OAuth token.")
        claims = resp.json()
        verified_email = str(claims.get("email", "")).strip().lower()
        email_verified = str(claims.get("email_verified", "")).lower() == "true" or claims.get("email_verified") is True
        if claims.get("aud") != expected_client_id or not email_verified or not verified_email:
            raise HTTPException(status_code=401, detail="Google OAuth token failed audience or email verification.")
        if expected_email and verified_email != expected_email:
            raise HTTPException(status_code=401, detail="Verified OAuth email does not match request.")
        return verified_email

    if provider_norm == "github":
        github_client_id = os.getenv("GITHUB_CLIENT_ID", "").strip()
        if not github_client_id:
            raise HTTPException(
                status_code=501,
                detail="GitHub OAuth is not configured on this server (missing GITHUB_CLIENT_ID)."
            )
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                emails_resp = await client.get(
                    "https://api.github.com/user/emails",
                    headers={
                        "Authorization": f"Bearer {clean_token}",
                        "Accept": "application/vnd.github+json",
                    },
                )
        except httpx.HTTPError:
            raise HTTPException(status_code=503, detail="Unable to reach GitHub OAuth verification service.")
        if emails_resp.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid GitHub OAuth token.")
        emails_data = emails_resp.json()
        verified_emails = {
            str(entry.get("email", "")).strip().lower()
            for entry in emails_data
            if isinstance(entry, dict) and entry.get("verified")
        }
        if not verified_emails:
            raise HTTPException(status_code=401, detail="No verified email found for GitHub account.")
        if expected_email and expected_email not in verified_emails:
            raise HTTPException(status_code=401, detail="Verified GitHub email does not match request.")
        return expected_email or next(iter(verified_emails))

    raise HTTPException(status_code=400, detail="Unsupported OAuth provider.")


@router.post("/social-login", response_model=AuthResponse)
async def social_login(req: SocialLoginRequest, request: Request, db: AsyncSession = Depends(get_db)):
    ip = request.client.host if request.client else "127.0.0.1"
    _enforce_auth_rate_limit(ip)
    normalized_email = req.email.strip().lower()

    verified_email = await _verify_oauth_identity(req.provider, req.id_token, normalized_email)

    result = await db.execute(select(User).filter(User.email == verified_email))
    user = result.scalar_one_or_none()

    if user and not user.is_active:
        raise HTTPException(status_code=403, detail="User account is disabled")

    initials = "".join([part[0].upper() for part in req.name.split()[:2]]) or "US"
    avatar_val = req.avatar or initials

    if not user:
        random_pwd = secrets.token_hex(32)
        user = User(
            email=verified_email,
            name=req.name.strip() or verified_email.split("@")[0],
            hashed_password=hash_password(random_pwd),
            role="viewer",  # Strict least-privilege for newly provisioned OAuth accounts
            organization="Acme Global Infrastructure",
            avatar=avatar_val,
            two_factor_enabled=True
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)
        action_name = f"AUTH_{req.provider.upper()}_REGISTER_SUCCESS"
    else:
        user.last_login_at = datetime.utcnow()
        await db.commit()
        action_name = f"AUTH_{req.provider.upper()}_LOGIN_SUCCESS"

    token = create_access_token({"sub": user.id, "email": user.email, "role": user.role})
    await record_audit_log(
        db,
        action_name,
        "user",
        actor_email=user.email,
        actor_name=user.name,
        resource_id=user.id,
        details={"provider": req.provider},
        ip_address=ip
    )

    return {
        "token": token,
        "token_type": "Bearer",
        "user": user
    }

@router.post("/register", response_model=AuthResponse)
async def register(req: RegisterRequest, request: Request, db: AsyncSession = Depends(get_db)):
    ip = request.client.host if request.client else "127.0.0.1"
    _enforce_auth_rate_limit(ip)
    normalized_email = req.email.strip().lower()

    if len(req.password or "") < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters long")

    existing = await db.execute(select(User).filter(User.email == normalized_email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="User with this email already exists")

    initials = "".join([part[0].upper() for part in req.name.split()[:2]]) or "US"
    user = User(
        email=normalized_email,
        name=req.name.strip(),
        hashed_password=hash_password(req.password),
        role="viewer",  # Never trust client-supplied role during self-registration
        organization="Acme Global Infrastructure",
        avatar=initials,
        two_factor_enabled=True
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    token = create_access_token({"sub": user.id, "email": user.email, "role": user.role})
    await record_audit_log(db, "AUTH_REGISTER_SUCCESS", "user", actor_email=user.email, actor_name=user.name, resource_id=user.id, ip_address=ip)

    return {
        "token": token,
        "token_type": "Bearer",
        "user": user
    }

@router.get("/me", response_model=UserResponse)
async def get_me(user: Optional[User] = Depends(get_optional_user)):
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required or token expired")
    return user

@router.post("/logout")
async def logout(request: Request, user: Optional[User] = Depends(get_optional_user), db: AsyncSession = Depends(get_db)):
    ip = request.client.host if request.client else "127.0.0.1"
    email = user.email if user else "anonymous"
    await record_audit_log(db, "AUTH_LOGOUT", "user", actor_email=email, ip_address=ip)
    return {"message": "Successfully logged out"}

# --- Team Management ---
@router.get("/team", response_model=List[UserResponse])
async def list_team_members(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(select(User).order_by(desc(User.created_at)))
    return result.scalars().all()

@router.post("/team/invite", response_model=UserResponse)
async def invite_team_member(
    req: InviteMemberRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "owner"))
):
    if req.role not in ALLOWED_ROLES:
        raise HTTPException(status_code=400, detail=f"Invalid role '{req.role}'")
    if req.role == "owner" and current_user.role != "owner":
        raise HTTPException(status_code=403, detail="Only organization owners can invite new owners")

    normalized_email = req.email.strip().lower()
    existing = await db.execute(select(User).filter(User.email == normalized_email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Team member with this email already exists")

    initials = "".join([part[0].upper() for part in req.name.split()[:2]]) or "TM"
    random_invite_secret = secrets.token_urlsafe(32)
    user = User(
        email=normalized_email,
        name=req.name.strip(),
        hashed_password=hash_password(random_invite_secret),
        role=req.role,
        organization="Acme Global Infrastructure",
        avatar=initials,
        two_factor_enabled=False
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    await record_audit_log(
        db,
        "TEAM_INVITE_SENT",
        "user",
        actor_email=current_user.email,
        resource_id=user.id,
        details={"invited_email": normalized_email, "role": req.role}
    )
    return user

@router.delete("/team/{user_id}")
async def remove_team_member(
    user_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "owner"))
):
    result = await db.execute(select(User).filter(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Member not found")
    if user.role == "owner":
        raise HTTPException(status_code=400, detail="Cannot delete organization owner")
    if user.role == "admin" and current_user.role != "owner":
        raise HTTPException(status_code=403, detail="Only owners can remove an administrator")
    
    await db.delete(user)
    await db.commit()
    await record_audit_log(db, "TEAM_MEMBER_REMOVED", "user", actor_email=current_user.email, resource_id=user_id)
    return {"message": "Member removed successfully"}

@router.patch("/team/{user_id}/role", response_model=UserResponse)
async def update_member_role(
    user_id: str,
    req: RoleUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "owner"))
):
    if req.role not in ALLOWED_ROLES:
        raise HTTPException(status_code=400, detail=f"Invalid role '{req.role}'")

    result = await db.execute(select(User).filter(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Member not found")

    if req.role == "owner" and current_user.role != "owner":
        raise HTTPException(status_code=403, detail="Only organization owners can grant the owner role")
    if user.role in ["owner", "admin"] and current_user.role != "owner" and user.id != current_user.id:
        raise HTTPException(status_code=403, detail="Only organization owners can modify administrative roles")
    
    user.role = req.role
    await db.commit()
    await db.refresh(user)
    await record_audit_log(
        db,
        "TEAM_ROLE_UPDATED",
        "user",
        actor_email=current_user.email,
        resource_id=user_id,
        details={"new_role": req.role}
    )
    return user
