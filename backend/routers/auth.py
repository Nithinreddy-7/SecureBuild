import os
import time
import secrets
from collections import defaultdict, deque
from urllib.parse import urlencode, urlparse
import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, Request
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
    verify_access_token,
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

class OAuthCallbackRequest(BaseModel):
    code: str
    state: str
    redirect_uri: str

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


async def _complete_oauth_login(
    db: AsyncSession,
    provider_norm: str,
    verified_email: str,
    display_name: str,
    avatar_override: Optional[str],
    ip: str,
):
    """Provision or sign in a verified OAuth user and record an audit event."""
    result = await db.execute(select(User).filter(User.email == verified_email))
    user = result.scalar_one_or_none()

    if user and not user.is_active:
        raise HTTPException(status_code=403, detail="User account is disabled")

    clean_name = (display_name or "").strip() or verified_email.split("@")[0]
    initials = "".join([part[0].upper() for part in clean_name.split()[:2]]) or "US"
    avatar_val = avatar_override or initials

    if not user:
        random_pwd = secrets.token_hex(32)
        user = User(
            email=verified_email,
            name=clean_name,
            hashed_password=hash_password(random_pwd),
            role="viewer",  # Strict least-privilege for newly provisioned OAuth accounts
            organization="Acme Global Infrastructure",
            avatar=avatar_val,
            two_factor_enabled=True
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)
        action_name = f"AUTH_{provider_norm.upper()}_REGISTER_SUCCESS"
    else:
        user.last_login_at = datetime.utcnow()
        await db.commit()
        action_name = f"AUTH_{provider_norm.upper()}_LOGIN_SUCCESS"

    token = create_access_token({"sub": user.id, "email": user.email, "role": user.role})
    await record_audit_log(
        db,
        action_name,
        "user",
        actor_email=user.email,
        actor_name=user.name,
        resource_id=user.id,
        details={"provider": provider_norm},
        ip_address=ip
    )

    return {
        "token": token,
        "token_type": "Bearer",
        "user": user
    }


def _validate_oauth_redirect_uri(redirect_uri: str) -> str:
    """Validate OAuth redirect URI strictly against allowed origins and /login path."""
    parsed = urlparse((redirect_uri or "").strip())
    origin = f"{parsed.scheme}://{parsed.netloc}".rstrip("/")
    allowed_origins = {
        o.strip().rstrip("/")
        for o in os.getenv(
            "ALLOWED_ORIGINS",
            "http://localhost:3000,http://127.0.0.1:3000,http://localhost:8000"
        ).split(",")
        if o.strip()
    }
    if parsed.scheme not in ("http", "https") or origin not in allowed_origins or parsed.path != "/login":
        raise HTTPException(status_code=400, detail="Invalid or unauthorized OAuth redirect_uri.")
    return redirect_uri.strip()


def _get_oauth_provider_config(provider_norm: str) -> dict:
    if provider_norm == "google":
        client_id = os.getenv("GOOGLE_CLIENT_ID", "").strip()
        client_secret = os.getenv("GOOGLE_CLIENT_SECRET", "").strip()
        missing = [k for k, v in (("GOOGLE_CLIENT_ID", client_id), ("GOOGLE_CLIENT_SECRET", client_secret)) if not v]
        return {"configured": len(missing) == 0, "client_id": client_id, "client_secret": client_secret, "missing": missing}
    if provider_norm == "github":
        client_id = os.getenv("GITHUB_CLIENT_ID", "").strip()
        client_secret = os.getenv("GITHUB_CLIENT_SECRET", "").strip()
        missing = [k for k, v in (("GITHUB_CLIENT_ID", client_id), ("GITHUB_CLIENT_SECRET", client_secret)) if not v]
        return {"configured": len(missing) == 0, "client_id": client_id, "client_secret": client_secret, "missing": missing}
    raise HTTPException(status_code=400, detail="Unsupported OAuth provider.")


@router.get("/oauth/providers")
async def get_oauth_providers():
    """Return whether real OAuth credentials are configured (no secrets exposed)."""
    google_cfg = _get_oauth_provider_config("google")
    github_cfg = _get_oauth_provider_config("github")
    return {
        "google": {
            "configured": google_cfg["configured"],
            "missing_env": google_cfg["missing"],
        },
        "github": {
            "configured": github_cfg["configured"],
            "missing_env": github_cfg["missing"],
        },
    }


@router.get("/oauth/{provider}/authorize")
async def get_oauth_authorize_url(
    provider: str,
    redirect_uri: str = Query(...),
):
    """Build a CSRF-protected OAuth 2.0 authorization URL for Google or GitHub."""
    provider_norm = provider.strip().lower()
    cfg = _get_oauth_provider_config(provider_norm)
    if not cfg["configured"]:
        missing_str = ", ".join(cfg["missing"])
        raise HTTPException(
            status_code=501,
            detail=f"{provider_norm.title()} OAuth is not configured on this server (missing {missing_str}).",
        )

    clean_redirect = _validate_oauth_redirect_uri(redirect_uri)
    state_token = create_access_token(
        {"typ": "oauth_state", "provider": provider_norm, "nonce": secrets.token_urlsafe(16)},
        expires_in=600,
    )

    if provider_norm == "google":
        params = {
            "client_id": cfg["client_id"],
            "redirect_uri": clean_redirect,
            "response_type": "code",
            "scope": "openid email profile",
            "state": state_token,
            "prompt": "select_account",
        }
        return {"authorize_url": f"https://accounts.google.com/o/oauth2/v2/auth?{urlencode(params)}"}

    params = {
        "client_id": cfg["client_id"],
        "redirect_uri": clean_redirect,
        "scope": "read:user user:email",
        "state": state_token,
    }
    return {"authorize_url": f"https://github.com/login/oauth/authorize?{urlencode(params)}"}


