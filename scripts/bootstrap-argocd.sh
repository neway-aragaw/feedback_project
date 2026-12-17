#!/usr/bin/env bash
# Installs Argo CD into the current kubectl cluster and hands the cluster over to Git (app of apps).
# Run once after `terraform apply` and `make kubeconfig`.
set -euo pipefail
cd "$(dirname "$0")/.."

ARGOCD_VERSION=v2.13.1

kubectl create namespace argocd --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -n argocd --server-side -f "https://raw.githubusercontent.com/argoproj/argo-cd/${ARGOCD_VERSION}/manifests/install.yaml"
kubectl -n argocd rollout status deploy/argocd-server --timeout=300s

kubectl apply -n argocd -f argocd/bootstrap/root-app.yaml

echo
echo "✅ Argo CD is installed and is now syncing argocd/apps from GitHub."
echo "   UI:       kubectl -n argocd port-forward svc/argocd-server 8080:443   → https://localhost:8080"
echo -n "   Login:    admin / "
kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath='{.data.password}' | base64 -d
echo
