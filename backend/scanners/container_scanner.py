"""
Container image security scanner.
Simulates Trivy-style scanning of container images for OS and app vulnerabilities.
"""
import logging
from typing import Any

from .base import BaseScanner

logger = logging.getLogger(__name__)


class ContainerScanner(BaseScanner):
    """Scans container images for OS package vulnerabilities and misconfigurations."""

    async def scan(self, target: str) -> dict[str, Any]:
        """
        Scan a container image for vulnerabilities.

        Args:
            target: Container image reference (e.g., 'registry/app:tag').

        Returns:
            Dictionary with image metadata and vulnerability findings.
        """
        logger.info("Running container image scan on: %s", target)

        result = {
            "image": target,
            "metadata": {
                "os": {"family": "alpine", "version": "3.19.1"},
                "size_mb": 127,
                "layers": 8,
                "created": "2026-09-25T10:30:00Z",
                "architecture": "amd64",
                "user": "appuser",  # Non-root — good
                "entrypoint": ["/usr/local/bin/python", "-m", "uvicorn"],
            },
            "misconfigurations": [
                {
                    "id": "DS002",
                    "title": "Root user detected in intermediate layer",
                    "severity": "medium",
                    "description": "A USER instruction switches to root in an intermediate build stage. "
                                   "While the final stage uses a non-root user, this may leak "
                                   "files with root ownership.",
                    "resolution": "Ensure all file operations in root stage use --chown.",
                },
            ],
            "findings": [
                {
                    "package": "libssl3",
                    "installed_version": "3.1.4-r2",
                    "fixed_version": "3.1.4-r5",
                    "cve_id": "CVE-2024-5535",
                    "severity": "high",
                    "cvss_score": 7.4,
                    "title": "Buffer overread in SSL_select_next_proto",
                    "layer": "sha256:a1b2c3d4...",
                    "type": "os-package",
                },
                {
                    "package": "libcurl",
                    "installed_version": "8.5.0-r0",
                    "fixed_version": "8.6.0-r0",
                    "cve_id": "CVE-2024-2398",
                    "severity": "medium",
                    "cvss_score": 5.9,
                    "title": "HTTP/2 push headers memory leak",
                    "layer": "sha256:e5f6g7h8...",
                    "type": "os-package",
                },
                {
                    "package": "busybox",
                    "installed_version": "1.36.1-r15",
                    "fixed_version": "1.36.1-r17",
                    "cve_id": "CVE-2023-42366",
                    "severity": "low",
                    "cvss_score": 3.3,
                    "title": "Heap overflow in awk",
                    "layer": "sha256:i9j0k1l2...",
                    "type": "os-package",
                },
                {
                    "package": "requests",
                    "installed_version": "2.31.0",
                    "fixed_version": "2.32.0",
                    "cve_id": "CVE-2024-35195",
                    "severity": "critical",
                    "cvss_score": 9.1,
                    "title": "Session credential leak via redirects",
                    "layer": "sha256:m3n4o5p6...",
                    "type": "python-pkg",
                },
            ],
            "summary": {
                "total": 4,
                "critical": 1,
                "high": 1,
                "medium": 1,
                "low": 1,
                "misconfigurations": 1,
            },
        }

        logger.info(
            "Container scan complete: %d vulns, %d misconfigs",
            result["summary"]["total"],
            result["summary"]["misconfigurations"],
        )
        return result
