"""
Static Application Security Testing (SAST) scanner.
Simulates Semgrep-style static analysis for code-level security vulnerabilities.
"""
import logging
from typing import Any

from .base import BaseScanner

logger = logging.getLogger(__name__)


class SASTScanner(BaseScanner):
    """Performs static application security testing using pattern-based analysis."""

    async def scan(self, target: str) -> list[dict[str, Any]]:
        """
        Run SAST analysis on source code.

        Args:
            target: Path to the source directory.

        Returns:
            List of code vulnerability findings with OWASP/CWE categorization.
        """
        logger.info("Running SAST scan on: %s", target)

        findings = [
            {
                "rule_id": "python.lang.security.audit.dangerous-subprocess-use",
                "category": "command-injection",
                "owasp": "A03:2021 - Injection",
                "cwe": "CWE-78",
                "severity": "critical",
                "confidence": "high",
                "message": "User input flows into subprocess.run() without sanitization. "
                           "This could allow arbitrary command execution.",
                "file": "backend/services/scanner_service.py",
                "start_line": 42,
                "end_line": 42,
                "code_snippet": 'subprocess.run(f"trivy image {user_image}", shell=True)',
                "fix_suggestion": "Use subprocess.run() with a list of arguments instead of shell=True. "
                                  "Validate and sanitize the image name before use.",
            },
            {
                "rule_id": "python.django.security.audit.raw-query",
                "category": "sql-injection",
                "owasp": "A03:2021 - Injection",
                "cwe": "CWE-89",
                "severity": "high",
                "confidence": "medium",
                "message": "Raw SQL query constructed with string formatting. "
                           "Use parameterized queries to prevent SQL injection.",
                "file": "backend/routers/applications.py",
                "start_line": 87,
                "end_line": 89,
                "code_snippet": 'query = f"SELECT * FROM applications WHERE name = \'{name}\'"',
                "fix_suggestion": "Use SQLAlchemy ORM or parameterized queries: "
                                  "session.execute(text('SELECT * FROM applications WHERE name = :name'), "
                                  "{'name': name})",
            },
            {
                "rule_id": "javascript.express.security.audit.xss.mustache-escape",
                "category": "cross-site-scripting",
                "owasp": "A07:2021 - Cross-Site Scripting (XSS)",
                "cwe": "CWE-79",
                "severity": "high",
                "confidence": "high",
                "message": "Unescaped user input rendered in HTML template. "
                           "This enables stored XSS attacks.",
                "file": "frontend/src/components/CommentSection.tsx",
                "start_line": 34,
                "end_line": 34,
                "code_snippet": '<div dangerouslySetInnerHTML={{__html: userComment}} />',
                "fix_suggestion": "Sanitize HTML with DOMPurify before rendering, or use "
                                  "textContent/innerText to prevent XSS.",
            },
            {
                "rule_id": "python.lang.security.deserialization.avoid-pickle",
                "category": "insecure-deserialization",
                "owasp": "A08:2021 - Software and Data Integrity Failures",
                "cwe": "CWE-502",
                "severity": "medium",
                "confidence": "high",
                "message": "pickle.loads() called on untrusted data. Pickle deserialization "
                           "can execute arbitrary code.",
                "file": "backend/services/cache_service.py",
                "start_line": 15,
                "end_line": 15,
                "code_snippet": "data = pickle.loads(redis_client.get(cache_key))",
                "fix_suggestion": "Use JSON serialization instead of pickle for untrusted data. "
                                  "If pickle is required, use hmac signing to verify data integrity.",
            },
            {
                "rule_id": "generic.secrets.security.detected-jwt-token",
                "category": "hardcoded-credentials",
                "owasp": "A07:2021 - Identification and Authentication Failures",
                "cwe": "CWE-798",
                "severity": "medium",
                "confidence": "medium",
                "message": "Hardcoded JWT secret key found in source code. "
                           "Secret keys should be stored in environment variables or a secrets manager.",
                "file": "backend/config.py",
                "start_line": 12,
                "end_line": 12,
                "code_snippet": 'JWT_SECRET = "super-secret-key-change-me-in-production"',
                "fix_suggestion": "Load JWT_SECRET from environment variable: "
                                  "os.environ.get('JWT_SECRET'). Use a secrets manager in production.",
            },
        ]

        logger.info("SAST scan complete: %d findings", len(findings))
        return findings
