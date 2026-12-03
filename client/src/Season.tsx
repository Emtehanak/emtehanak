// التحديات الموسمية — seasonal challenges, shown as a tab inside the
// tournament page (the trophy icon in the app header, per the owner's
// placement). A season is a time-limited window tied to the school
// year (back-to-school, mid-year exams, Ramadan, final exams): inside
// the window the student works on four tasks computed from their own
// real activity in the window, each paying points once, and finishing
// all four earns the season-only certificate. Outside a window the
// section shows the next season and the countdown to it, plus the
// seasonal certificates the student already earned. All state is
// server-backed (getSeason / claimSeasonTask /
// claimSeasonCertificate).

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, CalendarRange, Check, Loader2 } from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type DictKey, type Lang } from "./i18n";

function numFmt(lang: Lang): Intl.NumberFormat {
  return new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
}

function fmtDay(iso: string, lang: Lang): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
    day: "numeric", month: "long",
  });
}

export function SeasonSection({ lang, token }: { lang: Lang; token: string }) {
  const queryClient = useQueryClient();
  const today = localToday();
  const nf = numFmt(lang);
  const [msg, setMsg] = useState<string | null>(null);

  const seasonQ = useQuery({
    queryKey: ["season", token, today],
    queryFn: () => api.getSeason({ token, today }),
  });

  const claimTaskM = useMutation({
    mutationFn: async (taskId: string) => await api.claimSeasonTask({ token, taskId, today }),
    onSuccess: (res) => {
      if (res.ok) {
        setMsg(t(lang, "seasonTaskClaimDone", { n: nf.format(res.pointsAwarded) }));
        void queryClient.invalidateQueries({ queryKey: ["season"] });
        void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
        void queryClient.invalidateQueries({ queryKey: ["me"] });
      }
    },
    onError: () => setMsg(t(lang, "friendsErrGeneric")),
  });

  const claimCertM = useMutation({
    mutationFn: async () => await api.claimSeasonCertificate({ token, today }),
    onSuccess: (res, _vars, _ctx) => {
      if (res.ok && seasonQ.data?.active) {
        setMsg(t(lang, "seasonCertWon", { season: t(lang, `season_${seasonQ.data.active.key}` as DictKey) }));
        void queryClient.invalidateQueries({ queryKey: ["season"] });
      }
    },
    onError: () => setMsg(t(lang, "friendsErrGeneric")),
  });

  const data = seasonQ.data;
  const active = data?.active ?? null;
  const next = data?.next ?? null;

  return (
    <div>
      <p className="mb-4 text-sm leading-relaxed text-dim">{t(lang, "seasonDesc")}</p>

      {msg && (
        <p className="pop-in mb-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }} role="status">
          {msg}
        </p>
      )}

      {active ? (
        <>
          <section className="rounded-3xl p-4 shadow-sm" style={{ background: "var(--gold-soft)", border: "1px solid var(--gold)" }}
            aria-label={t(lang, `season_${active.key}` as DictKey)}>
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-surface" style={{ color: "var(--gold)" }}>
                <CalendarRange className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display font-bold text-ink">{t(lang, `season_${active.key}` as DictKey)}</p>
                <p className="text-xs font-bold" style={{ color: "var(--gold)" }}>{t(lang, "seasonActiveNow")}</p>
                <p className="text-xs text-dim">
                  {t(lang, "seasonRange", { a: fmtDay(active.start, lang), b: fmtDay(active.end, lang) })}
                  {" · "}
                  {t(lang, "seasonDaysLeft", { n: nf.format(active.daysLeft) })}
                </p>
                {active.key === "ramadan" && (
                  <p className="mt-0.5 text-[11px] text-dim">{t(lang, "seasonRamadanNote")}</p>
                )}
              </div>
            </div>
          </section>

          <div className="mt-4 flex flex-col gap-2.5">
            {(data?.tasks ?? []).map((tk) => {
              const done = tk.progress >= tk.target;
              return (
                <div key={tk.id} className="rounded-2xl border border-line bg-surface p-3.5 shadow-sm">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold leading-snug text-ink">{t(lang, `seasonTask_${tk.id}` as DictKey)}</p>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface2">
                        <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, (tk.progress / tk.target) * 100)}%`, background: "var(--accent)" }} />
                      </div>
                      <p className="mt-1 text-xs text-dim">{nf.format(tk.progress)} / {nf.format(tk.target)}</p>
                    </div>
                    {tk.claimed ? (
                      <span className="flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-sm font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                        <Check className="h-4 w-4" /> {t(lang, "questClaimed")}
                      </span>
                    ) : (
                      <button type="button" disabled={!done || claimTaskM.isPending}
                        onClick={() => claimTaskM.mutate(tk.id)}
                        className="shrink-0 rounded-xl bg-accent px-3 py-2 text-sm font-bold text-white disabled:opacity-40">
                        {t(lang, "questClaim", { n: nf.format(tk.reward) })}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={t(lang, "seasonCertTitle")}>
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
                <Award className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display font-bold text-ink">{t(lang, "seasonCertTitle")}</p>
                <p className="text-sm leading-relaxed text-dim">
                  {t(lang, "seasonCertDesc", { season: t(lang, `season_${active.key}` as DictKey) })}
                </p>
              </div>
            </div>
            {data?.certClaimed ? (
              <p className="mt-3 flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                <Check className="h-5 w-5 shrink-0" /> {t(lang, "seasonCertClaimed")}
              </p>
            ) : (
              <button type="button" disabled={!data?.allDone || claimCertM.isPending}
                onClick={() => claimCertM.mutate()}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3 font-display font-bold text-white disabled:opacity-40">
                {claimCertM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Award className="h-5 w-5" />}
                {t(lang, "seasonCertClaim")}
              </button>
            )}
          </section>
        </>
      ) : next ? (
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={t(lang, `season_${next.key}` as DictKey)}>
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
              <CalendarRange className="h-6 w-6" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display font-bold text-ink">{t(lang, `season_${next.key}` as DictKey)}</p>
              <p className="text-sm font-bold text-accent">{t(lang, "seasonNextIn", { n: nf.format(next.daysUntil) })}</p>
              <p className="text-xs text-dim">
                {t(lang, "seasonRange", { a: fmtDay(next.start, lang), b: fmtDay(next.end, lang) })}
              </p>
              {next.key === "ramadan" && (
                <p className="mt-0.5 text-[11px] text-dim">{t(lang, "seasonRamadanNote")}</p>
              )}
            </div>
          </div>
        </section>
      ) : null}

      {(data?.certs ?? []).length > 0 && (
        <>
          <h3 className="mb-2 mt-5 flex items-center gap-2 font-display text-lg font-bold">
            <Award className="h-5 w-5" style={{ color: "var(--gold)" }} /> {t(lang, "seasonMyCerts")}
          </h3>
          <div className="flex flex-col gap-2.5">
            {(data?.certs ?? []).map((c) => {
              const key = c.seasonId.split("_")[0] ?? "";
              return (
                <div key={c.serial} className="flex items-center gap-3 rounded-2xl p-3.5 shadow-sm"
                  style={{ background: "var(--gold-soft)", border: "1px solid var(--gold)" }}>
                  <Award className="h-6 w-6 shrink-0" style={{ color: "var(--gold)" }} />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-ink">
                      {key ? t(lang, `season_${key}` as DictKey) : c.seasonId}
                    </p>
                    <p className="text-xs text-dim">{t(lang, "seasonCertSerial", { n: nf.format(c.serial) })}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
