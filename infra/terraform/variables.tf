variable "project_id" {
  description = "GCP Project ID"
  type        = string
}

variable "region" {
  description = "GCP region for Cloud Run services"
  type        = string
  default     = "europe-west1"
}

variable "repository_name" {
  description = "Artifact Registry repository name"
  type        = string
  default     = "turbo-repo"
}

# Service configurations
variable "api_service_name" {
  description = "Name for the API Cloud Run service"
  type        = string
  default     = "turbo-api"
}

variable "nuxt_service_name" {
  description = "Name for the Nuxt Cloud Run service"
  type        = string
  default     = "turbo-nuxt"
}

variable "docs_service_name" {
  description = "Name for the docs Cloud Run service"
  type        = string
  default     = "turbo-docs"
}

variable "docs_allowed_members" {
  description = "Who can read the docs site, for example [\"user:sam@example.com\", \"domain:example.com\"]. Empty means public"
  type        = list(string)
  default     = []

  validation {
    condition     = alltrue([for m in var.docs_allowed_members : can(regex("^(user|group|domain|serviceAccount):.+$", m))])
    error_message = "Start each member with user:, group:, domain: or serviceAccount:."
  }
}

# Resource limits
variable "api_cpu" {
  description = "CPU limit for API service"
  type        = string
  default     = "1"
}

variable "api_memory" {
  description = "Memory limit for API service"
  type        = string
  default     = "512Mi"
}

variable "nuxt_cpu" {
  description = "CPU limit for Nuxt service"
  type        = string
  default     = "1"
}

variable "nuxt_memory" {
  description = "Memory limit for Nuxt service"
  type        = string
  default     = "512Mi"
}

# Scaling configuration
variable "min_instances" {
  description = "Minimum number of instances (0 for scale to zero)"
  type        = number
  default     = 0
}

variable "max_instances" {
  description = "Maximum number of instances"
  type        = number
  default     = 10
}

# Domain configuration (optional)
variable "api_domain" {
  description = "Custom domain for API service (optional)"
  type        = string
  default     = ""
}

variable "nuxt_domain" {
  description = "Custom domain for Nuxt service (optional)"
  type        = string
  default     = ""
}

# Database configuration
variable "database_url" {
  description = "PostgreSQL connection string (stored in Secret Manager)"
  type        = string
  sensitive   = true

  validation {
    condition     = var.database_url != ""
    error_message = "Set database_url. The API cannot start without it."
  }
}

variable "supabase_url" {
  description = "Supabase project URL"
  type        = string

  validation {
    condition     = var.supabase_url != ""
    error_message = "Set supabase_url. The API cannot start without it."
  }
}

variable "supabase_anon_key" {
  description = "Supabase publishable key, or the older anon key"
  type        = string
  sensitive   = true

  validation {
    condition     = var.supabase_anon_key != ""
    error_message = "Set supabase_anon_key. The API cannot start without it."
  }
}

# GitHub configuration
variable "github_owner" {
  description = "GitHub owner (user or organization) whose workflows may deploy to this project"
  type        = string
}

variable "github_repo" {
  description = "GitHub repository whose workflows may deploy to this project"
  type        = string
}
