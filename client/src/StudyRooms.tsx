// غرف مذاكرة جماعية — group study rooms.
//
// A student creates a room on a subject (optionally one lesson) and
// gets a 6-character code; friends join with the code and gather in
// the lobby. The host starts the session and everyone answers the
// same 10 questions at their own pace — after each answer the
// question's own explanation appears so the group studies the
// material together. There are no sockets in this runtime, so the
// clients stay in sync by polling `getStudyRoom` every 2 seconds:
// every member's live progress (answered / correct / score) is on
// screen the whole time. When everyone finishes, each member earns
// game points equal to their correct count.

import { useEffect, useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
BookOpen, Check, ChevronLeft, ChevronRight, Copy, Crown, History, Hourglass,
Loader2, LogIn, Moon, Play, Plus, Sun, Trophy, Users, X,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { SubjectPicker } from "./SubjectPicker";
import { UserAvatar } from "./UserAvatar";
import { gradeName, subjectName, t, type Lang } from "./i18n";

const FIELDS = actionFields<typeof Actions>();

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type RoomState = NonNullable<ApiResponse<typeof api, "getStudyRoom">["room"]>;
type RoomMember = RoomState["members"][number];

function roomErrText(lang: Lang, error: string | null): string {
  switch (error) {
    case "room_not_found": return t(lang, "srErrNotFound");
    case "room_full": return t(lang, "srErrFull");
    case "room_started": return t(lang, "srErrStarted");
    default: return t(lang, "srErrGeneric");
  }
}

type View = { kind: "home" } | { kind: "create" } | { kind: "room"; roomId: number };

export function StudyRoomsScreen({ lang, theme, onToggleTheme, token, user, onClose }: {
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
  const [joinCode, setJoinCode] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);

  const listQ = useQuery({
    queryKey: ["studyRooms", token],
    queryFn: () => api.listStudyRooms({ token: token ?? "" }),
    enabled: Boolean(token && user) && view.kind === "home",
  });

  const joinM = useMutation({
    mutationFn: async (code: string) => await api.joinStudyRoom({ token: token ?? "", code }),
    onSuccess: (res) => {
      if (res.ok && res.roomId !== null) {
        setJoinError(null);
        setView({ kind: "room", roomId: res.roomId });
      } else {
        setJoinError(roomErrText(lang, res.error));
      }
    },
    onError: () => setJoinError(t(lang, "srErrGeneric")),
  });

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button"
          onClick={view.kind === "create" ? () => setView({ kind: "home" }) : view.kind === "room" ? () => { void queryClient.invalidateQueries({ queryKey: ["studyRooms"] }); setView({ kind: "home" }); } : onClose}
          aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Users className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{t(lang, "srTitle")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {!token || !user ? (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {t(lang, "srNeedAccount")}
        </p>
      ) : view.kind === "room" ? (
        <RoomView lang={lang} token={token} roomId={view.roomId}
          onExit={() => { void queryClient.invalidateQueries({ queryKey: ["studyRooms"] }); setView({ kind: "home" }); }}
          onNewRoom={() => setView({ kind: "create" })} />
      ) : view.kind === "create" ? (
        <CreateRoom lang={lang} token={token} user={user}
          onCreated={(roomId) => setView({ kind: "room", roomId })} />
      ) : (
        <div>
          {listQ.data?.openRoomId != null && (
            <button type="button" onClick={() => setView({ kind: "room", roomId: listQ.data!.openRoomId! })}
              className="mb-4 flex w-full items-center gap-3 rounded-3xl border-2 border-accent bg-accentsoft p-4 text-start shadow-sm transition active:scale-[0.99]">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface text-accent">
                <Users className="h-5.5 w-5.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display font-bold text-ink">{t(lang, "srOpenTitle")}</span>
                <span className="block text-sm font-bold text-accent">{t(lang, "srResume")}</span>
              </span>
            </button>
          )}

          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-ink">{t(lang, "srDesc")}</p>
            <button type="button" onClick={() => setView({ kind: "create" })}
              className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
              <Plus className="h-5 w-5" /> {t(lang, "srCreate")}
            </button>
          </div>

          <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold">
              <LogIn className="h-5 w-5 text-accent" /> {t(lang, "srJoin")}
            </h2>
            <label htmlFor="sr-code" className="mb-1.5 mt-3 block text-sm font-bold text-dim">
              {t(lang, "srEnterCode")}
            </label>
            <input
              {...FIELDS.joinStudyRoom.code}
              id="sr-code"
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
              {joinM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Users className="h-5 w-5" />}
              {t(lang, "srJoinBtn")}
            </button>
          </div>

          <section className="mt-5" aria-label={t(lang, "srHistoryTitle")}>
            <h2 className="mb-2.5 flex items-center gap-2 font-display text-base font-bold">
              <History className="h-5 w-5 text-accent" /> {t(lang, "srHistoryTitle")}
            </h2>
            {listQ.isPending && <p className="py-3 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
            {listQ.data && listQ.data.rooms.length === 0 && (
              <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
                {t(lang, "srHistoryEmpty")}
              </p>
            )}
            <div className="flex flex-col gap-2">
              {(listQ.data?.rooms ?? []).map((r) => (
                <button key={r.id} type="button"
                  onClick={() => setView({ kind: "room", roomId: r.id })}
                  className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-start shadow-sm transition active:scale-[0.99]">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accentsoft text-accent">
                    <BookOpen className="h-4.5 w-4.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-ink">
                      {subjectName(r.subject, lang)} · {gradeName(r.grade, lang)}
                    </span>
                    <span className="block truncate text-xs text-dim">
                      {r.topic ?? t(lang, "scopeComprehensive")} · {t(lang, "srMembersCount", { n: r.memberCount, max: 8 })} · {r.createdAt.slice(0, 10)}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold"
                    style={r.status === "finished"
                      ? { background: "var(--good-soft)", color: "var(--good)" }
                      : r.status === "cancelled"
                        ? { background: "var(--surface-2)", color: "var(--dim)" }
                        : { background: "var(--gold-soft)", color: "var(--gold)" }}>
                    {r.status === "finished" ? `${r.myCorrect}/${r.myAnswered}` : r.status === "cancelled" ? "✕" : "…"}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

// ================= create =================

function CreateRoom({ lang, token, user, onCreated }: {
  lang: Lang;
  token: string;
  user: MeUser;
  onCreated: (roomId: number) => void;
}) {
  const [grade, setGrade] = useState(user.grade ?? "prim1");
  const [subject, setSubject] = useState<string>("arabic");
  const bankId = `${grade}-${subject}`;
  const [topic, setTopic] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const topicsQ = useQuery({
    queryKey: ["bankTopics", bankId],
    queryFn: () => api.getBankTopics({ bankId }),
  });

  const createM = useMutation({
    mutationFn: async () => await api.createStudyRoom({ token, bankId, topic: topic ?? undefined }),
    onSuccess: (res) => {
      if (res.ok && res.roomId !== null) onCreated(res.roomId);
      else setError(t(lang, "srErrGeneric"));
    },
    onError: () => setError(t(lang, "srErrGeneric")),
  });

  return (
    <div>
      <p className="mb-4 font-display text-base font-bold">{t(lang, "srPickSubject")}</p>
      <SubjectPicker lang={lang} grade={grade} subject={subject}
        onChange={(g, s) => { setGrade(g); setSubject(s); setTopic(null); }} />

      <p className="mb-2 mt-5 text-sm font-bold text-dim">{t(lang, "srScope")}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setTopic(null)} aria-pressed={topic === null}
          className="min-h-11 rounded-full border-2 px-4 text-sm font-bold"
          style={topic === null
            ? { borderColor: "var(--accent)", background: "var(--accent)", color: "#fff" }
            : { borderColor: "var(--border)", color: "var(--ink)" }}>
          {t(lang, "srScopeAll")}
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

      {error && (
        <p className="mt-3 rounded-xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">{error}</p>
      )}
      <button type="button" disabled={createM.isPending} onClick={() => createM.mutate()}
        className="mt-5 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3.5 font-display font-bold text-white shadow-sm disabled:opacity-50">
        {createM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Users className="h-5 w-5" />}
        {t(lang, "srCreateBtn")}
      </button>
    </div>
  );
}

// ================= room (lobby + play + result, polled) =================

function MemberProgressRow({ member, total, lang }: { member: RoomMember; total: number; lang: Lang }) {
  const pct = total > 0 ? Math.round((member.answered / total) * 100) : 0;
  return (
    <div className="flex items-center gap-2.5 rounded-2xl border px-3 py-2"
      style={member.isMe
        ? { background: "var(--accent-soft)", borderColor: "var(--accent)" }
        : { background: "var(--surface)", borderColor: "var(--border)" }}>
      <UserAvatar source={{ name: member.name, avatarPreset: member.avatarPreset, avatarUrl: null }} size={34} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate text-sm font-bold text-ink">
          <span className="truncate">{member.name}</span>
          {member.isHost && (
            <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-goldsoft px-1.5 py-0.5 text-[10px] font-black" style={{ color: "var(--gold)" }}>
              <Crown className="h-3 w-3" /> {t(lang, "srHostBadge")}
            </span>
          )}
          {member.isMe && <span className="shrink-0 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-black text-white">{t(lang, "srYouBadge")}</span>}
          {member.finished && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
        </p>
        <div className="mt-1 flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface2">
            <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>
          <span className="shrink-0 text-[11px] font-bold text-dim">
            {t(lang, "srAnsweredOf", { a: member.answered, b: total })} · ✓ {member.correct}
          </span>
        </div>
      </div>
      <span className="shrink-0 font-display text-base font-black text-ink">{member.score}</span>
    </div>
  );
}

function RoomView({ lang, token, roomId, onExit, onNewRoom }: {
  lang: Lang;
  token: string;
  roomId: number;
  onExit: () => void;
  onNewRoom: () => void;
}) {
  const queryClient = useQueryClient();
  const q = useQuery({
    queryKey: ["studyRoom", roomId],
    queryFn: () => api.getStudyRoom({ token, roomId }),
    refetchInterval: (query) => {
      const s = query.state.data?.room?.status;
      return s === "finished" || s === "cancelled" ? false : 2000;
    },
  });
  const room = q.data?.room ?? null;

  const finishedNow = room?.status === "finished";
  useEffect(() => {
    if (!finishedNow) return;
    void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    void queryClient.invalidateQueries({ queryKey: ["leaderboards"] });
    void queryClient.invalidateQueries({ queryKey: ["me"] });
    void queryClient.invalidateQueries({ queryKey: ["studyRooms"] });
  }, [finishedNow, queryClient]);

  const startM = useMutation({
    mutationFn: async () => await api.startStudyRoom({ token, roomId }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["studyRoom", roomId] }); },
  });
  const leaveM = useMutation({
    mutationFn: async () => await api.leaveStudyRoom({ token, roomId }),
    onSuccess: () => onExit(),
    onError: () => onExit(),
  });
  const [confirmLeave, setConfirmLeave] = useState(false);

  if (q.isPending || !room) {
    if (q.error || (q.data && !q.data.ok)) {
      return (
        <div className="py-8 text-center">
          <p className="mb-3" style={{ color: "var(--bad)" }}>{roomErrText(lang, q.data?.error ?? null)}</p>
          <button type="button" onClick={onExit} className="rounded-xl bg-accent px-4 py-2.5 font-bold text-white">{t(lang, "back")}</button>
        </div>
      );
    }
    return <p className="py-10 text-center text-dim">{t(lang, "loadingQuestions")}</p>;
  }

  if (room.status === "cancelled") {
    return (
      <div className="py-6 text-center">
        <p className="text-dim">{t(lang, "srCancelled")}</p>
        <button type="button" onClick={onExit} className="mt-4 rounded-xl bg-accent px-4 py-2.5 font-bold text-white">
          {t(lang, "srBackToFeatures")}
        </button>
      </div>
    );
  }

  const leaveRow = (
    <div className="mt-5">
      {confirmLeave ? (
        <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-3">
          <p className="min-w-0 flex-1 text-sm font-bold">{t(lang, "srLeaveConfirm")}</p>
          <button type="button" onClick={() => leaveM.mutate()}
            className="shrink-0 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white" style={{ background: "var(--bad)" }}>
            {room.isHost && room.status === "waiting" ? t(lang, "srCancelRoom") : t(lang, "srLeave")}
          </button>
          <button type="button" onClick={() => setConfirmLeave(false)}
            className="shrink-0 rounded-xl border border-line px-3.5 py-2.5 text-sm font-bold">
            {t(lang, "cancel")}
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirmLeave(true)}
          className="mx-auto flex min-h-10 items-center gap-1.5 px-3 text-sm font-bold text-dim">
          <X className="h-4 w-4" /> {room.isHost && room.status === "waiting" ? t(lang, "srCancelRoom") : t(lang, "srLeave")}
        </button>
      )}
    </div>
  );

  if (room.status === "waiting") {
    return (
      <div>
        <div className="pop-in flex flex-col items-center pt-1 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accentsoft text-accent">
            <Hourglass className="h-7 w-7 animate-pulse" />
          </span>
          <h2 className="mt-3 font-display text-lg font-bold">{t(lang, "srWaitingTitle")}</h2>
          <p className="mt-1 text-sm text-dim">
            {subjectName(room.subject, lang)} · {gradeName(room.grade, lang)} · {room.topic ?? t(lang, "scopeComprehensive")}
          </p>
          <p className="mt-5 text-sm font-bold text-dim">{t(lang, "srYourCode")}</p>
          <CodeBox code={room.code} lang={lang} />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-dim">{t(lang, "srShareCode")}</p>
        </div>

        <h3 className="mb-2 mt-6 flex items-center gap-2 font-display text-base font-bold">
          <Users className="h-5 w-5 text-accent" /> {t(lang, "srMembers")}
          <span className="ms-auto text-sm font-bold text-dim">{t(lang, "srMembersCount", { n: room.memberCount, max: room.maxMembers })}</span>
        </h3>
        <div className="flex flex-col gap-2">
          {room.members.map((m) => (
            <div key={m.userId} className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface px-3 py-2.5">
              <UserAvatar source={{ name: m.name, avatarPreset: m.avatarPreset, avatarUrl: null }} size={36} />
              <span className="min-w-0 flex-1 truncate font-bold text-ink">{m.name}</span>
              {m.isHost && (
                <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-goldsoft px-2 py-0.5 text-[11px] font-black" style={{ color: "var(--gold)" }}>
                  <Crown className="h-3.5 w-3.5" /> {t(lang, "srHostBadge")}
                </span>
              )}
              {m.isMe && <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[11px] font-black text-white">{t(lang, "srYouBadge")}</span>}
            </div>
          ))}
        </div>

        {room.isHost ? (
          <div className="mt-5">
            <button type="button" disabled={startM.isPending} onClick={() => startM.mutate()}
              className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3.5 font-display font-bold text-white shadow-sm disabled:opacity-50">
              {startM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5" />}
              {t(lang, "srStart")}
            </button>
            <p className="mt-2 text-center text-xs leading-relaxed text-dim">{t(lang, "srStartHint")}</p>
          </div>
        ) : (
          <p className="mt-5 rounded-2xl bg-accentsoft px-4 py-3 text-center text-sm font-bold text-ink" role="status">
            {t(lang, "srWaitingHost")}
          </p>
        )}
        {leaveRow}
      </div>
    );
  }

  if (room.status === "finished") {
    return <RoomResult lang={lang} room={room} onExit={onExit} onNewRoom={onNewRoom} />;
  }

  return (
    <div>
      <RoomPlay lang={lang} token={token} room={room} />
      {leaveRow}
    </div>
  );
}

function CodeBox({ code, lang }: { code: string; lang: Lang }) {
  const [copied, setCopied] = useState(false);
  const copyCode = () => {
    try {
      void navigator.clipboard.writeText(code).then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      });
    } catch { /* code is on screen to read out */ }
  };
  return (
    <div className="mt-1.5 flex items-center gap-2">
      <span dir="ltr" className="rounded-2xl border-2 border-dashed border-accent bg-accentsoft px-5 py-3 font-display text-3xl font-black tracking-[0.25em] text-accent">
        {code}
      </span>
      <button type="button" onClick={copyCode} aria-label={t(lang, "srYourCode")}
        className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-accent">
        {copied ? <Check className="h-5 w-5" style={{ color: "var(--good)" }} /> : <Copy className="h-5 w-5" />}
      </button>
    </div>
  );
}

// ================= play =================

function RoomPlay({ lang, token, room }: { lang: Lang; token: string; room: RoomState }) {
  const total = room.questionCount;
  const myAnsweredCount = room.myAnswers.length;
  const [idx, setIdx] = useState(() => Math.min(myAnsweredCount, total));
  const [picked, setPicked] = useState<{ chosen: number; correct: boolean; correctAnswer: number; explanation: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const startedRef = useState(() => Date.now())[0];
  const questionStartRef = useState({ t: Date.now() })[0];

  // If polling brings in answers submitted elsewhere, keep idx in sync
  // while no feedback is on screen.
  useEffect(() => {
    if (picked === null) setIdx((i) => Math.max(i, Math.min(room.myAnswers.length, total)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.myAnswers.length]);

  const myDone = idx >= total;
  const question = room.questions[idx];
  const totalSlots = total * Math.max(1, room.memberCount);

  const submit = async (chosen: number) => {
    if (submitting || picked !== null || !question) return;
    setSubmitting(true);
    const elapsedMs = Math.max(0, Date.now() - questionStartRef.t);
    void startedRef;
    try {
      const res = await api.submitStudyRoomAnswer({ token, roomId: room.id, qIndex: idx, chosen, elapsedMs });
      if (res.ok) {
        setPicked({
          chosen,
          correct: res.correct === true,
          correctAnswer: res.correctAnswer ?? -1,
          explanation: res.explanation ?? room.explanations[idx] ?? "",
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

  return (
    <div>
      <div className="mb-3 rounded-3xl border border-line bg-surface p-3.5 shadow-sm">
        <h2 className="mb-2 flex items-center gap-2 font-display text-sm font-bold">
          <Users className="h-4.5 w-4.5 text-accent" /> {t(lang, "srProgressTitle")}
          <span className="ms-auto text-xs font-bold text-dim">
            {subjectName(room.subject, lang)} · {room.topic ?? t(lang, "scopeComprehensive")}
          </span>
        </h2>
        <div className="flex flex-col gap-1.5">
          {[...room.members].sort((a, b) => b.score - a.score).map((m) => (
            <MemberProgressRow key={m.userId} member={m} total={total} lang={lang} />
          ))}
        </div>
        <p className="mt-2.5 text-center text-xs font-bold text-dim" role="status">
          {t(lang, "srGroupProgress", { a: room.totalAnswered, b: totalSlots, c: room.totalCorrect })}
        </p>
      </div>

      {myDone ? (
        <div className="pop-in flex flex-col items-center py-8 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accentsoft text-accent">
            <Hourglass className="h-7 w-7 animate-pulse" />
          </span>
          <p className="mt-3 max-w-sm font-display text-base font-bold leading-relaxed">{t(lang, "srFinishedMine")}</p>
        </div>
      ) : question ? (
        <div>
          <div className="mb-3 flex items-center justify-between text-sm font-bold text-dim">
            <span>{t(lang, "srMyTurn")}</span>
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

// ================= result =================

function RoomResult({ lang, room, onExit, onNewRoom }: {
  lang: Lang;
  room: RoomState;
  onExit: () => void;
  onNewRoom: () => void;
}) {
  const sorted = [...room.members].sort((a, b) => b.score - a.score || b.correct - a.correct);
  const topScore = sorted[0]?.score ?? 0;
  return (
    <div className="pop-in flex flex-col items-center pt-1 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
        <Trophy className="h-8 w-8" />
      </div>
      <h2 className="mt-3 font-display text-2xl font-bold">{t(lang, "srDoneTitle")}</h2>
      <p className="mt-1 text-sm text-dim">
        {subjectName(room.subject, lang)} · {gradeName(room.grade, lang)} · {room.topic ?? t(lang, "scopeComprehensive")}
      </p>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-dim">{t(lang, "srDoneDesc")}</p>
      {room.myPoints !== null && room.myPoints > 0 && (
        <p className="mt-2.5 rounded-full px-3.5 py-1.5 font-display text-sm font-black" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
          {t(lang, "srMyPoints", { n: room.myPoints })}
        </p>
      )}

      <div className="mt-5 flex w-full flex-col gap-2">
        {sorted.map((m, i) => (
          <div key={m.userId}
            className="flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-start shadow-sm"
            style={m.isMe
              ? { background: "var(--accent-soft)", borderColor: "var(--accent)" }
              : { background: "var(--surface)", borderColor: "var(--border)" }}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-sm font-black"
              style={i === 0 && topScore > 0
                ? { background: "var(--gold-soft)", color: "var(--gold)" }
                : { background: "var(--surface-2)", color: "var(--dim)" }}>
              {i === 0 && topScore > 0 ? <Crown className="h-4.5 w-4.5" /> : i + 1}
            </span>
            <UserAvatar source={{ name: m.name, avatarPreset: m.avatarPreset, avatarUrl: null }} size={38} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold text-ink">{m.name}{m.isMe ? ` · ${t(lang, "srYouBadge")}` : ""}</span>
              <span className="block text-xs text-dim">{t(lang, "srAnsweredOf", { a: m.answered, b: room.questionCount })} · ✓ {m.correct}</span>
            </span>
            <span className="shrink-0 font-display text-lg font-black text-ink">{m.score}</span>
          </div>
        ))}
      </div>

      {room.myAnswers.length > 0 && (
        <div className="mt-5 w-full text-start">
          <h3 className="mb-2 font-display text-base font-bold">{t(lang, "srReviewTitle")}</h3>
          <div className="flex flex-col gap-2">
            {room.questions.map((qq, i) => {
              const mine = room.myAnswers.find((a) => a.qIndex === i);
              if (!mine) return null;
              return (
                <div key={i} className="rounded-2xl border border-line bg-surface px-3.5 py-2.5">
                  <p className="text-sm font-bold leading-relaxed">{qq.q}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs font-bold" style={{ color: mine.correct ? "var(--good)" : "var(--bad)" }}>
                    {mine.correct ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                    {mine.chosen >= 0 ? qq.options[mine.chosen] : t(lang, "noAnswer")}
                  </p>
                  {!mine.correct && (
                    <p className="mt-0.5 text-xs text-dim">
                      {t(lang, "correctAnswerIs")} {qq.options[mine.correctAnswer] ?? ""}
                    </p>
                  )}
                  {room.explanations[i] && (
                    <p className="mt-1 text-xs leading-relaxed text-dim">
                      <span className="font-bold text-ink">{t(lang, "explanation")}:</span> {room.explanations[i]}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-6 flex w-full flex-col gap-2.5">
        <button type="button" onClick={onNewRoom}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
          <Plus className="h-5 w-5" /> {t(lang, "srAgain")}
        </button>
        <button type="button" onClick={onExit}
          className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
          {t(lang, "srBackToFeatures")}
        </button>
      </div>
    </div>
  );
}
