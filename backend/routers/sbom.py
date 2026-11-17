import os
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc, func
from typing import List, Optional

from database import get_db
from models.sbom import SBOM, SBOMComponent
from models.vulnerability import VulnerabilityMatch
from models.user import User
from schemas.sbom import SBOMCreate, SBOMResponse, SBOMComponentResponse
from services.sbom_service import SBOMService
from utils.auth import require_roles, get_optional_user

router = APIRouter()

CONFIGURED_RUNNER_KEY = os.getenv("SECUREBUILD_API_KEY", "your_api_key_here")

async def verify_sbom_uploader(request: Request, user = Depends(get_optional_user)):
    auth_hdr = request.headers.get("authorization", "").replace("Bearer ", "").strip()
    key_hdr = request.headers.get("x-securebuild-key", "").strip()
    if auth_hdr == CONFIGURED_RUNNER_KEY or key_hdr == CONFIGURED_RUNNER_KEY:
        return "runner"
    if user:
        return user.email
    raise HTTPException(status_code=401, detail="Authentication required: Provide a valid SECUREBUILD_API_KEY or Bearer token.")

@router.get("/components", response_model=List[SBOMComponentResponse])
async def list_all_components(
    search: Optional[str] = None,
    license: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db)
):
    query = select(SBOMComponent)
    if search:
        query = query.filter(SBOMComponent.name.ilike(f"%{search}%"))
    if license:
        query = query.filter(SBOMComponent.license.ilike(f"%{license}%"))
    
    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    comps = result.scalars().all()

    # Get match counts for these components
    enriched = []
    for c in comps:
        matches_res = await db.execute(
            select(func.count(VulnerabilityMatch.id))
            .filter(VulnerabilityMatch.sbom_component_id == c.id)
            .filter(VulnerabilityMatch.status.in_(["open", "in_progress"]))
        )
        match_count = matches_res.scalar() or 0
        enriched.append({
            "id": c.id,
            "sbom_id": c.sbom_id,
            "name": c.name,
            "version": c.version or "1.0.0",
            "purl": c.purl or f"pkg:npm/{c.name}@{c.version}",
            "type": c.type or "Library",
            "license": c.license or "MIT",
            "supplier": c.supplier or "OpenSource",
            "vuln_count": match_count,
            "vulnCount": match_count
        })
    return enriched

@router.post("/generate/{app_id}", response_model=SBOMResponse)
async def generate_sbom(
    app_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles("developer", "security_engineer", "admin", "owner"))
):
    sbom = await SBOMService.generate_sbom(app_id)
    db.add(sbom)
    await db.commit()
    await db.refresh(sbom)
    return sbom

from models.application import Application

async def _resolve_app_sbom(app_id: str, db: AsyncSession):
    result = await db.execute(select(SBOM).filter(SBOM.application_id == app_id).order_by(desc(SBOM.generated_at)).limit(1))
    sbom = result.scalar_one_or_none()
    if not sbom:
        app_res = await db.execute(select(Application).filter(Application.name == app_id))
        app = app_res.scalar_one_or_none()
        if not app and app_id.startswith("app-"):
            try:
                idx = int(app_id.replace("app-", "")) - 1
                all_apps = (await db.execute(select(Application).order_by(Application.created_at))).scalars().all()
                if 0 <= idx < len(all_apps):
                    app = all_apps[idx]
            except ValueError:
                pass
        if app:
            result = await db.execute(select(SBOM).filter(SBOM.application_id == app.id).order_by(desc(SBOM.generated_at)).limit(1))
            sbom = result.scalar_one_or_none()
    return sbom

@router.get("/{app_id}", response_model=SBOMResponse)
async def get_latest_sbom(app_id: str, db: AsyncSession = Depends(get_db)):
    sbom = await _resolve_app_sbom(app_id, db)
    if not sbom:
        raise HTTPException(status_code=404, detail="SBOM not found")
    return sbom

@router.get("/{app_id}/export")
async def export_cyclonedx_sbom(app_id: str, db: AsyncSession = Depends(get_db)):
    sbom = await _resolve_app_sbom(app_id, db)
    if not sbom:
        raise HTTPException(status_code=404, detail="SBOM not found")
    return sbom.content

@router.get("/{app_id}/history", response_model=List[SBOMResponse])
async def get_sbom_history(app_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(SBOM).filter(SBOM.application_id == app_id).order_by(desc(SBOM.generated_at)))
    return result.scalars().all()

@router.get("/{sbom_id}/components", response_model=List[SBOMComponentResponse])
async def get_sbom_components(sbom_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(SBOMComponent).filter(SBOMComponent.sbom_id == sbom_id))
    comps = result.scalars().all()
    enriched = []
    for c in comps:
        matches_res = await db.execute(
            select(func.count(VulnerabilityMatch.id))
            .filter(VulnerabilityMatch.sbom_component_id == c.id)
        )
        match_count = matches_res.scalar() or 0
        enriched.append({
            "id": c.id,
            "sbom_id": c.sbom_id,
            "name": c.name,
            "version": c.version or "1.0.0",
            "purl": c.purl,
            "type": c.type,
            "license": c.license or "MIT",
            "supplier": c.supplier,
            "vuln_count": match_count,
            "vulnCount": match_count
        })
    return enriched

@router.post("/upload", response_model=SBOMResponse)
async def upload_sbom(
    sbom_in: SBOMCreate,
    uploader = Depends(verify_sbom_uploader),
    db: AsyncSession = Depends(get_db)
):
    sbom = await SBOMService.parse_sbom(db, sbom_in.application_id, sbom_in.content, sbom_in.format)
    return sbom
