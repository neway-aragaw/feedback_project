# Shortcuts for the common tasks. Run `make help` to list them.
.DEFAULT_GOAL := help
SHELL := /bin/bash

.PHONY: help
help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-18s\033[0m %s\n", $$1, $$2}'

## ---------- develop ----------
.PHONY: install test lint
install: ## Install backend and frontend dependencies
	cd backend && npm ci
	cd frontend && npm ci

test: ## Run all unit tests with coverage
	cd backend && npm test
	cd frontend && npm test

lint: ## Lint the code, Helm chart and Terraform
	cd backend && npm run lint
	cd frontend && npm run lint
	helm lint helm/feedback -f helm/feedback/values-dev.yaml
	terraform -chdir=terraform fmt -check -recursive

.PHONY: dev
dev: ## Run backend (in-memory storage) and frontend with hot reload, no Docker needed
	( cd backend && STORAGE=memory npm run dev ) & ( cd frontend && npm run dev ); wait

## ---------- local stack ----------
.PHONY: up down logs
up: ## Start app + DynamoDB Local + Prometheus + Grafana with Docker Compose
	docker compose up --build -d
	@echo "App http://localhost:3000 · Grafana http://localhost:3001 (admin/admin) · Prometheus http://localhost:9090"

down: ## Stop the Docker Compose stack
	docker compose down -v

logs: ## Follow the Compose logs
	docker compose logs -f backend frontend

.PHONY: kind-up kind-down load
kind-up: ## Run on local Kubernetes (kind) with Helm, ingress and monitoring
	./local/kind-up.sh --with-monitoring

kind-down: ## Delete the local kind cluster
	./local/kind-down.sh

load: ## Send 200 test submissions so the dashboards have data (URL=... to target another host)
	./scripts/load-test.sh $(or $(URL),http://localhost:3000)

## ---------- security ----------
.PHONY: scan
scan: ## Trivy scan of code, Dockerfiles, Helm and Terraform for vulnerabilities and misconfigurations
	trivy fs --scanners vuln,secret,misconfig --severity HIGH,CRITICAL .

## ---------- AWS ----------
.PHONY: tf-init tf-plan tf-apply tf-destroy kubeconfig
tf-init: ## terraform init with the S3 state backend (needs terraform/backend.hcl)
	terraform -chdir=terraform init -backend-config=backend.hcl

tf-plan: ## Show what Terraform would change in AWS
	terraform -chdir=terraform plan -out=tfplan

tf-apply: ## Apply the saved plan
	terraform -chdir=terraform apply tfplan

tf-destroy: ## Delete all AWS resources (stops the bill)
	terraform -chdir=terraform destroy

kubeconfig: ## Point kubectl at the EKS cluster
	aws eks update-kubeconfig --region $$(terraform -chdir=terraform output -raw region) --name $$(terraform -chdir=terraform output -raw cluster_name)
