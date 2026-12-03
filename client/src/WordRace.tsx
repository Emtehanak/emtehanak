// سباق الكلمات المباشر — live word races between two students.
//
// Both players race through the identical 12 vocabulary rounds (the
// same seed deals the same words in the same order): one round shows
// an English word and asks for its Arabic meaning, the next shows an
// Arabic word and asks for its English meaning, on a fast 10-second
// clock per word. The server grades every answer and weights speed
// into the points. Join paths: quick race (paired with whoever is
// waiting on the platform), the open-races lobby, a private race by
// its 6-character code, or a direct friend challenge. There are no
// sockets in this runtime, so the two clients stay in sync by polling
// `getWordRace` every 2 seconds — the opponent's score and progress
// update live on screen. Pool points follow the platform's
// anti-farming rule: friends race for fun (0 points); against a
// non-friend a win pays 10, a draw 5, a loss −1/−2/−5 by stage.

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
Check, ChevronLeft, ChevronRight, Copy, Crown, Globe, History, Hourglass,
Loader2, LogIn, Play, Swords, Timer, Trophy, X, Zap,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { UserAvatar } from "./UserAvatar";
import { t, type Lang } from "./i18n";

const FIELDS = actionFields<typeof Actions>();

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type RaceState = NonNullable<ApiResponse<typeof api, "getWordRace">["race"]>;
type RacePlayer = RaceState["me"];

function numFmt(lang: Lang): Intl.NumberFormat {
  return new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
}

function raceErrText(lang: Lang, error: string | null): string {
  switch (error) {
    case "race_not_found": return t(lang, "wordRaceErrNotFound");
    case "race_own": return t(lang, "wordRaceErrOwn");
    case "race_full": return t(lang, "wordRaceErrFull");
    default: return t(lang, "duelErrGeneric");
  }
}

// ================= race home (quick / create / join / lobby / history) =================

type HomeView = { kind: "home" } | { kind: "room"; raceId: number };

