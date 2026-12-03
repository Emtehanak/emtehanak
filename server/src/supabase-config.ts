// Supabase connection config for منصة امتحانك (Emtehanak).
//
// These are the project's PUBLIC client settings: the project URL and the
// `anon` public key. The anon key is designed to be embedded in client code
// (it only carries the privileges granted to the `anon` / `authenticated`
// database roles) — it is NOT a secret.
//
// NEVER put the `service_role` key (or the database password) in this file
// or anywhere else in the repository: that key bypasses row-level security
// and must only ever live in a server secret store.
//
// The platform talks to Supabase from its server actions (through the
// privileged host handlers in `server/src/privileged.ts`), so this module is
// imported server-side only.

export const SUPABASE_URL = "https://matzvnnvkunngppcvkya.supabase.co";

export const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1hdHp2bm52a3VubmdwcGN2a3lhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwNzI2NDYsImV4cCI6MjExMTY0ODY0Nn0.8Dnvr4EmQL2ikqJqwHKvGWmlpPxYy9eLzztE1NMEHMI";
