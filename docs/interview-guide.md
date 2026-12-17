# Interview guide

How to present this project, what to show, and answers to the questions you are likely to get.

## The 30-second pitch

> "I built a feedback app and the full platform to run it the way a production team would. Infrastructure
> is Terraform — VPC, EKS, ECR, DynamoDB and IAM. The app is packaged as a Helm chart and deployed with
> Argo CD using GitOps. GitHub Actions tests it, scans it with Trivy and Gitleaks, pushes images to ECR
> using OIDC — so there are no AWS keys in GitHub — and then commits the new image tag to Git; Argo CD
> deploys it. Pods get AWS access through IRSA, so there are no keys in the cluster either. It's
> monitored with Prometheus and Grafana with alerts, and it autoscales. Everything also runs free on a
> laptop with Docker Compose or kind."

## A 5-minute live demo

Have it running before the call (`make up`, or the EKS cluster). Open these tabs in advance.

1. **The repo (30s).** Show the README tables and the two diagrams. "Every box here is code in this repo."
2. **A pull request's checks (60s).** Open a merged PR → Checks tab: tests, Trivy, Gitleaks, helm lint,
   kubeconform, terraform validate. Mention the Security tab for Trivy findings.
3. **Make a change live (90s).** Edit the header text in `frontend/src/components/Header.jsx`, commit, push.
   Show the CD run: build → scan → push to ECR → the bot's `deploy(dev): feedback abc1234` commit.
4. **Argo CD (60s).** The app tree for `feedback-dev`: Deployments, HPA, NetworkPolicies, ServiceMonitor.
   Watch the rolling update (maxUnavailable 0 → no downtime). Point out that prod is *OutOfSync* on purpose —
   it waits for the promotion PR.
5. **Grafana (60s).** Run `make load`, show the dashboard: requests per route, p95 latency, feedback by category.
   Show the alert rules in Prometheus.
6. **Close (30s).** "To release to prod I run the Promote workflow, which opens a PR with the exact same image
   tags that passed in dev. Rollback is reverting that PR."

No cloud budget? Do the same with `make up` (steps 5) and `make kind-up` (Helm, Ingress, NetworkPolicies),
and walk through the workflow files and Terraform.

## Design decisions you should be able to explain

| Decision | Why | Trade-off / alternative |
|---|---|---|
| **GitOps with Argo CD** instead of `kubectl apply` from CI | Git is the single source of truth; drift is auto-corrected (self-heal); CI needs no cluster credentials; every deploy is a reviewable commit | One more system to run. Alternative: Flux. |
| **Image tag = git SHA, ECR tags immutable** | You can always tell exactly which code is running; `latest` can't silently change | Needs the values-file commit step |
| **Promote the same image** dev → prod | What you tested is what you ship; no rebuild drift | Needs a promotion step (the PR) |
| **OIDC for GitHub, IRSA for pods** | No long-lived keys to leak or rotate; permissions scoped per repo/branch and per ServiceAccount | Slightly more IAM setup. Newer alternative to IRSA: EKS Pod Identity |
| **Frontend Nginx proxies /api** | API not public; no CORS; one image for every environment (the original had `localhost` baked into the build) | All API traffic goes through the frontend pods; at bigger scale route `/api` in the Ingress instead |
| **DynamoDB** | Serverless, pay-per-request, no DB to patch, point-in-time recovery | Scan for listing is fine for a demo; at scale add a GSI on `createdAt` and paginate |
| **One NLB + ingress-nginx** | One load balancer for all apps instead of one per Service (the original had two `LoadBalancer` Services) | Alternative: AWS Load Balancer Controller with an ALB |
| **Single NAT gateway, spot nodes** | Cuts the demo bill roughly in half | Not highly available; prod would use one NAT per AZ and on-demand capacity |
| **Helm + separate values per env** | One chart, small environment differences in plain sight | Alternative: Kustomize overlays |
| **kube-prometheus-stack** | Standard, includes Alertmanager, node and cluster metrics | Managed alternative: Amazon Managed Prometheus + Grafana |

## Likely questions — short answers

**How does a code change reach production?**
PR → CI (tests, scans, chart and Terraform checks) → merge → CD builds, scans, pushes to ECR with the SHA tag
and commits it to `values-dev.yaml` → Argo CD syncs dev → Promote workflow opens a PR for prod → merge →
sync prod.

**How do you roll back?**
Revert the commit (dev) or the release PR (prod). Argo CD applies the previous state. Images are immutable,
so the old version is exactly the old version.

**How do you handle secrets?**
There are almost none: OIDC and IRSA replace AWS keys. For real secrets (e.g. a Slack webhook for alerts)
I'd use External Secrets Operator with AWS Secrets Manager, or Sealed Secrets — never plain Secrets in Git.
Gitleaks in CI and pre-commit blocks accidental commits.

**What happens if a node dies?**
Pods are spread across nodes (topology spread), there are ≥2 replicas in prod and a PodDisruptionBudget,
readiness probes take bad pods out of the Service, the managed node group replaces the node.

**How does autoscaling work?**
HPA on CPU (needs metrics-server, installed as an EKS add-on). For nodes I'd add Karpenter or Cluster Autoscaler.

**How would you do zero-downtime deploys?**
Already: rolling update with `maxUnavailable: 0`, readiness probes, and the API handles SIGTERM gracefully.
Next level: Argo Rollouts for canary releases gated on the Prometheus error-rate metric.

**How is Terraform state protected?**
S3 with versioning and encryption, DynamoDB locking, public access blocked. PRs get a `terraform plan`
comment from a read-only role; applies are deliberate.

**What would you add next?**
Canary releases (Argo Rollouts), Karpenter, External Secrets, centralised logs (Loki or CloudWatch with
Fluent Bit), tracing (OpenTelemetry), policy-as-code (Kyverno: e.g. block `latest` tags and root containers),
image signing (cosign), a staging environment, and SLOs with error budgets.

**What was the hardest part / what did you fix?**
Good honest story: the first version had the API URL baked as `localhost` into the frontend build, two
Argo CD apps fighting over the same manifests, pods with no AWS permissions, `latest` tags that never
redeployed, and two public load balancers. Each fix maps to a practice above.

## Numbers worth remembering

- ~30 automated tests, coverage gate at 80%
- 4 GitHub workflows; 7 CI jobs on every pull request
- 2 environments on EKS + 2 local ways to run
- 10-panel dashboard, 5 alert rules
- About $5–6/day on AWS with spot nodes; $0 locally
