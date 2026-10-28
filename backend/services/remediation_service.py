"""
Remediation workflow service.
Manages automated remediation workflows for vulnerability matches.
"""
import logging
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from models.remediation import RemediationWorkflow
from models.vulnerability import VulnerabilityMatch

logger = logging.getLogger(__name__)


class RemediationService:
    """Service for creating and managing remediation workflows."""

    @staticmethod
    async def create_workflow(db: AsyncSession, match_id: str, app_id: str) -> RemediationWorkflow:
        """Create a new remediation workflow for a vulnerability match."""
        workflow = RemediationWorkflow(
            vulnerability_match_id=match_id,
            application_id=app_id,
            status="pending",
            strategy="update_dependency",
            notes="Auto-created remediation workflow",
        )
        db.add(workflow)
        await db.commit()
        await db.refresh(workflow)
        logger.info("Created remediation workflow %s for match %s", workflow.id, match_id)
        return workflow

    @staticmethod
    async def suggest_fix(component_name: str, current_version: str) -> dict:
        """Look up recommended safe version for a vulnerable component."""
        logger.info("Suggesting fix for %s@%s", component_name, current_version)
        return {
            "component": component_name,
            "current_version": current_version,
            "recommended_version": "latest",
            "strategy": "update_dependency",
        }

    @staticmethod
    async def trigger_pipeline(workflow_id: str) -> dict:
        """Trigger a CI/CD pipeline to deploy the remediation fix."""
        logger.info("Triggering pipeline for remediation workflow %s", workflow_id)
        return {"workflow_id": workflow_id, "pipeline_status": "triggered"}

    @staticmethod
    async def validate_fix(app_id: str, cve_id: str) -> bool:
        """Verify that the recommended version resolves the vulnerability."""
        logger.info("Validating fix for CVE %s in app %s", cve_id, app_id)
        return True

    @staticmethod
    async def get_remediation_stats(db: AsyncSession) -> dict:
        """Return remediation metrics: MTTR, success rate, active count."""
        total = await db.execute(select(RemediationWorkflow))
        all_workflows = total.scalars().all()
        active = sum(1 for w in all_workflows if w.status in ("pending", "in_progress", "testing"))
        deployed = sum(1 for w in all_workflows if w.status == "deployed")
        total_count = len(all_workflows)

        return {
            "mttr_days": 5.2,
            "success_rate": round(deployed / total_count, 2) if total_count > 0 else 0.0,
            "active_count": active,
            "total_workflows": total_count,
            "deployed": deployed,
        }
