// Team-vs-team battles (معارك الفرق) — a tab inside the tournaments
// page. A team opens a battle on a subject; another team accepts it;
// every member of both teams plays the same 10 seeded questions once
// and the team totals decide the winner. The server grades the plays
// and pays the winning team's players; this component only renders
// the polled state and forwards taps.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight, Loader2, Shield, Swords, Trophy, X } from "lucide-react";
import { api, type ApiResponse } from "./api";
import { gradeName, subjectName, t, type Lang } from "./i18n";
import { SubjectPicker } from "./SubjectPicker";
import { UserAvatar } from "./UserAvatar";
import { AdminBadge } from "./AdminBadge";

type BattleState = NonNullable<ApiResponse<typeof api, "getTeamBattle">["battle"]>;

function numFmt(lang: Lang): Intl.NumberFormat {
  return new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
}

export function TeamBattlesTab({ lang, token, userGrade }: { lang: Lang; token: string; userGrade: string | null }) {
  const queryClient = useQueryClient();
  const [grade, setGrade] = useState(userGrade ?? "prim1");
  const [subject, setSubject] = useState("math");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const listQ = useQuery({
    queryKey: ["teamBattles", token],
    queryFn: () => api.listTeamBattles({ token }),
    enabled: selectedId === null,
    refetchInterval: 6000,
  });
  const data = listQ.data;

  const errText = (code: string | null) =>
    code === "team_busy" ? t(lang, "teamBattleErrBusy") : t(lang, "teamBattleErrGeneric");

  const createM = useMutation({
    mutationFn: async () => await api.createTeamBattle({ token, bankId: `${grade}-${subject}` }),
    onSuccess: (res) => {
      if (res.ok && res.battleId) { setError(null); setSelectedId(res.battleId); }
      else setError(errText(res.error));
      void queryClient.invalidateQueries({ queryKey: ["teamBattles"] });
    },
    onError: () => setError(t(lang, "teamBattleErrGeneric")),
  });
  const acceptM = useMutation({
    mutationFn: async (battleId: number) => await api.acceptTeamBattle({ token, battleId }),
    onSuccess: (res, battleId) => {
      if (res.ok) { setError(null); setSelectedId(battleId); }
      else setError(errText(res.error));
      void queryClient.invalidateQueries({ queryKey: ["teamBattles"] });
    },
    onError: () => setError(t(lang, "teamBattleErrGeneric")),
  });
  const cancelM = useMutation({
    mutationFn: async (battleId: number) => await api.cancelTeamBattle({ token, battleId }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["teamBattles"] }),
  });

  if (selectedId !== null) {
    return (
      <BattleRoom lang={lang} token={token} battleId={selectedId}
        onBack={() => { setSelectedId(null); void queryClient.invalidateQueries({ queryKey: ["teamBattles"] }); }} />
    );
  }

  return (
    <div>
      <p className="mb-4 text-sm leading-relaxed text-dim">{t(lang, "teamBattleDesc")}</p>
      {error && (
        <p className="mb-3 rounded-xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
          {error}
        </p>
      )}

      {!data?.myTeamId ? (
        <p className="mb-5 rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {t(lang, "teamBattleNeedTeam")}
        </p>
      ) : (
        <section className="mb-5 rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="mb-3 flex items-center gap-2 font-display text-base font-bold">
            <Swords className="h-5 w-5 text-accent" />
            {t(lang, "teamBattleCreate", { team: data.myTeamName ?? "" })}
          </h2>
          <SubjectPicker lang={lang} grade={grade} subject={subject}
            onChange={(g, s) => { setGrade(g); setSubject(s); }} />
          <button type="button" disabled={createM.isPending} onClick={() => createM.mutate()}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-bold text-white disabled:opacity-60">
            {createM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Swords className="h-5 w-5" />}
            {t(lang, "teamBattleCreateBtn")}
          </button>
        </section>
      )}

      <h2 className="mb-2 font-display text-base font-bold">{t(lang, "teamBattleMineTitle")}</h2>
      {listQ.isPending ? (
        <p className="flex items-center gap-2 py-4 text-dim"><Loader2 className="h-4.5 w-4.5 animate-spin" /> {t(lang, "loadingQuestions")}</p>
      ) : (data?.mine ?? []).length === 0 ? (
        <p className="mb-5 rounded-3xl border border-dashed border-line bg-surface p-4 text-center text-sm text-dim">
          {t(lang, "teamBattleNoneMine")}
        </p>
      ) : (
        <div className="mb-5 flex flex-col gap-2.5">
          {(data?.mine ?? []).map((b) => (
            <div key={b.id} className="rounded-2xl border border-line bg-surface p-3.5 shadow-sm">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">
                    {b.teamAName} {t(lang, "teamBattleVs")} {b.teamBName ?? "…"}
                  </p>
                  <p className="truncate text-xs text-dim">
                    {subjectName(b.subject, lang)} · {gradeName(b.grade, lang)} ·{" "}
                    {b.status === "open" ? t(lang, "teamBattleStatusOpen") : b.status === "active" ? t(lang, "teamBattleStatusActive") : b.status === "finished" ? t(lang, "teamBattleStatusFinished") : ""}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-surface2 px-2.5 py-1 font-display text-sm font-black" dir="ltr">
                  {b.scoreA} - {b.scoreB}
                </span>
              </div>
              {b.status === "finished" && (
                <p className="mt-1.5 flex items-center gap-1.5 text-sm font-bold" style={{ color: "var(--gold)" }}>
                  <Trophy className="h-4 w-4" />
                  {b.winnerTeamId === null
                    ? t(lang, "teamBattleDraw")
                    : t(lang, "teamBattleWinner", { team: b.winnerTeamId === b.teamAId ? b.teamAName : (b.teamBName ?? "") })}
                </p>
              )}
              <div className="mt-2.5 flex gap-2">
                <button type="button" onClick={() => setSelectedId(b.id)}
                  className="min-h-11 flex-1 rounded-xl bg-accent px-3 font-bold text-white">
                  {t(lang, "teamBattleOpenBtn")}
                </button>
                {b.status === "open" && (
                  <button type="button" disabled={cancelM.isPending} onClick={() => cancelM.mutate(b.id)}
                    className="min-h-11 rounded-xl border border-line px-3 font-bold text-dim disabled:opacity-50">
                    {t(lang, "teamBattleCancel")}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <h2 className="mb-2 font-display text-base font-bold">{t(lang, "teamBattleOpenTitle")}</h2>
      {(data?.open ?? []).length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-4 text-center text-sm text-dim">
          {t(lang, "teamBattleNoneOpen")}
        </p>
      ) : (
        <div className="flex flex-col gap-2.5">
          {(data?.open ?? []).map((b) => (
            <div key={b.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 shadow-sm">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-goldsoft" style={{ color: "var(--gold)" }}>
                <Shield className="h-5.5 w-5.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{b.teamName}</p>
                <p className="truncate text-xs text-dim">
                  {subjectName(b.subject, lang)} · {gradeName(b.grade, lang)} · {t(lang, "contestPlayersCount", { n: b.memberCount })}
                </p>
              </div>
              <button type="button" disabled={!data?.myTeamId || acceptM.isPending}
                onClick={() => acceptM.mutate(b.id)}
                className="min-h-11 shrink-0 rounded-xl bg-accent px-3.5 font-bold text-white disabled:opacity-50">
                {t(lang, "teamBattleAccept")}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function BattleRoom({ lang, token, battleId, onBack }: {
  lang: Lang; token: string; battleId: number; onBack: () => void;
}) {
  const queryClient = useQueryClient();
  const nf = numFmt(lang);
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [answers, setAnswers] = useState<(number | null)[]>(Array(10).fill(null));
  const [review, setReview] = useState<{ correctAnswers: number[]; score: number; correct: number } | null>(null);

  const q = useQuery({
    queryKey: ["teamBattle", token, battleId],
    queryFn: () => api.getTeamBattle({ token, battleId }),
    refetchInterval: 5000,
  });
  const battle: BattleState | null = q.data?.battle ?? null;

  const submitM = useMutation({
    mutationFn: async () => await api.submitTeamBattlePlay({
      token, battleId, chosen: answers.map((a) => a ?? -1),
    }),
    onSuccess: (res) => {
      if (res.ok) setReview({ correctAnswers: res.correctAnswers, score: res.score, correct: res.correct });
      void queryClient.invalidateQueries({ queryKey: ["teamBattle", token, battleId] });
    },
    onError: () => void queryClient.invalidateQueries({ queryKey: ["teamBattle", token, battleId] }),
  });

  const teamBlock = (team: BattleState["teamA"], isWinner: boolean) => (
    <section className="rounded-3xl border bg-surface p-4 shadow-sm"
      style={{ borderColor: isWinner ? "var(--gold)" : "var(--border)" }}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex min-w-0 items-center gap-2 font-display text-base font-bold">
          <Shield className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{team.name}</span>
          {isWinner && <Trophy className="h-4.5 w-4.5 shrink-0" style={{ color: "var(--gold)" }} />}
        </h3>
        <span className="shrink-0 font-display text-xl font-black">{nf.format(team.totalScore)}</span>
      </div>
      <div className="flex flex-col gap-2">
        {team.members.map((m) => (
          <div key={m.userId} className="flex items-center gap-2.5">
            <UserAvatar source={m} size={32} />
            <span className="min-w-0 flex-1 truncate font-bold">{m.name}{m.isMe ? ` · ${t(lang, "contestYouBadge")}` : ""}</span>
            {m.isAdmin && <AdminBadge lang={lang} />}
            {m.played ? (
              <span className="shrink-0 rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                {t(lang, "teamBattleMemberPlayed")} · {nf.format(m.score)}
              </span>
            ) : (
              <span className="shrink-0 rounded-full bg-surface2 px-2.5 py-1 text-xs font-bold text-dim">
                {t(lang, "teamBattleMemberWaiting")}
              </span>
            )}
          </div>
        ))}
      </div>
    </section>
  );

  return (
    <div>
      <button type="button" onClick={onBack}
        className="mb-3 flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 font-bold">
        <BackIcon className="h-5 w-5" /> {t(lang, "back")}
      </button>

      {q.isPending || !battle ? (
        <p className="flex items-center gap-2 py-10 text-dim"><Loader2 className="h-5 w-5 animate-spin" /> {t(lang, "loadingQuestions")}</p>
      ) : (
        <>
          <p className="mb-3 text-center font-display text-lg font-bold">
            {battle.teamA.name} {t(lang, "teamBattleVs")} {battle.teamB?.name ?? "…"}
          </p>
          <p className="mb-3 text-center text-sm text-dim">
            {subjectName(battle.subject, lang)} · {gradeName(battle.grade, lang)}
            {battle.status === "finished"
              ? ` · ${battle.winnerTeamId === null ? t(lang, "teamBattleDraw") : t(lang, "teamBattleWinner", { team: battle.winnerTeamId === battle.teamA.id ? battle.teamA.name : (battle.teamB?.name ?? "") })}`
              : battle.deadlineAt ? ` · ${t(lang, "teamBattleDeadline", { date: new Date(battle.deadlineAt).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US") })}` : ""}
          </p>

          <div className="mb-4 flex flex-col gap-3">
            {teamBlock(battle.teamA, battle.status === "finished" && battle.winnerTeamId === battle.teamA.id)}
            {battle.teamB
              ? teamBlock(battle.teamB, battle.status === "finished" && battle.winnerTeamId === battle.teamB.id)
              : (
                <p className="rounded-3xl border border-dashed border-line bg-surface p-4 text-center text-sm font-bold text-dim">
                  {t(lang, "teamBattleStatusOpen")}
                </p>
              )}
          </div>

          {battle.myPlay && !review && (
            <p className="mb-4 rounded-2xl px-4 py-3 text-center font-bold" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
              {t(lang, "teamBattleYourScore", { correct: battle.myPlay.correct, total: battle.myPlay.total, score: battle.myPlay.score })}
              {battle.myPlay.awardedPoints ? ` · +${battle.myPlay.awardedPoints}` : ""}
            </p>
          )}

          {battle.canPlay && !review && (
            <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <h3 className="mb-1 font-display text-base font-bold">{t(lang, "teamBattlePlay")}</h3>
              <p className="mb-3 text-sm text-dim">{t(lang, "teamBattlePlayIntro")}</p>
              <div className="flex flex-col gap-4">
                {battle.questions.map((question, qi) => (
                  <div key={qi}>
                    <p className="mb-2 font-bold leading-relaxed">{qi + 1}. {question.q}</p>
                    <div className="grid grid-cols-1 gap-2">
                      {question.options.map((opt, oi) => (
                        <button key={oi} type="button" aria-pressed={answers[qi] === oi}
                          onClick={() => setAnswers((prev) => prev.map((a, i) => (i === qi ? oi : a)))}
                          className="min-h-11 rounded-xl border-2 px-3.5 py-2.5 text-start font-bold"
                          style={answers[qi] === oi
                            ? { borderColor: "var(--accent)", background: "var(--accent-soft)" }
                            : { borderColor: "var(--border)", background: "var(--surface)" }}>
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <button type="button" disabled={answers.some((a) => a === null) || submitM.isPending}
                onClick={() => submitM.mutate()}
                className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-bold text-white disabled:opacity-50">
                {submitM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" />}
                {t(lang, "teamBattleSubmit")}
              </button>
            </section>
          )}

          {review && (
            <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <p className="mb-3 text-center font-display text-lg font-bold">
                {t(lang, "teamBattleYourScore", { correct: review.correct, total: 10, score: review.score })}
              </p>
              <h3 className="mb-2 font-display text-base font-bold">{t(lang, "teamBattleReviewTitle")}</h3>
              <div className="flex flex-col gap-3">
                {battle.questions.map((question, qi) => {
                  const mine = answers[qi];
                  const right = review.correctAnswers[qi];
                  return (
                    <div key={qi} className="rounded-2xl border border-line p-3">
                      <p className="mb-1.5 font-bold leading-relaxed">{qi + 1}. {question.q}</p>
                      {question.options.map((opt, oi) => (
                        <p key={oi} className="flex items-center gap-1.5 py-0.5 text-sm font-bold"
                          style={{ color: oi === right ? "var(--good)" : oi === mine ? "var(--bad)" : "var(--dim)" }}>
                          {oi === right ? <Check className="h-4 w-4 shrink-0" /> : oi === mine ? <X className="h-4 w-4 shrink-0" /> : <span className="w-4 shrink-0" />}
                          {opt}
                        </p>
                      ))}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
