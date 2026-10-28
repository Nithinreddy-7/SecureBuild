# =============================================================================
# SecureBuild — Security Gate Policies (OPA Rego)
#
# These policies are evaluated at the "Security Gate" stage of the CI/CD
# pipeline to determine whether a build may proceed to deployment.
#
# Input schema:
#   {
#     "vulnerabilities": { "critical": int, "high": int, "medium": int, "low": int },
#     "secrets": [ ... ],
#     "licenses": [ "MIT", "GPL-3.0", ... ],
#     "container": { "user": "root"|"appuser", "tag": "latest"|"1.2.3", "base_image": "..." },
#     "sbom": { "present": bool, "format": "cyclonedx"|"spdx" },
#     "environment": "prod"|"staging"|"dev",
#     "dependency_age_days": { "package_name": int, ... }
#   }
# =============================================================================

package securebuild.gates

import future.keywords.in
import future.keywords.every

# ---- Overall decision -------------------------------------------------------

default allow = false

# Build is allowed only if no deny rules fire
allow {
    count(violations) == 0
}

# Collect all violations into a set
violations[msg] {
    vulnerability_violation[msg]
}

violations[msg] {
    secret_violation[msg]
}

violations[msg] {
    license_violation[msg]
}

violations[msg] {
    container_violation[msg]
}

violations[msg] {
    sbom_violation[msg]
}

violations[msg] {
    dependency_age_violation[msg]
}

# ---- Vulnerability thresholds ------------------------------------------------

# Critical vulnerabilities: zero tolerance
vulnerability_violation[msg] {
    input.vulnerabilities.critical > 0
    msg := sprintf("CRITICAL: %d critical vulnerabilities found (threshold: 0)", [input.vulnerabilities.critical])
}

# High vulnerabilities: max 5 allowed
vulnerability_violation[msg] {
    input.vulnerabilities.high > 5
    msg := sprintf("HIGH: %d high vulnerabilities exceed threshold of 5", [input.vulnerabilities.high])
}

# Medium vulnerabilities: max 20 allowed
vulnerability_violation[msg] {
    input.vulnerabilities.medium > 20
    msg := sprintf("MEDIUM: %d medium vulnerabilities exceed threshold of 20", [input.vulnerabilities.medium])
}

# ---- Secret detection --------------------------------------------------------

# Any detected secret is a hard fail
secret_violation[msg] {
    count(input.secrets) > 0
    msg := sprintf("SECRETS: %d hardcoded secrets detected — all must be removed", [count(input.secrets)])
}

# ---- License compliance ------------------------------------------------------

# GPL-3.0 banned in production
license_violation[msg] {
    input.environment == "prod"
    some license in input.licenses
    license == "GPL-3.0"
    msg := "LICENSE: GPL-3.0 dependency detected — not permitted in production"
}

# AGPL-3.0 banned in all environments
license_violation[msg] {
    some license in input.licenses
    license == "AGPL-3.0"
    msg := "LICENSE: AGPL-3.0 dependency detected — not permitted in any environment"
}

# Unknown licenses require review
license_violation[msg] {
    input.environment == "prod"
    some license in input.licenses
    license == "UNKNOWN"
    msg := "LICENSE: Unknown license detected — manual review required before production"
}

# LGPL warning (not blocking, but flagged)
license_warning[msg] {
    some license in input.licenses
    license == "LGPL-2.1"
    msg := "LICENSE WARNING: LGPL-2.1 detected — ensure dynamic linking only"
}

license_warning[msg] {
    some license in input.licenses
    license == "LGPL-3.0"
    msg := "LICENSE WARNING: LGPL-3.0 detected — ensure dynamic linking only"
}

# ---- Container security -----------------------------------------------------

# Container must not run as root in production
container_violation[msg] {
    input.environment == "prod"
    input.container.user == "root"
    msg := "CONTAINER: Running as root user — production containers must use a non-root user"
}

# Container must not use :latest tag
container_violation[msg] {
    input.container.tag == "latest"
    msg := "CONTAINER: Using :latest tag — use a specific version tag for reproducibility"
}

# Only approved base images
approved_base_images := {
    "python:3.11-slim",
    "python:3.12-slim",
    "node:20-alpine",
    "node:22-alpine",
    "golang:1.22-alpine",
    "alpine:3.19",
    "alpine:3.20",
    "gcr.io/distroless/static-debian12",
    "gcr.io/distroless/base-debian12",
}

container_violation[msg] {
    input.environment == "prod"
    not input.container.base_image in approved_base_images
    msg := sprintf("CONTAINER: Base image '%s' not in approved list", [input.container.base_image])
}

# ---- SBOM requirements ------------------------------------------------------

# SBOM must be present
sbom_violation[msg] {
    not input.sbom.present
    msg := "SBOM: No Software Bill of Materials generated — SBOM is required"
}

# SBOM must be in approved format
sbom_violation[msg] {
    input.sbom.present
    not input.sbom.format in {"cyclonedx", "spdx"}
    msg := sprintf("SBOM: Format '%s' not supported — use CycloneDX or SPDX", [input.sbom.format])
}

# ---- Dependency age ----------------------------------------------------------

# Dependencies older than 730 days (2 years) require exception
dependency_age_violation[msg] {
    some pkg, age in input.dependency_age_days
    age > 730
    msg := sprintf("DEPENDENCY AGE: '%s' is %d days old (>2 years) — update or file an exception", [pkg, age])
}
