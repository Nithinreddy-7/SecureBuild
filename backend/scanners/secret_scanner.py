"""
Secret detection scanner.
Simulates Gitleaks-style scanning for hardcoded credentials and sensitive data.
"""
import logging
from typing import Any

from .base import BaseScanner

logger = logging.getLogger(__name__)


class SecretScanner(BaseScanner):
    """Scans source code and repository history for hardcoded secrets and credentials."""

    async def scan(self, target: str) -> list[dict[str, Any]]:
        """
        Scan for hardcoded secrets in source code.

        Args:
            target: Path to the repository or source directory.

        Returns:
            List of secret detection findings with location and rule details.
        """
        logger.info("Running secret detection scan on: %s", target)

        findings = [
            {
                "rule_id": "generic-api-key",
                "category": "api-key",
                "severity": "high",
                "description": "Generic API Key detected",
                "secret": "sk_live_51M****...****xR7z",  # Redacted
                "file": "src/config/payment.ts",
                "line": 23,
                "column": 18,
                "commit": "a8f3c2d1e5b6",
                "author": "dev@example.com",
                "date": "2026-09-15T14:23:00Z",
                "entropy": 4.82,
                "match": 'STRIPE_KEY = "sk_live_51M..."',
            },
            {
                "rule_id": "aws-access-key-id",
                "category": "cloud-credentials",
                "severity": "critical",
                "description": "AWS Access Key ID detected",
                "secret": "AKIA****...****Q7NV",
                "file": "deploy/scripts/backup.sh",
                "line": 8,
                "column": 22,
                "commit": "b7e4d3c2f1a0",
                "author": "ops@example.com",
                "date": "2026-08-28T09:15:00Z",
                "entropy": 3.95,
                "match": 'AWS_ACCESS_KEY_ID="AKIA..."',
            },
            {
                "rule_id": "private-key",
                "category": "private-key",
                "severity": "critical",
                "description": "RSA Private Key detected",
                "secret": "-----BEGIN RSA PRIVATE KEY-----",
                "file": "certs/server.key",
                "line": 1,
                "column": 1,
                "commit": "c6d5e4f3a2b1",
                "author": "dev@example.com",
                "date": "2026-07-10T11:00:00Z",
                "entropy": 5.91,
                "match": "-----BEGIN RSA PRIVATE KEY-----",
            },
            {
                "rule_id": "database-url",
                "category": "database",
                "severity": "high",
                "description": "Database connection string with credentials",
                "secret": "postgres://admin:****@prod-db.internal:5432/maindb",
                "file": "docker-compose.prod.yml",
                "line": 15,
                "column": 28,
                "commit": "d5e4f3c2b1a0",
                "author": "devops@example.com",
                "date": "2026-09-01T16:42:00Z",
                "entropy": 4.13,
                "match": 'DATABASE_URL: "postgres://admin:..."',
            },
        ]

        logger.info("Secret scan complete: %d findings", len(findings))
        return findings
