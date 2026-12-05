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

/** The public site's own URL. The hosted edition's registration still
 *  creates the mirrored Supabase Auth user with /auth/v1/signup, and
 *  that call makes Supabase send its "Confirm your email" message —
 *  a LINK composed from the project's Site URL, which pointed at
 *  http://localhost:3000 (owner's screenshots, 2026-12-05: the link
 *  opened an error page / a GitHub 404, while sign-in — which uses
 *  the emailed CODE — worked fine). The mirror signup now passes
 *  this address as the `redirect_to` query parameter, so if that
 *  email is ever sent, its link lands on the real site instead of
 *  an error page.
 *  The account itself never depends on the link in either edition:
 *  the emailed 8-digit code (issueVerificationCode → supabaseSendOtp)
 *  is what verifies a new account, and the Pages edition's
 *  registration does not call signup at all. */
export const SITE_URL = "https://emtehanak.github.io/emtehanak/";

export const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1hdHp2bm52a3VubmdwcGN2a3lhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwNzI2NDYsImV4cCI6MjExMTY0ODY0Nn0.8Dnvr4EmQL2ikqJqwHKvGWmlpPxYy9eLzztE1NMEHMI";