@router.post("/oauth/{provider}/callback", response_model=AuthResponse)
async def oauth_callback(
    provider: str,
    req: OAuthCallbackRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Exchange OAuth authorization code for verified identity and issue SecureBuild JWT."""
    ip = request.client.host if request.client else "127.0.0.1"
    _enforce_auth_rate_limit(ip)

    provider_norm = provider.strip().lower()
    cfg = _get_oauth_provider_config(provider_norm)
    if not cfg["configured"]:
        missing_str = ", ".join(cfg["missing"])
        raise HTTPException(
            status_code=501,
            detail=f"{provider_norm.title()} OAuth is not configured on this server (missing {missing_str}).",
        )

    state_payload = verify_access_token(req.state.strip())
    if (
        not state_payload
        or state_payload.get("typ") != "oauth_state"
        or state_payload.get("provider") != provider_norm
    ):
        raise HTTPException(status_code=401, detail="Invalid or expired OAuth state parameter.")

    clean_redirect = _validate_oauth_redirect_uri(req.redirect_uri)
    if not req.code or not req.code.strip():
        raise HTTPException(status_code=400, detail="Authorization code is required.")

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            if provider_norm == "google":
                token_resp = await client.post(
                    "https://oauth2.googleapis.com/token",
                    data={
                        "code": req.code.strip(),
                        "client_id": cfg["client_id"],
                        "client_secret": cfg["client_secret"],
                        "redirect_uri": clean_redirect,
                        "grant_type": "authorization_code",
                    },
                )
                if token_resp.status_code != 200:
                    raise HTTPException(status_code=401, detail="Failed to exchange Google authorization code.")
                token_json = token_resp.json()
                id_token_str = token_json.get("id_token")
                access_token_str = token_json.get("access_token")
                verified_email = await _verify_oauth_identity("google", id_token_str, "")

                display_name = ""
                if access_token_str:
                    info_resp = await client.get(
                        "https://openidconnect.googleapis.com/v1/userinfo",
                        headers={"Authorization": f"Bearer {access_token_str}"},
                    )
                    if info_resp.status_code == 200:
                        display_name = str(info_resp.json().get("name", "")).strip()

                return await _complete_oauth_login(db, "google", verified_email, display_name, None, ip)

            # GitHub Authorization Code Exchange
            gh_token_resp = await client.post(
                "https://github.com/login/oauth/access_token",
                headers={"Accept": "application/json"},
                data={
                    "client_id": cfg["client_id"],
                    "client_secret": cfg["client_secret"],
                    "code": req.code.strip(),
                    "redirect_uri": clean_redirect,
                },
            )
            if gh_token_resp.status_code != 200:
                raise HTTPException(status_code=401, detail="Failed to exchange GitHub authorization code.")
            gh_token_data = gh_token_resp.json()
            gh_access_token = gh_token_data.get("access_token")
            if not gh_access_token:
                raise HTTPException(status_code=401, detail=gh_token_data.get("error_description") or "Invalid GitHub authorization code.")

            gh_headers = {
                "Authorization": f"Bearer {gh_access_token}",
                "Accept": "application/vnd.github+json",
            }
            user_resp = await client.get("https://api.github.com/user", headers=gh_headers)
            emails_resp = await client.get("https://api.github.com/user/emails", headers=gh_headers)
            if emails_resp.status_code != 200:
                raise HTTPException(status_code=401, detail="Unable to verify GitHub account email.")

            emails_data = emails_resp.json()
            primary_verified = next(
                (e.get("email") for e in emails_data if isinstance(e, dict) and e.get("verified") and e.get("primary")),
                None,
            )
            any_verified = next(
                (e.get("email") for e in emails_data if isinstance(e, dict) and e.get("verified")),
                None,
            )
            verified_email = str(primary_verified or any_verified or "").strip().lower()
            if not verified_email:
                raise HTTPException(status_code=401, detail="No verified email address found on your GitHub account.")

            display_name = ""
            if user_resp.status_code == 200:
                u_json = user_resp.json()
                display_name = str(u_json.get("name") or u_json.get("login") or "").strip()

            return await _complete_oauth_login(db, "github", verified_email, display_name, None, ip)
    except HTTPException:
        raise
    except httpx.HTTPError:
        raise HTTPException(status_code=503, detail=f"Unable to reach {provider_norm.title()} OAuth service.")


@router.post("/social-login", response_model=AuthResponse)
async def social_login(req: SocialLoginRequest, request: Request, db: AsyncSession = Depends(get_db)):
    ip = request.client.host if request.client else "127.0.0.1"
    _enforce_auth_rate_limit(ip)
    normalized_email = req.email.strip().lower()
    provider_norm = req.provider.strip().lower()

    verified_email = await _verify_oauth_identity(provider_norm, req.id_token, normalized_email)
    return await _complete_oauth_login(db, provider_norm, verified_email, req.name, req.avatar, ip)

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
