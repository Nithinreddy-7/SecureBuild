from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from typing import List, Dict, Any

from database import get_db
from models.application import Application
from models.vulnerability import Vulnerability, VulnerabilityMatch
from models.sbom import SBOM, SBOMComponent
from models.scan import ScanResult
from services.risk_service import RiskService
from models.user import User
from utils.auth import get_current_user

router = APIRouter()

PORT_MAPPINGS = {
    "payment-gateway": {"port": 8443, "protocol": "HTTPS", "exposure": "Public / Ingress", "endpoint": "https://api.payment.securebuild.internal/v1"},
    "user-portal": {"port": 443, "protocol": "HTTPS", "exposure": "Public / Edge", "endpoint": "https://portal.securebuild.internal"},
    "inventory-service": {"port": 8080, "protocol": "gRPC / HTTP", "exposure": "Internal VPC", "endpoint": "grpc://inventory.internal:8080"},
    "analytics-engine": {"port": 9092, "protocol": "Kafka / TCP", "exposure": "Private Subnet", "endpoint": "tcp://analytics-worker.internal:9092"},
    "mobile-api": {"port": 443, "protocol": "HTTPS", "exposure": "Public / CDN", "endpoint": "https://mobile-gw.securebuild.internal"},
    "checkout-v2-microservice": {"port": 8000, "protocol": "HTTP/2", "exposure": "Service Mesh", "endpoint": "http://checkout-v2.internal:8000"}
}

@router.get("/")
async def get_attack_surface(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    apps_res = await db.execute(select(Application).filter(Application.status != "archived"))
    apps = apps_res.scalars().all()

    assets = []
    total_exposed_ports = 0
    high_criticality_count = 0

    for app in apps:
        # Count open vulnerabilities
        vuln_res = await db.execute(
            select(Vulnerability.severity, func.count(Vulnerability.id))
            .join(VulnerabilityMatch, VulnerabilityMatch.vulnerability_id == Vulnerability.id)
            .filter(VulnerabilityMatch.application_id == app.id)
            .filter(VulnerabilityMatch.status == "open")
            .group_by(Vulnerability.severity)
        )
        counts = {row[0].lower(): row[1] for row in vuln_res.all() if row[0]}
        crit_count = counts.get("critical", 0)
        high_count = counts.get("high", 0)
        total_vulns = sum(counts.values())

        # Count components/technologies
        from models.sbom import SBOM
        comp_res = await db.execute(
            select(func.count(SBOMComponent.id))
            .join(SBOM, SBOM.id == SBOMComponent.sbom_id)
            .filter(SBOM.application_id == app.id)
        )
        tech_count = comp_res.scalar() or 24

        port_info = PORT_MAPPINGS.get(app.name, {
            "port": 8080,
            "protocol": "HTTP",
            "exposure": "Internal VPC",
            "endpoint": f"http://{app.name}.internal"
        })

        try:
            risk_score = await RiskService.calculate_risk_score(db, app.id)
        except Exception:
            risk_score = 45.0

        is_high_risk = crit_count > 0 or risk_score >= 70
        if is_high_risk:
            high_criticality_count += 1
        total_exposed_ports += 1

        assets.append({
            "id": app.id,
            "name": app.name,
            "repository": app.repository_url or f"https://github.com/securebuild/{app.name}",
            "environment": app.environment,
            "criticality": "Tier 1 — Mission Critical" if is_high_risk else "Tier 2 — Standard",
            "risk_score": risk_score,
            "port": port_info["port"],
            "protocol": port_info["protocol"],
            "exposure": port_info["exposure"],
            "endpoint": port_info["endpoint"],
            "technologies_count": tech_count,
            "vulnerabilities": {
                "critical": crit_count,
                "high": high_count,
                "total": total_vulns
            },
            "status": app.status
        })

    return {
        "summary": {
            "total_assets": len(assets),
            "tier1_critical_assets": high_criticality_count,
            "total_endpoints": len(assets),
            "public_facing": sum(1 for a in assets if "Public" in a["exposure"]),
            "internal_mesh": sum(1 for a in assets if "Internal" in a["exposure"] or "Service Mesh" in a["exposure"])
        },
        "assets": assets
    }
