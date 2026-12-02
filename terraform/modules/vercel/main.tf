terraform {
  required_providers {
    vercel = {
      source  = "vercel/vercel"
      version = "~> 5.0"
    }
  }
}

resource "vercel_project" "ksy" {
  name      = var.project_name
  framework = "nextjs"

  # Provider 5.x exposes git_repository as a nested attribute, not a block.
  git_repository = {
    type = "github"
    repo = var.github_repo
  }

  build_command    = "npx prisma generate && npx next build"
  install_command  = "npm install"
  output_directory = ".next"

  root_directory = ""
}

# Managed with the dedicated resource instead of the deprecated inline
# `environment` attribute (provider 5.x).
resource "vercel_project_environment_variables" "ksy" {
  project_id = vercel_project.ksy.id

  variables = [
    {
      key       = "DATABASE_URL"
      value     = var.database_url
      target    = ["production", "preview"]
      sensitive = true
    },
    {
      key       = "SESSION_SECRET"
      value     = var.session_secret
      target    = ["production", "preview"]
      sensitive = true
    },
    {
      key       = "NODE_ENV"
      value     = var.node_env
      target    = ["production", "preview"]
      sensitive = false
    },
  ]
}

resource "vercel_project_deployment_retention" "ksy" {
  project_id            = vercel_project.ksy.id
  expiration_production = "1m"
  expiration_preview    = "1m"
  expiration_canceled   = "1m"
  expiration_errored    = "1m"
}

resource "vercel_project_domain" "ksy" {
  count      = var.domain_name != "" ? 1 : 0
  project_id = vercel_project.ksy.id
  domain     = var.domain_name
}
