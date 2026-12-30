terraform {
  required_version = ">= 1.5.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 8.0"
    }
  }

  backend "gcs" {
    # Name your own bucket at init: terraform init -backend-config="bucket=YOUR_BUCKET"
    prefix = "turbo-nuxt-starter"
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}
