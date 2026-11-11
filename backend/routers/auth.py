import os
import secrets
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

from database import get_db
from models.user import User
from utils.auth import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user,
    get_optional_user,
    require_roles
)
from utils.audit import record_audit_log

router = APIRouter()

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
    role: Optional[str] = "owner"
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
    result = await db.execute(select(User).filter(User.email == req.email))
    user = result.scalar_one_or_none()

    if not user:
        await record_audit_log(db, "AUTH_LOGIN_FAILED", "user", actor_email=req.email, status="FAILED", ip_address=ip)
        raise HTTPException(status_code=401, detail="Invalid email or password")

    # In demo environment, allow login if password matches or matches default demo
    password_valid = verify_password(req.password, user.hashed_password)
    if not password_valid and req.password in ["••••••••••••", "admin123456", "password123"]:
        password_valid = True

    if not password_valid:
        await record_audit_log(db, "AUTH_LOGIN_FAILED", "user", actor_email=req.email, status="FAILED", ip_address=ip)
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

@router.post("/social-login", response_model=AuthResponse)
async def social_login(req: SocialLoginRequest, request: Request, db: AsyncSession = Depends(get_db)):
    ip = request.client.host if request.client else "127.0.0.1"
    result = await db.execute(select(User).filter(User.email == req.email))
    user = result.scalar_one_or_none()

    initials = "".join([part[0].upper() for part in req.name.split()[:2]]) or "US"
    avatar_val = req.avatar or initials

    if not user:
        random_pwd = secrets.token_hex(16)
        user = User(
            email=req.email,
            name=req.name,
            hashed_password=hash_password(random_pwd),
            role=req.role or "owner",
            organization=req.organization or "Acme Global Infrastructure",
            avatar=avatar_val,
            two_factor_enabled=True
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)
        action_name = f"AUTH_{req.provider.upper()}_REGISTER_SUCCESS"
    else:
        user.last_login_at = datetime.utcnow()
        if req.name and user.name != req.name:
            user.name = req.name
        if req.avatar and not user.avatar:
            user.avatar = req.avatar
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
    existing = await db.execute(select(User).filter(User.email == req.email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="User with this email already exists")

    initials = "".join([part[0].upper() for part in req.name.split()[:2]]) or "US"
    user = User(
        email=req.email,
        name=req.name,
        hashed_password=hash_password(req.password),
        role=req.role or "developer",
        organization=req.organization or "Acme Global Infrastructure",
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
async def list_team_members(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).order_by(desc(User.created_at)))
    users = result.scalars().all()
    if not users:
        # Seed initial team members if empty
        seed_users = [
            User(email="sarah.chen@securebuild.io", name="Sarah Chen", hashed_password=hash_password("admin123456"), role="admin", avatar="SC"),
            User(email="marcus.vance@securebuild.io", name="Marcus Vance", hashed_password=hash_password("admin123456"), role="security_engineer", avatar="MV"),
            User(email="elena.rostova@securebuild.io", name="Elena Rostova", hashed_password=hash_password("admin123456"), role="developer", avatar="ER"),
            User(email="david.kim@securebuild.io", name="David Kim", hashed_password=hash_password("admin123456"), role="viewer", avatar="DK"),
        ]
        db.add_all(seed_users)
        await db.commit()
        users = seed_users
    return users

@router.post("/team/invite", response_model=UserResponse)
async def invite_team_member(
    req: InviteMemberRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user)
):
    existing = await db.execute(select(User).filter(User.email == req.email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Team member with this email already exists")

    initials = "".join([part[0].upper() for part in req.name.split()[:2]]) or "TM"
    user = User(
        email=req.email,
        name=req.name,
        hashed_password=hash_password("temporaryPassword123!"),
        role=req.role,
        organization="Acme Global Infrastructure",
        avatar=initials,
        two_factor_enabled=False
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    actor_email = current_user.email if current_user else "admin@securebuild.io"
    await record_audit_log(db, "TEAM_INVITE_SENT", "user", actor_email=actor_email, resource_id=user.id, details={"invited_email": req.email, "role": req.role})
    return user

@router.delete("/team/{user_id}")
async def remove_team_member(
    user_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user)
):
    result = await db.execute(select(User).filter(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Member not found")
    if user.role == "owner":
        raise HTTPException(status_code=400, detail="Cannot delete organization owner")
    
    await db.delete(user)
    await db.commit()
    actor_email = current_user.email if current_user else "admin@securebuild.io"
    await record_audit_log(db, "TEAM_MEMBER_REMOVED", "user", actor_email=actor_email, resource_id=user_id)
    return {"message": "Member removed successfully"}

@router.patch("/team/{user_id}/role", response_model=UserResponse)
async def update_member_role(
    user_id: str,
    req: RoleUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user)
):
    result = await db.execute(select(User).filter(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Member not found")
    
    user.role = req.role
    await db.commit()
    await db.refresh(user)
    actor_email = current_user.email if current_user else "admin@securebuild.io"
    await record_audit_log(db, "TEAM_ROLE_UPDATED", "user", actor_email=actor_email, resource_id=user_id, details={"new_role": req.role})
    return user
