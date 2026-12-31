# Private docs (optional). When docs_allowed_members has an entry, Identity-Aware Proxy asks
# visitors to sign in with Google and lets in only those members. When it is empty, the docs are public.
locals {
  docs_private = length(var.docs_allowed_members) > 0
}

resource "google_project_service" "iap" {
  count              = local.docs_private ? 1 : 0
  project            = var.project_id
  service            = "iap.googleapis.com"
  disable_on_destroy = false
}

# The proxy calls the docs service with its own Google-managed account
resource "google_cloud_run_v2_service_iam_member" "docs_iap" {
  count    = local.docs_private ? 1 : 0
  name     = google_cloud_run_v2_service.docs.name
  location = var.region
  role     = "roles/run.invoker"
  member   = "serviceAccount:service-${data.google_project.current.number}@gcp-sa-iap.iam.gserviceaccount.com"
}

resource "google_iap_web_cloud_run_service_iam_member" "docs_reader" {
  for_each               = toset(var.docs_allowed_members)
  location               = var.region
  cloud_run_service_name = google_cloud_run_v2_service.docs.name
  role                   = "roles/iap.httpsResourceAccessor"
  member                 = each.value
}
