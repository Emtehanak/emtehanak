// شارة الإدارة — admin badge.
//
// A small gold shield pill shown beside the name of any account
// whose role is admin, EVERYWHERE a name is displayed — header,
// profile, leaderboards, the weekly league, friends, teams, team
// battles, contests and the questions community — and visible to
// EVERY viewer, not just the admin: the flag travels with the data
// (isAdmin / authorIsAdmin on the server entries, the caller's own
// role for their own name), so a student looking at a board sees
// the same badge the admin sees (owner's request, 2026-12-05).
// Student names are unchanged: the badge renders only for admins.

import { ShieldCheck } from "lucide-react";
import { t, type Lang } from "./i18n";

export function AdminBadge({ lang }: { lang: Lang }) {
  const label = t(lang, "adminBadge");
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 align-middle text-[11px] font-black leading-4 text-white"
      style={{ background: "var(--gold)" }}
      title={label}
      aria-label={label}
    >
      <ShieldCheck className="h-3.5 w-3.5" />
      <span>{label}</span>
    </span>
  );
}
