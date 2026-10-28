"""
SecureBuild Database Seed Script
Populates the database with realistic demo data for development and demonstration.
"""
import asyncio
import logging
import uuid
from datetime import datetime, timedelta, timezone

from database import engine, AsyncSessionLocal, Base
from models.application import Application
from models.sbom import SBOM, SBOMComponent
from models.vulnerability import Vulnerability, VulnerabilityMatch
from models.scan import ScanResult
from models.remediation import RemediationWorkflow
from models.pipeline import PipelineRun

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Base timestamp: September 27, 2026 12:00 UTC
NOW = datetime(2026, 9, 27, 12, 0, 0, tzinfo=timezone.utc)


def uid() -> str:
    return str(uuid.uuid4())


# ---------------------------------------------------------------------------
# Application definitions
# ---------------------------------------------------------------------------
APP_DEFS = [
    {
        "name": "payment-gateway",
        "repository_url": "https://github.com/acme-corp/payment-gateway",
        "description": "Core payment processing service handling Stripe/PayPal integrations",
        "environment": "prod",
        "status": "active",
        "language": "Python",
        "framework": "FastAPI",
    },
    {
        "name": "user-portal",
        "repository_url": "https://github.com/acme-corp/user-portal",
        "description": "Customer-facing web portal for account management",
        "environment": "prod",
        "status": "active",
        "language": "JavaScript",
        "framework": "React",
    },
    {
        "name": "inventory-service",
        "repository_url": "https://github.com/acme-corp/inventory-service",
        "description": "Warehouse inventory tracking and stock management microservice",
        "environment": "staging",
        "status": "active",
        "language": "Go",
        "framework": "Gin",
    },
    {
        "name": "analytics-engine",
        "repository_url": "https://github.com/acme-corp/analytics-engine",
        "description": "Data analytics pipeline for business intelligence dashboards",
        "environment": "dev",
        "status": "active",
        "language": "Python",
        "framework": "Flask",
    },
    {
        "name": "mobile-api",
        "repository_url": "https://github.com/acme-corp/mobile-api",
        "description": "REST API backend for iOS and Android mobile applications",
        "environment": "prod",
        "status": "active",
        "language": "TypeScript",
        "framework": "NestJS",
    },
]

