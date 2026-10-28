from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from typing import List
from datetime import datetime

from database import get_db
from models.scan import ScanResult
from models.application import Application
from schemas.scan import ScanResultResponse, ScanResultCreate
from services.scanner_service import ScannerService

router = APIRouter()

def enrich_scan(scan: ScanResult, app_name: str = None) -> dict:
    started_iso = scan.started_at.isoformat() if scan.started_at else datetime.utcnow().isoformat()
    return {
        "id": scan.id,
        "application_id": scan.application_id,
        "scan_type": scan.scan_type,
        "status": scan.status.capitalize() if scan.status else "Passed",
        "findings_count": scan.findings_count,
        "critical_count": scan.critical_count,
        "high_count": scan.high_count,
        "medium_count": scan.medium_count,
        "low_count": scan.low_count,
        "findings": scan.findings or {"critical": scan.critical_count, "high": scan.high_count},
        "started_at": scan.started_at,
        "completed_at": scan.completed_at,
        "app_name": app_name or scan.application_id,
        "app": app_name or scan.application_id,
        "type": scan.scan_type.capitalize() if scan.scan_type else "Dependency",
        "date": started_iso
    }

@router.get("/", response_model=List[ScanResultResponse])
async def list_all_scans(skip: int = 0, limit: int = 100, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(ScanResult, Application.name.label("app_name"))
        .outerjoin(Application, Application.id == ScanResult.application_id)
        .order_by(desc(ScanResult.started_at))
        .offset(skip)
        .limit(limit)
    )
    rows = result.all()
    return [enrich_scan(scan, app_name) for scan, app_name in rows]

@router.post("/trigger/{app_id}", response_model=List[ScanResultResponse])
async def trigger_scan(app_id: str, background_tasks: BackgroundTasks, db: AsyncSession = Depends(get_db)):
    # Verify app exists
    app_res = await db.execute(select(Application).filter(Application.id == app_id))
    app = app_res.scalar_one_or_none()
    if not app:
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
    target_id = app.id if app else app_id
    app_name = app.name if app else app_id

    scans = await ScannerService.run_full_scan(db, target_id)
    return [enrich_scan(s, app_name) for s in scans]

@router.post("/trigger-all", response_model=List[ScanResultResponse])
async def trigger_all_scans(db: AsyncSession = Depends(get_db)):
    apps_res = await db.execute(select(Application).filter(Application.status != "archived"))
    apps = apps_res.scalars().all()
    all_scans = []
    for app in apps:
        scans = await ScannerService.run_full_scan(db, app.id)
        for s in scans:
            all_scans.append(enrich_scan(s, app.name))
    return all_scans

@router.get("/{scan_id}", response_model=ScanResultResponse)
async def get_scan(scan_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(ScanResult, Application.name.label("app_name"))
        .outerjoin(Application, Application.id == ScanResult.application_id)
        .filter(ScanResult.id == scan_id)
    )
    row = result.first()
    if not row:
        raise HTTPException(status_code=404, detail="Scan not found")
    scan, app_name = row
    return enrich_scan(scan, app_name)

@router.get("/history/{app_id}", response_model=List[ScanResultResponse])
async def get_scan_history(app_id: str, db: AsyncSession = Depends(get_db)):
    app_res = await db.execute(select(Application).filter(Application.id == app_id))
    app = app_res.scalar_one_or_none()
    app_name = app.name if app else app_id

    result = await db.execute(
        select(ScanResult)
        .filter(ScanResult.application_id == app_id)
        .order_by(desc(ScanResult.started_at))
    )
    scans = result.scalars().all()
    return [enrich_scan(s, app_name) for s in scans]

@router.get("/summary/{app_id}")
async def get_scan_summary(app_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(ScanResult).filter(ScanResult.application_id == app_id)
    )
    scans = result.scalars().all()
    total_crit = sum(s.critical_count for s in scans)
    total_high = sum(s.high_count for s in scans)
    return {
        "total_scans": len(scans),
        "critical": total_crit,
        "high": total_high
    }