export function WordRaceHome({ lang, token, initialRaceId, onBack }: {
  lang: Lang;
  token: string | null;
  user: MeUser | null;
  /** Opens straight into this race's room (friend-challenge deep link). */
  initialRaceId?: number;
  onBack: () => void;
}) {
  const queryClient = useQueryClient();
  const [view, setView] = useState<HomeView>(initialRaceId ? { kind: "room", raceId: initialRaceId } : { kind: "home" });
  const [joinCode, setJoinCode] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const nf = numFmt(lang);
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const historyQ = useQuery({
    queryKey: ["wordRaceHistory", token],
    queryFn: () => api.getWordRaceHistory({ token: token ?? undefined }),
    enabled: token !== null && view.kind === "home",
  });

  const lobbyQ = useQuery({
    queryKey: ["openWordRaces", token],
    queryFn: () => api.listOpenWordRaces({ token: token ?? undefined }),
    enabled: token !== null && view.kind === "home",
    refetchInterval: view.kind === "home" && token !== null ? 5000 : false,
  });

  const openRoom = (raceId: number) => {
    setActionError(null);
    setJoinError(null);
    setView({ kind: "room", raceId });
  };

  const quickM = useMutation({
    mutationFn: async () => await api.quickWordRace({ token: token ?? "" }),
    onSuccess: (res) => {
      if (res.ok && res.raceId !== null) openRoom(res.raceId);
      else setActionError(t(lang, "duelErrGeneric"));
    },
    onError: () => setActionError(t(lang, "duelErrGeneric")),
  });

  const createM = useMutation({
    mutationFn: async (visibility: "code" | "public") => await api.createWordRace({ token: token ?? "", visibility }),
    onSuccess: (res) => {
      if (res.ok && res.raceId !== null) openRoom(res.raceId);
      else setActionError(t(lang, "duelErrGeneric"));
    },
    onError: () => setActionError(t(lang, "duelErrGeneric")),
  });

  const joinM = useMutation({
    mutationFn: async (code: string) => await api.joinWordRace({ token: token ?? "", code }),
    onSuccess: (res) => {
      if (res.ok && res.raceId !== null) openRoom(res.raceId);
      else setJoinError(raceErrText(lang, res.error));
    },
    onError: () => setJoinError(t(lang, "duelErrGeneric")),
  });

  const joinOpenM = useMutation({
    mutationFn: async (raceId: number) => await api.joinOpenWordRace({ token: token ?? "", raceId }),
    onSuccess: (res) => {
      if (res.ok && res.raceId !== null) openRoom(res.raceId);
      else setActionError(raceErrText(lang, res.error));
    },
    onError: () => setActionError(t(lang, "duelErrGeneric")),
  });

  if (view.kind === "room") {
    return (
      <WordRaceRoom
        lang={lang}
        token={token ?? ""}
        raceId={view.raceId}
        onDone={() => {
          void queryClient.invalidateQueries({ queryKey: ["wordRaceHistory"] });
          void queryClient.invalidateQueries({ queryKey: ["openWordRaces"] });
          setView({ kind: "home" });
        }}
      />
    );
  }

  const busy = quickM.isPending || createM.isPending || joinOpenM.isPending;

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <button type="button" onClick={onBack}
          aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          <Zap className="h-5 w-5 text-accent" /> {t(lang, "wordRaceTitle")}
        </h2>
        <span className="ms-auto flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold text-white" style={{ background: "var(--bad)" }}>
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> {t(lang, "duelLiveBadge")}
        </span>
      </div>

      {!token ? (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {t(lang, "wordRaceNeedAccount")}
        </p>
      ) : (
        <div>
          {historyQ.data?.openRaceId !== null && historyQ.data?.openRaceId !== undefined && (
            <button type="button" onClick={() => openRoom(historyQ.data!.openRaceId!)}
              className="mb-4 flex w-full items-center gap-3 rounded-3xl border-2 p-4 text-start shadow-sm transition active:scale-[0.99]"
              style={{ borderColor: "var(--bad)", background: "var(--bad-soft)" }}>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface" style={{ color: "var(--bad)" }}>
                <Zap className="h-5.5 w-5.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display font-bold text-ink">{t(lang, "wordRaceOpenTitle")}</span>
                <span className="block text-sm font-bold" style={{ color: "var(--bad)" }}>{t(lang, "wordRaceResume")}</span>
              </span>
            </button>
          )}

          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-ink">{t(lang, "wordRaceDesc")}</p>
            <p className="mt-2 rounded-2xl bg-accentsoft px-3.5 py-2.5 text-sm leading-relaxed text-ink">
              <span className="font-bold">{t(lang, "duelHowTitle")}</span> {t(lang, "wordRaceHow")} {t(lang, "wordRacePointsRule")}
            </p>
            <button type="button" disabled={busy} onClick={() => quickM.mutate()}
              className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-50">
              {quickM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Zap className="h-5 w-5" />}
              {t(lang, "wordRaceQuick")}
            </button>
            <p className="mt-2 text-center text-xs leading-relaxed text-dim">{t(lang, "wordRaceQuickDesc")}</p>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <button type="button" disabled={busy} onClick={() => createM.mutate("code")}
                className="flex min-h-11 items-center justify-center gap-2 rounded-2xl border-2 border-accent px-3 font-display text-sm font-bold text-accent disabled:opacity-50">
                <Play className="h-4.5 w-4.5" /> {t(lang, "wordRaceCreate")}
              </button>
              <button type="button" disabled={busy} onClick={() => createM.mutate("public")}
                className="flex min-h-11 items-center justify-center gap-2 rounded-2xl border-2 border-accent px-3 font-display text-sm font-bold text-accent disabled:opacity-50">
                <Globe className="h-4.5 w-4.5" /> {t(lang, "wordRaceCreatePublic")}
              </button>
            </div>
            {actionError && (
              <p className="mt-3 rounded-xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
                {actionError}
              </p>
            )}
          </div>

          <section className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm" aria-label={t(lang, "wordRaceOpenRaces")}>
            <h3 className="flex items-center gap-2 font-display text-base font-bold">
              <Globe className="h-5 w-5 text-accent" /> {t(lang, "wordRaceOpenRaces")}
            </h3>
            {lobbyQ.isPending && <p className="py-3 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
            {lobbyQ.data && lobbyQ.data.races.length === 0 && (
              <p className="mt-2 text-sm leading-relaxed text-dim">{t(lang, "wordRaceOpenEmpty")}</p>
            )}
            <div className="mt-3 flex flex-col gap-2">
              {lobbyQ.data?.races.map((r) => (
                <div key={r.id} className="flex items-center gap-3 rounded-2xl border border-line bg-bg px-3.5 py-2.5">
                  <UserAvatar source={{ name: r.hostName, avatarPreset: r.hostAvatarPreset, avatarUrl: null }} size={38} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-ink">{r.hostName}</p>
                    <p className="text-xs text-dim">{r.isMine ? t(lang, "wordRaceMineWaiting") : t(lang, "wordRaceTitle")}</p>
                  </div>
                  {r.isMine ? (
                    <button type="button" onClick={() => openRoom(r.id)}
                      className="shrink-0 rounded-xl border-2 border-accent px-3 py-2 text-sm font-bold text-accent">
                      {t(lang, "wordRaceResume")}
                    </button>
                  ) : (
                    <button type="button" disabled={joinOpenM.isPending} onClick={() => joinOpenM.mutate(r.id)}
                      className="flex shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-sm font-bold text-white disabled:opacity-50">
                      <Swords className="h-4 w-4" /> {t(lang, "wordRaceChallengeBtn")}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>

          <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h3 className="flex items-center gap-2 font-display text-base font-bold">
              <LogIn className="h-5 w-5 text-accent" /> {t(lang, "wordRaceJoin")}
            </h3>
            <label htmlFor="race-code" className="mb-1.5 mt-3 block text-sm font-bold text-dim">
              {t(lang, "wordRaceEnterCode")}
            </label>
            <input
              {...FIELDS.joinWordRace.code}
              id="race-code"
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
              {joinM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Zap className="h-5 w-5" />}
              {t(lang, "wordRaceJoinBtn")}
            </button>
          </div>

          <section className="mt-5" aria-label={t(lang, "wordRaceHistoryTitle")}>
            <h3 className="mb-2.5 flex items-center gap-2 font-display text-base font-bold">
              <History className="h-5 w-5 text-accent" /> {t(lang, "wordRaceHistoryTitle")}
              {historyQ.data && historyQ.data.wins > 0 && (
                <span className="ms-auto flex items-center gap-1 rounded-full bg-goldsoft px-2.5 py-1 text-xs font-black" style={{ color: "var(--gold)" }}>
                  <Trophy className="h-3.5 w-3.5" /> {nf.format(historyQ.data.wins)}
                </span>
              )}
            </h3>
            {historyQ.isPending && <p className="py-3 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
            {historyQ.data && historyQ.data.races.length === 0 && (
              <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
                {t(lang, "wordRaceHistoryEmpty")}
              </p>
            )}
            <div className="flex flex-col gap-2">
              {historyQ.data?.races.map((r) => (
                <div key={r.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-2.5 shadow-sm">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                    style={r.result === "win"
                      ? { background: "var(--gold-soft)", color: "var(--gold)" }
                      : r.result === "loss"
                        ? { background: "var(--bad-soft)", color: "var(--bad)" }
                        : { background: "var(--surface-2)", color: "var(--dim)" }}>
                    {r.result === "win" ? <Trophy className="h-4.5 w-4.5" /> : r.result === "loss" ? <X className="h-4.5 w-4.5" /> : <Check className="h-4.5 w-4.5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-ink">{t(lang, "wordRaceTitle")}</p>
                    <p className="text-xs text-dim">
                      {t(lang, "duelOpponentLabel")}: {r.opponentName} · {r.finishedAt ? r.finishedAt.slice(0, 10) : ""}
                    </p>
                  </div>
                  <span className="shrink-0 font-display text-sm font-black text-ink">
                    {nf.format(r.myScore)} : {nf.format(r.opponentScore)}
                  </span>
                  <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold"
                    style={r.result === "win"
                      ? { background: "var(--gold-soft)", color: "var(--gold)" }
                      : r.result === "loss"
                        ? { background: "var(--bad-soft)", color: "var(--bad)" }
                        : { background: "var(--surface-2)", color: "var(--dim)" }}>
                    {r.result === "win" ? t(lang, "duelWinShort") : r.result === "loss" ? t(lang, "duelLossShort") : t(lang, "duelDrawShort")}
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

// ================= room (waiting + play + result, polled) =================

function WordRaceRoom({ lang, token, raceId, onDone }: {
  lang: Lang;
  token: string;
  raceId: number;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const q = useQuery({
    queryKey: ["wordRace", raceId],
    queryFn: () => api.getWordRace({ token, raceId }),
    refetchInterval: (query) => {
      const s = query.state.data?.race?.status;
      return s === "finished" || s === "cancelled" ? false : 2000;
    },
  });
  const race = q.data?.race ?? null;

  const finishedNow = race?.status === "finished";
  useEffect(() => {
    if (!finishedNow) return;
    void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    void queryClient.invalidateQueries({ queryKey: ["leaderboards"] });
    void queryClient.invalidateQueries({ queryKey: ["me"] });
  }, [finishedNow, queryClient]);

  const leaveM = useMutation({
    mutationFn: async () => await api.leaveWordRace({ token, raceId }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["wordRaceHistory"] });
      onDone();
    },
    onError: () => onDone(),
  });

  if (q.isPending || !race) {
    return <p className="py-10 text-center text-dim">{t(lang, "loadingQuestions")}</p>;
  }

  if (race.status === "cancelled") {
    return (
      <div className="py-6 text-center">
        <p className="text-dim">{t(lang, "duelErrGeneric")}</p>
        <button type="button" onClick={onDone} className="mt-4 rounded-xl bg-accent px-4 py-2.5 font-bold text-white">
          {t(lang, "backToGames")}
        </button>
      </div>
    );
  }

  if (race.status === "waiting") {
    return <RaceWaiting lang={lang} race={race} onCancel={() => leaveM.mutate()} leaving={leaveM.isPending} />;
  }

  return (
    <RacePlay
      lang={lang}
      token={token}
      race={race}
      onDone={onDone}
      onLeave={() => leaveM.mutate()}
    />
  );
}

function RaceWaiting({ lang, race, onCancel, leaving }: {
  lang: Lang;
  race: RaceState;
  onCancel: () => void;
  leaving: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const copyCode = () => {
    try {
      void navigator.clipboard.writeText(race.code).then(() => {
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
      <h3 className="mt-3 font-display text-lg font-bold">{t(lang, "wordRaceWaitingFriend")}</h3>
      {race.visibility === "public" ? (
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-dim">{t(lang, "wordRaceWaitingPublic")}</p>
      ) : null}
      <p className="mt-5 text-sm font-bold text-dim">{t(lang, "wordRaceYourCode")}</p>
      <div className="mt-1.5 flex items-center gap-2">
        <span dir="ltr" className="rounded-2xl border-2 border-dashed border-accent bg-accentsoft px-5 py-3 font-display text-3xl font-black tracking-[0.25em] text-accent">
          {race.code}
        </span>
        <button type="button" onClick={copyCode} aria-label={t(lang, "wordRaceYourCode")}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-accent">
          {copied ? <Check className="h-5 w-5" style={{ color: "var(--good)" }} /> : <Copy className="h-5 w-5" />}
        </button>
      </div>
      <p className="mt-4 max-w-sm text-sm leading-relaxed text-dim">{t(lang, "wordRaceShareCode")}</p>
      <button type="button" disabled={leaving} onClick={onCancel}
        className="mt-6 flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 font-bold text-dim disabled:opacity-50">
        {leaving ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <X className="h-4.5 w-4.5" />}
        {t(lang, "wordRaceCancel")}
      </button>
    </div>
  );
}

// ================= play =================

function PlayerChip({ player, label, nf, highlight }: {
  player: RacePlayer;
  label: string;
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

function RacePlay({ lang, token, race, onDone, onLeave }: {
  lang: Lang;
  token: string;
  race: RaceState;
  onDone: () => void;
  onLeave: () => void;
}) {
  const nf = numFmt(lang);
  const total = race.roundCount;
  const limit = race.roundSeconds;
  const [idx, setIdx] = useState(() => Math.min(race.myAnswers.length, total));
  const [picked, setPicked] = useState<{ chosen: number; correct: boolean; correctAnswer: number; points: number } | null>(null);
  const [timeLeft, setTimeLeft] = useState(limit);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const startRef = useRef(Date.now());
  const submittingRef = useRef(false);
  const myDone = idx >= total;
  const round = race.rounds[idx];
  const finished = race.status === "finished";

  useEffect(() => {
    if (finished || myDone || picked !== null || !round) return;
    const iv = window.setInterval(() => {
      setTimeLeft((v) => Math.max(0, Math.round((v - 0.1) * 10) / 10));
    }, 100);
    return () => window.clearInterval(iv);
  }, [idx, picked, finished, myDone, round]);

  useEffect(() => {
    if (finished || myDone || picked !== null || !round || timeLeft > 0) return;
    void submit(-1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft]);

  const submit = async (chosen: number) => {
    if (submittingRef.current || picked !== null) return;
    submittingRef.current = true;
    const elapsedMs = Math.max(0, Math.min(Date.now() - startRef.current, limit * 1000 + 4000));
    try {
      const res = await api.submitWordRaceAnswer({ token, raceId: race.id, qIndex: idx, chosen, elapsedMs });
      if (res.ok) {
        setPicked({ chosen, correct: res.correct === true, correctAnswer: res.correctAnswer ?? -1, points: res.points });
        window.setTimeout(() => {
          setPicked(null);
          setIdx((i) => i + 1);
          setTimeLeft(limit);
          startRef.current = Date.now();
          submittingRef.current = false;
        }, 1000);
      } else {
        submittingRef.current = false;
      }
    } catch {
      submittingRef.current = false;
    }
  };

  if (finished) {
    return <RaceResult lang={lang} race={race} nf={nf} onDone={onDone} />;
  }

  return (
    <div>
      <div className="mb-3 flex items-stretch gap-2">
        <PlayerChip player={race.me} label={t(lang, "youTag")} nf={nf} highlight />
        <span className="flex items-center font-display text-sm font-black text-dim">VS</span>
        {race.opponent
          ? <PlayerChip player={race.opponent} label={t(lang, "duelOpponentLabel")} nf={nf} highlight={false} />
          : <div className="flex-1" />}
      </div>
      <div className="mb-3 flex items-center justify-between text-xs font-bold text-dim">
        <span>{t(lang, "duelAnsweredOf", { a: race.me.answered, b: total })}</span>
        <span>{race.opponent ? t(lang, "duelAnsweredOf", { a: race.opponent.answered, b: total }) : ""}</span>
      </div>

      {myDone ? (
        <div className="pop-in flex flex-col items-center py-8 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accentsoft text-accent">
            <Hourglass className="h-7 w-7 animate-pulse" />
          </span>
          <p className="mt-3 max-w-sm font-display text-base font-bold leading-relaxed">{t(lang, "wordRaceFinishedMine")}</p>
          <p className="mt-2 text-sm text-dim">
            {t(lang, "duelCorrectOf", { a: race.me.correct, b: total })} · {nf.format(race.me.score)} {t(lang, "pointsUnit")}
          </p>
        </div>
      ) : round ? (
        <div>
          <div className="mb-3 flex items-center gap-3">
            <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1.5 text-sm font-bold text-accent">
              <Timer className="h-4 w-4" /> {timeLeft.toFixed(0)}{lang === "ar" ? " ث" : "s"}
            </span>
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface2">
              <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, (timeLeft / limit) * 100))}%`, background: timeLeft <= 3 ? "var(--bad)" : "var(--accent)", transition: "width 100ms linear" }} />
            </div>
            <span className="shrink-0 text-sm font-bold text-dim">{t(lang, "wordRaceRoundOf", { a: idx + 1, b: total })}</span>
          </div>
          <article className="pop-in rounded-3xl border border-line bg-surface p-5 shadow-sm" key={idx}>
            <p className="text-center text-sm font-bold text-dim">
              {round.direction === "en" ? t(lang, "wordRaceMeaningOf") : t(lang, "wordRaceTranslateOf")}
            </p>
            <h3 className="mt-2 text-center font-display text-3xl font-black leading-relaxed" dir={round.direction === "en" ? "ltr" : "rtl"}>
              {round.prompt}
            </h3>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {round.options.map((opt, i) => {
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
                    dir={round.direction === "en" ? "rtl" : "ltr"}
                    className={`min-h-12 rounded-2xl border-2 px-3 py-3 font-display text-lg font-bold transition active:scale-[0.99] ${cls}`} style={style}>
                    {opt}
                  </button>
                );
              })}
            </div>
            {picked !== null && (
              <p className="mt-3 text-center text-sm font-bold" style={{ color: picked.correct ? "var(--good)" : "var(--bad)" }}>
                {picked.chosen === -1
                  ? t(lang, "duelTimeUp")
                  : picked.correct
                    ? `+${nf.format(picked.points)} ${t(lang, "pointsUnit")}`
                    : `${t(lang, "correctAnswerIs")}: ${round.options[picked.correctAnswer] ?? ""}`}
              </p>
            )}
          </article>
        </div>
      ) : null}

      <div className="mt-5">
        {confirmLeave ? (
          <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-3">
            <p className="min-w-0 flex-1 text-sm font-bold">{t(lang, "wordRaceLeaveConfirm")}</p>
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
            <X className="h-4 w-4" /> {t(lang, "wordRaceLeave")}
          </button>
        )}
      </div>
    </div>
  );
}

// ================= result =================

function RaceResult({ lang, race, nf, onDone }: {
  lang: Lang;
  race: RaceState;
  nf: Intl.NumberFormat;
  onDone: () => void;
}) {
  const won = race.winner === "me";
  const draw = race.winner === "draw";
  return (
    <div className="pop-in flex flex-col items-center pt-2 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full"
        style={won
          ? { background: "var(--gold-soft)", color: "var(--gold)" }
          : { background: "var(--surface-2)", color: "var(--dim)" }}>
        {won ? <Crown className="h-8 w-8" /> : <Trophy className="h-8 w-8" />}
      </div>
      <h3 className="mt-3 font-display text-2xl font-bold">
        {won ? t(lang, "wordRaceWon") : draw ? t(lang, "wordRaceDraw") : t(lang, "wordRaceLost")}
      </h3>
      {race.myPoints !== null && race.myPoints !== 0 && (
        <p className="mt-2.5 rounded-full px-3.5 py-1.5 font-display text-sm font-black"
          style={race.myPoints > 0
            ? { background: "var(--gold-soft)", color: "var(--gold)" }
            : { background: "var(--bad-soft)", color: "var(--bad)" }}>
          {t(lang, "arcadePointsEarned", { n: `${race.myPoints > 0 ? "+" : ""}${nf.format(race.myPoints)}` })}
        </p>
      )}
      {race.vsFriend && (
        <p className="mt-2.5 rounded-full bg-surface2 px-3.5 py-1.5 text-sm font-bold text-dim">
          {t(lang, "friendMatchNoPoints")}
        </p>
      )}

      <div className="mt-5 grid w-full grid-cols-2 gap-2.5">
        {[
          { player: race.me, label: t(lang, "youTag") },
          ...(race.opponent ? [{ player: race.opponent, label: t(lang, "duelOpponentLabel") }] : []),
        ].map(({ player, label }) => (
          <div key={label} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="flex justify-center">
              <UserAvatar source={{ name: player.name, avatarPreset: player.avatarPreset, avatarUrl: null }} size={52} />
            </div>
            <p className="mt-2 truncate text-sm font-bold text-dim">{label} · {player.name}</p>
            <p className="font-display text-3xl font-black">{nf.format(player.score)}</p>
            <p className="text-xs text-dim">{t(lang, "duelCorrectOf", { a: player.correct, b: race.roundCount })}</p>
          </div>
        ))}
      </div>

      {race.myAnswers.length > 0 && (
        <div className="mt-5 w-full text-start">
          <h4 className="mb-2 font-display text-base font-bold">{t(lang, "reviewAnswers")}</h4>
          <div className="flex flex-col gap-2">
            {race.rounds.map((r, i) => {
              const mine = race.myAnswers.find((a) => a.qIndex === i);
              if (!mine) return null;
              return (
                <div key={i} className="rounded-2xl border border-line bg-surface px-3.5 py-2.5">
                  <p className="text-sm font-bold leading-relaxed">
                    <span dir={r.direction === "en" ? "ltr" : "rtl"}>{r.prompt}</span>
                    {" ← "}
                    <span dir={r.direction === "en" ? "rtl" : "ltr"}>{r.options[mine.correctAnswer]}</span>
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs font-bold" style={{ color: mine.correct ? "var(--good)" : "var(--bad)" }}>
                    {mine.correct ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                    {mine.chosen >= 0 ? r.options[mine.chosen] : t(lang, "duelTimeUp")}
                    {mine.correct && <span className="ms-1">+{nf.format(mine.points)}</span>}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-6 flex w-full flex-col gap-2.5">
        <button type="button" onClick={onDone}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
          <Zap className="h-5 w-5" /> {t(lang, "wordRaceAgain")}
        </button>
        <button type="button" onClick={onDone}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
          {t(lang, "backToGames")}
        </button>
      </div>
    </div>
  );
}