# ---------------------------------------------------------------------------
# SBOM component definitions per application
# ---------------------------------------------------------------------------
COMPONENTS = {
    "payment-gateway": [
        ("fastapi", "0.104.1", "library", "MIT", "pkg:pypi/fastapi@0.104.1"),
        ("pydantic", "2.5.2", "library", "MIT", "pkg:pypi/pydantic@2.5.2"),
        ("uvicorn", "0.24.0", "library", "BSD-3-Clause", "pkg:pypi/uvicorn@0.24.0"),
        ("requests", "2.31.0", "library", "Apache-2.0", "pkg:pypi/requests@2.31.0"),
        ("certifi", "2023.7.22", "library", "MPL-2.0", "pkg:pypi/certifi@2023.7.22"),
        ("cryptography", "41.0.7", "library", "Apache-2.0", "pkg:pypi/cryptography@41.0.7"),
        ("sqlalchemy", "2.0.23", "library", "MIT", "pkg:pypi/sqlalchemy@2.0.23"),
        ("stripe", "7.8.0", "library", "MIT", "pkg:pypi/stripe@7.8.0"),
        ("tqdm", "4.66.1", "library", "MPL-2.0", "pkg:pypi/tqdm@4.66.1"),
        ("python", "3.11.7", "os", "PSF", "pkg:generic/python@3.11.7"),
    ],
    "user-portal": [
        ("react", "18.2.0", "framework", "MIT", "pkg:npm/react@18.2.0"),
        ("react-dom", "18.2.0", "framework", "MIT", "pkg:npm/react-dom@18.2.0"),
        ("express", "4.18.2", "library", "MIT", "pkg:npm/express@4.18.2"),
        ("axios", "1.6.2", "library", "MIT", "pkg:npm/axios@1.6.2"),
        ("jsonwebtoken", "9.0.2", "library", "MIT", "pkg:npm/jsonwebtoken@9.0.2"),
        ("follow-redirects", "1.15.3", "library", "MIT", "pkg:npm/follow-redirects@1.15.3"),
        ("braces", "3.0.2", "library", "MIT", "pkg:npm/braces@3.0.2"),
        ("ws", "8.14.2", "library", "MIT", "pkg:npm/ws@8.14.2"),
        ("path-to-regexp", "6.2.1", "library", "MIT", "pkg:npm/path-to-regexp@6.2.1"),
        ("cookie", "0.6.0", "library", "MIT", "pkg:npm/cookie@0.6.0"),
        ("cross-spawn", "7.0.3", "library", "MIT", "pkg:npm/cross-spawn@7.0.3"),
        ("lodash", "4.17.21", "library", "MIT", "pkg:npm/lodash@4.17.21"),
    ],
    "inventory-service": [
        ("gin", "1.9.1", "framework", "MIT", "pkg:golang/github.com/gin-gonic/gin@1.9.1"),
        ("gorm", "1.25.5", "library", "MIT", "pkg:golang/gorm.io/gorm@1.25.5"),
        ("go-redis", "9.3.0", "library", "BSD-2-Clause", "pkg:golang/github.com/redis/go-redis@9.3.0"),
        ("zap", "1.26.0", "library", "MIT", "pkg:golang/go.uber.org/zap@1.26.0"),
        ("viper", "1.18.1", "library", "MIT", "pkg:golang/github.com/spf13/viper@1.18.1"),
    ],
    "analytics-engine": [
        ("flask", "3.0.0", "framework", "BSD-3-Clause", "pkg:pypi/flask@3.0.0"),
        ("pandas", "2.1.4", "library", "BSD-3-Clause", "pkg:pypi/pandas@2.1.4"),
        ("numpy", "1.26.2", "library", "BSD-3-Clause", "pkg:pypi/numpy@1.26.2"),
        ("scikit-learn", "1.3.2", "library", "BSD-3-Clause", "pkg:pypi/scikit-learn@1.3.2"),
        ("requests", "2.31.0", "library", "Apache-2.0", "pkg:pypi/requests@2.31.0"),
        ("certifi", "2023.7.22", "library", "MPL-2.0", "pkg:pypi/certifi@2023.7.22"),
        ("matplotlib", "3.8.2", "library", "PSF", "pkg:pypi/matplotlib@3.8.2"),
        ("celery", "5.3.6", "library", "BSD-3-Clause", "pkg:pypi/celery@5.3.6"),
    ],
    "mobile-api": [
        ("@nestjs/core", "10.2.10", "framework", "MIT", "pkg:npm/@nestjs/core@10.2.10"),
        ("@nestjs/common", "10.2.10", "framework", "MIT", "pkg:npm/@nestjs/common@10.2.10"),
        ("express", "4.18.2", "library", "MIT", "pkg:npm/express@4.18.2"),
        ("typeorm", "0.3.17", "library", "MIT", "pkg:npm/typeorm@0.3.17"),
        ("bcrypt", "5.1.1", "library", "MIT", "pkg:npm/bcrypt@5.1.1"),
        ("ws", "8.14.2", "library", "MIT", "pkg:npm/ws@8.14.2"),
        ("cross-spawn", "7.0.3", "library", "MIT", "pkg:npm/cross-spawn@7.0.3"),
        ("cookie", "0.6.0", "library", "MIT", "pkg:npm/cookie@0.6.0"),
        ("pg", "8.11.3", "library", "MIT", "pkg:npm/pg@8.11.3"),
        ("passport", "0.7.0", "library", "MIT", "pkg:npm/passport@0.7.0"),
    ],
}

