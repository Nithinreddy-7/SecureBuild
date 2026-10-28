# SecureBuild

**Continuous Software Supply-Chain Security Platform**

SecureBuild integrates security scanning, SBOM generation, vulnerability monitoring, risk assessment, and automated remediation into the DevOps lifecycle. It provides continuous visibility into your software supply chain — from development through deployment and beyond.

---

## Architecture

```mermaid
flowchart TB
    subgraph DevPhase["Development"]
        DEV["Developer"] -->|push| SCM["Git Repository"]
    end

    subgraph CI["CI/CD Pipeline — Jenkins / GitLab"]
        direction TB
        S1["Secret Scan<br/>(Gitleaks)"]
        S2["SAST<br/>(Semgrep)"]
        S3["SBOM Generation<br/>(Syft)"]
        S4["Dependency Scan<br/>(Grype)"]
        S5["Container Build<br/>(Docker)"]
        S6["Container Scan<br/>(Trivy)"]
        S7["Security Gate<br/>(OPA)"]
        S8["Deploy"]

        S1 --> S2 & S3
        S2 & S3 --> S4
        S4 --> S5 --> S6 --> S7 -->|pass| S8
    end

    subgraph Core["SecureBuild Platform"]
        API["FastAPI Backend"]
        DB["Database"]
        MON["Continuous Monitor"]
        RISK["Risk Engine"]
        REM["Remediation Service"]

        API --- DB
        MON --> API
        RISK --> API
        REM --> API
    end

    subgraph UI["Dashboard"]
        DASH["Security Dashboard"]
    end

    subgraph Feeds["Vulnerability Feeds"]
        NVD["NVD"] & OSV["OSV.dev"] & GHSA["GitHub Advisories"]
    end

    SCM -->|webhook| CI
    CI -->|results + SBOM| API
    Feeds -->|new CVEs| MON
    MON -->|correlate| DB
    REM -->|trigger fix| CI
    UI --> API
```

## Features

- **Software Bill of Materials (SBOM)** — Automatic CycloneDX/SPDX generation and versioning
- **Multi-Scanner Integration** — Dependency (Grype/OSV), container (Trivy), SAST (Semgrep), secrets (Gitleaks), license compliance
- **Continuous Vulnerability Monitoring** — Background correlation of new CVEs against deployed SBOMs
- **Risk Scoring Engine** — Composite risk score factoring vulnerability severity, environment exposure, dependency freshness, and license risk
- **Automated Remediation Workflows** — Dependency updates with CI/CD pipeline integration
- **Security Gates** — OPA policy-based deployment gates with configurable thresholds
- **Dual Pipeline Support** — Jenkins and GitLab CI/CD configurations included
- **Interactive Dashboard** — Real-time security posture visualization with trend analysis

## Quick Start

### Using Docker Compose

```bash
git clone https://github.com/your-org/securebuild.git
cd securebuild
cp .env.example .env
docker-compose up --build
```

- **Dashboard**: http://localhost:3000
- **API**: http://localhost:8000
- **API Docs**: http://localhost:8000/docs

### Manual Setup

#### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# Initialize database with demo data
python seed.py

# Start the API server
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

#### Frontend

```bash
cd frontend
npm install
npm run dev
```

## Project Structure

```
securebuild/
├── backend/                     # FastAPI backend
│   ├── main.py                  # Application entry point
│   ├── config.py                # Configuration management
│   ├── database.py              # Async SQLAlchemy setup
│   ├── seed.py                  # Demo data seeder
│   ├── models/                  # SQLAlchemy ORM models
│   ├── schemas/                 # Pydantic validation schemas
│   ├── routers/                 # API endpoint routers
│   ├── services/                # Business logic layer
│   ├── scanners/                # Security scanner integrations
│   ├── tasks/                   # Background monitoring tasks
│   └── utils/                   # Utility functions
├── frontend/                    # Next.js 14 dashboard
│   └── src/
│       ├── app/                 # App Router pages
│       ├── components/          # React components
│       ├── lib/                 # Types, utils, mock data
│       └── hooks/               # Custom React hooks
├── pipelines/
│   ├── jenkins/                 # Jenkinsfile + shared library
│   └── gitlab/                  # .gitlab-ci.yml
├── config/
│   ├── scanners/                # Trivy, Grype, Semgrep, Gitleaks configs
│   └── securebuild.yaml        # Platform configuration
├── policies/
│   ├── security-gates.rego      # OPA security gate policies
│   └── vulnerability-sla.yaml  # SLA definitions
├── docker-compose.yml           # Container orchestration
├── Makefile                     # Developer commands
└── README.md
```

## API Endpoints

