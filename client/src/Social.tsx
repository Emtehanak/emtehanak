// الأصدقاء والفرق — the social hub, plus two standalone pages that
// used to be tabs here until the owner moved them out on 2026-12-02:
// QuestsScreen (opened from the gift icon in the app header) and
// TournamentScreen (opened from the trophy icon beside it). The hub
// itself keeps only friends and teams (people icon in the header):
//   quests     — daily/weekly quests computed from the student's real
//                activity, plus the daily reward box (streak-growing).
//   tournament — the weekly knockout: 10-question head-to-head matches,
//                winner advances, champion earns 200 points + a certificate.
//   friends    — friends by personal code, with direct challenges into a
//                live duel or any online board game (no code exchange).
//   teams      — create/join a team; members' weekly points add up on
//                the weekly team board.
// Everything is server-backed (see the matching actions); this screen
// only renders state and forwards taps.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
CalendarRange, Check, ChevronLeft, ChevronRight, Copy, Crown, Gift, Loader2, Moon, Radio, ScrollText,
Shield, Sun, Swords, Timer, Trophy, UserPlus, Users, X,
} from "lucide-react";
import { SeasonSection } from "./Season";
import { ContestTab } from "./LiveContest";
import { TeamBattlesTab } from "./TeamBattles";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { localToday } from "./Games";
import { UserAvatar } from "./UserAvatar";
import { RankBadge } from "./Rank";
import { AdminBadge } from "./AdminBadge";
import { ARCADE_META, ARCADE_ORDER } from "./Arcade";
import type { BoardGameKind } from "../../server/src/boardgames";
import {
GRADE_SUBJECTS, gradeName, subjectName, t, type DictKey, type Lang,
} from "./i18n";

const FIELDS = actionFields<typeof Actions>();

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type Person = ApiResponse<typeof api, "getFriends">["friends"][number];
type Quest = ApiResponse<typeof api, "getQuests">["quests"][number];

function numFmt(lang: Lang): Intl.NumberFormat {
  return new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
}

function PersonRow({ lang, person, children }: {
  lang: Lang;
  person: Person;
  children?: ReactNode;
}) {
  const nf = numFmt(lang);
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-sm">
      <UserAvatar source={person} size={40} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 truncate font-bold text-ink">
          <span className="truncate">{person.name}</span>
          {person.isAdmin && <AdminBadge lang={lang} />}
          <RankBadge tier={person.rankTier} lang={lang} withLabel={false} />
        </p>
        <p className="text-xs text-dim">
          {t(lang, "levelN", { n: person.level })} · {nf.format(person.points)} {t(lang, "pointsUnit")}
        </p>
      </div>
      {children}
    </div>
  );
}

// ============================ quests tab ============================