# ---------------------------------------------------------------------------
# Vulnerability definitions (real CVE IDs with accurate-ish data)
# ---------------------------------------------------------------------------
VULN_DEFS = [
    {
        "cve_id": "CVE-2024-39689",
        "title": "Improper certificate verification in certifi",
        "description": "certifi before 2024.07.04 does not properly remove a revoked root certificate, "
                       "allowing man-in-the-middle attacks via a compromised Sectigo CA.",
        "severity": "high",
        "cvss_score": 7.5,
        "source": "NVD",
        "affected_packages": [{"name": "certifi", "ecosystem": "PyPI", "versions": ["< 2024.7.4"]}],
        "references": ["https://nvd.nist.gov/vuln/detail/CVE-2024-39689"],
        "status": "confirmed",
    },
    {
        "cve_id": "CVE-2024-35195",
        "title": "Session credential leak via redirects in requests",
        "description": "Requests library before 2.32.0 leaks Proxy-Authorization headers to destination "
                       "servers on cross-origin redirects, enabling credential theft.",
        "severity": "critical",
        "cvss_score": 9.1,
        "source": "GitHub",
        "affected_packages": [{"name": "requests", "ecosystem": "PyPI", "versions": ["< 2.32.0"]}],
        "references": ["https://nvd.nist.gov/vuln/detail/CVE-2024-35195"],
        "status": "confirmed",
    },
    {
        "cve_id": "CVE-2024-34062",
        "title": "Arbitrary command execution in tqdm",
        "description": "tqdm before 4.66.3 allows arbitrary code execution via crafted Jupyter notebook "
                       "cells due to improper input sanitisation.",
        "severity": "medium",
        "cvss_score": 5.5,
        "source": "NVD",
        "affected_packages": [{"name": "tqdm", "ecosystem": "PyPI", "versions": ["< 4.66.3"]}],
        "references": ["https://nvd.nist.gov/vuln/detail/CVE-2024-34062"],
        "status": "new",
    },
    {
        "cve_id": "CVE-2024-28849",
        "title": "Proxy-Authorization header leak in follow-redirects",
        "description": "follow-redirects before 1.15.6 leaks the Proxy-Authorization header across hosts "
                       "when following a redirect, exposing credentials.",
        "severity": "high",
        "cvss_score": 8.1,
        "source": "GitHub",
        "affected_packages": [{"name": "follow-redirects", "ecosystem": "npm", "versions": ["< 1.15.6"]}],
        "references": ["https://nvd.nist.gov/vuln/detail/CVE-2024-28849"],
        "status": "confirmed",
    },
    {
        "cve_id": "CVE-2024-4068",
        "title": "Denial of Service via uncontrolled resource consumption in braces",
        "description": "braces before 3.0.3 allows CPU-bound DoS when parsing deeply nested brace "
                       "expansion patterns, causing excessive backtracking.",
        "severity": "medium",
        "cvss_score": 6.0,
        "source": "NVD",
        "affected_packages": [{"name": "braces", "ecosystem": "npm", "versions": ["< 3.0.3"]}],
        "references": ["https://nvd.nist.gov/vuln/detail/CVE-2024-4068"],
        "status": "new",
    },
    {
        "cve_id": "CVE-2024-37890",
        "title": "Denial of Service in ws WebSocket library",
        "description": "ws (WebSocket) before 8.17.1 allows DoS when a client sends a request with "
                       "multiple HTTP headers of the same name, exhausting server memory.",
        "severity": "high",
        "cvss_score": 7.5,
        "source": "GitHub",
        "affected_packages": [{"name": "ws", "ecosystem": "npm", "versions": ["< 8.17.1"]}],
        "references": ["https://nvd.nist.gov/vuln/detail/CVE-2024-37890"],
        "status": "confirmed",
    },
    {
        "cve_id": "CVE-2024-29041",
        "title": "Open Redirect in Express.js",
        "description": "Express.js before 4.19.2 is vulnerable to open redirect when URL is crafted "
                       "with backslashes, bypassing hostname validation.",
        "severity": "critical",
        "cvss_score": 9.8,
        "source": "NVD",
        "affected_packages": [{"name": "express", "ecosystem": "npm", "versions": ["< 4.19.2"]}],
        "references": ["https://nvd.nist.gov/vuln/detail/CVE-2024-29041"],
        "status": "confirmed",
    },
    {
        "cve_id": "CVE-2024-21538",
        "title": "Regular expression DoS in cross-spawn",
        "description": "cross-spawn before 7.0.5 is vulnerable to ReDoS when parsing Windows commands "
                       "with crafted arguments containing special characters.",
        "severity": "high",
        "cvss_score": 8.8,
        "source": "GitHub",
        "affected_packages": [{"name": "cross-spawn", "ecosystem": "npm", "versions": ["< 7.0.5"]}],
        "references": ["https://nvd.nist.gov/vuln/detail/CVE-2024-21538"],
        "status": "analyzing",
    },
    {
        "cve_id": "CVE-2024-45296",
        "title": "ReDoS in path-to-regexp",
        "description": "path-to-regexp before 6.3.0 and 8.0.0 is vulnerable to ReDoS when parsing "
                       "route patterns with repetitive backtracking segments.",
        "severity": "medium",
        "cvss_score": 6.5,
        "source": "NVD",
        "affected_packages": [{"name": "path-to-regexp", "ecosystem": "npm", "versions": ["< 6.3.0"]}],
        "references": ["https://nvd.nist.gov/vuln/detail/CVE-2024-45296"],
        "status": "new",
    },
    {
        "cve_id": "CVE-2024-47764",
        "title": "Prototype pollution in cookie module",
        "description": "cookie before 0.7.0 allows prototype pollution when parsing cookie strings "
                       "with __proto__ keys, enabling property injection.",
        "severity": "low",
        "cvss_score": 3.5,
        "source": "NVD",
        "affected_packages": [{"name": "cookie", "ecosystem": "npm", "versions": ["< 0.7.0"]}],
        "references": ["https://nvd.nist.gov/vuln/detail/CVE-2024-47764"],
        "status": "new",
    },
]

