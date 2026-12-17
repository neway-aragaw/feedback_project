# Feedback Collector — a production-style DevOps platform

[![CI](https://github.com/neway-aragaw/feedback_project/actions/workflows/ci.yml/badge.svg)](https://github.com/neway-aragaw/feedback_project/actions/workflows/ci.yml)
[![CD](https://github.com/neway-aragaw/feedback_project/actions/workflows/cd.yml/badge.svg)](https://github.com/neway-aragaw/feedback_project/actions/workflows/cd.yml)

A small web app — people submit feedback (name, category, 1–5 stars, message) and read everyone's feedback —
delivered the way real teams ship software: **infrastructure as code, containers, Kubernetes, GitOps,
automated security checks and full monitoring.**

The app is intentionally simple so the platform around it is the star.

---

## What this project demonstrates

| Area | Tools | Where |
|---|---|---|
| Application | React 19 + Vite, Node.js 20 + Express 5, AWS SDK v3 | `frontend/`, `backend/` |
| Testing & quality | Jest, Vitest + Testing Library, ESLint, coverage gate (80%) | `*/test`, `ci.yml` |
| Containers | Multi-stage Docker builds, non-root users, read-only filesystems, health checks | `*/Dockerfile` |
| Local environment | Docker Compose (app + DynamoDB Local + Prometheus + Grafana), kind | `docker-compose.yml`, `local/` |
| Infrastructure as Code | **Terraform**: VPC, EKS, ECR, DynamoDB, IAM; remote state in S3 with locking | `terraform/` |
| Kubernetes packaging | **Helm** chart with dev / prod / local values and a values schema | `helm/feedback/` |
| GitOps | **Argo CD** app-of-apps; dev auto-syncs, prod needs approval | `argocd/` |
| CI/CD | **GitHub Actions**: test → build → scan → push → GitOps commit → promote | `.github/workflows/` |
| Security | Trivy (images + IaC), Gitleaks, hadolint, Dependabot, OIDC (no AWS keys in GitHub), IRSA (no AWS keys in pods), NetworkPolicies, Pod Security | throughout |
| Observability | Prometheus metrics (RED + business), Grafana dashboard, alert rules, JSON logs, liveness/readiness probes | `backend/src/metrics.js`, `monitoring/`, `helm/.../monitoring.yaml` |
| Reliability | HPA autoscaling, PodDisruptionBudgets, rolling updates with zero unavailable, graceful shutdown, topology spread | `helm/feedback/templates/` |
| Networking | ingress-nginx on one AWS NLB, external-dns → Route 53, cert-manager → Let's Encrypt TLS | `argocd/apps/platform-*.yaml` |

---

## Architecture

```mermaid
flowchart LR
  user([User's browser]) -->|HTTPS app.tesfalexnew.com| r53[Route 53]
  r53 --> nlb[AWS NLB]
  subgraph EKS["Amazon EKS (private subnets, 3 AZs)"]
    nlb --> ing[ingress-nginx]
    ing --> fe["frontend pods<br/>Nginx + React"]
    fe -->|/api| be["backend pods<br/>Node.js API"]
    prom[Prometheus] -.scrapes /metrics.-> be
    graf[Grafana] -.-> prom
    argo[Argo CD]
  end
  be -->|IRSA role, no keys| ddb[(DynamoDB)]
  cm[cert-manager] -.TLS cert.-> ing
  edns[external-dns] -.DNS record.-> r53
```

```mermaid
flowchart LR
  dev([Developer]) -->|git push / PR| gh[GitHub]
  gh --> ci["CI: lint · unit tests · build<br/>Trivy · Gitleaks · hadolint<br/>helm lint · kubeconform · terraform validate"]
  ci --> cd["CD: build image → scan →<br/>push to ECR (tag = git SHA, via OIDC)"]
  cd -->|commit new tag to values-dev.yaml| gh
  gh -->|watches| argo[Argo CD]
  argo -->|auto-sync| devenv[feedback-dev]
  gh -->|Promote PR merged| argo
  argo -->|manual sync| prodenv[feedback-prod]
```

**Why the browser only talks to the frontend:** the frontend's Nginx forwards `/api/*` to the backend
Service inside the cluster. The API is never exposed directly, there is no CORS to manage, and the same
image works in every environment without being rebuilt.

---

## Repository layout

```
backend/            Node.js API (src/, test/, Dockerfile)
frontend/           React app (src/, nginx/, Dockerfile)
helm/feedback/      Helm chart: templates, values-{local,dev,prod}.yaml, Grafana dashboard
argocd/             Argo CD: bootstrap/root-app.yaml (app of apps) and apps/*
platform/           Cluster add-on settings (monitoring values, TLS issuers, storage class)
terraform/          AWS infrastructure; terraform/bootstrap creates the state bucket
monitoring/         Prometheus + Grafana config for the Docker Compose stack
local/              kind cluster config and scripts
scripts/            Argo CD bootstrap, load generator
docs/               AWS setup guide, runbook, interview guide
.github/            CI, CD, promotion and Terraform workflows; Dependabot
```

---

## Run it locally (free)

**Option 1 — fastest, no Docker** (Node 20+):
```bash
make install
make dev        # API with in-memory storage on :5000, UI with hot reload on http://localhost:3000
```

**Option 2 — full stack with monitoring** (Docker):
```bash
make up         # docker compose up --build
make load       # send 200 test submissions so the graphs move
```
| | URL |
|---|---|
| App | http://localhost:3000 |
| API health / metrics | http://localhost:5000/healthz · http://localhost:5000/metrics |
| Prometheus | http://localhost:9090 (Status → Targets, Alerts) |
| Grafana | http://localhost:3001 — admin / admin → *Feedback → Feedback Collector — Overview* |

**Option 3 — real Kubernetes on your laptop** (Docker + kind + kubectl + helm):
```bash
make kind-up    # kind cluster, ingress-nginx, kube-prometheus-stack, the Helm chart
# App: http://feedback.localtest.me
make kind-down
```

Tests: `make test` · Lint: `make lint` · Security scan: `make scan` (needs Trivy).

---

## Deploy to AWS

Step-by-step guide: **[docs/aws-setup.md](docs/aws-setup.md)**. In short:

1. `terraform/bootstrap` → state bucket + lock table.
2. `terraform/` → VPC, EKS, ECR, DynamoDB, IAM roles (`make tf-init tf-plan tf-apply`).
3. Copy Terraform outputs into `helm/feedback/values-*.yaml` and GitHub repo variables.
4. `scripts/bootstrap-argocd.sh` → Argo CD installs everything else from Git.
5. Push to `main` → CD builds, pushes and deploys to dev. Run **Promote to prod** when ready.

**Cost:** about **$5–6 per day** with spot nodes (EKS control plane $2.40, NAT gateway ~$1.10, NLB ~$0.60,
2 × t3.medium spot ~$1). **Run `make tf-destroy` after the demo.**

---

## Security highlights

- **No long-lived AWS keys anywhere.** GitHub Actions uses OIDC to assume a role that can only push to
  ECR, only from `main`. Backend pods use IRSA to get a role that can only touch their own environment's table.
- **Supply chain:** every image is scanned by Trivy before it is pushed; an SBOM is generated; ECR tags are
  immutable (a tag always means the same image); Dependabot opens weekly update PRs.
- **Shift left:** Gitleaks blocks committed secrets; Trivy scans Terraform, Helm and Dockerfiles for
  misconfigurations and reports to the GitHub Security tab; pre-commit hooks run the same checks locally.
- **Runtime:** containers run as non-root with read-only root filesystems and all Linux capabilities dropped;
  NetworkPolicies allow only ingress → frontend → backend (and Prometheus → backend); the API validates
  input, limits body size, sets security headers, and never returns submitters' emails.

## Observability

- **Metrics:** request rate, errors and latency per route (RED method), `feedback_submitted_total` by
  category and rating, DB error counter, Node.js runtime metrics.
- **Dashboard:** *Feedback Collector — Overview* (shipped in the chart and loaded automatically).
- **Alerts:** backend down, error rate > 5%, p95 latency > 1s, DB errors, pods restarting.
- **Logs:** structured JSON (pino) with request IDs, ready for CloudWatch / Loki.
- **Health:** `/healthz` (liveness), `/readyz` (readiness: checks DynamoDB).

More: **[docs/runbook.md](docs/runbook.md)** · **[docs/interview-guide.md](docs/interview-guide.md)**
