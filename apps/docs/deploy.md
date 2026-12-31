# Deploy to Cloud Run

This guide puts the website, the API and this documentation site on Google Cloud Run. The database and sign-in stay on Supabase. [Terraform](https://developer.hashicorp.com/terraform) creates the Google Cloud parts, and GitHub Actions updates them when you push to `main`.

Deployment is optional. Until you set it up, GitHub skips it.

> [!WARNING]
> Nobody has run these steps on a live Google Cloud project yet. The Terraform files pass their tests, but the tests use a fake Google Cloud. Use a new, empty project for your first try, and read each plan before you accept it.

## What you get

| Part                         | What it does                                                   |
| ---------------------------- | -------------------------------------------------------------- |
| Cloud Run                    | Runs `turbo-nuxt`, `turbo-api` and `turbo-docs`                |
| Artifact Registry            | Stores the container images                                    |
| Secret Manager               | Holds the database address and the Supabase values             |
| Workload Identity Federation | Lets your GitHub repository deploy without a stored Google key |

Google charges for what you use. The services stop when nobody visits. The [price calculator](https://cloud.google.com/products/calculator) gives an estimate.

## Before you start

You need:

- a Google Cloud project with billing turned on, where you are an owner
- a hosted [Supabase](https://supabase.com/) project
- your own copy of this repository on GitHub, [installed on your computer](./get-started.md#install)
- Docker, [gcloud](https://cloud.google.com/sdk/docs/install) and Terraform 1.5 or newer

## 1. Sign in

Use the same project ID and region in every step.

```bash
export GCP_PROJECT_ID="your-gcp-project-id"
export GCP_REGION="europe-west1"

gcloud auth login
gcloud auth application-default login
gcloud config set project "$GCP_PROJECT_ID"
gcloud services enable cloudresourcemanager.googleapis.com serviceusage.googleapis.com
```

If your shell has `GOOGLE_APPLICATION_CREDENTIALS`, run `unset GOOGLE_APPLICATION_CREDENTIALS`. Terraform would use that key instead of your account.

## 2. Create a place for the Terraform state

Terraform records what it made in a state file. The file also holds your secrets, so the bucket must stay private.

```bash
gcloud storage buckets create "gs://${GCP_PROJECT_ID}-turbo-tfstate" \
  --location="$GCP_REGION" \
  --uniform-bucket-level-access \
  --public-access-prevention
```

## 3. Fill in your values

```bash
cd infra/terraform
cp terraform.tfvars.example terraform.tfvars
```

Edit `terraform.tfvars`. For `database_url`, copy the **Session pooler** address from your Supabase project. The direct address needs IPv6.

`github_owner` and `github_repo` name the repository that may deploy to your project. Check them carefully.

## 4. Create the image store

Cloud Run needs the images before it can start, and the images need a store. Create the store first:

```bash
terraform init -backend-config="bucket=${GCP_PROJECT_ID}-turbo-tfstate"
terraform apply -target=google_artifact_registry_repository.containers
```

Terraform warns that `-target` gives an incomplete result. That is correct for this step.

## 5. Build and push the images

```bash
cd ../..
gcloud auth configure-docker "${GCP_REGION}-docker.pkg.dev"

for app in api nuxt docs; do
  image="${GCP_REGION}-docker.pkg.dev/${GCP_PROJECT_ID}/turbo-repo/${app}:latest"
  docker build --platform linux/amd64 -f "apps/${app}/Dockerfile" -t "$image" .
  docker push "$image"
done
```

Cloud Run needs `linux/amd64` images. Without that option, an Apple Silicon Mac builds images that cannot start there.

## 6. Create the tables

```bash
DATABASE_URL="your-session-pooler-address" pnpm --filter db-schema run migrate
```

The deploy workflow does not run migrations. Repeat this step before you deploy code that needs a new migration.

## 7. Create everything else

```bash
cd infra/terraform
terraform apply
```

Then check the API and open the website:

```bash
curl "$(terraform output -raw api_service_url)/health"
terraform output nuxt_service_url
terraform output docs_service_url
```

## 8. Deploy from GitHub

In your repository, open **Settings → Secrets and variables → Actions**. Add these secrets:

| Secret                           | Value                                                  |
| -------------------------------- | ------------------------------------------------------ |
| `GCP_REGION`                     | Your region                                            |
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | `terraform output -raw workload_identity_provider`     |
| `GCP_SERVICE_ACCOUNT`            | `terraform output -raw github_actions_service_account` |

Then open the **Variables** tab and add `GCP_PROJECT_ID`. Add it last, because this variable turns deployment on.

A push to `main` now deploys the apps that changed. To deploy by hand, open **Actions → Deploy to Cloud Run → Run workflow**. Enter `all`, or a list such as `api,docs`.

The workflow uses the default service names and image store. If you change them in `terraform.tfvars`, change `.github/workflows/deploy.yml` too.

## Make the docs private

By default anyone can read the documentation site. To let in only people you name, Google's [Identity-Aware Proxy](https://docs.cloud.google.com/run/docs/securing/identity-aware-proxy-cloud-run) can ask visitors to sign in with a Google account first.

If your project is not part of a Google Cloud organisation, or if you invite people from outside it, set up the sign-in page once in the Google Cloud console first. Google's guide has the steps.

1. Create the account that the proxy uses:

   ```bash
   gcloud services enable iap.googleapis.com
   gcloud beta services identity create --service=iap.googleapis.com
   ```

2. Say who may read the site, in `terraform.tfvars`:

   ```hcl
   docs_allowed_members = ["user:sam@example.com", "domain:example.com"]
   ```

3. Run `terraform apply`.
4. Open the site in a private browser window. Google should ask you to sign in. Then check that an account you did not name is refused.

To make the site public again, remove the setting and run `terraform apply`.

## Use your own domain

Terraform does not connect a domain. Google recommends a [load balancer](https://docs.cloud.google.com/run/docs/mapping-custom-domains) for this. After the domain works:

1. Set `api_domain` and `nuxt_domain` in `terraform.tfvars`, so that the website and the API accept each other's address.
2. If you use a load balancer, change `TRUST_PROXY` to `2` in `infra/terraform/cloud-run.tf`, because the API then has two proxies in front of it. Also set the API's `ingress` to `INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER`. This closes the `run.app` address, where callers could otherwise avoid the sign-in limit.
3. Run `terraform apply`.

## Remove everything

```bash
terraform destroy
```

This deletes the services, the images and the secrets. It does not delete the state bucket or your Supabase project.

## If something fails

| What you see                         | What to do                                                                                   |
| ------------------------------------ | -------------------------------------------------------------------------------------------- |
| `Permission denied` from Terraform   | Run step 1 again. Check that `gcloud auth list` shows the account that owns the project      |
| `Image not found`                    | Push the images again, and check that the region is the same in every step                   |
| `exec format error`                  | Build again with `--platform linux/amd64`                                                    |
| The API does not start               | Read its log: `gcloud run services logs read turbo-api --region "$GCP_REGION"`               |
| The website shows the API as offline | Check `/health` on the API, then compare the website's address with `CORS_ORIGIN` on the API |
| GitHub cannot sign in to Google      | Check that `github_owner` and `github_repo` match your repository exactly                    |
| GitHub skips the deployment          | Add the `GCP_PROJECT_ID` variable. A secret with that name does not work                     |
