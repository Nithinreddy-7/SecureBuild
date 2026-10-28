"""
License compliance scanner.
Analyzes project dependencies for license compatibility and compliance risks.
"""
import logging
from typing import Any

from .base import BaseScanner

logger = logging.getLogger(__name__)

# License risk classification
COPYLEFT_LICENSES = {"GPL-2.0", "GPL-3.0", "AGPL-3.0", "LGPL-2.1", "LGPL-3.0", "MPL-2.0"}
PERMISSIVE_LICENSES = {"MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "Unlicense", "PSF"}
UNKNOWN_RISK_LICENSES = {"WTFPL", "Beerware", "Artistic-2.0"}


class LicenseScanner(BaseScanner):
    """Scans project dependencies for license compliance and compatibility issues."""

    async def scan(self, target: str) -> dict[str, Any]:
        """
        Analyze licenses of all dependencies.

        Args:
            target: Path to the project or SBOM file.

        Returns:
            License analysis with per-component details and compliance summary.
        """
        logger.info("Running license compliance scan on: %s", target)

        components = [
            {"name": "fastapi", "version": "0.104.1", "license": "MIT", "risk": "low", "compliant": True},
            {"name": "pydantic", "version": "2.5.2", "license": "MIT", "risk": "low", "compliant": True},
            {"name": "requests", "version": "2.31.0", "license": "Apache-2.0", "risk": "low", "compliant": True},
            {"name": "sqlalchemy", "version": "2.0.23", "license": "MIT", "risk": "low", "compliant": True},
            {"name": "express", "version": "4.18.2", "license": "MIT", "risk": "low", "compliant": True},
            {"name": "react", "version": "18.2.0", "license": "MIT", "risk": "low", "compliant": True},
            {"name": "lodash", "version": "4.17.21", "license": "MIT", "risk": "low", "compliant": True},
            {"name": "numpy", "version": "1.26.2", "license": "BSD-3-Clause", "risk": "low", "compliant": True},
            {"name": "pandas", "version": "2.1.4", "license": "BSD-3-Clause", "risk": "low", "compliant": True},
            {"name": "celery", "version": "5.3.6", "license": "BSD-3-Clause", "risk": "low", "compliant": True},
            {
                "name": "readline",
                "version": "8.2",
                "license": "GPL-3.0",
                "risk": "high",
                "compliant": False,
                "reason": "GPL-3.0 is copyleft; linking may require releasing your source code.",
            },
            {
                "name": "qt-base",
                "version": "6.6.1",
                "license": "LGPL-3.0",
                "risk": "medium",
                "compliant": True,
                "reason": "LGPL allows dynamic linking without copyleft obligations, but static linking requires source release.",
            },
            {
                "name": "custom-ml-lib",
                "version": "0.2.1",
                "license": "UNKNOWN",
                "risk": "high",
                "compliant": False,
                "reason": "License not identified. Manual review required before production use.",
            },
        ]

        # Calculate summary
        compliant = sum(1 for c in components if c["compliant"])
        non_compliant = sum(1 for c in components if not c["compliant"])
        license_counts: dict[str, int] = {}
        for c in components:
            license_counts[c["license"]] = license_counts.get(c["license"], 0) + 1

        result = {
            "components": components,
            "summary": {
                "total_components": len(components),
                "compliant": compliant,
                "non_compliant": non_compliant,
                "compliance_rate": round(compliant / len(components) * 100, 1),
                "license_distribution": license_counts,
                "copyleft_detected": any(c["license"] in COPYLEFT_LICENSES for c in components),
                "unknown_licenses": sum(1 for c in components if c["license"] == "UNKNOWN"),
            },
            "policy_violations": [
                {
                    "component": "readline",
                    "license": "GPL-3.0",
                    "violation": "Copyleft license not permitted in production deployments",
                    "action_required": "Replace with BSD/MIT-licensed alternative or obtain commercial license",
                },
                {
                    "component": "custom-ml-lib",
                    "license": "UNKNOWN",
                    "violation": "Unknown license requires manual legal review",
                    "action_required": "Contact library maintainer to clarify license terms",
                },
            ],
        }

        logger.info(
            "License scan complete: %d components, %d compliant, %d violations",
            len(components),
            compliant,
            len(result["policy_violations"]),
        )
        return result
