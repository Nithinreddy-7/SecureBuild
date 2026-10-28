from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from typing import List
import uuid
from datetime import datetime

from database import get_db
from models.pipeline import PipelineRun
from models.application import Application
from schemas.pipeline import PipelineRunResponse

router = APIRouter()

def enrich_pipeline(run: PipelineRun, app_name: str = None) -> dict:
    stages = run.stages or ["checkout", "scan", "build", "test", "deploy"]
    # If stages is a list of strings or dicts, keep compatible
    return {
        "id": run.id,
        "application_id": run.application_id,
        "pipeline_type": run.pipeline_type,
        "trigger": run.trigger,
        "status": run.status.capitalize() if run.status else "Running",
        "stages": stages,
        "artifacts": run.artifacts,
        "started_at": run.started_at,
        "completed_at": run.completed_at,
        "app_name": app_name or run.application_id,
        "app": app_name or run.application_id,
        "duration": "3m 42s",
        "type": run.pipeline_type.capitalize() if run.pipeline_type else "GitLab"
    }

@router.get("/", response_model=List[PipelineRunResponse])
async def list_pipelines(skip: int = 0, limit: int = 50, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(PipelineRun, Application.name.label("app_name"))
        .outerjoin(Application, Application.id == PipelineRun.application_id)
        .order_by(desc(PipelineRun.started_at))
        .offset(skip)
        .limit(limit)
    )
    rows = result.all()
    return [enrich_pipeline(run, app_name) for run, app_name in rows]

@router.post("/trigger/{app_id}", response_model=PipelineRunResponse)
async def trigger_pipeline(app_id: str, db: AsyncSession = Depends(get_db)):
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

    run = PipelineRun(
        application_id=target_id,
        pipeline_type="gitlab",
        trigger="Manual Trigger (Dashboard)",
        status="running",
        stages=["checkout", "scan", "build", "test"]
    )
    db.add(run)
    await db.commit()
    await db.refresh(run)
    return enrich_pipeline(run, app_name)

@router.get("/{run_id}", response_model=PipelineRunResponse)
async def get_pipeline_run(run_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(PipelineRun, Application.name.label("app_name"))
        .outerjoin(Application, Application.id == PipelineRun.application_id)
        .filter(PipelineRun.id == run_id)
    )
    row = result.first()
    if not row:
        raise HTTPException(status_code=404, detail="Pipeline run not found")
    run, app_name = row
    return enrich_pipeline(run, app_name)

@router.get("/history/{app_id}", response_model=List[PipelineRunResponse])
async def get_pipeline_history(app_id: str, db: AsyncSession = Depends(get_db)):
    app_res = await db.execute(select(Application).filter(Application.id == app_id))
    app = app_res.scalar_one_or_none()
    app_name = app.name if app else app_id

    result = await db.execute(
        select(PipelineRun)
        .filter(PipelineRun.application_id == app_id)
        .order_by(desc(PipelineRun.started_at))
    )
    runs = result.scalars().all()
    return [enrich_pipeline(r, app_name) for r in runs]
