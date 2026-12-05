// تحدي صديق في امتحان — friend exam challenge.
//
// A student challenges ONE friend to the same exam: one subject (and
// optionally one lesson), the same 10 seeded questions for both. Each
// student takes the exam at their own pace whenever they're ready —
// there is no live clock — and after each of their own answers they
// see the correct answer and the question's explanation. Once BOTH
// students have finished, the comparison unlocks: totals, percentages,
// solving times and a question-by-question side-by-side of both
// students' answers. Friend challenges award NO points at all
// (the platform's anti-farming rule) — they are for fun and comparison
// only. Clients stay in sync by polling `getExamChallenge`.

import { useEffect, useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
BookOpen, Check, ChevronLeft, ChevronRight, Crown, History, Hourglass,
Loader2, Moon, Play, Plus, Sun, Swords, Timer, Trophy, X,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { SubjectPicker } from "./SubjectPicker";
import { UserAvatar } from "./UserAvatar";
import { AdminBadge } from "./AdminBadge";
import { gradeName, subjectName, t, type Lang } from "./i18n";

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type ChallengeState = NonNullable<ApiResponse<typeof api, "getExamChallenge">["challenge"]>;
type ChallengeRow = ApiResponse<typeof api, "listExamChallenges">["challenges"][number];
type Friend = ApiResponse<typeof api, "getFriends">["friends"][number];

function numFmt(lang: Lang): Intl.NumberFormat {
  return new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
}

function fmtDuration(lang: Lang, ms: number, nf: Intl.NumberFormat): string {
  const totalSec = Math.round(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  if (lang === "ar") return m > 0 ? `${nf.format(m)} د ${nf.format(s)} ث` : `${nf.format(s)} ث`;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function challengeErrText(lang: Lang, error: string | null): string {
  switch (error) {
    case "not_friends": return t(lang, "ecErrNotFriends");
    case "already_active": return t(lang, "ecErrAlreadyActive");
    case "challenge_not_found": return t(lang, "ecErrNotFound");
    default: return t(lang, "ecErrGeneric");
  }
}

type View = { kind: "home" } | { kind: "create" } | { kind: "room"; challengeId: number };

export function ExamChallengeScreen({ lang, theme, onToggleTheme, token, user, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: MeUser | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const queryClient = useQueryClient();
  const [view, setView] = useState<View>({ kind: "home" });

  const backToList = () => {
    void queryClient.invalidateQueries({ queryKey: ["examChallenges"] });
    setView({ kind: "home" });
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button"
          onClick={view.kind === "home" ? onClose : backToList}
          aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Swords className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{t(lang, "ecTitle")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {!token || !user ? (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {t(lang, "ecNeedAccount")}
        </p>
      ) : view.kind === "room" ? (
        <ChallengeRoom lang={lang} token={token} challengeId={view.challengeId}
          onExit={backToList} onNewChallenge={() => setView({ kind: "create" })} />
      ) : view.kind === "create" ? (
        <CreateChallenge lang={lang} token={token} user={user}
          onCreated={(challengeId) => setView({ kind: "room", challengeId })} />
      ) : (
        <ChallengeHome lang={lang} token={token}
          onCreate={() => setView({ kind: "create" })}
          onOpen={(challengeId) => setView({ kind: "room", challengeId })} />
      )}
    </main>
  );
}

// ================= home (lists) =================

function ChallengeHome({ lang, token, onCreate, onOpen }: {
  lang: Lang;
  token: string;
  onCreate: () => void;
  onOpen: (challengeId: number) => void;
}) {
  const nf = numFmt(lang);
  const listQ = useQuery({
    queryKey: ["examChallenges", token],
    queryFn: () => api.listExamChallenges({ token }),
    refetchInterval: 8000,
  });
  const challenges = listQ.data?.challenges ?? [];
  const incoming = challenges.filter((c) => !c.isChallenger && c.status === "active");
  const rest = challenges.filter((c) => c.isChallenger || c.status !== "active");

  const row = (c: ChallengeRow) => {
    const myDone = c.myAnswered >= 10;
    const friendDone = c.friendAnswered >= 10;
    let action = "";
    if (c.status === "finished") action = t(lang, "ecViewComparison");
    else if (c.status === "active" && !myDone) action = c.myAnswered > 0 ? t(lang, "ecContinueMine") : t(lang, "ecStartMine");
    else if (c.status === "active" && myDone && !friendDone) action = t(lang, "ecWaitingFriend");
    const chip = c.status === "finished"
      ? c.result === "win"
        ? { bg: "var(--gold-soft)", color: "var(--gold)", text: `🏆 ${nf.format(c.myCorrect)} : ${nf.format(c.friendCorrect)}` }
        : c.result === "loss"
          ? { bg: "var(--bad-soft)", color: "var(--bad)", text: `${nf.format(c.myCorrect)} : ${nf.format(c.friendCorrect)}` }
          : { bg: "var(--surface-2)", color: "var(--dim)", text: `${nf.format(c.myCorrect)} : ${nf.format(c.friendCorrect)}` }
      : c.status === "active"
        ? { bg: "var(--gold-soft)", color: "var(--gold)", text: t(lang, "ecProgressOf", { a: c.myAnswered, b: 10 }) }
        : { bg: "var(--surface-2)", color: "var(--dim)", text: "✕" };
    return (
      <button key={c.id} type="button" onClick={() => onOpen(c.id)}
        className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-start shadow-sm transition active:scale-[0.99]">
        <UserAvatar source={{ name: c.friendName, avatarPreset: c.friendAvatarPreset, avatarUrl: null }} size={38} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 truncate text-sm font-bold text-ink">
            <span className="truncate">
              {c.isChallenger ? t(lang, "ecToFriend", { name: c.friendName }) : t(lang, "ecFromFriend", { name: c.friendName })}
            </span>
            {c.friendIsAdmin && <AdminBadge lang={lang} />}
          </span>
          <span className="block truncate text-xs text-dim">
            {subjectName(c.subject, lang)} · {gradeName(c.grade, lang)} · {c.topic ?? t(lang, "scopeComprehensive")}
            {action ? ` · ${action}` : ""}
          </span>
        </span>
        <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: chip.bg, color: chip.color }}>
          {chip.text}
        </span>
      </button>
    );
  };

  return (
    <div>
      <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="text-sm leading-relaxed text-ink">{t(lang, "ecDesc")}</p>
        <p className="mt-2 rounded-2xl bg-accentsoft px-3.5 py-2.5 text-sm font-bold leading-relaxed text-ink">
          {t(lang, "ecNoPoints")}
        </p>
        <button type="button" onClick={onCreate}
          className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
          <Plus className="h-5 w-5" /> {t(lang, "ecCreate")}
        </button>
      </div>

      {incoming.length > 0 && (
        <section className="mb-5" aria-label={t(lang, "ecIncoming")}>
          <h2 className="mb-2.5 flex items-center gap-2 font-display text-base font-bold">
            <Swords className="h-5 w-5 text-accent" /> {t(lang, "ecIncoming")}
          </h2>
          <div className="flex flex-col gap-2">{incoming.map(row)}</div>
        </section>
      )}

      <section aria-label={t(lang, "ecMine")}>
        <h2 className="mb-2.5 flex items-center gap-2 font-display text-base font-bold">
          <History className="h-5 w-5 text-accent" /> {t(lang, "ecMine")}
        </h2>
        {listQ.isPending && <p className="py-3 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
        {listQ.data && rest.length === 0 && incoming.length === 0 && (
          <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
            {t(lang, "ecHistoryEmpty")}
          </p>
        )}
        <div className="flex flex-col gap-2">{rest.map(row)}</div>
      </section>
    </div>
  );
}

// ================= create =================

function CreateChallenge({ lang, token, user, onCreated }: {
  lang: Lang;
  token: string;
  user: MeUser;
  onCreated: (challengeId: number) => void;
}) {
  const [friendId, setFriendId] = useState<number | null>(null);
  const [grade, setGrade] = useState(user.grade ?? "prim1");
  const [subject, setSubject] = useState<string>("arabic");
  const bankId = `${grade}-${subject}`;
  const [topic, setTopic] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const friendsQ = useQuery({
    queryKey: ["friends", token],
    queryFn: () => api.getFriends({ token }),
  });
  const friends: Friend[] = friendsQ.data?.friends ?? [];

  const topicsQ = useQuery({
    queryKey: ["bankTopics", bankId],
    queryFn: () => api.getBankTopics({ bankId }),
  });

  const createM = useMutation({
    mutationFn: async () => await api.createExamChallenge({
      token,
      friendId: friendId ?? 0,
      bankId,
      topic: topic ?? undefined,
    }),
    onSuccess: (res) => {
      if (res.ok && res.challengeId !== null) {
        onCreated(res.challengeId);
      } else if (res.error === "already_active" && res.challengeId !== null) {
        // The same challenge is already running — open it instead of
        // showing a dead-end error.
        onCreated(res.challengeId);
      } else {
        setError(challengeErrText(lang, res.error));
      }
    },
    onError: () => setError(t(lang, "ecErrGeneric")),
  });

  return (
    <div>
      <p className="mb-3 font-display text-base font-bold">{t(lang, "ecPickFriend")}</p>
      {friendsQ.isPending && <p className="py-3 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
      {friendsQ.data && friends.length === 0 && (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {t(lang, "ecNoFriends")}
        </p>
      )}
      <div className="flex flex-col gap-2" role="radiogroup" aria-label={t(lang, "ecPickFriend")}>
        {friends.map((f) => (
          <button key={f.userId} type="button" role="radio" aria-checked={friendId === f.userId}
            onClick={() => setFriendId(f.userId)}
            className="flex items-center gap-3 rounded-2xl border-2 bg-surface px-3.5 py-2.5 text-start shadow-sm transition active:scale-[0.99]"
            style={friendId === f.userId
              ? { borderColor: "var(--accent)", background: "var(--accent-soft)" }
              : { borderColor: "var(--border)" }}>
            <UserAvatar source={f} size={38} />
            <span className="min-w-0 flex-1 truncate font-bold text-ink">{f.name}</span>
            {friendId === f.userId && <Check className="h-5 w-5 shrink-0 text-accent" />}
          </button>
        ))}
      </div>

      {friends.length > 0 && (
        <>
          <p className="mb-3 mt-6 font-display text-base font-bold">{t(lang, "ecPickSubject")}</p>
          <SubjectPicker lang={lang} grade={grade} subject={subject}
            onChange={(g, s) => { setGrade(g); setSubject(s); setTopic(null); }} />

          <p className="mb-2 mt-5 text-sm font-bold text-dim">{t(lang, "ecScope")}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setTopic(null)} aria-pressed={topic === null}
              className="min-h-11 rounded-full border-2 px-4 text-sm font-bold"
              style={topic === null
                ? { borderColor: "var(--accent)", background: "var(--accent)", color: "#fff" }
                : { borderColor: "var(--border)", color: "var(--ink)" }}>
              {t(lang, "ecScopeAll")}
            </button>
            {(topicsQ.data?.topics ?? []).map((tp) => (
              <button key={tp.name} type="button" onClick={() => setTopic(tp.name)} aria-pressed={topic === tp.name}
                className="min-h-11 rounded-full border-2 px-4 text-sm font-bold"
                style={topic === tp.name
                  ? { borderColor: "var(--accent)", background: "var(--accent)", color: "#fff" }
                  : { borderColor: "var(--border)", color: "var(--ink)" }}>
                {tp.name}
              </button>
            ))}
          </div>
          {topicsQ.isPending && <p className="mt-2 text-xs text-dim">{t(lang, "loadingQuestions")}</p>}
        </>
      )}

      {error && (
        <p className="mt-3 rounded-xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">{error}</p>
      )}
      <button type="button" disabled={friendId === null || createM.isPending} onClick={() => createM.mutate()}
        className="mt-5 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3.5 font-display font-bold text-white shadow-sm disabled:opacity-50">
        {createM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Swords className="h-5 w-5" />}
        {t(lang, "ecCreateBtn")}
      </button>
    </div>
  );
}

// ================= room (play + waiting + comparison, polled) =================

function ChallengeRoom({ lang, token, challengeId, onExit, onNewChallenge }: {
  lang: Lang;
  token: string;
  challengeId: number;
  onExit: () => void;
  onNewChallenge: () => void;
}) {
  const queryClient = useQueryClient();
  const q = useQuery({
    queryKey: ["examChallenge", challengeId],
    queryFn: () => api.getExamChallenge({ token, challengeId }),
    refetchInterval: (query) => {
      const s = query.state.data?.challenge?.status;
      return s === "finished" || s === "cancelled" || s === "declined" ? false : 3000;
    },
  });
  const challenge = q.data?.challenge ?? null;

  const closeM = useMutation({
    mutationFn: async () => await api.closeExamChallenge({ token, challengeId }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["examChallenge", challengeId] });
      void queryClient.invalidateQueries({ queryKey: ["examChallenges"] });
    },
  });
  const [confirmClose, setConfirmClose] = useState(false);

  if (q.isPending || !challenge) {
    if (q.data && !q.data.ok) {
      return (
        <div className="py-8 text-center">
          <p className="mb-3" style={{ color: "var(--bad)" }}>{challengeErrText(lang, q.data.error)}</p>
          <button type="button" onClick={onExit} className="rounded-xl bg-accent px-4 py-2.5 font-bold text-white">{t(lang, "back")}</button>
        </div>
      );
    }
    return <p className="py-10 text-center text-dim">{t(lang, "loadingQuestions")}</p>;
  }

  if (challenge.status === "cancelled" || challenge.status === "declined") {
    return (
      <div className="py-6 text-center">
        <p className="text-dim">{challenge.status === "declined" ? t(lang, "ecDeclinedNote") : t(lang, "ecCancelledNote")}</p>
        <button type="button" onClick={onExit} className="mt-4 rounded-xl bg-accent px-4 py-2.5 font-bold text-white">
          {t(lang, "ecBackToList")}
        </button>
      </div>
    );
  }

  if (challenge.status === "finished") {
    return <Comparison lang={lang} challenge={challenge} onExit={onExit} onNewChallenge={onNewChallenge} />;
  }

  const otherAnswered = challenge.friend.answered;
  const canClose = otherAnswered === 0;

  return (
    <div>
      <ChallengePlay lang={lang} token={token} challenge={challenge} />
      {canClose && (
        <div className="mt-5">
          {confirmClose ? (
            <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-3">
              <p className="min-w-0 flex-1 text-sm font-bold">{t(lang, "ecCloseConfirm")}</p>
              <button type="button" disabled={closeM.isPending} onClick={() => closeM.mutate()}
                className="shrink-0 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white disabled:opacity-50" style={{ background: "var(--bad)" }}>
                {challenge.isChallenger ? t(lang, "ecCancelChallenge") : t(lang, "ecDecline")}
              </button>
              <button type="button" onClick={() => setConfirmClose(false)}
                className="shrink-0 rounded-xl border border-line px-3.5 py-2.5 text-sm font-bold">
                {t(lang, "cancel")}
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmClose(true)}
              className="mx-auto flex min-h-10 items-center gap-1.5 px-3 text-sm font-bold text-dim">
              <X className="h-4 w-4" /> {challenge.isChallenger ? t(lang, "ecCancelChallenge") : t(lang, "ecDecline")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function PlayerProgressChip({ label, name, avatarPreset, answered, total, highlight }: {
  label: string;
  name: string;
  avatarPreset: string | null;
  answered: number;
  total: number;
  highlight: boolean;
}) {
  const pct = total > 0 ? Math.round((answered / total) * 100) : 0;
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl border px-2.5 py-2"
      style={highlight
        ? { background: "var(--accent-soft)", borderColor: "var(--accent)" }
        : { background: "var(--surface)", borderColor: "var(--border)" }}>
      <UserAvatar source={{ name, avatarPreset, avatarUrl: null }} size={34} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[11px] font-bold text-dim">{label}</p>
        <p className="truncate text-sm font-bold text-ink">{name}</p>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface2">
          <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <span className="shrink-0 text-xs font-bold text-dim">{answered}/{total}</span>
    </div>
  );
}

function ChallengePlay({ lang, token, challenge }: {
  lang: Lang;
  token: string;
  challenge: ChallengeState;
}) {
  const total = challenge.questionCount;
  const [idx, setIdx] = useState(() => Math.min(challenge.myAnswers.length, total));
  const [picked, setPicked] = useState<{ chosen: number; correct: boolean; correctAnswer: number; explanation: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const questionStartRef = useState({ t: Date.now() })[0];

  // Polling may bring in answers submitted elsewhere — keep idx in sync
  // while no feedback is on screen.
  useEffect(() => {
    if (picked === null) setIdx((i) => Math.max(i, Math.min(challenge.myAnswers.length, total)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challenge.myAnswers.length]);

  const myDone = idx >= total;
  const question = challenge.questions[idx];

  const submit = async (chosen: number) => {
    if (submitting || picked !== null || !question) return;
    setSubmitting(true);
    const elapsedMs = Math.max(0, Date.now() - questionStartRef.t);
    try {
      const res = await api.submitExamChallengeAnswer({ token, challengeId: challenge.id, qIndex: idx, chosen, elapsedMs });
      if (res.ok) {
        setPicked({
          chosen,
          correct: res.correct === true,
          correctAnswer: res.correctAnswer ?? -1,
          explanation: res.explanation ?? challenge.explanations[idx] ?? "",
        });
      }
    } catch { /* polling will resync */ }
    setSubmitting(false);
  };

  const next = () => {
    setPicked(null);
    setIdx((i) => i + 1);
    questionStartRef.t = Date.now();
  };

  const statusLine = challenge.me.finished
    ? t(lang, "ecWaitingFriend")
    : challenge.friend.finished
      ? t(lang, "ecFriendWaiting")
      : challenge.friend.answered > 0 || challenge.me.answered > 0
        ? t(lang, "ecBothPlaying")
        : t(lang, "ecNotStarted");

  return (
    <div>
      <p className="mb-1 text-sm font-bold text-dim">
        {subjectName(challenge.subject, lang)} · {gradeName(challenge.grade, lang)} · {challenge.topic ?? t(lang, "scopeComprehensive")}
      </p>
      <p className="mb-3 text-xs font-bold text-dim">{t(lang, "ecNoPoints")}</p>

      <div className="mb-3 flex items-stretch gap-2">
        <PlayerProgressChip label={t(lang, "ecYouShort")} name={challenge.me.name} avatarPreset={challenge.me.avatarPreset}
          answered={challenge.me.answered} total={total} highlight />
        <span className="flex items-center font-display text-sm font-black text-dim">VS</span>
        <PlayerProgressChip label={t(lang, "ecFriendShort")} name={challenge.friend.name} avatarPreset={challenge.friend.avatarPreset}
          answered={challenge.friend.answered} total={total} highlight={false} />
      </div>
      <p className="mb-3 rounded-2xl bg-accentsoft px-3.5 py-2.5 text-center text-sm font-bold text-ink" role="status">
        {statusLine}
      </p>

      {myDone ? (
        <div className="pop-in flex flex-col items-center py-8 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accentsoft text-accent">
            <Hourglass className="h-7 w-7 animate-pulse" />
          </span>
          <p className="mt-3 max-w-sm font-display text-base font-bold leading-relaxed">
            {t(lang, "ecCorrectCount", { n: challenge.me.correct })} · {t(lang, "ecProgressOf", { a: challenge.me.answered, b: total })}
          </p>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-dim">{t(lang, "ecWaitingFriend")}</p>
        </div>
      ) : question ? (
        <div>
          <div className="mb-3 flex items-center justify-between text-sm font-bold text-dim">
            <span className="flex items-center gap-1.5">
              <BookOpen className="h-4 w-4 text-accent" /> {subjectName(challenge.subject, lang)}
            </span>
            <span>{t(lang, "questionOf", { a: idx + 1, b: total })}</span>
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
                  <button key={i} type="button" disabled={picked !== null || submitting} onClick={() => void submit(i)}
                    className={`min-h-12 rounded-2xl border-2 px-4 py-3 text-start font-bold transition active:scale-[0.99] ${cls}`} style={style}>
                    {opt}
                  </button>
                );
              })}
            </div>
            {picked !== null && (
              <div className="pop-in mt-4 rounded-2xl bg-surface2 p-4">
                <p className="flex items-center gap-2 font-display text-base font-bold" style={{ color: picked.correct ? "var(--good)" : "var(--bad)" }}>
                  {picked.correct ? <Check className="h-5 w-5" /> : <X className="h-5 w-5" />}
                  {picked.correct ? t(lang, "correct") : t(lang, "wrong")}
                </p>
                {!picked.correct && (
                  <p className="mt-1.5 text-sm text-ink">
                    {t(lang, "correctAnswerIs")} <strong>{question.options[picked.correctAnswer] ?? ""}</strong>
                  </p>
                )}
                {picked.explanation && (
                  <p className="mt-2 text-sm leading-relaxed text-ink">
                    <span className="font-bold text-accent">{t(lang, "explanation")}: </span>
                    {picked.explanation}
                  </p>
                )}
                <button type="button" onClick={next}
                  className="mt-3.5 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 font-display font-bold text-white">
                  {idx + 1 >= total ? t(lang, "finish") : t(lang, "next")}
                </button>
              </div>
            )}
          </article>
        </div>
      ) : null}
    </div>
  );
}

// ================= comparison (finished) =================

function Comparison({ lang, challenge, onExit, onNewChallenge }: {
  lang: Lang;
  challenge: ChallengeState;
  onExit: () => void;
  onNewChallenge: () => void;
}) {
  const nf = numFmt(lang);
  const total = challenge.questionCount;
  const won = challenge.winner === "me";
  const draw = challenge.winner === "draw";
  const pctOf = (correct: number) => (total > 0 ? Math.round((correct / total) * 100) : 0);

  const playerCard = (player: ChallengeState["me"], label: string, isWinner: boolean) => (
    <div className="rounded-3xl border bg-surface p-4 text-center shadow-sm"
      style={isWinner ? { borderColor: "var(--gold)", borderWidth: 2 } : { borderColor: "var(--border)" }}>
      <div className="relative mx-auto w-fit">
        <UserAvatar source={{ name: player.name, avatarPreset: player.avatarPreset, avatarUrl: null }} size={52} />
        {isWinner && (
          <span className="absolute -top-2.5 -end-2.5 flex h-6 w-6 items-center justify-center rounded-full" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
            <Crown className="h-4 w-4" />
          </span>
        )}
      </div>
      <p className="mt-2 flex items-center justify-center gap-1.5 truncate text-sm font-bold text-dim">
        <span className="truncate">{label} · {player.name}</span>
        {player.isAdmin && <AdminBadge lang={lang} />}
      </p>
      <p className="font-display text-3xl font-black">{nf.format(player.correct)}<span className="text-base text-dim">/{nf.format(total)}</span></p>
      <p className="text-xs font-bold text-dim">
        {t(lang, "ecScorePct")}: {nf.format(pctOf(player.correct))}%
      </p>
      <p className="mt-0.5 flex items-center justify-center gap-1 text-xs font-bold text-dim">
        <Timer className="h-3.5 w-3.5" /> {t(lang, "ecTotalTime")}: {fmtDuration(lang, player.totalMs, nf)}
      </p>
      <p className="text-xs text-dim">{t(lang, "ecProgressOf", { a: player.answered, b: total })}</p>
    </div>
  );

  return (
    <div className="pop-in flex flex-col items-center pt-1 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full"
        style={won
          ? { background: "var(--gold-soft)", color: "var(--gold)" }
          : { background: "var(--surface-2)", color: "var(--dim)" }}>
        <Trophy className="h-8 w-8" />
      </div>
      <h2 className="mt-3 font-display text-2xl font-bold">
        {won ? t(lang, "ecWonTitle") : draw ? t(lang, "ecDrawTitle") : t(lang, "ecLostTitle")}
      </h2>
      <p className="mt-1 text-sm text-dim">
        {subjectName(challenge.subject, lang)} · {gradeName(challenge.grade, lang)} · {challenge.topic ?? t(lang, "scopeComprehensive")}
      </p>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-dim">{t(lang, "ecResultDesc")}</p>
      <p className="mt-2 rounded-full bg-surface2 px-3.5 py-1.5 text-xs font-bold text-dim">{t(lang, "ecNoPoints")}</p>

      <div className="mt-5 grid w-full grid-cols-2 gap-2.5">
        {playerCard(challenge.me, t(lang, "ecYouShort"), won)}
        {playerCard(challenge.friend, challenge.friend.name, challenge.winner === "friend")}
      </div>

      <div className="mt-6 w-full text-start">
        <h3 className="mb-2 font-display text-base font-bold">{t(lang, "ecCompareTitle")}</h3>
        <div className="flex flex-col gap-2">
          {challenge.questions.map((qq, i) => {
            const mine = challenge.myAnswers.find((a) => a.qIndex === i);
            const theirs = challenge.friendAnswers.find((a) => a.qIndex === i);
            if (!mine && !theirs) return null;
            const correctAnswer = mine?.correctAnswer ?? theirs?.correctAnswer ?? -1;
            const answerLine = (
              label: string,
              ans: { chosen: number; correct: boolean } | undefined,
            ) => (
              <p className="mt-1 flex items-start gap-1.5 text-xs font-bold" style={{ color: ans?.correct ? "var(--good)" : "var(--bad)" }}>
                {ans?.correct ? <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <X className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
                <span>
                  {label}: {ans && ans.chosen >= 0 ? (qq.options[ans.chosen] ?? "") : t(lang, "noAnswer")}
                </span>
              </p>
            );
            return (
              <div key={i} className="rounded-2xl border border-line bg-surface px-3.5 py-2.5">
                <p className="text-sm font-bold leading-relaxed">{i + 1}. {qq.q}</p>
                {answerLine(t(lang, "ecYourAnswer"), mine)}
                {answerLine(t(lang, "ecFriendAnswer"), theirs)}
                {correctAnswer >= 0 && (
                  <p className="mt-1 text-xs text-dim">
                    {t(lang, "correctAnswerIs")} {qq.options[correctAnswer] ?? ""}
                  </p>
                )}
                {challenge.explanations[i] && (
                  <p className="mt-1 text-xs leading-relaxed text-dim">
                    <span className="font-bold text-ink">{t(lang, "explanation")}:</span> {challenge.explanations[i]}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-6 flex w-full flex-col gap-2.5">
        <button type="button" onClick={onNewChallenge}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
          <Play className="h-5 w-5" /> {t(lang, "ecAgain")}
        </button>
        <button type="button" onClick={onExit}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
          {t(lang, "ecBackToList")}
        </button>
      </div>
    </div>
  );
}
