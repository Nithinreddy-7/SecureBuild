"""
Dependency vulnerability scanner.
Simulates scanning project dependencies against OSV.dev and NVD databases.
"""
import logging
from datetime import datetime, timezone
from typing import Any

from .base import BaseScanner

logger = logging.getLogger(__name__)


class DependencyScanner(BaseScanner):
    """Scans project dependencies for known vulnerabilities using OSV/NVD databases."""

    async def scan(self, target: str) -> list[dict[str, Any]]:
        """
        Scan dependencies for known vulnerabilities.

        Args:
            target: Path to the project or dependency manifest file.

        Returns:
            List of vulnerability findings with CVE details, severity, and fix info.
        """
        logger.info("Running dependency vulnerability scan on: %s", target)

        # Simulated findings representing realistic OSV/Grype output
        findings = [
            {
                "id": "GHSA-jjg7-2v4v-x38h",
                "cve_id": "CVE-2024-35195",
                "package": {
                    "name": "requests",
                    "version": "2.31.0",
                    "ecosystem": "PyPI",
                    "purl": "pkg:pypi/requests@2.31.0",
                },
                "severity": "critical",
                "cvss_score": 9.1,
                "cvss_vector": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N",
                "title": "Session credential leak via redirects in requests",
                "description": "Proxy-Authorization headers are leaked to destination servers on cross-origin redirects.",
                "fix_versions": ["2.32.0"],
                "references": [
                    "https://nvd.nist.gov/vuln/detail/CVE-2024-35195",
                    "https://github.com/psf/requests/security/advisories/GHSA-jjg7-2v4v-x38h",
                ],
                "published_at": "2024-05-20T20:15:00Z",
            },
            {
                "id": "GHSA-248v-346w-9cwc",
                "cve_id": "CVE-2024-39689",
                "package": {
                    "name": "certifi",
                    "version": "2023.7.22",
                    "ecosystem": "PyPI",
                    "purl": "pkg:pypi/certifi@2023.7.22",
                },
                "severity": "high",
                "cvss_score": 7.5,
                "cvss_vector": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:H/A:N",
                "title": "Improper certificate verification in certifi",
                "description": "certifi does not properly remove a revoked root certificate from its trust store.",
                "fix_versions": ["2024.7.4"],
                "references": [
                    "https://nvd.nist.gov/vuln/detail/CVE-2024-39689",
                ],
                "published_at": "2024-07-05T18:00:00Z",
            },
            {
                "id": "GHSA-2p57-rm9w-gvfp",
                "cve_id": "CVE-2024-29041",
                "package": {
                    "name": "express",
                    "version": "4.18.2",
                    "ecosystem": "npm",
                    "purl": "pkg:npm/express@4.18.2",
                },
                "severity": "critical",
                "cvss_score": 9.8,
                "cvss_vector": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H",
                "title": "Open Redirect in Express.js",
                "description": "Express.js is vulnerable to open redirect via backslash-crafted URLs.",
                "fix_versions": ["4.19.2"],
                "references": [
                    "https://nvd.nist.gov/vuln/detail/CVE-2024-29041",
                ],
                "published_at": "2024-03-25T09:00:00Z",
            },
            {
                "id": "GHSA-3xgq-45jj-v275",
                "cve_id": "CVE-2024-37890",
                "package": {
                    "name": "ws",
                    "version": "8.14.2",
                    "ecosystem": "npm",
                    "purl": "pkg:npm/ws@8.14.2",
                },
                "severity": "high",
                "cvss_score": 7.5,
                "cvss_vector": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H",
                "title": "DoS in ws WebSocket library",
                "description": "ws allows DoS via duplicate HTTP headers exhausting server memory.",
                "fix_versions": ["8.17.1"],
                "references": [
                    "https://nvd.nist.gov/vuln/detail/CVE-2024-37890",
                ],
                "published_at": "2024-06-17T12:00:00Z",
            },
            {
                "id": "GHSA-cm22-4g7w-348p",
                "cve_id": "CVE-2024-21538",
                "package": {
                    "name": "cross-spawn",
                    "version": "7.0.3",
                    "ecosystem": "npm",
                    "purl": "pkg:npm/cross-spawn@7.0.3",
                },
                "severity": "high",
                "cvss_score": 8.8,
                "cvss_vector": "CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:U/C:H/I:H/A:H",
                "title": "Regular expression DoS in cross-spawn",
                "description": "cross-spawn is vulnerable to ReDoS when parsing Windows commands with crafted arguments.",
                "fix_versions": ["7.0.5"],
                "references": [
                    "https://nvd.nist.gov/vuln/detail/CVE-2024-21538",
                ],
                "published_at": "2024-11-08T06:00:00Z",
            },
        ]

        logger.info("Dependency scan complete: %d findings", len(findings))
        return findings
