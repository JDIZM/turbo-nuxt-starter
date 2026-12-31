# Infrastructure

These Terraform files create the Google Cloud parts: Cloud Run, Artifact Registry, Secret Manager and the link that lets GitHub deploy.

Follow [Deploy to Cloud Run](../apps/docs/deploy.md). The order of its steps matters on a new project.

Check a change without a Google Cloud account (Terraform 1.7 or newer):

```bash
cd infra/terraform
terraform init -backend=false
terraform validate
terraform test
```