| Group | Endpoint | Description |
|-------|----------|-------------|
| **Applications** | `GET /api/v1/applications` | List all monitored applications |
| | `POST /api/v1/applications` | Register a new application |
| | `GET /api/v1/applications/{id}/risk-score` | Get computed risk score |
| **SBOMs** | `POST /api/v1/sboms/generate/{app_id}` | Generate SBOM for application |
| | `GET /api/v1/sboms/{app_id}` | Get latest SBOM |
| | `POST /api/v1/sboms/upload` | Upload external SBOM |
| **Vulnerabilities** | `GET /api/v1/vulnerabilities` | List tracked vulnerabilities |
| | `GET /api/v1/vulnerabilities/affected-applications/{cve_id}` | Find affected apps |
| | `POST /api/v1/vulnerabilities/correlate` | Correlate CVE against SBOMs |
| **Scans** | `POST /api/v1/scans/trigger/{app_id}` | Trigger security scan |
| | `GET /api/v1/scans/summary/{app_id}` | Aggregated scan summary |
| **Remediation** | `POST /api/v1/remediation/initiate/{match_id}` | Start remediation workflow |
| | `POST /api/v1/remediation/{id}/approve` | Approve for deployment |
| | `GET /api/v1/remediation/stats` | MTTR and success metrics |
| **Dashboard** | `GET /api/v1/dashboard/overview` | Platform statistics |
| | `GET /api/v1/dashboard/vulnerability-trends` | 30-day trend data |
| | `GET /api/v1/dashboard/risk-matrix` | Application risk matrix |
| **Pipelines** | `POST /api/v1/pipelines/trigger/{app_id}` | Trigger CI/CD pipeline |
| **Webhooks** | `POST /api/v1/webhooks/jenkins` | Jenkins notification receiver |
| | `POST /api/v1/webhooks/gitlab` | GitLab notification receiver |
| | `POST /api/v1/webhooks/vulnerability-feed` | CVE feed webhook |

## Risk Scoring

The risk score (0–100) for each application is computed as:

```
R = 0.50·V + 0.20·E + 0.15·D + 0.15·L
```

| Factor | Weight | Description |
|--------|--------|-------------|
| **V** — Vulnerability Score | 0.50 | Critical×10 + High×5 + Medium×2 + Low×1, normalized to 0–100 |
| **E** — Environment Exposure | 0.20 | Prod=1.0, Staging=0.6, Dev=0.3 |
| **D** — Dependency Freshness | 0.15 | Percentage of outdated dependencies |
| **L** — License Risk | 0.15 | Copyleft and unknown license count |

## Security Gate Policies

Security gates are enforced using OPA (Open Policy Agent) policies:

| Rule | Threshold | Action |
|------|-----------|--------|
| Critical vulnerabilities | 0 | **Block deployment** |
| High vulnerabilities | ≤ 5 | Block if exceeded |
| Secrets detected | 0 | **Block deployment** |
| GPL-3.0 in production | Denied | Block deployment |
| Container runs as root | Denied | Block deployment |
| Missing SBOM | Required | Block deployment |

## Vulnerability SLAs

| Severity | Remediation Deadline | Escalation |
|----------|---------------------|------------|
| **Critical** | 24 hours | Immediate PagerDuty alert |
| **High** | 7 days | Slack + email after 3 days |
| **Medium** | 30 days | Email after 15 days |
| **Low** | 90 days | Monthly report |

## CI/CD Pipeline Integration

### Jenkins

```groovy
// In your Jenkinsfile
@Library('securebuild-shared-library') _

pipeline {
    stages {
        stage('Security Scan') {
            steps {
                secureBuildScan(tool: 'grype', reportPath: 'grype-report.json')
            }
        }
    }
}
```

### GitLab CI

```yaml
# In your .gitlab-ci.yml
include:
  - project: 'securebuild/pipeline-templates'
    file: '/templates/security-scan.yml'
```

## Make Commands

```bash
make setup          # Install all dependencies
make dev            # Start development servers
make build          # Build everything
make test           # Run all tests
make scan           # Run local security scans
make sbom           # Generate SBOM
make seed           # Seed demo database
make docker-up      # Start with Docker Compose
make docker-down    # Stop Docker Compose
make clean          # Clean build artifacts
```

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Backend API | Python 3.11, FastAPI, SQLAlchemy 2.0, Pydantic v2 |
| Database | SQLite (dev) / PostgreSQL (prod) |
| Frontend | Next.js 14, TypeScript, Tailwind CSS |
| CI/CD | Jenkins, GitLab CI |
| SBOM | CycloneDX 1.5, SPDX 2.3 |
| Scanning | Trivy, Grype, Syft, Semgrep, Gitleaks |
| Policy | OPA (Rego) |
| Containers | Docker, docker-compose |

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/my-feature`)
3. Commit your changes (`git commit -am 'Add new feature'`)
4. Push to the branch (`git push origin feature/my-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License — see [LICENSE](LICENSE) for details.