from fastapi import APIRouter, Request, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import datetime

from database import get_db
from models.pipeline import PipelineRun

router = APIRouter()

@router.post("/jenkins")
async def jenkins_webhook(request: Request):
    payload = await request.json()
    return {"status": "received", "provider": "jenkins"}

@router.post("/gitlab")
async def gitlab_webhook(request: Request):
    payload = await request.json()
    return {"status": "received", "provider": "gitlab"}

@router.post("/vulnerability-feed")
async def vuln_feed_webhook(request: Request):
    payload = await request.json()
    return {"status": "received", "source": "vulnerability-feed"}

@router.post("/notify")
async def pipeline_notify(request: Request, db: AsyncSession = Depends(get_db)):
    """Receives pipeline notification from Jenkins/GitLab hooks."""
    payload = await request.json()
    build_id = payload.get("build_id")
    stage_name = payload.get("stage", "")
    status = payload.get("status", "").lower()

    if build_id:
        result = await db.execute(select(PipelineRun).filter(PipelineRun.id == build_id))
        run = result.scalar_one_or_none()
        if run and run.stages and isinstance(run.stages, list):
            new_stages = []
            for s in run.stages:
                if isinstance(s, dict):
                    if s.get("name", "").lower() == stage_name.lower():
                        s["status"] = "success" if status in ["completed", "success"] else "failed" if status in ["failed", "error"] else "running"
                    new_stages.append(s)
                else:
                    new_stages.append(s)
            run.stages = new_stages
            if stage_name.lower() in ["pipeline", "production deploy"] and status in ["success", "completed"]:
                run.status = "success"
                run.completed_at = datetime.utcnow()
            elif status in ["failed", "error"]:
                run.status = "failed"
                run.completed_at = datetime.utcnow()
            await db.commit()

    return {"status": "received", "build_id": build_id, "stage": stage_name, "state": status}
