#!/usr/bin/env bash
# Runs the whole platform on your laptop with Kubernetes-in-Docker (kind): free, no AWS.
# Needs: docker, kind, kubectl, helm.   Usage: ./local/kind-up.sh [--with-monitoring]
set -euo pipefail
cd "$(dirname "$0")/.."

CLUSTER=feedback
NS=feedback-local
WITH_MONITORING=false
[[ "${1:-}" == "--with-monitoring" ]] && WITH_MONITORING=true

for tool in docker kind kubectl helm; do
  command -v "$tool" >/dev/null || { echo "❌ $tool is not installed"; exit 1; }
done

if ! kind get clusters | grep -qx "$CLUSTER"; then
  echo "▶ Creating kind cluster '$CLUSTER'"
  kind create cluster --config local/kind-cluster.yaml
fi
kubectl config use-context "kind-$CLUSTER" >/dev/null

echo "▶ Installing ingress-nginx"
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/controller-v1.11.3/deploy/static/provider/kind/deploy.yaml
kubectl wait -n ingress-nginx --for=condition=ready pod -l app.kubernetes.io/component=controller --timeout=180s

if $WITH_MONITORING; then
  echo "▶ Installing Prometheus + Grafana (kube-prometheus-stack)"
  helm repo add prometheus-community https://prometheus-community.github.io/helm-charts >/dev/null
  helm repo update >/dev/null
  helm upgrade --install kube-prometheus-stack prometheus-community/kube-prometheus-stack \
    -n monitoring --create-namespace -f platform/monitoring-values.yaml --wait --timeout 10m
fi

echo "▶ Building images"
docker build -t feedback-backend:local --build-arg APP_VERSION=kind ./backend
docker build -t feedback-frontend:local --build-arg APP_VERSION=kind ./frontend
kind load docker-image feedback-backend:local feedback-frontend:local --name "$CLUSTER"

echo "▶ Deploying the Helm chart"
helm upgrade --install feedback ./helm/feedback -n "$NS" --create-namespace \
  -f helm/feedback/values.yaml -f helm/feedback/values-local.yaml \
  --set monitoring.enabled="$WITH_MONITORING" --wait --timeout 5m

kubectl -n "$NS" get pods,svc,ingress,hpa
echo
echo "✅ App:     http://feedback.localtest.me"
if $WITH_MONITORING; then
  echo "✅ Grafana: kubectl -n monitoring port-forward svc/kube-prometheus-stack-grafana 3001:80  → http://localhost:3001 (admin / prom-operator)"
fi
