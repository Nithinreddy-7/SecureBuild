import asyncio
import os
import sys
import tempfile
import unittest

# Configure isolated test environment BEFORE importing application modules
_TMP_DIR = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{os.path.join(_TMP_DIR.name, 'test_sec.db')}"
os.environ["SECRET_KEY"] = "unit-test-strong-secret-key-with-sufficient-entropy-0123456789abcdef"
os.environ["SECUREBUILD_API_KEY"] = "test-ci-runner-secret-key-987654321"
os.environ["ENV"] = "development"

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from fastapi.testclient import TestClient  # noqa: E402
from main import app  # noqa: E402
from database import AsyncSessionLocal  # noqa: E402
from models.application import Application  # noqa: E402
from models.user import User  # noqa: E402
from models.vulnerability import Vulnerability, VulnerabilityMatch  # noqa: E402
from models.integration import Integration  # noqa: E402
from utils.auth import hash_password  # noqa: E402
from sqlalchemy import select  # noqa: E402


async def _seed_test_entities():
    async with AsyncSessionLocal() as db:
        owner = User(
            email="owner@test.local",
            name="Owner User",
            hashed_password=hash_password("OwnerStrongPass!99"),
            role="owner",
        )
        viewer = User(
            email="viewer@test.local",
            name="Viewer User",
            hashed_password=hash_password("ViewerStrongPass!99"),
            role="viewer",
        )
        vuln_app = Application(
            id="app-vuln-1",
            name="payment-gateway",
            repository_url="https://github.com/acme/payment-gateway",
            environment="prod",
            status="active",
        )
        clean_app = Application(
            id="app-clean-1",
            name="clean-service",
            repository_url="https://github.com/acme/clean-service",
            environment="staging",
            status="active",
        )
        crit_vuln = Vulnerability(
            id="vuln-crit-1",
            cve_id="CVE-2024-9999",
            title="Critical Test CVE",
            severity="critical",
            cvss_score=9.8,
        )
        db.add_all([owner, viewer, vuln_app, clean_app, crit_vuln])
        await db.flush()
        match = VulnerabilityMatch(
            id="vm-crit-1",
            vulnerability_id=crit_vuln.id,
            application_id=vuln_app.id,
            status="open",
        )
        db.add(match)
        await db.commit()
        return viewer.id


class SecurityHardeningTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client_cm = TestClient(app)
        cls.client = cls.client_cm.__enter__()
        cls.viewer_id = asyncio.run(_seed_test_entities())

        owner_res = cls.client.post(
            "/api/v1/auth/login",
            json={"email": "owner@test.local", "password": "OwnerStrongPass!99"},
        )
        assert owner_res.status_code == 200, owner_res.text
        cls.owner_headers = {"Authorization": f"Bearer {owner_res.json()['token']}"}

        viewer_res = cls.client.post(
            "/api/v1/auth/login",
            json={"email": "viewer@test.local", "password": "ViewerStrongPass!99"},
        )
        assert viewer_res.status_code == 200, viewer_res.text
        cls.viewer_headers = {"Authorization": f"Bearer {viewer_res.json()['token']}"}

    @classmethod
    def tearDownClass(cls):
        cls.client_cm.__exit__(None, None, None)
        _TMP_DIR.cleanup()

    def test_register_cannot_escalate_to_owner(self):
        res = self.client.post(
            "/api/v1/auth/register",
            json={
                "email": "attacker@evil.local",
                "name": "Attacker",
                "password": "StrongPassword123!",
                "role": "owner",
            },
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["user"]["role"], "viewer")

    def test_require_roles_blocks_viewer_even_when_owner_in_roles(self):
        # Previously bypassed because of `"owner" not in roles` inversion bug
        res_role = self.client.patch(
            f"/api/v1/auth/team/{self.viewer_id}/role",
            json={"role": "admin"},
            headers=self.viewer_headers,
        )
        self.assertEqual(res_role.status_code, 403)

        res_policy = self.client.patch(
            "/api/v1/policies/deny_critical_vulnerabilities/toggle",
            headers=self.viewer_headers,
        )
        self.assertEqual(res_policy.status_code, 403)

        res_archive = self.client.delete(
            "/api/v1/applications/app-clean-1",
            headers=self.viewer_headers,
        )
        self.assertEqual(res_archive.status_code, 403)

        res_audit = self.client.get("/api/v1/audit/", headers=self.viewer_headers)
        self.assertEqual(res_audit.status_code, 403)

    def test_social_login_rejects_unverified_and_dummy_tokens(self):
        res_no_token = self.client.post(
            "/api/v1/auth/social-login",
            json={"provider": "google", "email": "owner@test.local", "name": "Spoofer"},
        )
        self.assertIn(res_no_token.status_code, (401, 501))

        res_dummy_token = self.client.post(
            "/api/v1/auth/social-login",
            json={
                "provider": "google",
                "email": "owner@test.local",
                "name": "Spoofer",
                "id_token": "fake-token",
            },
        )
        self.assertIn(res_dummy_token.status_code, (401, 501))

    def test_oauth_providers_and_authorize_redirect_validation(self):
        # Discover status safely without exposing secrets
        prov_res = self.client.get("/api/v1/auth/oauth/providers")
        self.assertEqual(prov_res.status_code, 200)
        body = prov_res.json()
        self.assertIn("google", body)
        self.assertIn("github", body)

        # With client creds configured temporarily, test authorize + forged callback rejection
        prev_gid = os.environ.get("GOOGLE_CLIENT_ID")
        prev_gsec = os.environ.get("GOOGLE_CLIENT_SECRET")
        try:
            os.environ["GOOGLE_CLIENT_ID"] = "test-google-client-id"
            os.environ["GOOGLE_CLIENT_SECRET"] = "test-google-client-secret"

            bad_redir = self.client.get(
                "/api/v1/auth/oauth/google/authorize",
                params={"redirect_uri": "https://evil.example/login"},
            )
            self.assertEqual(bad_redir.status_code, 400)

            good_redir = self.client.get(
                "/api/v1/auth/oauth/google/authorize",
                params={"redirect_uri": "http://localhost:3000/login?oauth_provider=google"},
            )
            self.assertEqual(good_redir.status_code, 200)
            self.assertIn("accounts.google.com", good_redir.json()["authorize_url"])

            forged_cb = self.client.post(
                "/api/v1/auth/oauth/google/callback",
                json={
                    "code": "fake-code",
                    "state": "forged-state",
                    "redirect_uri": "http://localhost:3000/login?oauth_provider=google",
                },
            )
            self.assertEqual(forged_cb.status_code, 401)
        finally:
            if prev_gid is None:
                os.environ.pop("GOOGLE_CLIENT_ID", None)
            else:
                os.environ["GOOGLE_CLIENT_ID"] = prev_gid
            if prev_gsec is None:
                os.environ.pop("GOOGLE_CLIENT_SECRET", None)
            else:
                os.environ["GOOGLE_CLIENT_SECRET"] = prev_gsec

    def test_default_placeholder_runner_key_is_rejected(self):
        res = self.client.post(
            "/api/v1/webhooks/notify",
            json={"build_id": "123", "stage": "deploy", "status": "success"},
            headers={"X-SecureBuild-Key": "your_api_key_here"},
        )
        self.assertEqual(res.status_code, 401)

        res_valid = self.client.post(
            "/api/v1/webhooks/notify",
            json={"build_id": "123", "stage": "deploy", "status": "success"},
            headers={"Authorization": "Bearer test-ci-runner-secret-key-987654321"},
        )
        self.assertEqual(res_valid.status_code, 200)

    def test_unauthenticated_reads_and_gates_are_blocked(self):
        for path in [
            "/api/v1/applications/",
            "/api/v1/vulnerabilities/",
            "/api/v1/attack-surface/",
            "/api/v1/monitoring/status",
            "/api/v1/integrations/",
            "/api/v1/gates/evaluate?application_id=app-clean-1&format=json",
        ]:
            res = self.client.get(path)
            self.assertEqual(res.status_code, 401, f"Expected 401 on {path}, got {res.status_code}")

    def test_gate_evaluation_fails_closed_on_unknown_or_vulnerable_targets(self):
        # Unknown build/app must fail closed
        res_unknown = self.client.get(
            "/api/v1/gates/evaluate?build_id=nonexistent-999&format=json",
            headers={"Authorization": "Bearer test-ci-runner-secret-key-987654321"},
        )
        self.assertEqual(res_unknown.status_code, 200)
        self.assertFalse(res_unknown.json()["allowed"])
        self.assertEqual(res_unknown.json()["gate_status"], "FAIL")

        # Vulnerable app cannot be overridden by client JSON body
        res_vuln = self.client.post(
            "/api/v1/gates/evaluate?application_id=app-vuln-1&format=json",
            json={"vulnerabilities": {"critical": 0, "high": 0}},
            headers={"Authorization": "Bearer test-ci-runner-secret-key-987654321"},
        )
        self.assertEqual(res_vuln.status_code, 200)
        self.assertFalse(res_vuln.json()["allowed"])

        # Clean app passes
        res_clean = self.client.get(
            "/api/v1/gates/evaluate?application_id=app-clean-1&format=json",
            headers={"Authorization": "Bearer test-ci-runner-secret-key-987654321"},
        )
        self.assertEqual(res_clean.status_code, 200)
        self.assertTrue(res_clean.json()["allowed"])

    def test_vulnerability_missing_cve_does_not_mutate_existing_records(self):
        res = self.client.patch(
            "/api/v1/vulnerabilities/CVE-DOES-NOT-EXIST/status?status=resolved",
            headers=self.owner_headers,
        )
        self.assertEqual(res.status_code, 404)

    def test_integration_token_not_stored_plaintext_and_url_validated(self):
        res_bad = self.client.post(
            "/api/v1/integrations/github/configure",
            json={"api_url": "file:///etc/passwd", "api_token": "ghp_secret"},
            headers=self.owner_headers,
        )
        self.assertEqual(res_bad.status_code, 400)

        res_ok = self.client.post(
            "/api/v1/integrations/github/configure",
            json={"api_url": "https://api.github.com", "api_token": "ghp_secret_value"},
            headers=self.owner_headers,
        )
        self.assertEqual(res_ok.status_code, 200)

        async def _check_db_config():
            async with AsyncSessionLocal() as db:
                row = (await db.execute(select(Integration).filter(Integration.name == "github"))).scalar_one()
                return row.config

        cfg = asyncio.run(_check_db_config())
        self.assertNotIn("api_token", cfg)
        self.assertTrue(cfg.get("api_token_configured"))

    def test_sbom_generate_and_scan_upload_limit(self):
        res_sbom = self.client.post("/api/v1/sboms/generate/app-clean-1", headers=self.owner_headers)
        self.assertEqual(res_sbom.status_code, 200)
        self.assertEqual(res_sbom.json()["application_id"], "app-clean-1")

        oversized = b"x" * (10 * 1024 * 1024 + 10)
        res_upload = self.client.post(
            "/api/v1/scans/upload",
            data={"tool": "trivy"},
            files={"report": ("big.json", oversized, "application/json")},
            headers={"Authorization": "Bearer test-ci-runner-secret-key-987654321"},
        )
        self.assertEqual(res_upload.status_code, 413)

    def test_vercel_database_url_and_allowed_origins(self):
        from config import resolve_database_url, get_allowed_origins

        prev_db = os.environ.get("DATABASE_URL")
        prev_vercel = os.environ.get("VERCEL")
        prev_prod = os.environ.get("VERCEL_PROJECT_PRODUCTION_URL")
        try:
            os.environ.pop("DATABASE_URL", None)
            os.environ["VERCEL"] = "1"
            self.assertEqual(resolve_database_url(), "sqlite+aiosqlite:////tmp/securebuild.db")

            os.environ["DATABASE_URL"] = "postgresql://u:p@ep-demo.neon.tech/db?sslmode=require&channel_binding=require"
            self.assertEqual(
                resolve_database_url(),
                "postgresql+asyncpg://u:p@ep-demo.neon.tech/db?ssl=require",
            )

            os.environ["VERCEL_PROJECT_PRODUCTION_URL"] = "securebuild-demo.vercel.app"
            origins = get_allowed_origins()
            self.assertIn("https://securebuild-demo.vercel.app", origins)
        finally:
            if prev_db is None:
                os.environ.pop("DATABASE_URL", None)
            else:
                os.environ["DATABASE_URL"] = prev_db
            if prev_vercel is None:
                os.environ.pop("VERCEL", None)
            else:
                os.environ["VERCEL"] = prev_vercel
            if prev_prod is None:
                os.environ.pop("VERCEL_PROJECT_PRODUCTION_URL", None)
            else:
                os.environ["VERCEL_PROJECT_PRODUCTION_URL"] = prev_prod


if __name__ == "__main__":
    unittest.main(verbosity=2)
