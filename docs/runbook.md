# Runbook

Day-to-day operations for the Feedback Collector. `ENV` is `dev` or `prod`; namespace `feedback-$ENV`.

## Is it healthy?

```bash
kubectl -n feedback-$ENV get pods,hpa,pdb,ingress
kubectl -n feedback-$ENV logs deploy/feedback-$ENV-backend --tail=100 -f
argocd app get feedback-$ENV            # Synced / Healthy?
```
Grafana → *Feedback Collector — Overview*: error rate, p95 latency, requests per route.

## Roll back a bad release

GitOps: the Git history is the deployment history.

- **Prod:** revert the "Release … to production" PR, then sync `feedback-prod`.
- **Dev:** `git revert` the `deploy(dev): …` commit and push. Argo CD rolls back automatically.
- **Emergency (bypasses Git, Argo CD will undo it on the next sync if self-heal is on):**
  `argocd app rollback feedback-$ENV <history-id>`

## Alerts

| Alert | First checks |
|---|---|
| **FeedbackBackendDown** | `kubectl get pods` — CrashLoopBackOff? `kubectl logs --previous`. ImagePullBackOff → tag missing in ECR. Pending → nodes full (`kubectl describe pod`). |
| **FeedbackHighErrorRate** | Logs for `request failed`. If they mention DynamoDB: readiness will also fail — check the IAM role annotation on the ServiceAccount and the table name in values. Roll back if it started with a release. |
| **FeedbackSlowResponses** | HPA at max replicas? (`kubectl get hpa`) Raise `maxReplicas` or node count. DynamoDB throttling shows as DB errors. |
| **FeedbackDatabaseErrors** | `AccessDeniedException` → IRSA role/policy. `ResourceNotFoundException` → wrong `tableName`. |
| **FeedbackPodRestarting** | `kubectl describe pod` → OOMKilled? Raise the memory limit in values. Liveness failing? Check `/healthz`. |

## Scale

- Automatic: HPAs scale on CPU (backend 2–6 in prod). Nodes: change `node_count` in Terraform.
- Manual, temporary: `kubectl -n feedback-$ENV scale deploy/feedback-$ENV-backend --replicas=4`
  (the HPA will take over again).

## Rotate / upgrade

- **Kubernetes version:** bump `cluster_version` in `terraform/variables.tf`, plan, apply (one minor version at a time).
- **Dependencies:** merge Dependabot PRs after CI passes.
- **Grafana password:** set `grafana.admin.existingSecret` in `platform/monitoring-values.yaml`.

## Useful one-liners

```bash
# API metrics from inside the cluster
kubectl -n feedback-$ENV port-forward svc/feedback-$ENV-backend 5000:5000 && curl -s localhost:5000/metrics | grep feedback_
# Which image is running?
kubectl -n feedback-$ENV get deploy -o jsonpath='{range .items[*]}{.metadata.name}{"  "}{.spec.template.spec.containers[0].image}{"\n"}{end}'
# Does the pod really have AWS credentials from IRSA?
kubectl -n feedback-$ENV exec deploy/feedback-$ENV-backend -- env | grep AWS_ROLE_ARN
```
