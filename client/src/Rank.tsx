// رتب الطلاب — student rank badge (bronze / silver / gold / diamond /
// global / legendary / super).
//
// The tier is computed server-side from the student's all-time rank
// points (all game points + 2 per correct exam/practice answer) and is
// shown beside the student's name across the platform: header chip,
// profile, leaderboards, the weekly league and the questions community.

import { Award, Crown, Flame, Gem, Globe2, Medal, Zap } from "lucide-react";
import { t, type DictKey, type Lang } from "./i18n";

export type RankTier = "bronze" | "silver" | "gold" | "diamond" | "global" | "legendary" | "super";

const TIER_META: Record<RankTier, { key: DictKey; bg: string; fg: string; Icon: typeof Medal }> = {
  bronze: { key: "rankBronze", bg: "#f0dfc8", fg: "#96600f", Icon: Medal },
  silver: { key: "rankSilver", bg: "#e6ebee", fg: "#54626e", Icon: Award },
  gold: { key: "rankGold", bg: "var(--gold-soft)", fg: "var(--gold)", Icon: Crown },
  diamond: { key: "rankDiamond", bg: "#d9f1f6", fg: "#0b7285", Icon: Gem },
  global: { key: "rankGlobal", bg: "#dbe7ff", fg: "#1d4fd7", Icon: Globe2 },
  legendary: { key: "rankLegendary", bg: "#f6d9ec", fg: "#a1115c", Icon: Flame },
  super: { key: "rankSuper", bg: "#ffe3d3", fg: "#c2500a", Icon: Zap },
};

export function RankBadge({ tier, lang, withLabel = true }: {
  tier: RankTier;
  lang: Lang;
  withLabel?: boolean;
}) {
  const meta = TIER_META[tier];
  const label = t(lang, meta.key);
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 align-middle text-[11px] font-black leading-4"
      style={{ background: meta.bg, color: meta.fg }}
      title={label}
      aria-label={label}
    >
      <meta.Icon className="h-3.5 w-3.5" />
      {withLabel && <span>{label}</span>}
    </span>
  );
}
