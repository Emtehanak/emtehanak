// التحدي المباشر — live duels between two students.
//
// The host creates a duel on one subject bank and gets a 6-character
// code; a friend joins with the code and the duel starts at once. Both
// players answer the identical 10 questions (same bank, same seed) with
// a 15-second clock per question; the server grades every answer and
// weights speed into the points. There are no sockets in this runtime,
// so the two clients stay in sync by polling `getDuel` every 2 seconds —
// the opponent's score and progress update live on screen.

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
Check, ChevronLeft, ChevronRight, Copy, Crown, History, Hourglass, Loader2,
LogIn, Play, Plus, Swords, Timer, Trophy, X,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { UserAvatar } from "./UserAvatar";
import {
GRADE_SUBJECTS, STAGES, gradeName, stageName, subjectName,
t, type Lang, type StageId,
} from "./i18n";

const FIELDS = actionFields<typeof Actions>();

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type DuelState = NonNullable<ApiResponse<typeof api, "getDuel">["duel"]>;
type DuelPlayer = DuelState["me"];

function numFmt(lang: Lang): Intl.NumberFormat {
  return new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
}

function duelErrText(lang: Lang, error: string | null): string {
  switch (error) {
    case "duel_not_found": return t(lang, "duelErrNotFound");
    case "duel_own": return t(lang, "duelErrOwn");
    case "duel_full": return t(lang, "duelErrFull");
    default: return t(lang, "duelErrGeneric");
  }
}

// ================= duel home (create / join / history) =================

type HomeView = { kind: "home" } | { kind: "create" } | { kind: "room"; duelId: number };

