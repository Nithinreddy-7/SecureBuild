import hashlib
import json
import uuid
from datetime import datetime
from typing import Dict, Any
from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from models.application import Application
from models.sbom import SBOM, SBOMComponent


class SBOMService:
    @staticmethod
    async def generate_sbom(db: AsyncSession, app_id: str, fmt: str = "cyclonedx") -> SBOM:
        """Generate and persist a CycloneDX 1.5 SBOM record for an existing application."""
        app_res = await db.execute(
            select(Application).filter((Application.id == app_id) | (Application.name == app_id))
        )
        app = app_res.scalar_one_or_none()
        if not app:
            raise HTTPException(status_code=404, detail="Application not found")

        content: Dict[str, Any] = {
            "bomFormat": "CycloneDX" if fmt.lower() == "cyclonedx" else "SPDX",
            "specVersion": "1.5",
            "serialNumber": f"urn:uuid:{uuid.uuid4()}",
            "version": 1,
            "metadata": {
                "timestamp": datetime.utcnow().isoformat(),
                "component": {"name": app.name, "type": "application"},
            },
            "components": [],
        }
        checksum = f"sha256:{hashlib.sha256(json.dumps(content, sort_keys=True).encode('utf-8')).hexdigest()}"
        sbom = SBOM(
            application_id=app.id,
            format=fmt.lower(),
            version="1.5",
            generated_at=datetime.utcnow(),
            content=content,
            checksum=checksum,
        )
        db.add(sbom)
        await db.commit()
        await db.refresh(sbom)
        return sbom

    @staticmethod
    async def parse_sbom(
        db: AsyncSession,
        application_id: str,
        content: Dict[str, Any],
        fmt: str = "cyclonedx",
    ) -> SBOM:
        """Persist an uploaded SBOM and extract components into SBOMComponent records."""
        app_res = await db.execute(
            select(Application).filter((Application.id == application_id) | (Application.name == application_id))
        )
        app = app_res.scalar_one_or_none()
        if not app:
            raise HTTPException(status_code=404, detail="Application not found")

        checksum = f"sha256:{hashlib.sha256(json.dumps(content, sort_keys=True).encode('utf-8')).hexdigest()}"
        sbom = SBOM(
            application_id=app.id,
            format=fmt.lower(),
            version=str(content.get("specVersion", "1.5")),
            generated_at=datetime.utcnow(),
            content=content,
            checksum=checksum,
        )
        db.add(sbom)
        await db.flush()

        raw_components = content.get("components", []) if isinstance(content, dict) else []
        for comp in raw_components[:500]:
            if not isinstance(comp, dict) or not comp.get("name"):
                continue
            licenses = comp.get("licenses", [])
            lic_name = "UNKNOWN"
            if isinstance(licenses, list) and licenses:
                first_lic = licenses[0]
                if isinstance(first_lic, dict):
                    lic_obj = first_lic.get("license") or {}
                    lic_name = lic_obj.get("id") or lic_obj.get("name") or "UNKNOWN"
            db.add(
                SBOMComponent(
                    sbom_id=sbom.id,
                    name=str(comp.get("name")),
                    version=str(comp.get("version") or "unknown"),
                    purl=comp.get("purl"),
                    type=str(comp.get("type") or "library"),
                    license=str(lic_name),
                    supplier=str(comp.get("publisher") or "open-source"),
                )
            )
        await db.commit()
        await db.refresh(sbom)
        return sbom

    @staticmethod
    def diff_sboms(sbom1: dict, sbom2: dict) -> dict:
        return {"added": [], "removed": [], "changed": []}
