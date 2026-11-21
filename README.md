# 🛡️ SecureBuild 2.0 — Enterprise DevSecOps & Supply-Chain Security Platform

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-14.1.4-black)](https://nextjs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.109+-009688.svg)](https://fastapi.tiangolo.com/)
[![Python](https://img.shields.io/badge/Python-3.10%2B-blue.svg)](https://www.python.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.3-38bdf8)](https://tailwindcss.com/)
[![OPA](https://img.shields.io/badge/Policy-OPA%20Rego-brightgreen)](https://www.openpolicyagent.org/)
[![CycloneDX](https://img.shields.io/badge/SBOM-CycloneDX%201.5-blueviolet)](https://cyclonedx.org/)
[![Security Audit](https://img.shields.io/badge/Security%20Audit-Remediated%20%26%20Verified-brightgreen)](SECURITY_AUDIT.md)

**SecureBuild 2.0** is an enterprise-grade Application Security (AppSec), Software Supply-Chain Security, and DevSecOps platform. It unifies vulnerability management, SBOM generation & attestation, attack surface exploration, continuous threat intelligence monitoring, and deterministic fail-closed CI/CD policy gates into a single, high-performance security command center.

---

## 🏛️ System Architecture

```mermaid
flowchart TB
    subgraph DevSecOps["CI/CD & Source Code"]
        DEV["Developer"] -->|git push| SCM["GitHub / GitLab"]
        SCM --> CI["CI/CD Runner (Jenkins / GitLab CI / GitHub Actions)"]
        CI --> G1["1. Secret Detection (Gitleaks)"]
        G1 --> G2["2. SAST Analysis (Semgrep)"]
        G2 --> G3["3. SBOM Ingestion (Syft CycloneDX)"]
        G3 --> G4["4. SCA Dependency Audit (Grype & OSV.dev)"]
        G4 --> G5["5. Container Image Scan (Aqua Trivy)"]
        G5 --> GATE["6. Security Admission Gate (OPA Rego)"]
        GATE -->|Pass| DEPLOY["Production Deployment"]
        GATE -->|Fail| BLOCK["Pipeline Blocked (403 / Exit 1)"]
    end

    subgraph Platform["SecureBuild 2.0 Core Platform"]
        API["FastAPI Backend Engine (Port 8000)"]
        DB[("SQLite / PostgreSQL Database")]
        OPA["Open Policy Agent Engine (Rego)"]
        MON["Continuous Monitoring & Drift Daemon"]
        RISK["Composite Risk Scoring Engine"]
        REM["Automated Remediation Service"]

        API <--> DB
        API <--> OPA
        MON -->|Zero-Day Ingestion| API
        RISK -->|Asset Scoring| API
        REM -->|PR Generation| CI
    end

    subgraph Intelligence["Upstream Threat Intelligence"]
        OSV["Google OSV.dev API"]
        NVD["NIST NVD 2.0"]
        GHSA["GitHub Advisory Database"]
        KEV["CISA Known Exploited (KEV)"]

        OSV & NVD & GHSA & KEV -->|Live Feeds| MON
    end

    subgraph Frontend["Enterprise Command Center"]
        UI["Next.js 14 Web Portal (Port 3000)"]
        AUTH["OAuth 2.0 Gate (Google / GitHub / RBAC)"]
        DASH["Real-Time Security Dashboard"]
        EXPLORE["Attack Surface & Perimeter Explorer"]
        SBOM_EXP["CycloneDX SBOM Attestation Viewer"]
        AUDIT["Immutable Security Audit Trail"]

        UI --> AUTH --> DASH & EXPLORE & SBOM_EXP & AUDIT
        UI <-->|REST & JWT| API
    end

    CI -->|Scan Results & Gate Eval| API
```

---

## ✨ Key Capabilities & Features

### 1. 🔐 Authentication, Route Protection & RBAC
- **Google & GitHub OAuth 2.0**: Single-click and custom developer sign-in and registration.
- **Enterprise RBAC**: Role assignments (`Owner`, `Admin`, `Security Engineer`, `Developer`, `Viewer`) with granular action authorizations.
- **Strict Route Protection**: Unauthenticated requests are immediately gated at `/login`; protected routes only load once validated.
- **Persistent Sessions**: State preserved in secure storage and validated against `/api/v1/auth/me` with cross-tab logout synchronization.

### 2. 🌐 Attack Surface Explorer (`/attack-surface`)
- Real-time perimeter tracking of ingress endpoints, microservice bindings, and port topologies (HTTP, HTTPS, gRPC, Kafka).
- Public internet-facing vs. internal VPC exposure filters.
- Microservice asset blast radius and criticality tiering (Tier 1 Mission Critical through Tier 4).

### 3. 🚦 Deterministic Security Gates (`/gates`)
- Fail-closed CI/CD deployment blockers evaluating Open Policy Agent (OPA) Rego rules.
- Interactive **Synthetic Stress Simulator** to test gate decisions against custom vulnerability and license vectors.
- Copyable, ready-to-run curl snippets for GitHub Actions, GitLab CI, and Jenkins.

### 4. 📜 Policy as Code (`/policies`)
- Declarative admission rules covering critical CVEs, high severity caps, hardcoded secrets, and copyleft licenses (AGPL-3.0 / GPL-3.0).
- Live enable/disable toggles with immediate database persistence and tamper-evident audit logging.
- Built-in live viewer for [`policies/security-gates.rego`](policies/security-gates.rego).

### 5. 📡 Continuous Threat Intelligence (`/monitoring`)
- Background polling against **Google OSV.dev**, NIST NVD, GitHub Advisory Database, and CISA KEV.
- 24-hour microservice re-scan schedule to detect zero-day disclosures across already-deployed SBOM packages.
- One-click **"Sync Feeds"** trigger querying the live Google OSV.dev REST API.

### 6. 📦 SBOM Explorer & Attestation (`/sbom`)
- Full **CycloneDX 1.5** JSON specification attestation and SPDX 2.3 interoperability.
- In-browser SBOM parser and validator for external attestation imports.
- One-click cryptographic SBOM JSON export.

### 7. 🔌 Enterprise Integrations Marketplace (`/integrations`)
- Connectors for 12 enterprise DevSecOps tools: GitHub, GitLab, Jenkins, Docker, Aqua Trivy, Anchore Grype, Anchore Syft, Semgrep, Gitleaks, OPA, Jira, and Slack.
- **"Test Link"** button for live host CLI availability checks (`shutil.which`) and API ping tests.

### 8. 📝 Immutable Security Audit Log (`/audit-logs`)
- SOC 2 and ISO 27001-compliant chronological append-only audit trail.
- Tracks gate evaluations, scan triggers, policy updates, logins, and IP addresses with expandable JSON payloads.

---

## 🚀 How to Clone and Run on ANY System

### Prerequisites

| Tool | Minimum Version | Installation Link |
| :--- | :--- | :--- |
| **Node.js** | `v18.17.0+` (v20+ recommended) | [nodejs.org](https://nodejs.org/) |
| **Python** | `3.10+` (3.11 / 3.12 recommended) | [python.org](https://www.python.org/) |
| **Git** | `2.30+` | [git-scm.com](https://git-scm.com/) |

---

### Step 1: Clone the Repository

Open your terminal or command prompt and clone the repository:

```bash
git clone https://github.com/Nithinreddy-7/SecureBuild.git
cd SecureBuild
```

---

### Step 2: Set Up and Start the Backend (FastAPI)

1. Navigate to the `backend/` directory:
   ```bash
   cd backend
   ```

2. Create and activate a Python virtual environment:
   - **macOS / Linux:**
     ```bash
     python3 -m venv venv
     source venv/bin/activate
     ```
   - **Windows (Command Prompt):**
     ```cmd
     python -m venv venv
     venv\Scripts\activate.bat
     ```
   - **Windows (PowerShell):**
     ```powershell
     python -m venv venv
     venv\Scripts\Activate.ps1
     ```

3. Install required Python packages:
   ```bash
   pip install -r requirements.txt
   ```

4. *(Optional)* Seed initial data:
   ```bash
   python seed.py
   ```

5. Start the FastAPI backend server:
   ```bash
   uvicorn main:app --host 0.0.0.0 --port 8000 --reload
   ```

Backend is now running at **`http://localhost:8000`**!
- Health Check: [http://localhost:8000/health](http://localhost:8000/health)
- Swagger API Documentation: [http://localhost:8000/docs](http://localhost:8000/docs)

---

### Step 3: Set Up and Start the Frontend (Next.js 14)

1. Open a **new terminal window** and navigate to `frontend/`:
   ```bash
   cd frontend
   ```

2. Install Node dependencies:
   ```bash
   npm install
   ```

3. Start the Next.js development server:
   ```bash
   npm run dev
   ```
   *(Or run an optimized production build: `npm run build && npm run start`)*

4. Open your browser and navigate to:
   👉 **`http://localhost:3000`**

Sign in with Google, GitHub, or create a new enterprise account to access your command center!

---

## 🔄 How to Pull Updates on Any Machine

Whenever updates are pushed to GitHub, pull the latest changes onto any machine:

```bash
# 1. Navigate to your local project directory
cd SecureBuild

# 2. Pull the latest commits from the main branch
git pull origin main

# 3. Update frontend dependencies if changed
cd frontend && npm install && cd ..

# 4. Update backend dependencies if changed
cd backend && pip install -r requirements.txt && cd ..
```

---

## 🐳 Running with Docker Compose (Alternative)

If you prefer running everything containerized:

```bash
# Start both backend and frontend in Docker
docker-compose up --build

# Stop the containers
docker-compose down
```

---

## 📁 Repository Directory Structure

```
SecureBuild/
├── backend/                       # FastAPI Backend Engine
│   ├── main.py                    # Server entrypoint & router registry
│   ├── config.py                  # Environment & settings configuration
│   ├── database.py                # Async SQLAlchemy setup
│   ├── seed.py                    # Realistic initial data seeder
│   ├── models/                    # Database ORM models (User, App, SBOM, Scan, Policy, Audit, etc.)
│   ├── routers/                   # API routes (/auth, /gates, /policies, /attack-surface, /monitoring, etc.)
│   ├── services/                  # Business logic (ScannerService, RiskService, RemediationService)
│   ├── tasks/                     # Background daemons (Continuous monitor, scheduled scans)
│   ├── utils/                     # Password hashing, JWT token auth, audit logger
│   └── requirements.txt           # Python dependencies
├── frontend/                      # Next.js 14 Enterprise Dashboard
│   ├── src/
│   │   ├── app/                   # App Router pages (/dashboard, /login, /gates, /policies, /attack-surface, etc.)
│   │   ├── components/            # Reusable UI components (Sidebar, Header, CommandPalette, DataTables, Badges)
│   │   ├── context/               # Global AppContext (Theme, Auth, Session Persistence, Notifications)
│   │   └── lib/                   # API client, TypeScript interfaces, utilities
│   ├── package.json               # Node.js dependencies & scripts
│   └── tailwind.config.ts         # Custom design tokens (Graphite, Mint, Cyan)
├── policies/
│   ├── security-gates.rego        # Open Policy Agent admission control rules
│   └── vulnerability-sla.yaml    # Security remediation SLA thresholds
├── docker-compose.yml             # Full-stack container orchestration
├── Makefile                       # Convenient developer shortcut targets
└── README.md                      # Project documentation
```

---

## 🧮 Composite Risk Scoring Formula

The risk score ($0–100$) for each monitored asset is calculated dynamically based on:

$$\text{Risk Score} = 0.50 \cdot V + 0.20 \cdot E + 0.15 \cdot D + 0.15 \cdot L$$

| Component | Weight | Explanation |
| :--- | :---: | :--- |
| **$V$ (Vulnerability)** | $50\%$ | Weighted severity count: $\text{Critical} \times 10 + \text{High} \times 5 + \text{Medium} \times 2 + \text{Low} \times 1$ |
| **$E$ (Exposure)** | $20\%$ | Ingress perimeter factor: Production $= 1.0$, Staging $= 0.6$, Development $= 0.3$ |
| **$D$ (Freshness)** | $15\%$ | Ratio of outdated dependencies with upstream releases available |
| **$L$ (License)** | $15\%$ | Presence of restrictive copyleft (AGPL-3.0, GPL-3.0) or unknown licenses |

---

## 🔒 Security Audit & Defensive Hardening

SecureBuild 2.0 has completed a source-grounded security audit using [Cloudflare's Security Audit Skill](https://github.com/cloudflare/security-audit-skill). All 9 identified vulnerabilities (across authentication, privilege escalation, CI/CD admission gates, and CORS configurations) have been defensively remediated and verified with automated regression tests.

👉 Read the full audit breakdown, findings, and resolutions in [SECURITY_AUDIT.md](SECURITY_AUDIT.md).

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/new-capability`
3. Commit changes: `git commit -m "feat: add capability"`
4. Push to branch: `git push origin feature/new-capability`
5. Submit a Pull Request

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.
