"""
Risk scoring engine.
Computes composite risk scores for applications based on vulnerabilities,
environment, dependency freshness, and license risk.
"""
import logging
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from typing import Any

from models.application import Application
from models.vulnerability import Vulnerability, VulnerabilityMatch
from models.sbom import SBOM, SBOMComponent

logger = logging.getLogger(__name__)

# Severity weights for vulnerability score
SEVERITY_WEIGHTS = {"critical": 10, "high": 5, "medium": 2, "low": 1, "info": 0}

# Environment exposure multipliers
ENV_MULTIPLIERS = {"prod": 1.0, "staging": 0.6, "dev": 0.3}

# Component weights
W_VULN = 0.50
W_ENV = 0.20
W_DEP = 0.15
W_LIC = 0.15

# Risky licenses
COPYLEFT_LICENSES = {"GPL-2.0", "GPL-3.0", "AGPL-3.0", "LGPL-2.1", "LGPL-3.0"}


class RiskService:
    """Computes risk scores and generates risk matrices for applications."""

    @staticmethod
    async def calculate_risk_score(db: AsyncSession, app_id: str) -> float:
        """
        Calculate composite risk score (0-100) for an application.

        R = W_v * V + W_e * E + W_d * D + W_l * L

        Where:
            V = Vulnerability score (severity-weighted, normalized to 0-100)
            E = Environment multiplier (prod=1.0, staging=0.6, dev=0.3) * 100
            D = Dependency freshness score (0-100)
            L = License risk score (0-100)
        """
        app_result = await db.execute(
            select(Application).filter(Application.id == app_id)
        )
        app = app_result.scalar_one_or_none()
        if not app:
            return 0.0

        # --- V: Vulnerability Score ---
        vuln_score = 0.0
        matches_result = await db.execute(
            select(VulnerabilityMatch)
            .filter(VulnerabilityMatch.application_id == app_id)
            .filter(VulnerabilityMatch.status.in_(["open", "in_progress"]))
        )
        matches = matches_result.scalars().all()

        for match in matches:
            vuln_result = await db.execute(
                select(Vulnerability).filter(Vulnerability.id == match.vulnerability_id)
            )
            vuln = vuln_result.scalar_one_or_none()
            if vuln:
                vuln_score += SEVERITY_WEIGHTS.get(vuln.severity, 0)

        # Normalize: cap at 100 (20 critical vulns would hit 200, so normalize)
        v_normalized = min(vuln_score / 2.0, 100.0) if vuln_score > 0 else 0.0

        # --- E: Environment Exposure ---
        env_multiplier = ENV_MULTIPLIERS.get(app.environment, 0.5)
        e_score = env_multiplier * 100.0

        # --- D: Dependency Freshness ---
        # Approximate: count how many components exist (more deps = more risk surface)
        sbom_result = await db.execute(
            select(SBOM).filter(SBOM.application_id == app_id)
        )
        sbom = sbom_result.scalars().first()
        d_score = 30.0  # Default moderate
        if sbom:
            comp_count = await db.execute(
                select(func.count()).select_from(SBOMComponent).filter(
                    SBOMComponent.sbom_id == sbom.id
                )
            )
            total_deps = comp_count.scalar() or 0
            # More deps = higher freshness risk (simplified)
            d_score = min(total_deps * 5.0, 100.0)

        # --- L: License Risk ---
        l_score = 0.0
        if sbom:
            comps_result = await db.execute(
                select(SBOMComponent).filter(SBOMComponent.sbom_id == sbom.id)
            )
            for comp in comps_result.scalars().all():
                if comp.license in COPYLEFT_LICENSES:
                    l_score += 20.0
                elif comp.license == "UNKNOWN" or comp.license is None:
                    l_score += 15.0
        l_score = min(l_score, 100.0)

        # --- Composite Score ---
        risk = W_VULN * v_normalized + W_ENV * e_score + W_DEP * d_score + W_LIC * l_score
        return round(min(risk, 100.0), 1)

    @staticmethod
    async def generate_risk_matrix(db: AsyncSession) -> list[dict[str, Any]]:
        """Generate a risk matrix showing all applications and their risk scores."""
        result = await db.execute(select(Application).filter(Application.status == "active"))
        apps = result.scalars().all()

        matrix = []
        for app in apps:
            score = await RiskService.calculate_risk_score(db, app.id)
            matrix.append({
                "application_id": app.id,
                "application_name": app.name,
                "environment": app.environment,
                "risk_score": score,
                "risk_level": (
                    "critical" if score >= 80 else
                    "high" if score >= 60 else
                    "medium" if score >= 40 else
                    "low"
                ),
            })
        return sorted(matrix, key=lambda x: x["risk_score"], reverse=True)
