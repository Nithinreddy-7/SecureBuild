import os
import asyncio
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from config import settings, get_allowed_origins  # noqa: E402 - loads .env before downstream os.getenv calls
from database import engine, Base
from routers import (
    apps_router, sbom_router, vulns_router, scans_router,
    remediation_router, pipelines_router, dashboard_router, webhooks_router,
    gates_router, auth_router, audit_router, integrations_router,
    policies_router, attack_surface_router, monitoring_router
)
from tasks.continuous_monitor import continuous_monitor_task
from tasks.scheduled_scans import scheduled_scan_task

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

_db_init_lock = asyncio.Lock()
_db_initialized = False


async def ensure_db_initialized() -> None:
    """Create database tables once per process (works even if serverless skips lifespan)."""
    global _db_initialized
    if _db_initialized:
        return
    async with _db_init_lock:
        if _db_initialized:
            return
        logger.info("Initializing database schema...")
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        _db_initialized = True


@asynccontextmanager
async def lifespan(app: FastAPI):
    await ensure_db_initialized()
    bg_tasks = []
    if not os.getenv("VERCEL"):
        logger.info("Starting background tasks...")
        bg_tasks.append(asyncio.create_task(continuous_monitor_task()))
        bg_tasks.append(asyncio.create_task(scheduled_scan_task()))
    try:
        yield
    finally:
        for task in bg_tasks:
            task.cancel()


app = FastAPI(title="SecureBuild 2.0 API", version="2.0.0", lifespan=lifespan)

ALLOWED_ORIGINS = get_allowed_origins()

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-SecureBuild-Key"],
)


@app.middleware("http")
async def init_db_middleware(request: Request, call_next):
    if request.url.path != "/health":
        await ensure_db_initialized()
    return await call_next(request)


@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "version": "2.0.0",
        "platform": "SecureBuild Enterprise AppSec",
        "runtime": "vercel" if os.getenv("VERCEL") else "server",
    }


app.include_router(auth_router, prefix=f"{settings.API_V1_STR}/auth", tags=["auth"])
app.include_router(apps_router, prefix=f"{settings.API_V1_STR}/applications", tags=["applications"])
app.include_router(sbom_router, prefix=f"{settings.API_V1_STR}/sboms", tags=["sboms"])
app.include_router(vulns_router, prefix=f"{settings.API_V1_STR}/vulnerabilities", tags=["vulnerabilities"])
app.include_router(scans_router, prefix=f"{settings.API_V1_STR}/scans", tags=["scans"])
app.include_router(remediation_router, prefix=f"{settings.API_V1_STR}/remediation", tags=["remediation"])
app.include_router(pipelines_router, prefix=f"{settings.API_V1_STR}/pipelines", tags=["pipelines"])
app.include_router(gates_router, prefix=f"{settings.API_V1_STR}/gates", tags=["gates"])
app.include_router(gates_router, prefix="/gates", tags=["gates-direct"])
app.include_router(policies_router, prefix=f"{settings.API_V1_STR}/policies", tags=["policies"])
app.include_router(attack_surface_router, prefix=f"{settings.API_V1_STR}/attack-surface", tags=["attack-surface"])
app.include_router(monitoring_router, prefix=f"{settings.API_V1_STR}/monitoring", tags=["monitoring"])
app.include_router(integrations_router, prefix=f"{settings.API_V1_STR}/integrations", tags=["integrations"])
app.include_router(audit_router, prefix=f"{settings.API_V1_STR}/audit", tags=["audit"])
app.include_router(dashboard_router, prefix=f"{settings.API_V1_STR}/dashboard", tags=["dashboard"])
app.include_router(webhooks_router, prefix=f"{settings.API_V1_STR}/webhooks", tags=["webhooks"])
