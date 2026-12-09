import os
import asyncio
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import settings  # noqa: E402 - loads .env before downstream os.getenv calls
from database import engine, Base
from routers import (
    apps_router, sbom_router, vulns_router, scans_router,
    remediation_router, pipelines_router, dashboard_router, webhooks_router,
    gates_router, auth_router, audit_router, integrations_router,
    policies_router, attack_surface_router, monitoring_router
)
from tasks.continuous_monitor import continuous_monitor_task
from tasks.scheduled_scans import scheduled_scan_task

import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="SecureBuild 2.0 API", version="2.0.0")

ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000,http://localhost:8000"
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-SecureBuild-Key"],
)

@app.on_event("startup")
async def startup_event():
    logger.info("Initializing database schema...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    
    logger.info("Starting background tasks...")
    asyncio.create_task(continuous_monitor_task())
    asyncio.create_task(scheduled_scan_task())

@app.get("/health")
async def health_check():
    return {"status": "healthy", "version": "2.0.0", "platform": "SecureBuild Enterprise AppSec"}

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
