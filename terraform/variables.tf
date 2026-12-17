variable "region" {
  description = "AWS region for everything"
  type        = string
  default     = "us-east-1"
}

variable "project" {
  description = "Name prefix for all resources"
  type        = string
  default     = "feedback"
}

variable "environments" {
  description = "App environments that each get a DynamoDB table and an IAM role (namespace feedback-<env>)"
  type        = list(string)
  default     = ["dev", "prod"]
}

variable "cluster_version" {
  description = "Kubernetes version for EKS"
  type        = string
  default     = "1.31"
}

variable "node_instance_types" {
  description = "EC2 instance types for the worker nodes"
  type        = list(string)
  default     = ["t3.medium"]
}

variable "node_capacity_type" {
  description = "ON_DEMAND, or SPOT to cut node cost by about 60-70% for a demo"
  type        = string
  default     = "ON_DEMAND"
  validation {
    condition     = contains(["ON_DEMAND", "SPOT"], var.node_capacity_type)
    error_message = "node_capacity_type must be ON_DEMAND or SPOT."
  }
}

variable "node_count" {
  description = "Desired / min / max worker nodes"
  type        = object({ desired = number, min = number, max = number })
  default     = { desired = 2, min = 1, max = 4 }
}

variable "vpc_cidr" {
  type    = string
  default = "10.20.0.0/16"
}

variable "domain_name" {
  description = "Route 53 hosted zone that external-dns may manage. Empty = skip DNS."
  type        = string
  default     = "tesfalexnew.com"
}

variable "github_repo" {
  description = "owner/name of the GitHub repo allowed to push images (via OIDC, no stored AWS keys)"
  type        = string
  default     = "neway-aragaw/feedback_project"
}

variable "state_bucket" {
  description = "Terraform state bucket name (from terraform/bootstrap), so the GitHub plan role can read state"
  type        = string
}

variable "state_lock_table" {
  description = "Terraform state lock table name (from terraform/bootstrap)"
  type        = string
  default     = "feedback-tfstate-lock"
}
