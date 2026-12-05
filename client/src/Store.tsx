// متجر النقاط + الدوري الأسبوعي — points store & weekly league.
//
// Store: the student spends points earned in the shared pool (games,
// duels, board matches, focus sessions) on real perks. The catalog has
// NO exam aids of any kind — the owner explicitly removed exam hints:
// three consumables (an extra daily-challenge attempt and a next-game
// points doubler, both valid the purchase day and consumed automatically
// by recordGameResult; and a streak shield, held across days and
// consumed by claimDailyReward when it saves the reward-box streak
// after exactly one missed day) and eleven permanent decorative
// profile styles, grouped into «مزايا سريعة» and «أشكال بطاقة الملف»
// sections. The balance is earned-minus-spent from the server;
// spending never lowers the player level.
//
// League: a fresh Monday–Sunday league every week. Points = game points
// earned that week + 2 per correct exam/practice answer. Last week's
// top 3 are shown as champions (badge + the claimable «بطل الأسبوع»
// certificate in the certificates section).

import { Fragment, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
CalendarCheck, Check, Cloud, Crown, Medal, Moon, Shield, ShoppingBag, Sparkles, Star, Trophy, Zap,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { localToday } from "./Games";
import { UserAvatar } from "./UserAvatar";
import { profileStyleOf } from "./profileStyles";
import { RankBadge } from "./Rank";
import { AdminBadge } from "./AdminBadge";
import { t, type DictKey, type Lang } from "./i18n";

const STYLE_NAME_KEYS: Record<string, DictKey> = {
  ocean: "itemStyleOcean",
  forest: "itemStyleForest",
  sunset: "itemStyleSunset",
  royal: "itemStyleRoyal",
  sky: "itemStyleSky",
  lavender: "itemStyleLavender",
  rose: "itemStyleRose",
  emerald: "itemStyleEmerald",
  crimson: "itemStyleCrimson",
  coffee: "itemStyleCoffee",
  midnight: "itemStyleMidnight",
};

type StoreState = ApiResponse<typeof api, "getStore">;
type League = ApiResponse<typeof api, "getWeeklyLeague">;
type LeagueEntry = League["entries"][number];

function numFmt(lang: Lang): Intl.NumberFormat {
  return new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
}

const ITEM_META: Record<string, { icon: typeof Star; nameKey: DictKey; descKey: DictKey }> = {
  daily_extra: { icon: CalendarCheck, nameKey: "itemDailyExtra", descKey: "itemDailyExtraDesc" },
  points_boost: { icon: Zap, nameKey: "itemBoost", descKey: "itemBoostDesc" },
  streak_shield: { icon: Shield, nameKey: "itemShield", descKey: "itemShieldDesc" },
  style_ocean: { icon: Sparkles, nameKey: "itemStyleOcean", descKey: "itemStyleOceanDesc" },
  style_forest: { icon: Sparkles, nameKey: "itemStyleForest", descKey: "itemStyleForestDesc" },
  style_sunset: { icon: Sparkles, nameKey: "itemStyleSunset", descKey: "itemStyleSunsetDesc" },
  style_royal: { icon: Crown, nameKey: "itemStyleRoyal", descKey: "itemStyleRoyalDesc" },
  style_sky: { icon: Cloud, nameKey: "itemStyleSky", descKey: "itemStyleSkyDesc" },
  style_lavender: { icon: Sparkles, nameKey: "itemStyleLavender", descKey: "itemStyleLavenderDesc" },
  style_rose: { icon: Sparkles, nameKey: "itemStyleRose", descKey: "itemStyleRoseDesc" },
  style_emerald: { icon: Sparkles, nameKey: "itemStyleEmerald", descKey: "itemStyleEmeraldDesc" },
  style_crimson: { icon: Sparkles, nameKey: "itemStyleCrimson", descKey: "itemStyleCrimsonDesc" },
  style_coffee: { icon: Sparkles, nameKey: "itemStyleCoffee", descKey: "itemStyleCoffeeDesc" },
  style_midnight: { icon: Moon, nameKey: "itemStyleMidnight", descKey: "itemStyleMidnightDesc" },
};

/** "Ready now" line per consumable, fed by the item's extrasToday count. */
const ACTIVE_KEYS: Record<string, DictKey> = {
  daily_extra: "itemDailyExtraActive",
  points_boost: "itemBoostActive",
  streak_shield: "itemShieldActive",
};

function styleKeyOf(itemId: string): string {
  return itemId.replace(/^style_/, "");
}

export function StoreScreen({ lang, token, userName }: {
  lang: Lang;
  token: string | null;
  userName: string;
}) {
  const queryClient = useQueryClient();
  const today = localToday();
  const nf = numFmt(lang);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const storeQ = useQuery({
    queryKey: ["store", token, today],
    queryFn: () => api.getStore({ token: token ?? "", today }),
    enabled: Boolean(token),
  });
  const store: StoreState | undefined = storeQ.data;

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["store"] });
    void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    void queryClient.invalidateQueries({ queryKey: ["me"] });
    void queryClient.invalidateQueries({ queryKey: ["leaderboards"] });
    void queryClient.invalidateQueries({ queryKey: ["weeklyLeague"] });
  };

  const buyM = useMutation({
    mutationFn: async (itemId: string) => await api.buyStoreItem({ token: token ?? "", itemId, today }),
    onSuccess: (res) => {
      if (res.ok) {
        setNotice({ ok: true, text: t(lang, "storeBoughtOk") });
        refresh();
      } else {
        setNotice({
          ok: false,
          text: res.error === "insufficient_points" ? t(lang, "storeErrInsufficient")
            : res.error === "already_owned" ? t(lang, "storeErrOwned")
            : res.error === "daily_extra_limit" ? t(lang, "storeErrLimit")
            : res.error === "points_boost_limit" ? t(lang, "storeErrBoostLimit")
            : res.error === "streak_shield_limit" ? t(lang, "storeErrShieldLimit")
            : t(lang, "storeErrGeneric"),
        });
      }
    },
    onError: () => setNotice({ ok: false, text: t(lang, "storeErrGeneric") }),
  });

  const equipM = useMutation({
    mutationFn: async (style: "ocean" | "sunset" | "royal" | "forest" | "sky" | "lavender" | "rose" | "emerald" | "crimson" | "coffee" | "midnight" | null) =>
      await api.equipProfileStyle({ token: token ?? "", style }),
    onSuccess: (res) => {
      if (res.ok) refresh();
      else setNotice({ ok: false, text: t(lang, "storeErrGeneric") });
    },
    onError: () => setNotice({ ok: false, text: t(lang, "storeErrGeneric") }),
  });

  if (!token) {
    return <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">{t(lang, "lbSignInHint")}</p>;
  }

  const myStyle = profileStyleOf(store?.profileStyle);

  return (
    <div>
      <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
            <ShoppingBag className="h-5.5 w-5.5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display font-bold text-ink">{t(lang, "storeBalance")}</p>
            <p className="text-xs text-dim">
              {store ? t(lang, "storeBalanceLine", { a: nf.format(store.totalEarned), b: nf.format(store.totalSpent) }) : "—"}
            </p>
          </div>
          <span className="flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 font-display text-lg font-black" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
            <Star className="h-4.5 w-4.5" /> {store ? nf.format(store.balance) : "—"}
          </span>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-dim">{t(lang, "storeDesc")}</p>
      </div>

      {notice && (
        <p className="mb-3 rounded-xl px-3.5 py-2.5 text-sm font-bold" role="status"
          style={notice.ok
            ? { background: "var(--good-soft)", color: "var(--good)" }
            : { background: "var(--bad-soft)", color: "var(--bad)" }}>
          {notice.text}
        </p>
      )}

      {storeQ.isPending && <p className="py-6 text-center text-dim">{t(lang, "loadingQuestions")}</p>}

      {/* Profile-card preview of the equipped style */}
      {store && (
        <div className="mb-4 overflow-hidden rounded-3xl border border-line shadow-sm" aria-label={t(lang, "storeStylePreview")}>
          <div className="flex items-center gap-3 px-4 py-3.5"
            style={myStyle ? { background: myStyle.gradient } : { background: "var(--surface-2)" }}>
            <UserAvatar source={{ name: userName, avatarPreset: null, avatarUrl: null }} size={40} />
            <div className="min-w-0">
              <p className="truncate font-display font-bold" style={myStyle ? { color: "#fff" } : undefined}>{userName}</p>
              <p className="text-xs" style={myStyle ? { color: "rgba(255,255,255,0.85)" } : { color: "var(--dim)" }}>
                {myStyle ? t(lang, STYLE_NAME_KEYS[myStyle.id] ?? "storeDefaultStyle") : t(lang, "storeDefaultStyle")}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2.5">
        {store?.items.filter((item) => item.kind === "consumable" || item.kind === "style").map((item, idx, arr) => {
          const Meta = ITEM_META[item.id] ?? ITEM_META.daily_extra!;
          const styleDef = item.kind === "style" ? profileStyleOf(styleKeyOf(item.id)) : null;
          const equipped = item.kind === "style" && store.profileStyle === styleKeyOf(item.id);
          const afford = store.balance >= item.cost;
          const firstOfKind = idx === 0 || arr[idx - 1]?.kind !== item.kind;
          return (
            <Fragment key={item.id}>
              {firstOfKind && (
                <h3 className="flex items-center gap-2 pt-1 font-display text-base font-bold text-ink">
                  {item.kind === "consumable"
                    ? <><Zap className="h-4.5 w-4.5 text-accent" /> {t(lang, "storeSectionBoosts")}</>
                    : <><Sparkles className="h-4.5 w-4.5 text-accent" /> {t(lang, "storeSectionStyles")}</>}
                </h3>
              )}
            <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white"
                  style={styleDef ? { background: styleDef.gradient } : { background: "var(--accent)" }}>
                  <Meta.icon className="h-5.5 w-5.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display font-bold text-ink">{t(lang, Meta.nameKey)}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-dim">{t(lang, Meta.descKey)}</p>
                  {item.kind === "consumable" && item.extrasToday > 0 && ACTIVE_KEYS[item.id] && (
                    <p className="mt-1.5 flex items-center gap-1 text-sm font-bold" style={{ color: "var(--good)" }}>
                      <Check className="h-4 w-4" /> {t(lang, ACTIVE_KEYS[item.id]!, { n: item.extrasToday })}
                    </p>
                  )}
                </div>
                <span className="flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-sm font-black" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                  <Star className="h-3.5 w-3.5" /> {nf.format(item.cost)}
                </span>
              </div>
              <div className="mt-3 flex gap-2">
                {item.kind === "style" && item.owned ? (
                  equipped ? (
                    <>
                      <span className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                        <Check className="h-4.5 w-4.5" /> {t(lang, "storeEquipped")}
                      </span>
                      <button type="button" disabled={equipM.isPending}
                        onClick={() => equipM.mutate(null)}
                        className="min-h-11 rounded-xl border border-line bg-surface px-3.5 font-bold text-ink disabled:opacity-60">
                        {t(lang, "storeDefaultStyle")}
                      </button>
                    </>
                  ) : (
                    <button type="button" disabled={equipM.isPending}
                      onClick={() => equipM.mutate(styleKeyOf(item.id) as "ocean" | "sunset" | "royal" | "forest" | "sky" | "lavender" | "rose" | "emerald" | "crimson" | "coffee" | "midnight")}
                      className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-3 font-bold text-white disabled:opacity-60">
                      <Sparkles className="h-4.5 w-4.5" /> {t(lang, "storeEquip")}
                    </button>
                  )
                ) : item.kind === "style" ? (
                  <button type="button" disabled={buyM.isPending || !afford}
                    onClick={() => buyM.mutate(item.id)}
                    className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-3 font-bold text-white disabled:opacity-50">
                    <ShoppingBag className="h-4.5 w-4.5" /> {t(lang, "storeBuyFor", { n: nf.format(item.cost) })}
                  </button>
                ) : (
                  <button type="button" disabled={buyM.isPending || !afford}
                    onClick={() => buyM.mutate(item.id)}
                    className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-3 font-bold text-white disabled:opacity-50">
                    <ShoppingBag className="h-4.5 w-4.5" /> {t(lang, "storeBuyFor", { n: nf.format(item.cost) })}
                  </button>
                )}
              </div>
              {item.kind === "style" && item.owned && !equipped && (
                <p className="mt-2 text-xs font-bold" style={{ color: "var(--good)" }}>{t(lang, "storeOwned")}</p>
              )}
            </div>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}

// ================= weekly league =================

function LeagueRow({ e, lang, nf, champion }: { e: LeagueEntry; lang: Lang; nf: Intl.NumberFormat; champion?: boolean }) {
  const style = profileStyleOf(e.profileStyle);
  return (
    <div className="flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 shadow-sm"
      style={e.isMe
        ? { background: "var(--accent-soft)", borderColor: "var(--accent)" }
        : { background: "var(--surface)", borderColor: "var(--border)" }}>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-sm font-black"
        style={e.rank === 1
          ? { background: "var(--gold)", color: "#fff" }
          : e.rank === 2
            ? { background: "var(--gold-soft)", color: "var(--gold)" }
            : { background: "var(--surface-2)", color: "var(--ink)" }}>
        {e.rank}
      </span>
      <UserAvatar source={e} size={36} />
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-bold text-ink">{e.name}</span>
          {e.isAdmin && <AdminBadge lang={lang} />}
          <RankBadge tier={e.rankTier} lang={lang} />
          {champion && (
            <span className="flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: "var(--gold)" }}>
              <Crown className="h-3 w-3" /> {t(lang, "leagueChampionBadge")}
            </span>
          )}
          {style && !champion && (
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: style.gradient }} aria-hidden="true" />
          )}
          {e.isMe && <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-white">{t(lang, "youTag")}</span>}
        </p>
        <p className="mt-0.5 text-xs text-dim">
          {t(lang, "leagueGamePts", { n: nf.format(e.gamePoints) })} · {t(lang, "leagueExamPts", { n: nf.format(e.examPoints) })}
        </p>
      </div>
      <span className="flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-sm font-black" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
        <Star className="h-3.5 w-3.5" /> {nf.format(e.points)}
      </span>
    </div>
  );
}

export function WeeklyLeagueSection({ lang, token }: { lang: Lang; token: string | null }) {
  const today = localToday();
  const nf = numFmt(lang);
  const q = useQuery({
    queryKey: ["weeklyLeague", token, today],
    queryFn: () => api.getWeeklyLeague({ token: token ?? undefined, today }),
  });
  const data = q.data;
  const fmtDay = (d: string) => {
    const dt = new Date(`${d}T00:00:00`);
    return dt.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US", { day: "numeric", month: "short" });
  };

  return (
    <section aria-label={t(lang, "leagueTitle")}>
      <h2 className="mb-1 flex items-center gap-2 font-display text-lg font-bold">
        <Trophy className="h-5 w-5" style={{ color: "var(--gold)" }} /> {t(lang, "leagueTitle")}
      </h2>
      <p className="mb-3 text-sm leading-relaxed text-dim">{t(lang, "leagueDesc")}</p>

      {q.isPending && <p className="py-3 text-center text-dim">{t(lang, "loadingQuestions")}</p>}

      {data && (
        <>
          <p className="mb-2 flex items-center gap-2 text-sm font-bold text-ink">
            <Medal className="h-4.5 w-4.5 text-accent" /> {t(lang, "leagueCurrentWeek")}
            <span className="text-xs font-normal text-dim">{t(lang, "leagueWeekOf", { a: fmtDay(data.weekStart), b: fmtDay(data.weekEnd) })}</span>
          </p>
          {data.me ? (
            <p className="mb-2.5 rounded-2xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
              {t(lang, "leagueYourRank", { n: data.me.rank })} · {nf.format(data.me.points)} {t(lang, "pointsUnit")}
            </p>
          ) : token ? (
            <p className="mb-2.5 rounded-2xl bg-surface2 px-3.5 py-2.5 text-sm leading-relaxed text-dim">{t(lang, "leagueNotRanked")}</p>
          ) : null}
          {data.entries.length === 0 ? (
            <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">{t(lang, "leagueNoEntries")}</p>
          ) : (
            <div className="flex flex-col gap-2">
              {data.entries.map((e) => <LeagueRow key={`lg-${e.rank}-${e.name}`} e={e} lang={lang} nf={nf} />)}
            </div>
          )}

          <p className="mb-2 mt-5 flex items-center gap-2 text-sm font-bold text-ink">
            <Crown className="h-4.5 w-4.5" style={{ color: "var(--gold)" }} /> {t(lang, "leagueChampions")}
            <span className="text-xs font-normal text-dim">{t(lang, "leagueWeekOf", { a: fmtDay(data.prevWeekStart), b: fmtDay(data.prevWeekEnd) })}</span>
          </p>
          {data.myPrevRank !== null && (
            <p className="mb-2.5 text-sm font-bold text-accent">{t(lang, "leagueYourPrevRank", { n: data.myPrevRank })}</p>
          )}
          {data.champions.length === 0 ? (
            <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">{t(lang, "leagueNoChampions")}</p>
          ) : (
            <div className="flex flex-col gap-2">
              {data.champions.map((e) => <LeagueRow key={`ch-${e.rank}-${e.name}`} e={e} lang={lang} nf={nf} champion />)}
            </div>
          )}
          <p className="mt-2.5 text-xs leading-relaxed text-dim">
            {t(lang, "certWeekchamp")}: {t(lang, "certWeekchampDesc")}
          </p>
        </>
      )}
    </section>
  );
}