export function DuelHome({ lang, token, user, defaultStage, defaultGrade, initialDuelId, onBack }: {
  lang: Lang;
  token: string | null;
  user: MeUser | null;
  defaultStage: StageId;
  defaultGrade: string;
  /** Opens straight into this duel's room (friend-challenge deep link). */
  initialDuelId?: number;
  onBack: () => void;
}) {
  const queryClient = useQueryClient();
  const [view, setView] = useState<HomeView>(initialDuelId ? { kind: "room", duelId: initialDuelId } : { kind: "home" });
  const [joinCode, setJoinCode] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);
  const nf = numFmt(lang);
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const historyQ = useQuery({
    queryKey: ["duelHistory", token],
    queryFn: () => api.getDuelHistory({ token: token ?? undefined }),
    enabled: token !== null && view.kind === "home",
  });

  const joinM = useMutation({
    mutationFn: async (code: string) => await api.joinDuel({ token: token ?? "", code }),
    onSuccess: (res) => {
      if (res.ok && res.duelId !== null) {
        setJoinError(null);
        setView({ kind: "room", duelId: res.duelId });
      } else {
        setJoinError(duelErrText(lang, res.error));
      }
    },
    onError: () => setJoinError(t(lang, "duelErrGeneric")),
  });

  if (view.kind === "room") {
    return (
      <DuelRoom
        lang={lang}
        token={token ?? ""}
        duelId={view.duelId}
        onDone={() => {
          void queryClient.invalidateQueries({ queryKey: ["duelHistory"] });
          setView({ kind: "home" });
        }}
      />
    );
  }

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <button type="button" onClick={view.kind === "create" ? () => setView({ kind: "home" }) : onBack}
          aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          <Swords className="h-5 w-5 text-accent" /> {t(lang, "duelTitle")}
        </h2>
        <span className="ms-auto flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold text-white" style={{ background: "var(--bad)" }}>
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> {t(lang, "duelLiveBadge")}
        </span>
      </div>

      {!token || !user ? (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {t(lang, "duelNeedAccount")}
        </p>
      ) : view.kind === "create" ? (
        <DuelCreate
          lang={lang}
          token={token}
          defaultStage={defaultStage}
          defaultGrade={defaultGrade}
          onCreated={(duelId) => setView({ kind: "room", duelId })}
        />
      ) : (
        <div>
          {historyQ.data?.openDuelId !== null && historyQ.data?.openDuelId !== undefined && (
            <button type="button" onClick={() => setView({ kind: "room", duelId: historyQ.data!.openDuelId! })}
              className="mb-4 flex w-full items-center gap-3 rounded-3xl border-2 p-4 text-start shadow-sm transition active:scale-[0.99]"
              style={{ borderColor: "var(--bad)", background: "var(--bad-soft)" }}>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface" style={{ color: "var(--bad)" }}>
                <Swords className="h-5.5 w-5.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display font-bold text-ink">{t(lang, "duelOpenTitle")}</span>
                <span className="block text-sm font-bold" style={{ color: "var(--bad)" }}>{t(lang, "duelResume")}</span>
              </span>
            </button>
          )}
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-ink">{t(lang, "duelDesc")}</p>
            <p className="mt-2 rounded-2xl bg-accentsoft px-3.5 py-2.5 text-sm leading-relaxed text-ink">
              <span className="font-bold">{t(lang, "duelHowTitle")}</span> {t(lang, "duelHow")} {t(lang, "duelPointsRule")}
            </p>
            <button type="button" onClick={() => setView({ kind: "create" })}
              className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
              <Plus className="h-5 w-5" /> {t(lang, "duelCreate")}
            </button>
          </div>

          <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h3 className="flex items-center gap-2 font-display text-base font-bold">
              <LogIn className="h-5 w-5 text-accent" /> {t(lang, "duelJoin")}
            </h3>
            <label htmlFor="duel-code" className="mb-1.5 mt-3 block text-sm font-bold text-dim">
              {t(lang, "duelEnterCode")}
            </label>
            <input
              {...FIELDS.joinDuel.code}
              id="duel-code"
              type="text"
              value={joinCode}
              onChange={(e) => { setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6)); setJoinError(null); }}
              placeholder="ABC123"
              autoComplete="off"
              dir="ltr"
              className="w-full rounded-xl border border-line bg-bg px-3.5 py-3 text-center font-display text-xl font-black uppercase tracking-[0.3em] text-ink outline-none"
            />
            {joinError && (
              <p className="mt-2.5 rounded-xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
                {joinError}
              </p>
            )}
            <button type="button" disabled={joinCode.trim().length < 4 || joinM.isPending}
              onClick={() => joinM.mutate(joinCode.trim())}
              className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-accent px-4 font-display font-bold text-accent disabled:opacity-50">
              {joinM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Swords className="h-5 w-5" />}
              {t(lang, "duelJoinBtn")}
            </button>
          </div>

          <section className="mt-5" aria-label={t(lang, "duelHistoryTitle")}>
            <h3 className="mb-2.5 flex items-center gap-2 font-display text-base font-bold">
              <History className="h-5 w-5 text-accent" /> {t(lang, "duelHistoryTitle")}
              {historyQ.data && historyQ.data.wins > 0 && (
                <span className="ms-auto flex items-center gap-1 rounded-full bg-goldsoft px-2.5 py-1 text-xs font-black" style={{ color: "var(--gold)" }}>
                  <Trophy className="h-3.5 w-3.5" /> {nf.format(historyQ.data.wins)}
                </span>
              )}
            </h3>
            {historyQ.isPending && <p className="py-3 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
            {historyQ.data && historyQ.data.duels.length === 0 && (
              <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
                {t(lang, "duelHistoryEmpty")}
              </p>
            )}
            <div className="flex flex-col gap-2">
              {historyQ.data?.duels.map((d) => (
                <div key={d.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-2.5 shadow-sm">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                    style={d.result === "win"
                      ? { background: "var(--gold-soft)", color: "var(--gold)" }
                      : d.result === "loss"
                        ? { background: "var(--bad-soft)", color: "var(--bad)" }
                        : { background: "var(--surface-2)", color: "var(--dim)" }}>
                    {d.result === "win" ? <Trophy className="h-4.5 w-4.5" /> : d.result === "loss" ? <X className="h-4.5 w-4.5" /> : <Check className="h-4.5 w-4.5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-ink">
                      {subjectName(d.subject, lang)} · {gradeName(d.grade, lang)}
                    </p>
                    <p className="text-xs text-dim">
                      {t(lang, "duelOpponentLabel")}: {d.opponentName} · {d.finishedAt ? d.finishedAt.slice(0, 10) : ""}
                    </p>
                  </div>
                  <span className="shrink-0 font-display text-sm font-black text-ink">
                    {nf.format(d.myScore)} : {nf.format(d.opponentScore)}
                  </span>
                  <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold"
                    style={d.result === "win"
                      ? { background: "var(--gold-soft)", color: "var(--gold)" }
                      : d.result === "loss"
                        ? { background: "var(--bad-soft)", color: "var(--bad)" }
                        : { background: "var(--surface-2)", color: "var(--dim)" }}>
                    {d.result === "win" ? t(lang, "duelWinShort") : d.result === "loss" ? t(lang, "duelLossShort") : t(lang, "duelDrawShort")}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

// ================= create (subject pickers) =================

function DuelCreate({ lang, token, defaultStage, defaultGrade, onCreated }: {
  lang: Lang;
  token: string;
  defaultStage: StageId;
  defaultGrade: string;
  onCreated: (duelId: number) => void;
}) {
  const [stage, setStage] = useState<StageId>(defaultStage);
  const [grade, setGrade] = useState(defaultGrade);
  const [subject, setSubject] = useState<string>(() => (GRADE_SUBJECTS[defaultGrade] ?? ["arabic"])[0] ?? "arabic");
  const [error, setError] = useState<string | null>(null);
  const grades = STAGES.find((s) => s.id === stage)?.grades ?? [];
  const subjects = GRADE_SUBJECTS[grade] ?? [];

  const createM = useMutation({
    mutationFn: async () => await api.createDuel({ token, bankId: `${grade}-${subject}` }),
    onSuccess: (res) => {
      if (res.ok && res.duelId !== null) onCreated(res.duelId);
      else setError(t(lang, "duelErrGeneric"));
    },
    onError: () => setError(t(lang, "duelErrGeneric")),
  });

  return (
    <div>
      <p className="mb-4 font-display text-base font-bold">{t(lang, "duelPickSubject")}</p>
      <div className="mb-2 flex flex-wrap gap-2" role="radiogroup" aria-label={t(lang, "yourStage")}>
        {STAGES.map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={stage === s.id}
            onClick={() => {
              setStage(s.id);
              const g = s.grades[0] ?? grade;
              setGrade(g);
              setSubject((GRADE_SUBJECTS[g] ?? ["arabic"])[0] ?? "arabic");
            }}
            className="min-h-11 rounded-full border-2 px-4 font-bold"
            style={stage === s.id
              ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
              : { borderColor: "var(--border)", color: "var(--ink)" }}>
            {stageName(s.id, lang)}
          </button>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap gap-2" role="radiogroup" aria-label={t(lang, "yourGrade")}>
        {grades.map((g) => (
          <button key={g} type="button" role="radio" aria-checked={grade === g}
            onClick={() => { setGrade(g); setSubject((GRADE_SUBJECTS[g] ?? ["arabic"])[0] ?? "arabic"); }}
            className="min-h-11 rounded-full border-2 px-3.5 text-sm font-bold"
            style={grade === g
              ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
              : { borderColor: "var(--border)", color: "var(--ink)" }}>
            {gradeName(g, lang)}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label={t(lang, "pickSubject")}>
        {subjects.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={subject === s}
            onClick={() => setSubject(s)}
            className="min-h-12 rounded-2xl border-2 px-3 font-bold"
            style={subject === s
              ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
              : { borderColor: "var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
            {subjectName(s, lang)}
          </button>
        ))}
      </div>
      {error && (
        <p className="mt-3 rounded-xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">{error}</p>
      )}
      <button type="button" disabled={createM.isPending} onClick={() => createM.mutate()}
        className="mt-5 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3.5 font-display font-bold text-white shadow-sm disabled:opacity-50">
        {createM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5" />}
        {t(lang, "duelStart")}
      </button>
    </div>
  );
}

// ================= room (waiting + play + result, polled) =================

function DuelRoom({ lang, token, duelId, onDone }: {
  lang: Lang;
  token: string;
  duelId: number;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const q = useQuery({
    queryKey: ["duel", duelId],
    queryFn: () => api.getDuel({ token, duelId }),
    refetchInterval: (query) => {
      const s = query.state.data?.duel?.status;
      return s === "finished" || s === "cancelled" ? false : 2000;
    },
  });
  const duel = q.data?.duel ?? null;

  // A finished duel has just awarded both players their points on the
  // server — refresh the points-bearing queries so points, level and
  // rank update everywhere at once, with no page refresh.
  const finishedNow = duel?.status === "finished";
  useEffect(() => {
    if (!finishedNow) return;
    void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    void queryClient.invalidateQueries({ queryKey: ["leaderboards"] });
    void queryClient.invalidateQueries({ queryKey: ["me"] });
  }, [finishedNow, queryClient]);

  const leaveM = useMutation({
    mutationFn: async () => await api.leaveDuel({ token, duelId }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["duelHistory"] });
      onDone();
    },
    onError: () => onDone(),
  });

  if (q.isPending || !duel) {
    return <p className="py-10 text-center text-dim">{t(lang, "loadingQuestions")}</p>;
  }

  if (duel.status === "cancelled") {
    return (
      <div className="py-6 text-center">
        <p className="text-dim">{t(lang, "duelErrGeneric")}</p>
        <button type="button" onClick={onDone} className="mt-4 rounded-xl bg-accent px-4 py-2.5 font-bold text-white">
          {t(lang, "backToGames")}
        </button>
      </div>
    );
  }

  if (duel.status === "waiting") {
    return <DuelWaiting lang={lang} duel={duel} onCancel={() => leaveM.mutate()} leaving={leaveM.isPending} />;
  }

  return (
    <DuelPlay
      lang={lang}
      token={token}
      duel={duel}
      onDone={onDone}
      onLeave={() => leaveM.mutate()}
    />
  );
}

function DuelWaiting({ lang, duel, onCancel, leaving }: {
  lang: Lang;
  duel: DuelState;
  onCancel: () => void;
  leaving: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const copyCode = () => {
    try {
      void navigator.clipboard.writeText(duel.code).then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      });
    } catch {
      // Clipboard unavailable — the code is on screen to read out.
    }
  };
  return (
    <div className="pop-in flex flex-col items-center pt-2 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accentsoft text-accent">
        <Hourglass className="h-7 w-7 animate-pulse" />
      </span>
      <h3 className="mt-3 font-display text-lg font-bold">{t(lang, "duelWaitingFriend")}</h3>
      <p className="mt-1 text-sm text-dim">
        {subjectName(duel.subject, lang)} · {gradeName(duel.grade, lang)}
      </p>
      <p className="mt-5 text-sm font-bold text-dim">{t(lang, "duelYourCode")}</p>
      <div className="mt-1.5 flex items-center gap-2">
        <span dir="ltr" className="rounded-2xl border-2 border-dashed border-accent bg-accentsoft px-5 py-3 font-display text-3xl font-black tracking-[0.25em] text-accent">
          {duel.code}
        </span>
        <button type="button" onClick={copyCode} aria-label={t(lang, "duelYourCode")}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-accent">
          {copied ? <Check className="h-5 w-5" style={{ color: "var(--good)" }} /> : <Copy className="h-5 w-5" />}
        </button>
      </div>
      <p className="mt-4 max-w-sm text-sm leading-relaxed text-dim">{t(lang, "duelShareCode")}</p>
      <button type="button" disabled={leaving} onClick={onCancel}
        className="mt-6 flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 font-bold text-dim disabled:opacity-50">
        {leaving ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <X className="h-4.5 w-4.5" />}
        {t(lang, "duelCancel")}
      </button>
    </div>
  );
}

// ================= play =================

function PlayerChip({ player, label, nf, highlight }: {
  player: DuelPlayer;
  label: string;
  lang: Lang;
  nf: Intl.NumberFormat;
  highlight: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl border px-2.5 py-2"
      style={highlight
        ? { background: "var(--accent-soft)", borderColor: "var(--accent)" }
        : { background: "var(--surface)", borderColor: "var(--border)" }}>
      <UserAvatar source={{ name: player.name, avatarPreset: player.avatarPreset, avatarUrl: null }} size={36} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-bold text-dim">{label}</p>
        <p className="truncate text-sm font-bold text-ink">{player.name}</p>
      </div>
      <span className="shrink-0 font-display text-lg font-black text-ink">{nf.format(player.score)}</span>
    </div>
  );
}

function DuelPlay({ lang, token, duel, onDone, onLeave }: {
  lang: Lang;
  token: string;
  duel: DuelState;
  onDone: () => void;
  onLeave: () => void;
}) {
  const nf = numFmt(lang);
  const total = duel.questionCount;
  const limit = duel.questionSeconds;
  const [idx, setIdx] = useState(() => Math.min(duel.myAnswers.length, total));
  const [picked, setPicked] = useState<{ chosen: number; correct: boolean; correctAnswer: number; points: number } | null>(null);
  const [timeLeft, setTimeLeft] = useState(limit);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const startRef = useRef(Date.now());
  const submittingRef = useRef(false);
  const myDone = idx >= total;
  const question = duel.questions[idx];
  const finished = duel.status === "finished";

  // Per-question countdown; pauses while the grading feedback shows.
  useEffect(() => {
    if (finished || myDone || picked !== null || !question) return;
    const iv = window.setInterval(() => {
      setTimeLeft((v) => Math.max(0, Math.round((v - 0.1) * 10) / 10));
    }, 100);
    return () => window.clearInterval(iv);
  }, [idx, picked, finished, myDone, question]);

  useEffect(() => {
    if (finished || myDone || picked !== null || !question || timeLeft > 0) return;
    void submit(-1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft]);

  const submit = async (chosen: number) => {
    if (submittingRef.current || picked !== null) return;
    submittingRef.current = true;
    const elapsedMs = Math.max(0, Math.min(Date.now() - startRef.current, limit * 1000 + 4000));
    try {
      const res = await api.submitDuelAnswer({ token, duelId: duel.id, qIndex: idx, chosen, elapsedMs });
      if (res.ok) {
        setPicked({ chosen, correct: res.correct === true, correctAnswer: res.correctAnswer ?? -1, points: res.points });
        window.setTimeout(() => {
          setPicked(null);
          setIdx((i) => i + 1);
          setTimeLeft(limit);
          startRef.current = Date.now();
          submittingRef.current = false;
        }, 1150);
      } else {
        submittingRef.current = false;
      }
    } catch {
      submittingRef.current = false;
    }
  };

  if (finished) {
    return <DuelResult lang={lang} duel={duel} nf={nf} onDone={onDone} />;
  }

  return (
    <div>
      <div className="mb-3 flex items-stretch gap-2">
        <PlayerChip player={duel.me} label={t(lang, "youTag")} lang={lang} nf={nf} highlight />
        <span className="flex items-center font-display text-sm font-black text-dim">VS</span>
        {duel.opponent
          ? <PlayerChip player={duel.opponent} label={t(lang, "duelOpponentLabel")} lang={lang} nf={nf} highlight={false} />
          : <div className="flex-1" />}
      </div>
      <div className="mb-3 flex items-center justify-between text-xs font-bold text-dim">
        <span>{t(lang, "duelAnsweredOf", { a: duel.me.answered, b: total })}</span>
        <span>{duel.opponent ? t(lang, "duelAnsweredOf", { a: duel.opponent.answered, b: total }) : ""}</span>
      </div>

      {myDone ? (
        <div className="pop-in flex flex-col items-center py-8 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accentsoft text-accent">
            <Hourglass className="h-7 w-7 animate-pulse" />
          </span>
          <p className="mt-3 max-w-sm font-display text-base font-bold leading-relaxed">{t(lang, "duelFinishedMine")}</p>
          <p className="mt-2 text-sm text-dim">
            {t(lang, "duelCorrectOf", { a: duel.me.correct, b: total })} · {nf.format(duel.me.score)} {t(lang, "pointsUnit")}
          </p>
        </div>
      ) : question ? (
        <div>
          <div className="mb-3 flex items-center gap-3">
            <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1.5 text-sm font-bold text-accent">
              <Timer className="h-4 w-4" /> {timeLeft.toFixed(0)}{lang === "ar" ? " ث" : "s"}
            </span>
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface2">
              <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, (timeLeft / limit) * 100))}%`, background: timeLeft <= 3 ? "var(--bad)" : "var(--accent)", transition: "width 100ms linear" }} />
            </div>
            <span className="shrink-0 text-sm font-bold text-dim">{t(lang, "questionOf", { a: idx + 1, b: total })}</span>
          </div>
          <article className="pop-in rounded-3xl border border-line bg-surface p-5 shadow-sm" key={idx}>
            <h3 className="font-display text-lg font-bold leading-relaxed">{question.q}</h3>
            <div className="mt-4 flex flex-col gap-2.5">
              {question.options.map((opt, i) => {
                let style: CSSProperties | undefined;
                let cls = "border-line bg-bg text-ink";
                if (picked !== null && i === picked.correctAnswer) {
                  style = { background: "var(--good-soft)", borderColor: "var(--good)", color: "var(--good)" };
                  cls = "";
                } else if (picked !== null && i === picked.chosen) {
                  style = { background: "var(--bad-soft)", borderColor: "var(--bad)", color: "var(--bad)" };
                  cls = "";
                }
                return (
                  <button key={i} type="button" disabled={picked !== null} onClick={() => void submit(i)}
                    className={`min-h-12 rounded-2xl border-2 px-4 py-3 text-start font-bold transition active:scale-[0.99] ${cls}`} style={style}>
                    {opt}
                  </button>
                );
              })}
            </div>
            {picked !== null && (
              <p className="mt-3 text-sm font-bold" style={{ color: picked.correct ? "var(--good)" : "var(--bad)" }}>
                {picked.chosen === -1
                  ? t(lang, "duelTimeUp")
                  : picked.correct
                    ? `+${nf.format(picked.points)} ${t(lang, "pointsUnit")}`
                    : `${t(lang, "correctAnswerIs")}: ${question.options[picked.correctAnswer] ?? ""}`}
              </p>
            )}
          </article>
        </div>
      ) : null}

      <div className="mt-5">
        {confirmLeave ? (
          <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-3">
            <p className="min-w-0 flex-1 text-sm font-bold">{t(lang, "duelLeaveConfirm")}</p>
            <button type="button" onClick={onLeave}
              className="shrink-0 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white" style={{ background: "var(--bad)" }}>
              {t(lang, "duelLeaveYes")}
            </button>
            <button type="button" onClick={() => setConfirmLeave(false)}
              className="shrink-0 rounded-xl border border-line px-3.5 py-2.5 text-sm font-bold">
              {t(lang, "cancel")}
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmLeave(true)}
            className="mx-auto flex min-h-10 items-center gap-1.5 px-3 text-sm font-bold text-dim">
            <X className="h-4 w-4" /> {t(lang, "duelLeave")}
          </button>
        )}
      </div>
    </div>
  );
}

// ================= result =================

function DuelResult({ lang, duel, nf, onDone }: {
  lang: Lang;
  duel: DuelState;
  nf: Intl.NumberFormat;
  onDone: () => void;
}) {
  const won = duel.winner === "me";
  const draw = duel.winner === "draw";
  return (
    <div className="pop-in flex flex-col items-center pt-2 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full"
        style={won
          ? { background: "var(--gold-soft)", color: "var(--gold)" }
          : { background: "var(--surface-2)", color: "var(--dim)" }}>
        {won ? <Crown className="h-8 w-8" /> : <Trophy className="h-8 w-8" />}
      </div>
      <h3 className="mt-3 font-display text-2xl font-bold">
        {won ? t(lang, "duelWon") : draw ? t(lang, "duelDraw") : t(lang, "duelLost")}
      </h3>
      <p className="mt-1 text-sm text-dim">
        {subjectName(duel.subject, lang)} · {gradeName(duel.grade, lang)}
      </p>
      {duel.myPoints !== null && duel.myPoints !== 0 && (
        <p className="mt-2.5 rounded-full px-3.5 py-1.5 font-display text-sm font-black"
          style={duel.myPoints > 0
            ? { background: "var(--gold-soft)", color: "var(--gold)" }
            : { background: "var(--bad-soft)", color: "var(--bad)" }}>
          {t(lang, "arcadePointsEarned", { n: `${duel.myPoints > 0 ? "+" : ""}${nf.format(duel.myPoints)}` })}
        </p>
      )}
      {duel.vsFriend && (
        <p className="mt-2.5 rounded-full bg-surface2 px-3.5 py-1.5 text-sm font-bold text-dim">
          {t(lang, "friendMatchNoPoints")}
        </p>
      )}

      <div className="mt-5 grid w-full grid-cols-2 gap-2.5">
        {[
          { player: duel.me, label: t(lang, "youTag") },
          ...(duel.opponent ? [{ player: duel.opponent, label: t(lang, "duelOpponentLabel") }] : []),
        ].map(({ player, label }) => (
          <div key={label} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="flex justify-center">
              <UserAvatar source={{ name: player.name, avatarPreset: player.avatarPreset, avatarUrl: null }} size={52} />
            </div>
            <p className="mt-2 truncate text-sm font-bold text-dim">{label} · {player.name}</p>
            <p className="font-display text-3xl font-black">{nf.format(player.score)}</p>
            <p className="text-xs text-dim">{t(lang, "duelCorrectOf", { a: player.correct, b: duel.questionCount })}</p>
          </div>
        ))}
      </div>

      {duel.myAnswers.length > 0 && (
        <div className="mt-5 w-full text-start">
          <h4 className="mb-2 font-display text-base font-bold">{t(lang, "reviewAnswers")}</h4>
          <div className="flex flex-col gap-2">
            {duel.questions.map((q, i) => {
              const mine = duel.myAnswers.find((a) => a.qIndex === i);
              if (!mine) return null;
              return (
                <div key={i} className="rounded-2xl border border-line bg-surface px-3.5 py-2.5">
                  <p className="text-sm font-bold leading-relaxed">{q.q}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs font-bold" style={{ color: mine.correct ? "var(--good)" : "var(--bad)" }}>
                    {mine.correct ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                    {mine.chosen >= 0 ? q.options[mine.chosen] : t(lang, "duelTimeUp")}
                    {mine.correct && <span className="ms-1">+{nf.format(mine.points)}</span>}
                  </p>
                  {!mine.correct && (
                    <p className="mt-0.5 text-xs text-dim">
                      {t(lang, "correctAnswerIs")}: {q.options[mine.correctAnswer]}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-6 flex w-full flex-col gap-2.5">
        <button type="button" onClick={onDone}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
          <Swords className="h-5 w-5" /> {t(lang, "duelAgain")}
        </button>
        <button type="button" onClick={onDone}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
          {t(lang, "backToGames")}
        </button>
      </div>
    </div>
  );
}
