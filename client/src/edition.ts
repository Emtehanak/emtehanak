// Which edition is this bundle running as?
//
// The Muse-hosted edition is served by the platform's own server and
// talks to it through the action client. The GitHub Pages edition is a
// static site (pages/build-pages.sh injects `window.__EMTEHANAK_STATIC__`
// into its index.html, and the site is served from *.github.io): there
// is no platform server there, so the client routes its actions to the
// in-browser static backend (staticBackend.ts) instead — Supabase for
// accounts/data, the shipped bank files for questions.

export function isStaticEdition(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as Record<string, unknown>;
  if (w.__EMTEHANAK_STATIC__ === true) return true;
  try {
    return window.location.hostname.endsWith(".github.io");
  } catch {
    return false;
  }
}
