# Runs against a fake Google provider. It needs no cloud account: terraform test
mock_provider "google" {
  mock_data "google_project" {
    defaults = { number = "123456789" }
  }
  mock_resource "google_cloud_run_v2_service" {
    defaults = { urls = ["https://one.run.app", "https://two.run.app"] }
  }
  # Real IDs have a fixed shape, and the provider checks it
  mock_resource "google_service_account" {
    defaults = { name = "projects/test/serviceAccounts/fake@test.iam.gserviceaccount.com" }
  }
}

variables {
  project_id        = "test"
  github_owner      = "someone"
  github_repo       = "their-copy"
  database_url      = "postgresql://user:pass@host:5432/db"
  supabase_url      = "https://example.supabase.co"
  supabase_anon_key = "key"
}

run "docs_are_public_by_default" {
  assert {
    condition     = google_cloud_run_v2_service_iam_member.docs_public[0].member == "allUsers"
    error_message = "Anyone should be able to read the docs."
  }
  assert {
    condition     = google_cloud_run_v2_service.docs.iap_enabled == false
    error_message = "The sign-in page should be off."
  }
}

run "private_docs_admit_only_the_named_members" {
  variables {
    docs_allowed_members = ["domain:example.com"]
  }
  assert {
    condition     = length(google_cloud_run_v2_service_iam_member.docs_public) == 0
    error_message = "Private docs must not stay open to everyone."
  }
  assert {
    condition     = google_cloud_run_v2_service.docs.iap_enabled
    error_message = "The sign-in page should be on."
  }
  assert {
    condition     = [for r in google_iap_web_cloud_run_service_iam_member.docs_reader : r.member] == ["domain:example.com"]
    error_message = "Only the named members should have access."
  }
  assert {
    condition     = google_cloud_run_v2_service_iam_member.docs_iap[0].member == "serviceAccount:service-123456789@gcp-sa-iap.iam.gserviceaccount.com"
    error_message = "Only the sign-in proxy should be able to call the private docs."
  }
}

run "private_docs_refuse_everyone_as_a_member" {
  command = plan
  variables {
    docs_allowed_members = ["allUsers"]
  }
  expect_failures = [var.docs_allowed_members]
}

run "private_docs_refuse_every_google_account_as_a_member" {
  command = plan
  variables {
    docs_allowed_members = ["allAuthenticatedUsers"]
  }
  expect_failures = [var.docs_allowed_members]
}

run "only_the_named_repository_can_deploy" {
  assert {
    condition     = endswith(google_service_account_iam_member.github_actions_workload_identity.member, "/attribute.repository/someone/their-copy")
    error_message = "Only workflows in the named repository should be able to deploy."
  }
  assert {
    condition     = google_iam_workload_identity_pool_provider.github.attribute_condition == "assertion.repository_owner == 'someone'"
    error_message = "Google should refuse tokens from other GitHub owners."
  }
}

run "api_accepts_browser_calls_only_from_the_website" {
  assert {
    condition = [
      for e in google_cloud_run_v2_service.api.template[0].containers[0].env : e.value if e.name == "CORS_ORIGIN"
    ] == ["https://one.run.app,https://two.run.app"]
    error_message = "CORS should list the website addresses, not *."
  }
}

run "empty_secrets_are_refused_before_anything_is_created" {
  command = plan
  variables {
    database_url = ""
  }
  expect_failures = [var.database_url]
}
