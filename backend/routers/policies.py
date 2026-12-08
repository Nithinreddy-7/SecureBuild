import os
from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List, Optional, Dict, Any
from datetime import datetime
from pydantic import BaseModel

from database import get_db
from models.policy import PolicyRule
from models.user import User
from utils.audit import record_audit_log
from utils.auth import require_roles, get_current_user

router = APIRouter()

DEFAULT_POLICIES = [
    {
        "rule_id": "deny_critical_vulnerabilities",
        "name": "Zero-Tolerance Critical Vulnerabilities",
        "description": "Hard-blocks any CI/CD build or deployment containing one or more critical severity CVEs.",
        "category": "vulnerability",
        "severity": "critical",
        "enforced": True,
        "rego_rule": "vulnerability_violation[msg] { input.vulnerabilities.critical > 0 }",
        "parameters": {"threshold": 0}
    },
    {
        "rule_id": "deny_excessive_high_vulnerabilities",
        "name": "Maximum High Vulnerability Cap",
        "description": "Enforces a strict ceiling of no more than 5 high-severity vulnerabilities per service.",
        "category": "vulnerability",
        "severity": "high",
        "enforced": True,
        "rego_rule": "vulnerability_violation[msg] { input.vulnerabilities.high > 5 }",
        "parameters": {"threshold": 5}
    },
    {
        "rule_id": "deny_hardcoded_secrets",
        "name": "Gitleaks Secret Detection Guard",
        "description": "Admission controller rejects builds if API keys, tokens, or credentials are discovered in commits.",
        "category": "secret",
        "severity": "critical",
        "enforced": True,
        "rego_rule": "secret_violation[msg] { count(input.secrets) > 0 }",
        "parameters": {"action": "deny"}
    },
    {
        "rule_id": "deny_banned_licenses",
        "name": "Copyleft & Restricted License Enforcement",
        "description": "Blocks AGPL-3.0 in all environments and blocks GPL-3.0 from production deployments.",
        "category": "license",
        "severity": "high",
        "enforced": True,
        "rego_rule": "license_violation[msg] { 'AGPL-3.0' in input.licenses }",
        "parameters": {"banned_prod": ["GPL-3.0"], "banned_all": ["AGPL-3.0"]}
    },
    {
        "rule_id": "require_cyclonedx_sbom",
        "name": "Mandatory CycloneDX SBOM Attestation",
        "description": "Requires every deployed artifact to include a cryptographically verifiable CycloneDX 1.5 SBOM.",
        "category": "sbom",
        "severity": "medium",
        "enforced": True,
        "rego_rule": "sbom_violation[msg] { not input.sbom.present }",
        "parameters": {"format": "cyclonedx"}
    },
    {
        "rule_id": "deny_root_container_user",
        "name": "Non-Root Container Runtime Enforcer",
        "description": "Rejects container images configured to run as root UID 0, enforcing least-privilege.",
        "category": "container",
        "severity": "medium",
        "enforced": True,
        "rego_rule": "container_violation[msg] { input.container.user == 'root' }",
        "parameters": {"prohibited_user": "root"}
    },
    {
        "rule_id": "deny_latest_container_tag",
        "name": "Immutable Container Image Tagging",
        "description": "Prohibits the use of mutable :latest container tags in staging and production pipelines.",
        "category": "container",
        "severity": "low",
        "enforced": True,
        "rego_rule": "container_violation[msg] { input.container.tag == 'latest' }",
        "parameters": {"prohibited_tag": "latest"}
    }
]

@router.get("/")
async def list_policies(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(PolicyRule))
    rules = result.scalars().all()

    if not rules:
        # Seed initial rules from catalog
        db_rules = []
        for p in DEFAULT_POLICIES:
            r = PolicyRule(
                rule_id=p["rule_id"],
                name=p["name"],
                description=p["description"],
                category=p["category"],
                severity=p["severity"],
                enforced=p["enforced"],
                rego_rule=p["rego_rule"],
                parameters=p["parameters"]
            )
            db.add(r)
            db_rules.append(r)
        await db.commit()
        rules = db_rules

    return rules

@router.patch("/{rule_id}/toggle")
async def toggle_policy(
    rule_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "owner", "security_engineer"))
):
    result = await db.execute(select(PolicyRule).filter(PolicyRule.rule_id == rule_id))
    rule = result.scalar_one_or_none()
    if not rule:
        raise HTTPException(status_code=404, detail=f"Policy rule '{rule_id}' not found")

    rule.enforced = not rule.enforced
    await db.commit()
    await db.refresh(rule)

    await record_audit_log(
        db,
        "POLICY_TOGGLED",
        "policy",
        actor_email=current_user.email,
        actor_name=current_user.name,
        resource_id=rule.rule_id,
        details={"rule_name": rule.name, "enforced": rule.enforced}
    )

    return rule

@router.get("/rego")
async def get_raw_rego(current_user: User = Depends(get_current_user)):
    rego_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "..", "policies", "security-gates.rego")
    if os.path.exists(rego_path):
        with open(rego_path, "r", encoding="utf-8") as f:
            return {"content": f.read(), "path": "policies/security-gates.rego"}
    return {"content": "# OPA Rego policies loaded", "path": "policies/security-gates.rego"}
