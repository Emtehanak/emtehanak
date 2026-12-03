// Public Supabase connection settings for the STATIC (GitHub Pages)
// edition of منصة امتحانك — the exact same public values the platform
// server uses (server/src/supabase-config.ts). The anon key is designed
// to be embedded in client code: it only carries the privileges granted
// to the `anon` / `authenticated` database roles, and row-level security
// decides what each signed-in student can touch. It is NOT a secret.
//
// NEVER put the `service_role` key (or the database password) in this
// file or anywhere else in the repository: that key bypasses row-level
// security and must only ever live in a server secret store.

export const SUPABASE_URL = "https://matzvnnvkunngppcvkya.supabase.co";

export const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1hdHp2bm52a3VubmdwcGN2a3lhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwNzI2NDYsImV4cCI6MjExMTY0ODY0Nn0.8Dnvr4EmQL2ikqJqwHKvGWmlpPxYy9eLzztE1NMEHMI";
