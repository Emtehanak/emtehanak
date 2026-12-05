// Live knowledge contest (مسابقة المعلومات المباشرة) — a tab inside
// the tournaments page. A host creates a contest on a subject and
// opens a lobby; other students join from the open list (or by being
// in the same lobby list) and, once the host starts, everyone answers
// the same 10 questions on one shared 20-second-per-question clock.
// The server grades every answer and settles placement points for
// the top three; this component only renders the polled state and
// forwards taps.

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Crown, Loader2, Play, Radio, Timer, Trophy, Users, X } from "lucide-react";
import { api, type ApiResponse } from "./api";
import { gradeName, subjectName, t, type Lang } from "./i18n";
import { SubjectPicker } from "./SubjectPicker";
import { UserAvatar } from "./UserAvatar";
import { RankBadge } from "./Rank";
import { AdminBadge } from "./AdminBadge";

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type ContestState = NonNullable<ApiResponse<typeof api, "getContest">["contest"]>;

function numFmt(lang: Lang): Intl.NumberFormat {
  return new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
}

export function ContestTab({ lang, token, user }: { lang: Lang; token: string; user: MeUser }) {
  const queryClient = useQueryClient();
  const [activeId, setActiveId] = useState<number | null>(null);
  const [grade, setGrade] = useState(user.grade ?? "prim1");
  const [subject, setSubject] = useState("math");
  const [error, setError] = useState<string | null>(null);

  const listQ = useQuery({
    queryKey: ["contests", token],
    queryFn: () => api.listContests({ token }),
    enabled: activeId === null,
    refetchInterval: 5000,
  });

  useEffect(() => {
    if (activeId === null && listQ.data?.myContestId) setActiveId(listQ.data.myContestId);
  }, [listQ.data, activeId]);

  const createM = useMutation({
    mutationFn: async () => await api.createContest({ token, bankId: `${grade}-${subject}` }),
    onSuccess: (data) => {
      if (data.ok && data.contestId) { setError(null); setActiveId(data.contestId); }
      else setError(t(lang, "contestErrGeneric"));
    },
    onError: () => setError(t(lang, "contestErrGeneric")),
  });

  const joinM = useMutation({
    mutationFn: async (contestId: number) => await api.joinContest({ token, contestId }),
    onSuccess: (data, contestId) => {
      if (data.ok) { setError(null); setActiveId(contestId); }
      else setError(data.error === "contest_started" ? t(lang, "contestErrStarted") : t(lang, "contestErrGeneric"));
      void queryClient.invalidateQueries({ queryKey: ["contests"] });
    },
    onError: () => setError(t(lang, "contestErrGeneric")),
  });

  if (activeId !== null) {
    return (
      <ContestRoom lang={lang} token={token} contestId={activeId}
        onExit={() => { setActiveId(null); void queryClient.invalidateQueries({ queryKey: ["contests"] }); }} />
    );
  }

  return (
    <div>
      <p className="mb-4 text-sm leading-relaxed text-dim">{t(lang, "contestDesc")}</p>

      <section className="mb-5 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="mb-3 flex items-center gap-2 font-display text-base font-bold">
          <Radio className="h-5 w-5 text-accent" /> {t(lang, "contestCreate")}
        </h2>
        <SubjectPicker lang={lang} grade={grade} subject={subject}
          onChange={(g, s) => { setGrade(g); setSubject(s); }} />
        <button type="button" disabled={createM.isPending} onClick={() => createM.mutate()}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-bold text-white disabled:opacity-60">
          {createM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5" />}
          {t(lang, "contestCreateBtn")}
        </button>
      </section>

      {error && (
        <p className="mb-3 rounded-xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
          {error}
        </p>
      )}

      <h2 className="mb-2 flex items-center gap-2 font-display text-base font-bold">
        <Users className="h-5 w-5 text-accent" /> {t(lang, "contestOpenTitle")}
      </h2>
      {listQ.isPending ? (
        <p className="flex items-center gap-2 py-6 text-dim"><Loader2 className="h-4.5 w-4.5 animate-spin" /> {t(lang, "loadingQuestions")}</p>
      ) : (listQ.data?.open ?? []).length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {t(lang, "contestNoneOpen")}
        </p>
      ) : (
        <div className="flex flex-col gap-2.5">
          {(listQ.data?.open ?? []).map((c) => (
            <div key={c.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 shadow-sm">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                <Trophy className="h-5.5 w-5.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{subjectName(c.subject, lang)} · {gradeName(c.grade, lang)}</p>
                <p className="truncate text-xs text-dim">
                  {t(lang, "contestHostedBy", { name: c.hostName })} · {t(lang, "contestPlayersCount", { n: c.playerCount })}
                </p>
              </div>
              <button type="button" disabled={joinM.isPending}
                onClick={() => (c.isMine ? setActiveId(c.id) : joinM.mutate(c.id))}
                className="min-h-11 shrink-0 rounded-xl bg-accent px-4 font-bold text-white disabled:opacity-60">
                {t(lang, "contestJoin")}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ContestRoom({ lang, token, contestId, onExit }: {
  lang: Lang; token: string; contestId: number; onExit: () => void;
}) {
  const queryClient = useQueryClient();
  const nf = numFmt(lang);
  const [feedback, setFeedback] = useState<{ qIndex: number; correct: boolean; correctAnswer: number; points: number } | null>(null);
  const [picked, setPicked] = useState<{ qIndex: number; chosen: number } | null>(null);
  const anchorRef = useRef<{ q: number; secs: number; at: number }>({ q: -1, secs: 0, at: Date.now() });
  const [, setTick] = useState(0);

  const q = useQuery({
    queryKey: ["contest", token, contestId],
    queryFn: () => api.getContest({ token, contestId }),
    refetchInterval: (query) => {
      const status = query.state.data?.contest?.status;
      return status === "active" ? 1500 : status === "waiting" ? 2500 : false;
    },
  });
  const contest: ContestState | null = q.data?.contest ?? null;

  useEffect(() => {
    if (contest && contest.status === "active") {
      anchorRef.current = { q: contest.currentQ, secs: contest.secondsLeft, at: Date.now() };
    }
  }, [contest]);

  useEffect(() => {
    const iv = window.setInterval(() => setTick((v) => v + 1), 250);
    return () => window.clearInterval(iv);
  }, []);

  const startM = useMutation({
    mutationFn: async () => await api.startContest({ token, contestId }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["contest", token, contestId] }),
    onError: () => void queryClient.invalidateQueries({ queryKey: ["contest", token, contestId] }),
  });
  const leaveM = useMutation({
    mutationFn: async () => await api.leaveContest({ token, contestId }),
    onSuccess: onExit,
    onError: onExit,
  });
  const answerM = useMutation({
    mutationFn: async (args: { qIndex: number; chosen: number; elapsedMs: number }) =>
      await api.submitContestAnswer({ token, contestId, ...args }),
    onSuccess: (data, args) => {
      if (data.ok && data.correct !== null && data.correctAnswer !== null) {
        setFeedback({ qIndex: args.qIndex, correct: data.correct, correctAnswer: data.correctAnswer, points: data.points });
      }
      void queryClient.invalidateQueries({ queryKey: ["contest", token, contestId] });
    },
    onError: () => void queryClient.invalidateQueries({ queryKey: ["contest", token, contestId] }),
  });

  if (q.isPending || !contest) {
    return <p className="flex items-center gap-2 py-10 text-dim"><Loader2 className="h-5 w-5 animate-spin" /> {t(lang, "loadingQuestions")}</p>;
  }

  if (contest.status === "cancelled") {
    return (
      <div className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center">
        <p className="font-bold">{t(lang, "contestErrStarted")}</p>
        <button type="button" onClick={onExit} className="mt-3 min-h-11 rounded-xl bg-accent px-4 font-bold text-white">
          {t(lang, "contestBackToLobby")}
        </button>
      </div>
    );
  }

  const standings = (
    <ol className="flex flex-col gap-2">
      {contest.players.map((p, i) => (
        <li key={p.userId}
          className="flex items-center gap-3 rounded-2xl border p-3"
          style={{
            borderColor: p.isMe ? "var(--accent)" : "var(--border)",
            background: p.isMe ? "var(--accent-soft)" : "var(--surface)",
          }}>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface2 font-display text-sm font-bold">
            {contest.status === "finished" && i === 0 ? <Crown className="h-4.5 w-4.5" style={{ color: "var(--gold)" }} /> : i + 1}
          </span>
          <UserAvatar source={p} size={36} />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 truncate font-bold">
              <span className="truncate">{p.name}</span>
              {p.isAdmin && <AdminBadge lang={lang} />}
              <RankBadge tier={p.rankTier} lang={lang} withLabel={false} />
              {p.isMe && <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-white">{t(lang, "contestYouBadge")}</span>}
              {p.isHost && <span className="shrink-0 rounded-full bg-goldsoft px-2 py-0.5 text-[11px] font-bold" style={{ color: "var(--gold)" }}>{t(lang, "contestHostBadge")}</span>}
            </p>
            <p className="text-xs text-dim">{t(lang, "contestAnsweredTag", { n: p.answered })}</p>
          </div>
          <span className="shrink-0 font-display text-lg font-black">{nf.format(p.score)}</span>
        </li>
      ))}
    </ol>
  );

  if (contest.status === "waiting") {
    return (
      <div>
        <section className="mb-4 rounded-3xl border border-line bg-surface p-4 text-center shadow-sm">
          <h2 className="font-display text-lg font-bold">{t(lang, "contestLobbyTitle")}</h2>
          <p className="mt-1 text-sm leading-relaxed text-dim">{t(lang, "contestLobbyDesc")}</p>
          <p className="mt-3 text-xs font-bold text-dim">{t(lang, "contestCodeLabel")}</p>
          <p className="font-display text-3xl font-black tracking-[0.3em]" dir="ltr">{contest.code}</p>
          <p className="mt-1 text-sm font-bold">{subjectName(contest.subject, lang)} · {gradeName(contest.grade, lang)}</p>
          {contest.isHost ? (
            <button type="button" disabled={contest.players.length < 2 || startM.isPending}
              onClick={() => startM.mutate()}
              className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-bold text-white disabled:opacity-50">
              {startM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5" />}
              {contest.players.length < 2 ? t(lang, "contestNeedPlayers") : t(lang, "contestStart")}
            </button>
          ) : (
            <p className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-surface2 px-4 py-3 font-bold text-dim">
              <Loader2 className="h-4.5 w-4.5 animate-spin" /> {t(lang, "contestWaitingHost")}
            </p>
          )}
          <button type="button" disabled={leaveM.isPending} onClick={() => leaveM.mutate()}
            className="mt-2 min-h-11 w-full rounded-2xl border border-line px-4 font-bold text-dim disabled:opacity-50">
            {t(lang, "contestLeave")}
          </button>
        </section>
        <h3 className="mb-2 font-display text-base font-bold">{t(lang, "contestPlayersCount", { n: contest.players.length })}</h3>
        {standings}
      </div>
    );
  }

  if (contest.status === "finished") {
    const me = contest.players.find((p) => p.isMe);
    return (
      <div>
        <section className="mb-4 rounded-3xl border border-line bg-surface p-5 text-center shadow-sm">
          <Trophy className="mx-auto h-10 w-10" style={{ color: "var(--gold)" }} />
          <h2 className="mt-2 font-display text-xl font-bold">{t(lang, "contestFinishedTitle")}</h2>
          {me?.place && <p className="mt-1 font-display text-lg font-bold">{t(lang, "contestYourPlace", { n: me.place })}</p>}
          {me?.awardedPoints ? (
            <p className="mt-2 inline-block rounded-full px-3.5 py-1.5 font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
              {t(lang, "contestYouWon", { n: me.awardedPoints })}
            </p>
          ) : (
            <p className="mt-2 text-sm text-dim">{t(lang, "contestNoWin")}</p>
          )}
          <button type="button" onClick={onExit}
            className="mt-4 min-h-12 w-full rounded-2xl bg-accent px-4 font-bold text-white">
            {t(lang, "contestBackToLobby")}
          </button>
        </section>
        {standings}
      </div>
    );
  }

  // active
  const anchor = anchorRef.current;
  const secsLeft = Math.max(0, anchor.secs - (Date.now() - anchor.at) / 1000);
  const currentQ = contest.currentQ;
  const question = contest.questions[currentQ];
  const myAnswer = contest.myAnswers.find((a) => a.qIndex === currentQ);
  const myPick = picked?.qIndex === currentQ ? picked.chosen : myAnswer?.chosen;
  const fb = feedback?.qIndex === currentQ ? feedback : null;
  const answered = myAnswer !== undefined || fb !== null || answerM.isPending;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="font-display font-bold">{t(lang, "contestQuestionOf", { a: Math.min(currentQ + 1, contest.questionCount), b: contest.questionCount })}</span>
        <span className="flex items-center gap-1.5 rounded-full px-3 py-1.5 font-display font-black"
          style={{ background: secsLeft <= 5 ? "var(--bad-soft)" : "var(--gold-soft)", color: secsLeft <= 5 ? "var(--bad)" : "var(--gold)" }}>
          <Timer className="h-4.5 w-4.5" /> {t(lang, "contestSecondsLeft", { n: Math.ceil(secsLeft) })}
        </span>
      </div>
      <div className="mb-4 h-2 overflow-hidden rounded-full bg-surface2">
        <div className="h-full rounded-full transition-all" style={{ width: `${(secsLeft / contest.secondsPerQ) * 100}%`, background: "var(--gold)" }} />
      </div>

      {question && secsLeft > 0 ? (
        <section className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="mb-3 font-display text-lg font-bold leading-relaxed">{question.q}</p>
          <div className="flex flex-col gap-2">
            {question.options.map((opt, oi) => {
              const isPick = myPick === oi;
              const showRight = fb !== null && oi === fb.correctAnswer;
              const showWrong = fb !== null && isPick && oi !== fb.correctAnswer;
              return (
                <button key={oi} type="button" disabled={answered}
                  onClick={() => {
                    setPicked({ qIndex: currentQ, chosen: oi });
                    const elapsedMs = Math.max(0, Math.min(contest.secondsPerQ * 1000, Math.round((contest.secondsPerQ - secsLeft) * 1000)));
                    answerM.mutate({ qIndex: currentQ, chosen: oi, elapsedMs });
                  }}
                  aria-pressed={isPick}
                  className="min-h-12 rounded-2xl border-2 px-4 py-3 text-start font-bold transition active:scale-[0.99] disabled:opacity-90"
                  style={{
                    borderColor: showRight ? "var(--good)" : showWrong ? "var(--bad)" : isPick ? "var(--accent)" : "var(--border)",
                    background: showRight ? "var(--good-soft)" : showWrong ? "var(--bad-soft)" : isPick ? "var(--accent-soft)" : "var(--surface)",
                  }}>
                  {opt}
                  {showRight && <Check className="ms-2 inline h-4.5 w-4.5" style={{ color: "var(--good)" }} />}
                  {showWrong && <X className="ms-2 inline h-4.5 w-4.5" style={{ color: "var(--bad)" }} />}
                </button>
              );
            })}
          </div>
          {fb && (
            <p className="mt-3 font-bold" style={{ color: fb.correct ? "var(--good)" : "var(--bad)" }}>
              {fb.correct ? `+${fb.points}` : "0"}
            </p>
          )}
        </section>
      ) : (
        <p className="mb-4 flex items-center justify-center gap-2 rounded-3xl border border-dashed border-line bg-surface p-6 font-bold text-dim">
          <Loader2 className="h-5 w-5 animate-spin" /> {t(lang, "contestNextSoon")}
        </p>
      )}

      <h3 className="mb-2 font-display text-base font-bold">{t(lang, "contestLiveBoard")}</h3>
      {standings}
    </div>
  );
}