function QuestsTab({ lang, token }: { lang: Lang; token: string }) {
  const queryClient = useQueryClient();
  const today = localToday();
  const nf = numFmt(lang);
  const [msg, setMsg] = useState<string | null>(null);

  const questsQ = useQuery({
    queryKey: ["quests", token, today],
    queryFn: () => api.getQuests({ token, today }),
  });
  const rewardQ = useQuery({
    queryKey: ["dailyReward", token, today],
    queryFn: () => api.getDailyReward({ token, today }),
  });

  const claimQuestM = useMutation({
    mutationFn: async (questId: string) => await api.claimQuest({ token, questId, today }),
    onSuccess: (res) => {
      if (res.ok) {
        setMsg(t(lang, "questRewardDone", { n: nf.format(res.pointsAwarded) }));
        void queryClient.invalidateQueries({ queryKey: ["quests"] });
        void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
        void queryClient.invalidateQueries({ queryKey: ["me"] });
      }
    },
    onError: () => setMsg(t(lang, "friendsErrGeneric")),
  });

  const claimRewardM = useMutation({
    mutationFn: async () => await api.claimDailyReward({ token, today }),
    onSuccess: (res) => {
      if (res.ok) {
        setMsg(t(lang, "rewardBoxWon", { n: nf.format(res.pointsAwarded), s: nf.format(res.streak) })
          + (res.shieldUsed ? ` ${t(lang, "rewardBoxShieldSaved")}` : ""));
        void queryClient.invalidateQueries({ queryKey: ["dailyReward"] });
        void queryClient.invalidateQueries({ queryKey: ["store"] });
        void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
        void queryClient.invalidateQueries({ queryKey: ["me"] });
      } else if (res.error === "already_claimed") {
        // Claimed already — most likely from the student's other
        // device. Refresh the box so it flips to its claimed state
        // instead of sitting there looking unclaimed.
        void queryClient.invalidateQueries({ queryKey: ["dailyReward"] });
        void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
        void queryClient.invalidateQueries({ queryKey: ["me"] });
      } else {
        // e.g. 'sync_unavailable' on the Pages edition: the shared
        // claim record could not be read, so nothing was awarded —
        // say so instead of failing silently.
        setMsg(t(lang, "friendsErrGeneric"));
      }
    },
    onError: () => setMsg(t(lang, "friendsErrGeneric")),
  });

  const reward = rewardQ.data;
  const quests = questsQ.data?.quests ?? [];
  const questRow = (q: Quest) => {
    const done = q.progress >= q.target;
    return (
      <div key={q.id} className="rounded-2xl border border-line bg-surface p-3.5 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-bold leading-snug text-ink">{t(lang, `quest_${q.id}` as DictKey)}</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface2">
              <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, (q.progress / q.target) * 100)}%`, background: "var(--accent)" }} />
            </div>
            <p className="mt-1 text-xs text-dim">{nf.format(q.progress)} / {nf.format(q.target)}</p>
          </div>
          {q.claimed ? (
            <span className="flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-sm font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
              <Check className="h-4 w-4" /> {t(lang, "questClaimed")}
            </span>
          ) : (
            <button type="button" disabled={!done || claimQuestM.isPending}
              onClick={() => claimQuestM.mutate(q.id)}
              className="shrink-0 rounded-xl bg-accent px-3 py-2 text-sm font-bold text-white disabled:opacity-40">
              {t(lang, "questClaim", { n: nf.format(q.reward) })}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div>
      {msg && (
        <p className="pop-in mb-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }} role="status">
          {msg}
        </p>
      )}

      <section className="rounded-3xl p-4 shadow-sm" style={{ background: "var(--gold-soft)", border: "1px solid var(--gold)" }} aria-label={t(lang, "rewardBoxTitle")}>
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-surface" style={{ color: "var(--gold)" }}>
            <Gift className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display font-bold text-ink">{t(lang, "rewardBoxTitle")}</p>
            <p className="text-sm leading-relaxed text-dim">{t(lang, "rewardBoxDesc")}</p>
            {reward && reward.streak > 0 && (
              <p className="mt-1 text-sm font-bold" style={{ color: "var(--gold)" }}>
                {t(lang, "rewardBoxStreak", { n: nf.format(reward.streak) })}
              </p>
            )}
            {reward?.shieldReady && (
              <p className="mt-1 flex items-center gap-1 text-sm font-bold" style={{ color: "var(--good)" }}>
                <Shield className="h-4 w-4 shrink-0" /> {t(lang, "rewardBoxShieldReady")}
              </p>
            )}
          </div>
        </div>
        {reward?.claimedToday ? (
          <p className="mt-3 flex items-center gap-2 rounded-2xl bg-surface px-3.5 py-2.5 text-sm font-bold" style={{ color: "var(--good)" }}>
            <Check className="h-5 w-5 shrink-0" />
            {t(lang, "rewardBoxDoneToday", { n: nf.format(reward.lastPoints) })}
          </p>
        ) : (
          <button type="button" disabled={!reward || claimRewardM.isPending}
            onClick={() => claimRewardM.mutate()}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3 font-display font-bold text-white disabled:opacity-50">
            {claimRewardM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Gift className="h-5 w-5" />}
            {t(lang, "rewardBoxOpen", { n: nf.format(reward?.nextPoints ?? 10) })}
          </button>
        )}
      </section>

      <h3 className="mb-2 mt-5 flex items-center gap-2 font-display text-lg font-bold">
        <ScrollText className="h-5 w-5 text-accent" /> {t(lang, "questsDaily")}
      </h3>
      <div className="flex flex-col gap-2.5">
        {quests.filter((q) => q.period === "daily").map(questRow)}
      </div>

      <h3 className="mb-2 mt-5 flex items-center gap-2 font-display text-lg font-bold">
        <ScrollText className="h-5 w-5 text-accent" /> {t(lang, "questsWeekly")}
      </h3>
      <div className="flex flex-col gap-2.5">
        {quests.filter((q) => q.period === "weekly").map(questRow)}
      </div>
    </div>
  );
}

// ============================ tournament tab ============================

function TournamentTab({ lang, token, onPlayMatch }: {
  lang: Lang;
  token: string;
  onPlayMatch: (matchId: number) => void;
}) {
  const queryClient = useQueryClient();
  const today = localToday();
  const nf = numFmt(lang);
  const tourneyQ = useQuery({
    queryKey: ["tournament", token, today],
    queryFn: () => api.getTournament({ token, today }),
    refetchInterval: 6000,
  });
  const joinM = useMutation({
    mutationFn: async () => await api.joinTournament({ token, today }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["tournament"] }),
    onError: () => void queryClient.invalidateQueries({ queryKey: ["tournament"] }),
  });
  const data = tourneyQ.data;

  // Being crowned champion settles the +200 champion bonus on the
  // server during these very reads — refresh points, level and rank
  // right away instead of waiting for a page refresh.
  const iAmChampion = data?.myState === "champion";
  useEffect(() => {
    if (!iAmChampion) return;
    void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    void queryClient.invalidateQueries({ queryKey: ["leaderboards"] });
    void queryClient.invalidateQueries({ queryKey: ["me"] });
  }, [iAmChampion, queryClient]);

  return (
    <div>
      <section className="rounded-3xl border-2 p-4 shadow-sm" style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface" style={{ color: "var(--gold)" }}>
            <Trophy className="h-5.5 w-5.5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display font-bold text-ink">{t(lang, "tourneyTitle")}</p>
            <p className="mt-0.5 text-sm leading-relaxed text-dim">{t(lang, "tourneyDesc")}</p>
            {data && (
              <p className="mt-1 text-xs font-bold text-dim">
                {t(lang, "tourneyWeekOf", { d: data.weekStart })} — {data.weekEnd}
              </p>
            )}
          </div>
        </div>
        {data && !data.joined && (
          <button type="button" disabled={joinM.isPending} onClick={() => joinM.mutate()}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3 font-display font-bold text-white disabled:opacity-50">
            {joinM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Trophy className="h-5 w-5" />}
            {t(lang, "tourneyJoin")}
          </button>
        )}
        {data?.myState === "playing" && data.myMatchId === null && (
          <p className="mt-3 rounded-2xl bg-surface px-3.5 py-2.5 text-sm font-bold text-ink">
            ✓ {t(lang, "tourneyJoined")} — {t(lang, "tourneyWaiting")}
          </p>
        )}
        {data?.myState === "playing" && data.myMatchId !== null && (
          <button type="button" onClick={() => onPlayMatch(data.myMatchId!)}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 font-display font-bold text-white" style={{ background: "var(--bad)" }}>
            <Swords className="h-5 w-5" /> {t(lang, "tourneyYourMatch")} {t(lang, "tourneyPlayMatch")}
          </button>
        )}
        {data?.myState === "eliminated" && (
          <p className="mt-3 rounded-2xl bg-surface px-3.5 py-2.5 text-sm font-bold text-dim">{t(lang, "tourneyEliminated")}</p>
        )}
        {data?.myState === "champion" && (
          <p className="mt-3 flex items-center gap-2 rounded-2xl bg-surface px-3.5 py-2.5 text-sm font-bold" style={{ color: "var(--gold)" }}>
            <Crown className="h-5 w-5 shrink-0" /> {t(lang, "tourneyYouAreChampion")}
          </p>
        )}
      </section>

      {data?.champion && data.myState !== "champion" && (
        <div className="mt-3">
          <p className="mb-1.5 text-sm font-bold" style={{ color: "var(--gold)" }}>👑 {t(lang, "tourneyChampion")}</p>
          <PersonRow lang={lang} person={data.champion} />
        </div>
      )}

      <h3 className="mb-2 mt-5 font-display text-lg font-bold">{t(lang, "tourneyEntries")} ({nf.format(data?.entries.length ?? 0)})</h3>
      {!data || data.entries.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {t(lang, "tourneyNoEntries")}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {data.entries.map((e) => (
            <PersonRow key={e.userId} lang={lang} person={e}>
              <span className="flex shrink-0 flex-col items-end gap-0.5">
                {e.champion
                  ? <span className="flex items-center gap-1 text-sm font-black" style={{ color: "var(--gold)" }}><Crown className="h-4 w-4" /> {t(lang, "tourneyChampion")}</span>
                  : e.eliminated
                    ? <span className="text-sm font-bold text-dim">{t(lang, "tourneyOut")}</span>
                    : <span className="text-sm font-bold text-accent">{t(lang, "tourneyWins", { n: nf.format(e.wins) })}</span>}
              </span>
            </PersonRow>
          ))}
        </div>
      )}

      {data && data.matches.length > 0 && (
        <>
          <h3 className="mb-2 mt-5 font-display text-lg font-bold">{t(lang, "tourneyMatches")}</h3>
          <div className="flex flex-col gap-2">
            {data.matches.map((m) => (
              <div key={m.id} className="rounded-2xl border border-line bg-surface p-3.5 shadow-sm">
                <div className="flex items-center justify-between text-xs font-bold text-dim">
                  <span>{t(lang, "tourneyRound", { n: m.round })} · {subjectName(m.subject, lang)} · {gradeName(m.grade, lang)}</span>
                  <span>{m.status === "finished" ? "✓" : "…"}</span>
                </div>
                {[m.a, m.b].map((p) => (
                  <div key={p.userId} className="mt-1.5 flex items-center gap-2">
                    <UserAvatar source={p} size={28} />
                    <span className={`min-w-0 flex-1 truncate font-bold ${m.winnerUserId === p.userId ? "" : "text-ink"}`}
                      style={m.winnerUserId === p.userId ? { color: "var(--gold)" } : undefined}>
                      {p.name} {m.winnerUserId === p.userId && <Crown className="inline h-4 w-4" />}
                    </span>
                    <span className="text-sm text-dim">{nf.format(p.answered)}/10</span>
                    <span className="font-display font-black">{nf.format(p.score)}</span>
                  </div>
                ))}
                {m.isMine && m.status === "active" && (
                  <button type="button" onClick={() => onPlayMatch(m.id)}
                    className="mt-2.5 w-full rounded-xl bg-accent px-3 py-2.5 font-bold text-white">
                    {t(lang, "tourneyPlayMatch")}
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ============================ tournament match play ============================

function TournamentMatchPlay({ lang, token, matchId, onDone }: {
  lang: Lang;
  token: string;
  matchId: number;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const today = localToday();
  const nf = numFmt(lang);
  const [feedback, setFeedback] = useState<{ correct: boolean; correctAnswer: number; points: number } | null>(null);
  const [remaining, setRemaining] = useState(15);
  const questionStart = useRef(Date.now());
  const submittedFor = useRef(-1);

  const matchQ = useQuery({
    queryKey: ["tournamentMatch", token, matchId],
    queryFn: () => api.getTournamentMatch({ token, matchId, today }),
    refetchInterval: 3000,
  });
  const match = matchQ.data?.match ?? null;

  // A finished match has just awarded its points on the server —
  // refresh the points-bearing queries so points, level and rank
  // update everywhere at once, with no page refresh.
  const matchFinished = match?.status === "finished";
  useEffect(() => {
    if (!matchFinished) return;
    void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    void queryClient.invalidateQueries({ queryKey: ["leaderboards"] });
    void queryClient.invalidateQueries({ queryKey: ["me"] });
  }, [matchFinished, queryClient]);

  const myAnswered = match?.me.answered ?? 0;
  const current = match && match.status === "active" && myAnswered < match.questionCount && !feedback
    ? match.questions[myAnswered]
    : null;

  const submitM = useMutation({
    mutationFn: async (args: { qIndex: number; chosen: number; elapsedMs: number }) =>
      await api.submitTournamentAnswer({ token, matchId, today, ...args }),
    onSuccess: (res) => {
      if (res.ok) {
        setFeedback({ correct: res.correct === true, correctAnswer: res.correctAnswer ?? -1, points: res.points });
        void queryClient.invalidateQueries({ queryKey: ["tournamentMatch", token, matchId] });
        void queryClient.invalidateQueries({ queryKey: ["tournament"] });
        window.setTimeout(() => {
          setFeedback(null);
          questionStart.current = Date.now();
          submittedFor.current = -1;
        }, 1400);
      }
    },
  });

  // Per-question 15-second countdown; a timeout answers "no answer".
  useEffect(() => {
    if (!current) return;
    questionStart.current = Date.now();
    setRemaining(15);
    const iv = window.setInterval(() => {
      const left = 15 - (Date.now() - questionStart.current) / 1000;
      setRemaining(Math.max(0, Math.ceil(left)));
      if (left <= 0 && submittedFor.current !== myAnswered && !submitM.isPending) {
        submittedFor.current = myAnswered;
        submitM.mutate({ qIndex: myAnswered, chosen: -1, elapsedMs: 15000 });
      }
    }, 200);
    return () => window.clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.q, myAnswered]);

  if (!match) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-dim">
        <Loader2 className="h-6 w-6 animate-spin" /> …
      </div>
    );
  }

  const answer = (chosen: number) => {
    if (!current || submitM.isPending || feedback) return;
    submittedFor.current = myAnswered;
    submitM.mutate({ qIndex: myAnswered, chosen, elapsedMs: Date.now() - questionStart.current });
  };

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <button type="button" onClick={onDone} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {lang === "ar" ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
        </button>
        <h2 className="font-display text-lg font-bold">{t(lang, "tourneyMatchTitle", { n: match.round })}</h2>
        <span className="ms-auto text-sm font-bold text-dim">{subjectName(match.subject, lang)} · {gradeName(match.grade, lang)}</span>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {[
          { p: match.me, me: true },
          { p: match.opponent, me: false },
        ].map(({ p, me }) => (
          <div key={p.name + String(me)} className="rounded-2xl border border-line bg-surface p-3 text-center shadow-sm">
            <UserAvatar source={p} size={36} className="mx-auto" />
            <p className="mt-1 truncate text-sm font-bold">{p.name}</p>
            <p className="font-display text-xl font-black">{nf.format(p.score)}</p>
            <p className="text-xs text-dim">{nf.format(p.answered)}/{nf.format(match.questionCount)}</p>
          </div>
        ))}
      </div>

      {match.status === "finished" ? (
        <div className="pop-in mt-4 rounded-3xl border border-line bg-surface p-5 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
            <Trophy className="h-7 w-7" />
          </div>
          <p className="mt-2 font-display text-lg font-bold">
            {match.winner === "me" ? t(lang, "tourneyYouWon") : t(lang, "tourneyYouLost")}
          </p>
          <button type="button" onClick={onDone}
            className="mt-3 rounded-xl bg-accent px-5 py-2.5 font-bold text-white">
            {t(lang, "back")}
          </button>
        </div>
      ) : match.me.finished ? (
        <p className="mt-4 flex items-center gap-2 rounded-3xl border border-line bg-surface p-4 text-sm font-bold leading-relaxed text-dim">
          <Timer className="h-5 w-5 shrink-0 text-accent" /> {t(lang, "tourneyWaitingOpponent")}
        </p>
      ) : current ? (
        <div className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-bold text-dim">{nf.format(myAnswered + 1)} / {nf.format(match.questionCount)}</span>
            <span className="flex items-center gap-1 font-display font-black" style={{ color: remaining <= 5 ? "var(--bad)" : "var(--accent)" }}>
              <Timer className="h-4 w-4" /> {nf.format(remaining)}
            </span>
          </div>
          <div className="mb-3 h-2 overflow-hidden rounded-full bg-surface2">
            <div className="h-full rounded-full transition-all duration-200" style={{ width: `${(remaining / 15) * 100}%`, background: remaining <= 5 ? "var(--bad)" : "var(--accent)" }} />
          </div>
          <p className="font-display text-lg font-bold leading-relaxed">{current.q}</p>
          <div className="mt-3 flex flex-col gap-2">
            {current.options.map((opt, i) => {
              const isCorrect = feedback !== null && feedback.correctAnswer === i;
              return (
                <button key={i} type="button" disabled={feedback !== null || submitM.isPending}
                  onClick={() => answer(i)}
                  className="rounded-2xl border border-line bg-surface px-4 py-3 text-start font-bold leading-relaxed transition active:scale-[0.99]"
                  style={isCorrect ? { background: "var(--good-soft)", borderColor: "var(--good)", color: "var(--good)" } : undefined}>
                  {opt}
                </button>
              );
            })}
          </div>
          {feedback && (
            <p className="pop-in mt-3 text-center font-display font-black" style={{ color: feedback.correct ? "var(--good)" : "var(--bad)" }}>
              {feedback.correct ? `+${nf.format(feedback.points)}` : "✗"}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}

// ============================ friends tab ============================

function FriendsTab({ lang, token, user, onOpenDuel, onOpenBoardMatch, onOpenWordRace }: {
  lang: Lang;
  token: string;
  user: MeUser;
  onOpenDuel: (duelId: number) => void;
  onOpenBoardMatch: (matchId: number, game: BoardGameKind) => void;
  onOpenWordRace: (raceId: number) => void;
}) {
  const queryClient = useQueryClient();
  const today = localToday();
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [challengeFor, setChallengeFor] = useState<Person | null>(null);
  const [challengeKind, setChallengeKind] = useState<"duel" | "board" | "wordrace">("duel");
  const [duelSubject, setDuelSubject] = useState<string>("math");
  const [boardGame, setBoardGame] = useState<BoardGameKind>("chess");

  const friendsQ = useQuery({
    queryKey: ["friends", token],
    queryFn: () => api.getFriends({ token }),
  });
  const requestsQ = useQuery({
    queryKey: ["friendRequests", token],
    queryFn: () => api.getFriendRequests({ token }),
    refetchInterval: 8000,
  });
  const challengesQ = useQuery({
    queryKey: ["challenges", token],
    queryFn: () => api.getChallenges({ token }),
    refetchInterval: 8000,
  });

  const errText = (error: string | null): string => {
    switch (error) {
      case "user_not_found": return t(lang, "friendsErrNotFound");
      case "cannot_add_self": return t(lang, "friendsErrSelf");
      case "already_friends": return t(lang, "friendsErrAlready");
      case "already_invited": return t(lang, "friendsErrPending");
      case "social_setup_required": return t(lang, "friendsErrSetup");
      case "invite_failed": return t(lang, "friendsErrInviteFailed");
      case "request_not_found": return t(lang, "friendsErrRequestGone");
      default: return t(lang, "friendsErrGeneric");
    }
  };

  const addM = useMutation({
    mutationFn: async () => await api.addFriend({ token, code: code.trim(), today }),
    onSuccess: (res) => {
      if (res.ok && res.friend) {
        // Adding a friend never awards points (owner's anti-farming
        // rule). The usual outcome is an invitation the other student
        // accepts or declines from their notifications; "friends" only
        // when they had already invited me first.
        setMsg({
          ok: true,
          text: res.outcome === "friends"
            ? t(lang, "friendsAdded", { name: res.friend.name })
            : t(lang, "friendsInviteSent", { name: res.friend.name }),
        });
        setCode("");
        void queryClient.invalidateQueries({ queryKey: ["friends"] });
        void queryClient.invalidateQueries({ queryKey: ["friendRequests"] });
        void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
        void queryClient.invalidateQueries({ queryKey: ["me"] });
      } else {
        setMsg({ ok: false, text: errText(res.error) });
      }
    },
    onError: () => setMsg({ ok: false, text: t(lang, "friendsErrGeneric") }),
  });

  const respondReqM = useMutation({
    mutationFn: async (args: { requestId: number; accept: boolean }) =>
      await api.respondFriendRequest({ token, requestId: args.requestId, accept: args.accept }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["friendRequests"] });
      void queryClient.invalidateQueries({ queryKey: ["friends"] });
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const cancelReqM = useMutation({
    mutationFn: async (requestId: number) => await api.cancelFriendRequest({ token, requestId }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["friendRequests"] }),
  });

  const removeM = useMutation({
    mutationFn: async (friendId: number) => await api.removeFriend({ token, friendId }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["friends"] }),
  });

  const challengeM = useMutation({
    mutationFn: async () => {
      if (!challengeFor) throw new Error("no_target");
      return await api.sendChallenge({
        token,
        friendId: challengeFor.userId,
        kind: challengeKind,
        bankId: challengeKind === "duel" ? `${user.grade ?? "prim1"}-${duelSubject}` : undefined,
        game: challengeKind === "board" ? boardGame : undefined,
      });
    },
    onSuccess: (res) => {
      if (res.ok && challengeFor) {
        setMsg({ ok: true, text: t(lang, "friendChallengeSent", { name: challengeFor.name }) });
        setChallengeFor(null);
        void queryClient.invalidateQueries({ queryKey: ["challenges"] });
        if (res.duelId !== null) onOpenDuel(res.duelId);
        else if (res.raceId !== null) onOpenWordRace(res.raceId);
        else if (res.matchId !== null && res.challengeId !== null) {
          // The challenger waits inside the match room for the friend.
          onOpenBoardMatch(res.matchId, boardGame);
        }
      } else {
        setMsg({ ok: false, text: t(lang, "friendsErrGeneric") });
      }
    },
    onError: () => setMsg({ ok: false, text: t(lang, "friendsErrGeneric") }),
  });

  const respondM = useMutation({
    mutationFn: async (args: { challengeId: number; accept: boolean }) =>
      await api.respondChallenge({ token, challengeId: args.challengeId, accept: args.accept }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["challenges"] });
      if (res.ok && res.duelId !== null) onOpenDuel(res.duelId);
      else if (res.ok && res.raceId !== null) onOpenWordRace(res.raceId);
      else if (res.ok && res.matchId !== null && res.game !== null) onOpenBoardMatch(res.matchId, res.game);
    },
  });

  const myCode = friendsQ.data?.myCode ?? user.linkCode;
  const friends = friendsQ.data?.friends ?? [];
  const reqIncoming = requestsQ.data?.incoming ?? [];
  const reqOutgoing = requestsQ.data?.outgoing ?? [];
  const incoming = challengesQ.data?.incoming ?? [];
  const outgoing = challengesQ.data?.outgoing ?? [];
  const myGrade = user.grade ?? "prim1";
  const subjects = GRADE_SUBJECTS[myGrade] ?? GRADE_SUBJECTS.prim1!;

  return (
    <div>
      {msg && (
        <p className="pop-in mb-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold" role="status"
          style={msg.ok ? { background: "var(--good-soft)", color: "var(--good)" } : { background: "var(--bad-soft)", color: "var(--bad)" }}>
          {msg.text}
        </p>
      )}

      <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="font-display font-bold">{t(lang, "friendsMyCode")}</p>
        <div className="mt-2 flex items-center gap-2">
          <span className="flex-1 rounded-xl bg-surface2 px-3 py-2.5 text-center font-display text-xl font-black tracking-[0.2em]" dir="ltr">
            {myCode}
          </span>
          <button type="button" aria-label={t(lang, "friendsMyCode")}
            onClick={() => {
              void navigator.clipboard?.writeText(myCode).catch(() => undefined);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            }}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-white">
            {copied ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
          </button>
        </div>
        <p className="mt-1.5 text-sm text-dim">{t(lang, "friendsMyCodeHint")}</p>
        <div className="mt-3 flex gap-2">
          <input {...FIELDS.addFriend.code} value={code} onChange={(e) => setCode(e.target.value)}
            placeholder={t(lang, "friendsAddPlaceholder")} dir="ltr"
            className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 py-2.5 text-center font-bold uppercase tracking-widest text-ink placeholder:normal-case placeholder:tracking-normal" />
          <button type="button" disabled={code.trim().length < 4 || addM.isPending}
            onClick={() => addM.mutate()}
            className="flex shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2.5 font-bold text-white disabled:opacity-40">
            {addM.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
            {t(lang, "friendsAdd")}
          </button>
        </div>
      </section>

      {reqIncoming.length > 0 && (
        <>
          <h3 className="mb-2 mt-5 font-display text-lg font-bold">{t(lang, "friendReqIncoming")}</h3>
          <div className="flex flex-col gap-2">
            {reqIncoming.map((r) => (
              <div key={r.requestId} className="rounded-2xl border-2 p-3.5 shadow-sm" style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
                <p className="font-bold text-ink">{t(lang, "friendReqFrom", { name: r.person.name })}</p>
                <div className="mt-2.5 flex gap-2">
                  <button type="button" disabled={respondReqM.isPending}
                    onClick={() => respondReqM.mutate({ requestId: r.requestId, accept: true })}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent px-3 py-2.5 font-bold text-white disabled:opacity-50">
                    <UserPlus className="h-4 w-4" /> {t(lang, "friendAccept")}
                  </button>
                  <button type="button" disabled={respondReqM.isPending}
                    onClick={() => respondReqM.mutate({ requestId: r.requestId, accept: false })}
                    className="rounded-xl border border-line bg-surface px-3.5 py-2.5 font-bold text-ink disabled:opacity-50">
                    {t(lang, "friendDecline")}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {reqOutgoing.length > 0 && (
        <>
          <h3 className="mb-2 mt-5 font-display text-lg font-bold">{t(lang, "friendReqOutgoing")}</h3>
          <div className="flex flex-col gap-2">
            {reqOutgoing.map((r) => (
              <div key={r.requestId} className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-3.5 shadow-sm">
                <p className="min-w-0 flex-1 font-bold text-ink">{t(lang, "friendReqTo", { name: r.person.name })}</p>
                <button type="button" disabled={cancelReqM.isPending}
                  onClick={() => cancelReqM.mutate(r.requestId)}
                  className="shrink-0 rounded-xl border border-line bg-surface px-3 py-2 text-sm font-bold text-dim disabled:opacity-50">
                  {t(lang, "friendCancelInvite")}
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {incoming.length > 0 && (
        <>
          <h3 className="mb-2 mt-5 font-display text-lg font-bold">{t(lang, "challengesIncoming")}</h3>
          <div className="flex flex-col gap-2">
            {incoming.map((c) => (
              <div key={c.id} className="rounded-2xl border-2 p-3.5 shadow-sm" style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
                <p className="font-bold text-ink">{t(lang, "challengeFrom", { name: c.from.name })}</p>
                <p className="mt-0.5 text-sm text-dim">
                  {c.kind === "duel"
                    ? t(lang, "challengeDuelIn", { subject: subjectName(c.subject ?? "math", lang), grade: gradeName(c.grade ?? "", lang) })
                    : c.kind === "wordrace"
                      ? t(lang, "challengeWordRaceIn")
                      : t(lang, "challengeBoardIn", { game: c.game ? t(lang, ARCADE_META[c.game].nameKey) : "" })}
                </p>
                <div className="mt-2.5 flex gap-2">
                  <button type="button" disabled={respondM.isPending}
                    onClick={() => respondM.mutate({ challengeId: c.id, accept: true })}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent px-3 py-2.5 font-bold text-white disabled:opacity-50">
                    <Swords className="h-4 w-4" /> {t(lang, "challengeAccept")}
                  </button>
                  <button type="button" disabled={respondM.isPending}
                    onClick={() => respondM.mutate({ challengeId: c.id, accept: false })}
                    className="rounded-xl border border-line bg-surface px-3.5 py-2.5 font-bold text-ink disabled:opacity-50">
                    {t(lang, "challengeDecline")}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {outgoing.length > 0 && (
        <>
          <h3 className="mb-2 mt-5 font-display text-lg font-bold">{t(lang, "challengesOutgoing")}</h3>
          <div className="flex flex-col gap-2">
            {outgoing.map((c) => (
              <div key={c.id} className="rounded-2xl border border-line bg-surface p-3.5 shadow-sm">
                <p className="font-bold text-ink">{t(lang, "challengeTo", { name: c.to.name })}</p>
                <p className="mt-0.5 text-sm text-dim">
                  {c.kind === "duel"
                    ? t(lang, "challengeDuelIn", { subject: subjectName(c.subject ?? "math", lang), grade: gradeName(c.grade ?? "", lang) })
                    : c.kind === "wordrace"
                      ? t(lang, "challengeWordRaceIn")
                      : t(lang, "challengeBoardIn", { game: c.game ? t(lang, ARCADE_META[c.game].nameKey) : "" })}
                </p>
              </div>
            ))}
          </div>
        </>
      )}

      <h3 className="mb-2 mt-5 flex items-center gap-2 font-display text-lg font-bold">
        <Users className="h-5 w-5 text-accent" /> {t(lang, "friendsTitle")} ({friends.length})
      </h3>
      {friends.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {t(lang, "friendsNone")}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {friends.map((f) => (
            <PersonRow key={f.userId} lang={lang} person={f}>
              <span className="flex shrink-0 items-center gap-1.5">
                <button type="button" onClick={() => { setChallengeFor(f); setChallengeKind("duel"); }}
                  className="flex items-center gap-1 rounded-xl bg-accent px-3 py-2 text-sm font-bold text-white">
                  <Swords className="h-4 w-4" /> {t(lang, "friendChallenge")}
                </button>
                <button type="button" aria-label={t(lang, "friendRemove")}
                  onClick={() => removeM.mutate(f.userId)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface text-dim">
                  <X className="h-4 w-4" />
                </button>
              </span>
            </PersonRow>
          ))}
        </div>
      )}

      {challengeFor && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center" role="dialog" aria-modal="true">
          <div className="pop-in w-full max-w-md rounded-3xl bg-surface p-4 shadow-xl">
            <div className="flex items-center gap-2">
              <h3 className="flex-1 font-display text-lg font-bold">
                {t(lang, "friendChallenge")} — {challengeFor.name}
              </h3>
              <button type="button" onClick={() => setChallengeFor(null)} aria-label={t(lang, "back")}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-ink">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {(["duel", "board", "wordrace"] as const).map((kind) => (
                <button key={kind} type="button" onClick={() => setChallengeKind(kind)} aria-pressed={challengeKind === kind}
                  className={`rounded-2xl px-3 py-3 font-bold ${challengeKind === kind ? "bg-accent text-white" : "border border-line bg-surface text-ink"}`}>
                  {t(lang, kind === "duel" ? "friendChallengeDuel" : kind === "board" ? "friendChallengeBoard" : "friendChallengeWordRace")}
                </button>
              ))}
            </div>
            {challengeKind === "wordrace" ? (
              <p className="mt-3 rounded-2xl bg-accentsoft px-3.5 py-2.5 text-sm leading-relaxed text-ink">
                {t(lang, "wordRaceDesc")} {t(lang, "friendMatchNoPoints")}
              </p>
            ) : challengeKind === "duel" ? (
              <div className="mt-3">
                <p className="mb-1.5 text-sm font-bold text-dim">{gradeName(myGrade, lang)}</p>
                <div className="flex flex-wrap gap-1.5">
                  {subjects.map((s) => (
                    <button key={s} type="button" onClick={() => setDuelSubject(s)} aria-pressed={duelSubject === s}
                      className={`rounded-full px-3 py-1.5 text-sm font-bold ${duelSubject === s ? "bg-accent text-white" : "border border-line bg-surface text-ink"}`}>
                      {subjectName(s, lang)}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {ARCADE_ORDER.map((g) => (
                  <button key={g} type="button" onClick={() => setBoardGame(g)} aria-pressed={boardGame === g}
                    className={`rounded-full px-3 py-1.5 text-sm font-bold ${boardGame === g ? "bg-accent text-white" : "border border-line bg-surface text-ink"}`}>
                    {t(lang, ARCADE_META[g].nameKey)}
                  </button>
                ))}
              </div>
            )}
            <button type="button" disabled={challengeM.isPending} onClick={() => challengeM.mutate()}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3 font-display font-bold text-white disabled:opacity-50">
              {challengeM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Swords className="h-5 w-5" />}
              {t(lang, "friendChallenge")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================ teams tab ============================

function TeamsTab({ lang, token }: { lang: Lang; token: string }) {
  const queryClient = useQueryClient();
  const today = localToday();
  const nf = numFmt(lang);
  const [teamName, setTeamName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const teamsQ = useQuery({
    queryKey: ["teams", token, today],
    queryFn: () => api.getTeams({ token, today }),
  });
  const data = teamsQ.data;

  const createM = useMutation({
    mutationFn: async () => await api.createTeam({ token, name: teamName.trim() }),
    onSuccess: (res) => {
      if (res.ok) {
        setTeamName("");
        void queryClient.invalidateQueries({ queryKey: ["teams"] });
      } else {
        setMsg({ ok: false, text: res.error === "already_in_team" ? t(lang, "teamsErrAlready") : t(lang, "friendsErrGeneric") });
      }
    },
    onError: () => setMsg({ ok: false, text: t(lang, "friendsErrGeneric") }),
  });
  const joinM = useMutation({
    mutationFn: async () => await api.joinTeam({ token, code: joinCode.trim() }),
    onSuccess: (res) => {
      if (res.ok) {
        setJoinCode("");
        void queryClient.invalidateQueries({ queryKey: ["teams"] });
      } else {
        setMsg({ ok: false, text: res.error === "team_not_found" ? t(lang, "teamsErrNotFound") : res.error === "already_in_team" ? t(lang, "teamsErrAlready") : t(lang, "friendsErrGeneric") });
      }
    },
    onError: () => setMsg({ ok: false, text: t(lang, "friendsErrGeneric") }),
  });
  const leaveM = useMutation({
    mutationFn: async () => await api.leaveTeam({ token }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["teams"] }),
  });

  return (
    <div>
      <p className="text-sm leading-relaxed text-dim">{t(lang, "teamsDesc")}</p>
      {msg && (
        <p className="pop-in mt-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold" role="status"
          style={msg.ok ? { background: "var(--good-soft)", color: "var(--good)" } : { background: "var(--bad-soft)", color: "var(--bad)" }}>
          {msg.text}
        </p>
      )}

      {data?.myTeam ? (
        <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <h3 className="flex-1 font-display text-lg font-bold">{data.myTeam.name}</h3>
            <span className="rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">
              {t(lang, "teamsRankLine", { n: nf.format(data.myTeam.rank) })}
            </span>
          </div>
          <p className="mt-1 text-sm text-dim">
            {t(lang, "teamsWeeklyPoints", { n: nf.format(data.myTeam.weeklyPoints) })} · {t(lang, "teamsCodeIs", { code: data.myTeam.code })}
          </p>
          <div className="mt-3 flex flex-col gap-2">
            {data.myTeam.members.map((m) => (
              <PersonRow key={m.userId} lang={lang} person={m}>
                <span className="flex shrink-0 flex-col items-end">
                  <span className="font-display font-black">{nf.format(m.weeklyPoints)}</span>
                  {m.isOwner && <span className="text-[11px] font-bold" style={{ color: "var(--gold)" }}>{t(lang, "teamsOwner")}</span>}
                </span>
              </PersonRow>
            ))}
          </div>
          <button type="button" disabled={leaveM.isPending} onClick={() => leaveM.mutate()}
            className="mt-3 rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-bold text-ink disabled:opacity-50">
            {t(lang, "teamsLeave")}
          </button>
        </section>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h3 className="font-display font-bold">{t(lang, "teamsCreate")}</h3>
            <input {...FIELDS.createTeam.name} value={teamName} onChange={(e) => setTeamName(e.target.value)}
              placeholder={t(lang, "teamsNamePlaceholder")}
              className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2.5 font-bold text-ink" />
            <button type="button" disabled={teamName.trim().length < 2 || createM.isPending}
              onClick={() => createM.mutate()}
              className="mt-2 w-full rounded-xl bg-accent px-3 py-2.5 font-bold text-white disabled:opacity-40">
              {t(lang, "teamsCreateBtn")}
            </button>
          </section>
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h3 className="font-display font-bold">{t(lang, "teamsJoinByCode")}</h3>
            <input {...FIELDS.joinTeam.code} value={joinCode} onChange={(e) => setJoinCode(e.target.value)}
              placeholder={t(lang, "teamsCodePlaceholder")} dir="ltr"
              className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-center font-bold uppercase tracking-widest text-ink placeholder:normal-case placeholder:tracking-normal" />
            <button type="button" disabled={joinCode.trim().length < 4 || joinM.isPending}
              onClick={() => joinM.mutate()}
              className="mt-2 w-full rounded-xl bg-accent px-3 py-2.5 font-bold text-white disabled:opacity-40">
              {t(lang, "teamsJoinBtn")}
            </button>
          </section>
        </div>
      )}

      <h3 className="mb-2 mt-5 flex items-center gap-2 font-display text-lg font-bold">
        <Trophy className="h-5 w-5 text-accent" /> {t(lang, "teamsLeaderboard")}
      </h3>
      {!data || data.leaderboard.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {t(lang, "teamsNoTeams")}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {data.leaderboard.map((row, i) => (
            <div key={row.teamId} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-sm"
              style={row.isMine ? { borderColor: "var(--accent)" } : undefined}>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display font-black text-white"
                style={{ background: i === 0 ? "var(--gold)" : "var(--accent)" }}>
                {nf.format(i + 1)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-ink">{row.name}</p>
                <p className="text-xs text-dim">{t(lang, "teamsMembersCount", { n: nf.format(row.memberCount) })}</p>
              </div>
              <span className="font-display text-lg font-black">{nf.format(row.weeklyPoints)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================ screen ============================

type SocialTab = "friends" | "teams";

export function SocialScreen({ lang, theme, onToggleTheme, token, user, onClose, onOpenDuel, onOpenBoardMatch, onOpenWordRace }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: MeUser | null;
  onClose: () => void;
  onOpenDuel: (duelId: number) => void;
  onOpenBoardMatch: (matchId: number, game: BoardGameKind) => void;
  onOpenWordRace: (raceId: number) => void;
}) {
  const [tab, setTab] = useState<SocialTab>("friends");
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const tabs: { id: SocialTab; key: DictKey; icon: typeof Users }[] = [
    { id: "friends", key: "socialTabFriends", icon: Users },
    { id: "teams", key: "socialTabTeams", icon: Users },
  ];

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose}
          aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Users className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{t(lang, "socialTitle")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {!token || !user ? (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {t(lang, "socialNeedAccount")}
        </p>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-1.5" role="tablist" aria-label={t(lang, "socialTitle")}>
            {tabs.map((tb) => (
              <button key={tb.id} type="button" role="tab" aria-selected={tab === tb.id}
                onClick={() => setTab(tb.id)}
                className={`flex flex-col items-center gap-1 rounded-2xl px-1 py-2.5 text-xs font-bold ${tab === tb.id ? "bg-accent text-white" : "border border-line bg-surface text-ink"}`}>
                <tb.icon className="h-4.5 w-4.5" />
                {t(lang, tb.key)}
              </button>
            ))}
          </div>
          {tab === "friends" && (
            <FriendsTab lang={lang} token={token} user={user}
              onOpenDuel={onOpenDuel} onOpenBoardMatch={onOpenBoardMatch} onOpenWordRace={onOpenWordRace} />
          )}
          {tab === "teams" && <TeamsTab lang={lang} token={token} />}
        </>
      )}
    </main>
  );
}

// ============================ tournament page ============================

// The standalone tournament page (صفحة البطولة): the weekly knockout
// — entries, bracket matches and in-page match play. It is opened
// from the trophy icon beside the gift icon in the app header — the
// tournament is no longer a tab inside the social hub (owner's
// request, 2026-12-02).
export function TournamentScreen({ lang, theme, onToggleTheme, token, user, onClose, initialPage = "tournament" }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: MeUser | null;
  onClose: () => void;
  initialPage?: "tournament" | "season" | "contest" | "teambattles";
}) {
  const [playingMatchId, setPlayingMatchId] = useState<number | null>(null);
  // The trophy icon opens one competitions page (owner's calls,
  // 2026-12-02): the weekly knockout tournament, the seasonal
  // challenges, the live knowledge contest and the team-vs-team
  // battles all live here as tabs.
  const [page, setPage] = useState<"tournament" | "season" | "contest" | "teambattles">(initialPage);
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const titleKey: DictKey = page === "season" ? "seasonTab"
    : page === "contest" ? "contestTab"
    : page === "teambattles" ? "teamBattleTab"
    : "socialTabTournament";

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button"
          onClick={() => (playingMatchId !== null ? setPlayingMatchId(null) : onClose())}
          aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Trophy className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
          <span className="truncate">{t(lang, titleKey)}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {playingMatchId === null && token && user && (
        <div className="mb-4 grid grid-cols-2 gap-1.5" role="tablist" aria-label={t(lang, "socialTabTournament")}>
          {([
            { id: "tournament" as const, key: "tourneyTabLabel" as DictKey, icon: Trophy },
            { id: "contest" as const, key: "contestTab" as DictKey, icon: Radio },
            { id: "teambattles" as const, key: "teamBattleTab" as DictKey, icon: Swords },
            { id: "season" as const, key: "seasonTab" as DictKey, icon: CalendarRange },
          ]).map((tb) => (
            <button key={tb.id} type="button" role="tab" aria-selected={page === tb.id}
              onClick={() => setPage(tb.id)}
              className={`flex flex-col items-center gap-1 rounded-2xl px-1 py-2.5 text-xs font-bold ${page === tb.id ? "bg-accent text-white" : "border border-line bg-surface text-ink"}`}>
              <tb.icon className="h-4.5 w-4.5" />
              {t(lang, tb.key)}
            </button>
          ))}
        </div>
      )}

      {playingMatchId !== null && token ? (
        <TournamentMatchPlay lang={lang} token={token} matchId={playingMatchId}
          onDone={() => setPlayingMatchId(null)} />
      ) : !token || !user ? (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {t(lang, "tourneyNeedAccount")}
        </p>
      ) : page === "season" ? (
        <SeasonSection lang={lang} token={token} />
      ) : page === "contest" ? (
        <ContestTab lang={lang} token={token} user={user} />
      ) : page === "teambattles" ? (
        <TeamBattlesTab lang={lang} token={token} userGrade={user.grade} />
      ) : (
        <TournamentTab lang={lang} token={token} onPlayMatch={(id) => setPlayingMatchId(id)} />
      )}
    </main>
  );
}

// ============================ quests page ============================

// The standalone quests page (صفحة المهام): the daily reward box plus
// the daily/weekly quests. It is opened from the gift icon under the
// account button in the app header — the quests are no longer a tab
// inside the social hub (owner's request, 2026-12-02).
export function QuestsScreen({ lang, theme, onToggleTheme, token, user, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: MeUser | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose}
          aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Gift className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
          <span className="truncate">{t(lang, "questsTitle")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <p className="mb-4 text-sm leading-relaxed text-dim">{t(lang, "questsDesc")}</p>

      {!token || !user ? (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {t(lang, "questsNeedAccount")}
        </p>
      ) : (
        <QuestsTab lang={lang} token={token} />
      )}
    </main>
  );
}
