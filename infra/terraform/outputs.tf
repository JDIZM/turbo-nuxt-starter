output "artifact_registry_url" {
  description = "URL for the Artifact Registry repository"
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/${var.repository_name}"
}

output "api_service_url" {
  description = "URL for the API Cloud Run service"
  value       = google_cloud_run_v2_service.api.uri
}

output "nuxt_service_url" {
  description = "URL for the Nuxt Cloud Run service"
  value       = google_cloud_run_v2_service.nuxt.uri
}

output "docs_service_url" {
  description = "URL for the docs Cloud Run service"
  value       = google_cloud_run_v2_service.docs.uri
}

output "github_actions_service_account" {
  description = "Email of the GitHub Actions service account"
  value       = google_service_account.github_actions.email
}

output "workload_identity_provider" {
  description = "Workload Identity Provider for GitHub Actions"
  value       = google_iam_workload_identity_pool_provider.github.name
}