# Map package names to CVE IDs for automatic matching
PKG_TO_CVE = {}
for v in VULN_DEFS:
    for pkg in v["affected_packages"]:
        PKG_TO_CVE.setdefault(pkg["name"], []).append(v["cve_id"])


async def seed_data():
    """Seed the database with comprehensive demo data."""
    logger.info("Dropping and recreating all tables...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncSessionLocal() as session:
        # ----- Applications -----
        apps: dict[str, Application] = {}
        for ad in APP_DEFS:
            app = Application(
                id=uid(),
                created_at=NOW - timedelta(days=90),
                updated_at=NOW - timedelta(hours=2),
                **ad,
            )
            session.add(app)
            apps[ad["name"]] = app
        await session.flush()
        logger.info("✓ Created %d applications", len(apps))

        # ----- Vulnerabilities -----
        vulns: dict[str, Vulnerability] = {}
        for vd in VULN_DEFS:
            vuln = Vulnerability(
                id=uid(),
                published_at=NOW - timedelta(days=30 + hash(vd["cve_id"]) % 60),
                updated_at=NOW - timedelta(days=hash(vd["cve_id"]) % 10),
                **vd,
            )
            session.add(vuln)
            vulns[vd["cve_id"]] = vuln
        await session.flush()
        logger.info("✓ Created %d vulnerabilities", len(vulns))

        # ----- SBOMs & Components -----
        all_components: dict[str, list[SBOMComponent]] = {}
        for app_name, comp_list in COMPONENTS.items():
            app = apps[app_name]
            sbom = SBOM(
                id=uid(),
                application_id=app.id,
                format="cyclonedx",
                version="1.5",
                generated_at=NOW - timedelta(hours=6),
                content={"bomFormat": "CycloneDX", "specVersion": "1.5", "components": []},
                checksum=f"sha256:{uuid.uuid4().hex}",
            )
            session.add(sbom)
            await session.flush()

            components = []
            for name, version, comp_type, license_, purl in comp_list:
                comp = SBOMComponent(
                    id=uid(),
                    sbom_id=sbom.id,
                    name=name,
                    version=version,
                    purl=purl,
                    type=comp_type,
                    license=license_,
                    supplier="open-source",
                )
                session.add(comp)
                components.append(comp)
            all_components[app_name] = components
        await session.flush()
        logger.info("✓ Created SBOMs and components for %d apps", len(COMPONENTS))

        # ----- Vulnerability Matches -----
        match_count = 0
        remediation_statuses = ["pending", "in_progress", "testing", "validated", "deployed"]
        for app_name, components in all_components.items():
            app = apps[app_name]
            for comp in components:
                matched_cves = PKG_TO_CVE.get(comp.name, [])
                for cve_id in matched_cves:
                    vuln = vulns[cve_id]
                    vm = VulnerabilityMatch(
                        id=uid(),
                        vulnerability_id=vuln.id,
                        sbom_component_id=comp.id,
                        application_id=app.id,
                        status="open" if vuln.status != "resolved" else "resolved",
                        detected_at=NOW - timedelta(days=15 + match_count % 20),
                        match_confidence=0.95 if vuln.severity in ("critical", "high") else 0.85,
                    )
                    session.add(vm)
                    match_count += 1

                    # Create remediation workflow for critical/high matches
                    if vuln.severity in ("critical", "high") and match_count <= 8:
                        rem_status = remediation_statuses[match_count % len(remediation_statuses)]
                        rw = RemediationWorkflow(
                            id=uid(),
                            vulnerability_match_id=vm.id,
                            application_id=app.id,
                            status=rem_status,
                            strategy="update_dependency",
                            recommended_version=comp.version.split(".")[0] + ".99.0",
                            current_version=comp.version,
                            created_at=NOW - timedelta(days=5 + match_count % 10),
                            updated_at=NOW - timedelta(hours=match_count * 3),
                            notes=f"Auto-generated remediation for {cve_id} in {comp.name}",
                        )
                        session.add(rw)
        await session.flush()
        logger.info("✓ Created %d vulnerability matches with remediations", match_count)

        # ----- Scan Results -----
        scan_types = ["dependency", "container", "secret", "sast", "license"]
        for app_name, app in apps.items():
            for i, scan_type in enumerate(scan_types):
                critical = 1 if scan_type == "dependency" and app.environment == "prod" else 0
                high = 2 + i % 3
                medium = 5 + i % 4
                low = 3 + i % 5
                scan = ScanResult(
                    id=uid(),
                    application_id=app.id,
                    scan_type=scan_type,
                    status="completed",
                    started_at=NOW - timedelta(hours=8 + i),
                    completed_at=NOW - timedelta(hours=7 + i),
                    findings_count=critical + high + medium + low,
                    critical_count=critical,
                    high_count=high,
                    medium_count=medium,
                    low_count=low,
                    findings=[
                        {
                            "id": uid(),
                            "type": scan_type,
                            "severity": "high",
                            "title": f"Finding in {app_name}",
                            "description": f"Simulated {scan_type} finding",
                        }
                    ],
                )
                session.add(scan)
        logger.info("✓ Created scan results for all applications")

        # ----- Pipeline Runs -----
        pipeline_configs = [
            ("payment-gateway", "jenkins", "webhook", "success"),
            ("payment-gateway", "jenkins", "remediation", "running"),
            ("user-portal", "gitlab", "webhook", "success"),
            ("user-portal", "gitlab", "manual", "failed"),
            ("inventory-service", "gitlab", "webhook", "success"),
            ("mobile-api", "jenkins", "webhook", "success"),
            ("analytics-engine", "gitlab", "manual", "pending"),
        ]
        for i, (app_name, pipe_type, trigger, status) in enumerate(pipeline_configs):
            app = apps[app_name]
            stages = [
                {"name": "checkout", "status": "success", "duration_s": 5},
                {"name": "secret-scan", "status": "success", "duration_s": 12},
                {"name": "sbom-generation", "status": "success", "duration_s": 18},
                {"name": "sast-scan", "status": "success", "duration_s": 45},
                {"name": "dependency-scan", "status": "success", "duration_s": 30},
                {"name": "build", "status": "success" if status != "failed" else "failed", "duration_s": 60},
                {"name": "container-scan", "status": "success" if status == "success" else "pending", "duration_s": 25},
                {"name": "test", "status": "success" if status == "success" else "pending", "duration_s": 120},
                {"name": "security-gate", "status": "success" if status == "success" else "pending", "duration_s": 5},
                {"name": "deploy", "status": "success" if status == "success" else "pending", "duration_s": 30},
            ]
            pr = PipelineRun(
                id=uid(),
                application_id=app.id,
                pipeline_type=pipe_type,
                trigger=trigger,
                status=status,
                started_at=NOW - timedelta(hours=12 + i * 4),
                completed_at=(NOW - timedelta(hours=11 + i * 4)) if status in ("success", "failed") else None,
                stages=stages,
                artifacts=[
                    {"name": "sbom.json", "type": "sbom", "size_kb": 245},
                    {"name": "trivy-report.json", "type": "scan-report", "size_kb": 89},
                    {"name": "grype-report.json", "type": "scan-report", "size_kb": 67},
                ],
            )
            session.add(pr)
        logger.info("✓ Created %d pipeline runs", len(pipeline_configs))

        await session.commit()
        logger.info("✅ Database seeding complete!")


if __name__ == "__main__":
    asyncio.run(seed_data())
