terraform {
  required_providers {
    supabase = {
      source  = "supabase/supabase"
      version = "~> 1.0"
    }
  }
}

resource "supabase_settings" "ksy" {
  project_ref = var.project_ref

  # Provider 1.x takes these as serialised JSON strings.
  api = jsonencode({
    db_schema            = "public"
    max_rows             = 1000
    db_extra_search_path = "public"
  })

  auth = jsonencode({
    site_url = "https://ksy-global-service.vercel.app"
  })

  database = jsonencode({
    statement_timeout = 300
    max_connections   = 100
  })
}
