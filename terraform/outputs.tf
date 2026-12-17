output "region" {
  value = var.region
}

output "cluster_name" {
  value = module.eks.cluster_name
}

output "configure_kubectl" {
  description = "Run this to point kubectl at the new cluster"
  value       = "aws eks update-kubeconfig --region ${var.region} --name ${module.eks.cluster_name}"
}

output "ecr_registry" {
  description = "Put this in helm/feedback/values-<env>.yaml as imageRegistry"
  value       = "${data.aws_caller_identity.current.account_id}.dkr.ecr.${var.region}.amazonaws.com"
}

output "ecr_repository_urls" {
  value = { for k, r in aws_ecr_repository.app : k => r.repository_url }
}

output "dynamodb_tables" {
  value = { for k, t in aws_dynamodb_table.feedback : k => t.name }
}

output "backend_role_arns" {
  description = "Put each in helm/feedback/values-<env>.yaml as backend.serviceAccount.roleArn"
  value       = { for k, m in module.backend_irsa : k => m.iam_role_arn }
}

output "external_dns_role_arn" {
  description = "Put in argocd/apps/platform-external-dns.yaml"
  value       = try(module.external_dns_irsa[0].iam_role_arn, null)
}

output "github_cd_role_arn" {
  description = "GitHub repo variable AWS_CD_ROLE_ARN"
  value       = aws_iam_role.github_cd.arn
}

output "github_plan_role_arn" {
  description = "GitHub repo variable AWS_PLAN_ROLE_ARN"
  value       = aws_iam_role.github_plan.arn
}
