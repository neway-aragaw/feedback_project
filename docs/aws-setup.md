# Deploying to AWS, step by step

Takes about 30–40 minutes, most of it waiting for EKS. Costs about $5–6 per day while running.

## 0. What you need

- An AWS account and the AWS CLI logged in as an admin (`aws sts get-caller-identity` works)
- Terraform ≥ 1.6, kubectl, helm
- This repo pushed to GitHub at `neway-aragaw/feedback_project` (otherwise change the repo URL in
  `argocd/**/*.yaml` and `github_repo` in `terraform.tfvars`)
- Optional: a Route 53 hosted zone for your domain (`tesfalexnew.com` is set by default)

## 1. Terraform state storage (once per AWS account)

```bash
cd terraform/bootstrap
terraform init && terraform apply
terraform output -raw backend_hcl > ../backend.hcl
cd ..
cp terraform.tfvars.example terraform.tfvars   # check state_bucket matches backend.hcl
```

## 2. Create the infrastructure

```bash
cd ..            # repo root
make tf-init
make tf-plan     # read it: ~60 resources (VPC, EKS, node group, ECR, DynamoDB, IAM)
make tf-apply    # ~15–20 minutes
make kubeconfig
kubectl get nodes
```

## 3. Copy the outputs where they are needed

```bash
terraform -chdir=terraform output
```

| Output | Put it in |
|---|---|
| `ecr_registry` | `imageRegistry` in `helm/feedback/values-dev.yaml` and `values-prod.yaml` |
| `backend_role_arns.dev` / `.prod` | `backend.serviceAccount.roleArn` in `values-dev.yaml` / `values-prod.yaml` |
| `external_dns_role_arn` | `argocd/apps/platform-external-dns.yaml` |
| `github_cd_role_arn` | GitHub → Settings → Secrets and variables → Actions → **Variables** → `AWS_CD_ROLE_ARN` |
| `github_plan_role_arn` | GitHub variable `AWS_PLAN_ROLE_ARN` |
| state bucket name | GitHub variable `TF_STATE_BUCKET` |

If you use a different account, region or domain, also update `platform-external-dns.yaml`
(`domainFilters`) and the `ingress.host` values. Set your email in `platform/cluster-issuer/cluster-issuer.yaml`.

Commit and push these changes.

> If `main` is protected, allow `github-actions[bot]` to push (the CD job commits the new image tag), or change
> the deploy job to open a pull request instead.

## 4. Hand the cluster to Argo CD

```bash
./scripts/bootstrap-argocd.sh
kubectl -n argocd port-forward svc/argocd-server 8080:443   # https://localhost:8080, admin / printed password
```

Argo CD now installs, in order (sync waves): storage class → Prometheus/Grafana → ingress-nginx,
cert-manager, external-dns → TLS issuers → the feedback app (dev and prod).

## 5. First release

Push any change under `backend/` or `frontend/` (or run the **CD** workflow manually). CD builds both images,
scans them, pushes them to ECR tagged with the commit SHA and commits the tags to `values-dev.yaml`.
Argo CD deploys dev within ~3 minutes.

```bash
kubectl -n feedback-dev get pods,ingress,hpa
kubectl -n ingress-nginx get svc ingress-nginx-controller    # the NLB hostname
```

After external-dns creates the record and cert-manager gets the certificate (2–5 minutes):
**https://dev.app.tesfalexnew.com**

## 6. Release to production

GitHub → Actions → **Promote to prod** → Run. It opens a PR copying dev's image tags to `values-prod.yaml`.
Merge it, then in Argo CD press **Sync** on `feedback-prod`. → **https://app.tesfalexnew.com**

## 7. Grafana

```bash
kubectl -n monitoring port-forward svc/kube-prometheus-stack-grafana 3001:80   # admin / prom-operator
make load URL=https://dev.app.tesfalexnew.com
```

## 8. Tear down (stop paying)

```bash
# Let Argo CD remove the load balancer first, or Terraform can't delete the VPC:
kubectl -n argocd delete application root --cascade=foreground
kubectl -n ingress-nginx get svc     # wait until the controller Service is gone
make tf-destroy
```
The prod DynamoDB table has deletion protection: turn it off in `main.tf` (`deletion_protection_enabled`)
and apply before destroying, or delete it in the console.
