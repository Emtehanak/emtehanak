// ============================================================================
// المسابقات والبطولة في نسخة GitHub Pages — live contests and the
// weekly knockout tournament over Supabase Realtime (no platform
// server, no new tables), the same transport the Pages edition's
// board matches already use (realtimeMatch.ts).
//
// The hosted edition runs contests and the tournament on the
// platform server with its own database. The Pages edition has no
// server, so:
//  • a contest lives on a broadcast channel named after its code
//    (`emtehanak-contest-<CODE>`); waiting contests are advertised by
//    their hosts in one shared lobby presence channel, the host
//    broadcasts the start moment, and every player grades their own
//    answers against the same seeded bank sample (the bank files
//    ship with the site, and the seed travels in the host's presence
//    payload) and broadcasts their score — the shared 20-second
//    clock is derived from the broadcast start timestamp, so every
//    player is on the same question at the same moment, exactly
//    like the hosted edition;
//  • the weekly tournament lives on one channel per week
//    (`emtehanak-tournament-<monday>`): entrants announce themselves
//    in presence, pairings are formed by the hosted edition's own
//    settle rules (equal win counts first) computed identically on
//    every client from the shared entry/result set, match progress
//    and results are broadcast and merged, and sync messages let a
//    late opener catch up. Points (contest places 50/30/20,
//    tournament match win 30, champion 200) are awarded into the
//    same local points pool with the same dedupe refs as the
//    server, through the hooks staticBackend registers.
//
// Honest limits (also in PUBLISHING.md): players must be online at
// the same time — nothing is stored on a server, so a contest or a
// tournament week lives in the participants' browsers (each device
// persists its own view in localStorage and re-syncs on open);
// opponents' clients are trusted to follow the protocol (questions
// and grading come from the shared seeded banks, but there is no
// referee server); and a tournament opponent who never comes back
// online can only be settled by the week-end forfeit rules, which
// are mirrored from the server.
// ============================================================================

import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabasePublic";
import { sampleBank, type BankQuestion } from "./staticBanks";

// ---------- shared shapes ----------

export interface SocialPlayer {
  userId: string;
  numId: number;
  name: string;
  avatarPreset: string | null;
  points: number;
  level: number;
  rankTier: string;
  grade: string | null;
}

export interface SocialHooks {
  /** Awards pool points (deduped by ref) in the static backend. */
  award: (a: { gameType: string; points: number; ref: string; subject: string; correct?: number; total?: number; localDate: string }) => void;
  notify: (kind: string, ref: string, meta?: Record<string, string>) => void;
  today: () => string;
}

let hooks: SocialHooks | null = null;
export function setSocialHooks(h: SocialHooks): void {
  hooks = h;
}

function hashNum(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 2_000_000_000 + 1;
}

function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function randomCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}
function randomSeed(): number {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  return ((bytes[0]! << 24) | (bytes[1]! << 16) | (bytes[2]! << 8) | bytes[3]!) >>> 0;
}

function duelPointsFor(correct: boolean, elapsedMs: number, seconds: number): number {
  if (!correct) return 0;
  const frac = Math.max(0, Math.min(1, 1 - elapsedMs / (seconds * 1000)));
  return 100 + Math.round(50 * frac);
}

// ---------- the realtime socket (Phoenix protocol, one shared socket) ----------
//
// Same framing as realtimeMatch.ts (kept separate so the two
// transports can evolve independently; a page uses at most a couple
// of sockets to the same Realtime service).

interface BroadcastMsg { event: string; payload: Record<string, unknown> }
type BroadcastHandler = (msg: BroadcastMsg) => void;
type PresenceHandler = (players: { key: string; payload: Record<string, unknown> }[]) => void;

interface ChannelState {
  topic: string;
  joined: boolean;
  joinWaiters: ((ok: boolean) => void)[];
  broadcastHandlers: BroadcastHandler[];
  presenceHandlers: PresenceHandler[];
  presencePayload: Record<string, unknown>;
  presenceKey: string;
  presenceMap: Map<string, Record<string, unknown>[]>;
}

const channels = new Map<string, ChannelState>();
let socket: WebSocket | null = null;
let socketState: "closed" | "connecting" | "open" = "closed";
let refCounter = 0;
let heartbeatTimer: number | null = null;
let reconnectTimer: number | null = null;

function wsUrl(): string {
  const base = SUPABASE_URL.replace(/^http/, "ws");
  return `${base}/realtime/v1/websocket?apikey=${SUPABASE_ANON_KEY}&vsn=1.0.0`;
}

function sendRaw(obj: Record<string, unknown>): boolean {
  if (!socket || socket.readyState !== WebSocket.OPEN) return false;
  try {
    socket.send(JSON.stringify(obj));
    return true;
  } catch {
    return false;
  }
}

function nextRef(): string {
  refCounter += 1;
  return String(refCounter);
}

function joinChannel(ch: ChannelState): void {
  const ref = nextRef();
  sendRaw({
    topic: ch.topic,
    event: "phx_join",
    payload: {
      config: {
        broadcast: { ack: false, self: true },
        presence: { key: ch.presenceKey },
        private: false,
      },
    },
    ref,
    join_ref: ref,
  });
}

function trackPresence(ch: ChannelState): void {
  // The inner event name MUST be a non-empty string ("track"): this
  // project's Realtime server REJECTS a track whose event is ""
  // (phx_reply status "error", empty response — verified live
  // 2026-12-05 with a two-client harness). With "" every presence
  // track silently failed: no presence_state/diff was ever delivered,
  // so the lobby stayed empty, quick match never matched, and a code
  // join's host never saw its guest ("match not found"). Broadcast
  // was never affected, which is why moves worked once a match
  // somehow existed but discovery never did.
  sendRaw({
    topic: ch.topic,
    event: "presence",
    payload: { type: "track", event: "track", payload: ch.presencePayload },
    ref: nextRef(),
  });
}

function emitPresence(ch: ChannelState): void {
  const players: { key: string; payload: Record<string, unknown> }[] = [];
  for (const [key, metas] of ch.presenceMap) {
    for (const meta of metas) players.push({ key, payload: meta });
  }
  for (const h of ch.presenceHandlers) h(players);
}

function handlePresenceState(ch: ChannelState, payload: Record<string, unknown>): void {
  ch.presenceMap = new Map();
  for (const [key, value] of Object.entries(payload)) {
    const metas = (value as { metas?: Record<string, unknown>[] })?.metas ?? [];
    ch.presenceMap.set(key, [...metas]);
  }
  emitPresence(ch);
}

function handlePresenceDiff(ch: ChannelState, payload: Record<string, unknown>): void {
  const joins = (payload.joins ?? {}) as Record<string, { metas?: Record<string, unknown>[] }>;
  const leaves = (payload.leaves ?? {}) as Record<string, { metas?: Record<string, unknown>[] }>;
  for (const [key, value] of Object.entries(leaves)) {
    const current = ch.presenceMap.get(key) ?? [];
    const leftRefs = new Set((value.metas ?? []).map((m) => String((m.presence_ref ?? m.phx_ref ?? ""))));
    const kept = current.filter((m) => !leftRefs.has(String((m.presence_ref ?? m.phx_ref ?? ""))));
    if (kept.length > 0) ch.presenceMap.set(key, kept);
    else ch.presenceMap.delete(key);
  }
  for (const [key, value] of Object.entries(joins)) {
    const current = ch.presenceMap.get(key) ?? [];
    for (const meta of value.metas ?? []) {
      const ref = String((meta.presence_ref ?? meta.phx_ref ?? ""));
      const idx = current.findIndex((m) => String((m.presence_ref ?? m.phx_ref ?? "")) === ref);
      if (idx >= 0) current[idx] = meta;
      else current.push(meta);
    }
    ch.presenceMap.set(key, current);
  }
  emitPresence(ch);
}

function handleMessage(raw: string): void {
  let msg: { topic?: string; event?: string; payload?: Record<string, unknown> };
  try {
    msg = JSON.parse(raw) as typeof msg;
  } catch {
    return;
  }
  if (!msg.topic || !msg.event) return;
  const ch = channels.get(msg.topic);
  if (!ch) return;
  if (msg.event === "phx_reply") {
    const status = (msg.payload as { status?: string } | undefined)?.status;
    if (status === "ok" && !ch.joined) {
      ch.joined = true;
      trackPresence(ch);
      const waiters = ch.joinWaiters.splice(0);
      for (const w of waiters) w(true);
    } else if (status === "error") {
      const waiters = ch.joinWaiters.splice(0);
      for (const w of waiters) w(false);
    }
    return;
  }
  if (msg.event === "presence_state" && msg.payload) {
    handlePresenceState(ch, msg.payload);
    return;
  }
  if (msg.event === "presence_diff" && msg.payload) {
    handlePresenceDiff(ch, msg.payload);
    return;
  }
  if (msg.event === "broadcast" && msg.payload) {
    const p = msg.payload as { event?: string; payload?: Record<string, unknown> };
    const out: BroadcastMsg = { event: String(p.event ?? ""), payload: p.payload ?? {} };
    for (const h of ch.broadcastHandlers) h(out);
  }
}

function scheduleReconnect(): void {
  if (reconnectTimer !== null) return;
  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = null;
    ensureSocket();
    for (const ch of channels.values()) {
      ch.joined = false;
      if (socketState === "open") joinChannel(ch);
    }
  }, 2500);
}

function ensureSocket(): void {
  if (socket && (socketState === "open" || socketState === "connecting")) return;
  socketState = "connecting";
  let ws: WebSocket;
  try {
    ws = new WebSocket(wsUrl());
  } catch {
    socketState = "closed";
    scheduleReconnect();
    return;
  }
  socket = ws;
  ws.onopen = () => {
    socketState = "open";
    if (heartbeatTimer !== null) window.clearInterval(heartbeatTimer);
    heartbeatTimer = window.setInterval(() => {
      sendRaw({ topic: "phoenix", event: "heartbeat", payload: {}, ref: nextRef() });
    }, 25_000);
    for (const ch of channels.values()) {
      ch.joined = false;
      joinChannel(ch);
    }
  };
  ws.onmessage = (ev) => handleMessage(String(ev.data));
  ws.onclose = () => {
    socketState = "closed";
    socket = null;
    if (heartbeatTimer !== null) {
      window.clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    for (const ch of channels.values()) ch.joined = false;
    if (channels.size > 0) scheduleReconnect();
  };
  ws.onerror = () => {
    try { ws.close(); } catch { /* the close handler runs the reconnect */ }
  };
}

function getOrCreateChannel(topic: string, presenceKey: string, presencePayload: Record<string, unknown>): ChannelState {
  let ch = channels.get(topic);
  if (!ch) {
    ch = {
      topic,
      joined: false,
      joinWaiters: [],
      broadcastHandlers: [],
      presenceHandlers: [],
      presencePayload,
      presenceKey,
      presenceMap: new Map(),
    };
    channels.set(topic, ch);
  }
  return ch;
}

function waitForJoin(ch: ChannelState): Promise<boolean> {
  ensureSocket();
  if (ch.joined) return Promise.resolve(true);
  if (socketState === "open") joinChannel(ch);
  return new Promise<boolean>((resolve) => {
    const waiter = (ok: boolean) => resolve(ok);
    ch.joinWaiters.push(waiter);
    window.setTimeout(() => {
      const idx = ch.joinWaiters.indexOf(waiter);
      if (idx >= 0) {
        ch.joinWaiters.splice(idx, 1);
        resolve(ch.joined);
      }
    }, 12_000);
  });
}

function openChannel(
  topic: string,
  me: SocialPlayer,
  presencePayload: Record<string, unknown>,
  onBroadcast: BroadcastHandler,
  onPresence: PresenceHandler,
): Promise<boolean> {
  const ch = getOrCreateChannel(topic, me.userId, presencePayload);
  ch.presencePayload = presencePayload;
  if (!ch.broadcastHandlers.includes(onBroadcast)) ch.broadcastHandlers.push(onBroadcast);
  if (!ch.presenceHandlers.includes(onPresence)) ch.presenceHandlers.push(onPresence);
  if (ch.joined) trackPresence(ch);
  return waitForJoin(ch);
}

function broadcast(topic: string, event: string, payload: Record<string, unknown>): void {
  sendRaw({
    topic,
    event: "broadcast",
    payload: { type: "broadcast", event, payload },
    ref: nextRef(),
  });
}

function retrack(topic: string, presencePayload: Record<string, unknown>): void {
  const ch = channels.get(topic);
  if (!ch) return;
  ch.presencePayload = presencePayload;
  if (ch.joined) trackPresence(ch);
}

function presenceList(topic: string): { key: string; payload: Record<string, unknown> }[] {
  const ch = channels.get(topic);
  if (!ch) return [];
  const out: { key: string; payload: Record<string, unknown> }[] = [];
  for (const [key, metas] of ch.presenceMap) {
    for (const meta of metas) out.push({ key, payload: meta });
  }
  return out;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => window.setTimeout(r, ms));
}

// ============================================================================
// Live contests (مسابقة المعلومات المباشرة)
// ============================================================================

const CONTEST_QUESTION_COUNT = 10;
const CONTEST_SECONDS_PER_Q = 20;
const CONTEST_PLACE_POINTS = [50, 30, 20];
const CONTEST_END_GRACE_MS = 4000;
const CONTEST_LOBBY_TOPIC = "realtime:emtehanak-contests-lobby";

interface RtContestPlayerState {
  player: SocialPlayer;
  isHost: boolean;
  score: number;
  correct: number;
  answered: number;
  totalElapsedMs: number;
  awardedPoints: number | null;
}

interface RtContest {
  id: number;
  code: string;
  bankId: string;
  grade: string;
  subject: string;
  seed: number;
  hostId: string;
  status: "waiting" | "active" | "finished" | "cancelled";
  startedAt: number | null;
  players: Record<string, RtContestPlayerState>;
  myAnswers: { qIndex: number; chosen: number; correct: boolean; points: number }[];
  settled: boolean;
}

const CONTEST_STORE_PREFIX = "emtehanak.rt.contests.v1.";

function loadContests(userId: string): RtContest[] {
  try {
    const raw = localStorage.getItem(`${CONTEST_STORE_PREFIX}${userId}`);
    const parsed = raw ? (JSON.parse(raw) as RtContest[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveContests(userId: string, rows: RtContest[]): void {
  try {
    localStorage.setItem(`${CONTEST_STORE_PREFIX}${userId}`, JSON.stringify(rows.slice(0, 30)));
  } catch { /* storage unavailable */ }
}

function upsertContest(userId: string, contest: RtContest): void {
  const all = loadContests(userId);
  const idx = all.findIndex((c) => c.id === contest.id);
  if (idx >= 0) all[idx] = contest;
  else all.unshift(contest);
  saveContests(userId, all);
}

function findContest(userId: string, contestId: number): RtContest | null {
  return loadContests(userId).find((c) => c.id === contestId) ?? null;
}

function contestIdOf(code: string): number {
  return hashNum(`emtehanak-contest:${code}`);
}

function contestTopic(code: string): string {
  return `realtime:emtehanak-contest-${code}`;
}

function contestSummary(c: RtContest): Record<string, unknown> {
  return {
    id: c.id,
    code: c.code,
    bankId: c.bankId,
    grade: c.grade,
    subject: c.subject,
    hostName: c.players[c.hostId]?.player.name ?? "",
    playerCount: Object.keys(c.players).length,
    status: c.status,
  };
}

function personOf(p: SocialPlayer): {
  userId: number; name: string; avatarPreset: string | null; avatarUrl: null;
  profileStyle: null; rankTier: string; level: number; points: number;
} {
  return {
    userId: p.numId,
    name: p.name,
    avatarPreset: p.avatarPreset,
    avatarUrl: null,
    profileStyle: null,
    rankTier: p.rankTier,
    level: p.level,
    points: p.points,
  };
}

/** Merges a room snapshot (from presence or a sync reply) into the
 *  local copy: further-along status wins, scores are monotonic. */
function mergeContestSnapshot(mine: RtContest, snap: Record<string, unknown>): RtContest {
  const statusOrder = { waiting: 0, active: 1, finished: 2, cancelled: 2 };
  const snapStatus = (typeof snap.status === "string" ? snap.status : mine.status) as RtContest["status"];
  if (statusOrder[snapStatus] > statusOrder[mine.status]) mine.status = snapStatus;
  if (typeof snap.startedAt === "number" && snap.startedAt) mine.startedAt = snap.startedAt;
  if (typeof snap.seed === "number" && snap.seed) mine.seed = snap.seed;
  const players = (snap.players ?? {}) as Record<string, RtContestPlayerState>;
  for (const [uid, p] of Object.entries(players)) {
    const cur = mine.players[uid];
    if (!cur) mine.players[uid] = p;
    else if (p.answered >= cur.answered) {
      mine.players[uid] = { ...cur, score: p.score, correct: p.correct, answered: p.answered, totalElapsedMs: p.totalElapsedMs, awardedPoints: p.awardedPoints ?? cur.awardedPoints };
    }
  }
  return mine;
}

function contestSnapshot(c: RtContest): Record<string, unknown> {
  return {
    id: c.id, code: c.code, bankId: c.bankId, grade: c.grade, subject: c.subject,
    seed: c.seed, hostId: c.hostId, status: c.status, startedAt: c.startedAt, players: c.players,
  };
}

// Handlers are created ONCE per contest topic (the room screen polls
// every couple of seconds — re-registering closures each time would
// pile up duplicate handlers). They act for the session's signed-in
// account, kept in `activeUserId` by every public entry point.
let activeUserId = "";
const contestHandlersByTopic = new Map<string, { onBroadcast: BroadcastHandler; onPresence: PresenceHandler }>();
const lastSyncRequestAt = new Map<number, number>();

function contestHandlersFor(code: string): { onBroadcast: BroadcastHandler; onPresence: PresenceHandler } {
  const topic = contestTopic(code);
  const have = contestHandlersByTopic.get(topic);
  if (have) return have;
  const me = () => activeUserId;
  const onBroadcast = (msg: BroadcastMsg) => {
    const userId = me();
    if (!userId) return;
    const p = msg.payload;
    const contestId = typeof p.contestId === "number" ? p.contestId : 0;
    const contest = findContest(userId, contestId);
    if (!contest) return;
    if (msg.event === "start") {
      contest.status = "active";
      contest.startedAt = typeof p.startedAt === "number" ? p.startedAt : Date.now();
      upsertContest(userId, contest);
    } else if (msg.event === "score") {
      const uid = String(p.userId ?? "");
      const row = contest.players[uid];
      if (row && typeof p.answered === "number" && p.answered >= row.answered) {
        row.score = Number(p.score ?? row.score);
        row.correct = Number(p.correct ?? row.correct);
        row.answered = p.answered;
        row.totalElapsedMs = Number(p.totalElapsedMs ?? row.totalElapsedMs);
        upsertContest(userId, contest);
      }
    } else if (msg.event === "cancel") {
      contest.status = "cancelled";
      upsertContest(userId, contest);
    } else if (msg.event === "sync_state" && p.snapshot) {
      mergeContestSnapshot(contest, p.snapshot as Record<string, unknown>);
      upsertContest(userId, contest);
    } else if (msg.event === "sync_request") {
      if (contest.hostId === userId || Object.keys(contest.players).length > 1) {
        broadcast(contestTopic(contest.code), "sync_state", { contestId: contest.id, snapshot: contestSnapshot(contest) });
      }
    }
  };
  const onPresence = (players: { key: string; payload: Record<string, unknown> }[]) => {
    const userId = me();
    if (!userId) return;
    // Presence metas carry each player's public info; the host's meta
    // also carries the seed and the start moment. Fold them into the
    // local contest copy identified by the channel's code.
    const presentIds = new Set<string>();
    let touched: RtContest | null = null;
    for (const { payload } of players) {
      const player = payload.player as SocialPlayer | undefined;
      if (!player) continue;
      const metaCode = String(payload.code ?? "");
      if (!metaCode || metaCode !== code) continue;
      presentIds.add(player.userId);
      const contest = findContest(userId, contestIdOf(metaCode));
      if (!contest) continue;
      touched = contest;
      const cur = contest.players[player.userId];
      contest.players[player.userId] = {
        player,
        isHost: Boolean(payload.isHost),
        score: cur?.score ?? 0,
        correct: cur?.correct ?? 0,
        answered: cur?.answered ?? 0,
        totalElapsedMs: cur?.totalElapsedMs ?? 0,
        awardedPoints: cur?.awardedPoints ?? null,
      };
      if (payload.isHost) {
        if (typeof payload.seed === "number" && payload.seed) contest.seed = payload.seed;
        if (typeof payload.startedAt === "number" && payload.startedAt) {
          contest.startedAt = payload.startedAt;
          if (contest.status === "waiting") contest.status = "active";
        }
      }
    }
    if (touched) {
      // While the contest is still in the lobby, a player who left
      // the channel has left the contest (mirrors leaveContest);
      // once play starts the roster is frozen, like the server's.
      if (touched.status === "waiting" && presentIds.size > 0) {
        for (const uid of Object.keys(touched.players)) {
          if (!presentIds.has(uid)) delete touched.players[uid];
        }
      }
      upsertContest(userId, touched);
      // The host keeps the lobby advertisement's player count fresh.
      if (touched.hostId === userId) {
        const myRow = touched.players[userId];
        if (myRow) {
          retrack(CONTEST_LOBBY_TOPIC, { player: myRow.player, contest: touched.status === "waiting" ? contestSummary(touched) : null });
        }
      }
    }
  };
  const handlers = { onBroadcast, onPresence };
  contestHandlersByTopic.set(topic, handlers);
  return handlers;
}

async function openContestRoom(me: SocialPlayer, contest: RtContest): Promise<void> {
  activeUserId = me.userId;
  const { onBroadcast, onPresence } = contestHandlersFor(contest.code);
  const isHost = contest.hostId === me.userId;
  await openChannel(contestTopic(contest.code), me, {
    player: me,
    code: contest.code,
    isHost,
    seed: isHost ? contest.seed : undefined,
    startedAt: isHost ? contest.startedAt : undefined,
  }, onBroadcast, onPresence);
  const last = lastSyncRequestAt.get(contest.id) ?? 0;
  if (Date.now() - last > 10_000) {
    lastSyncRequestAt.set(contest.id, Date.now());
    broadcast(contestTopic(contest.code), "sync_request", { contestId: contest.id });
  }
}

async function openContestLobby(me: SocialPlayer, myWaiting: RtContest | null): Promise<void> {
  activeUserId = me.userId;
  const noop = () => undefined;
  await openChannel(CONTEST_LOBBY_TOPIC, me, {
    player: me,
    contest: myWaiting && myWaiting.status === "waiting" ? contestSummary(myWaiting) : null,
  }, noop, noop);
}

export async function rtCreateContest(me: SocialPlayer, bankId: string): Promise<{ ok: boolean; error: string | null; contestId: number | null; code: string | null }> {
  // Any still-waiting contest I host is cancelled (server rule).
  for (const c of loadContests(me.userId)) {
    if (c.hostId === me.userId && c.status === "waiting") {
      c.status = "cancelled";
      upsertContest(me.userId, c);
      broadcast(contestTopic(c.code), "cancel", { contestId: c.id });
    }
  }
  const code = randomCode();
  const grade = bankId.split("-")[0] ?? "";
  const subject = bankId.split("-").slice(1).join("-");
  const contest: RtContest = {
    id: contestIdOf(code),
    code,
    bankId,
    grade,
    subject,
    seed: randomSeed(),
    hostId: me.userId,
    status: "waiting",
    startedAt: null,
    players: {
      [me.userId]: { player: me, isHost: true, score: 0, correct: 0, answered: 0, totalElapsedMs: 0, awardedPoints: null },
    },
    myAnswers: [],
    settled: false,
  };
  upsertContest(me.userId, contest);
  await openContestRoom(me, contest);
  await openContestLobby(me, contest);
  return { ok: true, error: null, contestId: contest.id, code };
}

export async function rtListContests(me: SocialPlayer): Promise<{ ok: boolean; myContestId: number | null; open: Record<string, unknown>[] }> {
  const mine = loadContests(me.userId).find((c) => c.status === "waiting" || c.status === "active") ?? null;
  await openContestLobby(me, mine && mine.hostId === me.userId ? mine : null);
  await sleep(900);
  const open: Record<string, unknown>[] = [];
  const seen = new Set<number>();
  for (const { payload } of presenceList(CONTEST_LOBBY_TOPIC)) {
    const summary = payload.contest as Record<string, unknown> | null;
    if (!summary || summary.status !== "waiting") continue;
    const id = Number(summary.id ?? 0);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    open.push({
      id,
      code: String(summary.code ?? ""),
      bankId: String(summary.bankId ?? ""),
      stage: String(summary.grade ?? "").replace(/[0-9]/g, ""),
      grade: String(summary.grade ?? ""),
      subject: String(summary.subject ?? ""),
      hostName: String(summary.hostName ?? ""),
      playerCount: Number(summary.playerCount ?? 1),
      isMine: false,
    });
  }
  // My own waiting contest is always listed for me (its lobby
  // advertisement may still be propagating).
  if (mine && mine.hostId === me.userId && mine.status === "waiting" && !seen.has(mine.id)) {
    const s = contestSummary(mine);
    open.unshift({
      id: mine.id, code: mine.code, bankId: mine.bankId,
      stage: mine.grade.replace(/[0-9]/g, ""), grade: mine.grade, subject: mine.subject,
      hostName: String(s.hostName ?? ""), playerCount: Number(s.playerCount ?? 1), isMine: true,
    });
  }
  for (const row of open) row.isMine = Number(row.id) === mine?.id && mine?.hostId === me.userId ? true : row.isMine;
  return { ok: true, myContestId: mine ? mine.id : null, open };
}

export async function rtJoinContest(me: SocialPlayer, contestId: number): Promise<{ ok: boolean; error: string | null }> {
  let contest = findContest(me.userId, contestId);
  if (!contest) {
    // Discover it through the lobby advertisements.
    await rtListContests(me);
    for (const { payload } of presenceList(CONTEST_LOBBY_TOPIC)) {
      const summary = payload.contest as Record<string, unknown> | null;
      if (summary && Number(summary.id) === contestId) {
        const hostPlayer = payload.player as SocialPlayer;
        const code = String(summary.code ?? "");
        contest = {
          id: contestId,
          code,
          bankId: String(summary.bankId ?? ""),
          grade: String(summary.grade ?? ""),
          subject: String(summary.subject ?? ""),
          seed: 0,
          hostId: hostPlayer.userId,
          status: "waiting",
          startedAt: null,
          players: {
            [hostPlayer.userId]: { player: hostPlayer, isHost: true, score: 0, correct: 0, answered: 0, totalElapsedMs: 0, awardedPoints: null },
          },
          myAnswers: [],
          settled: false,
        };
        upsertContest(me.userId, contest);
        break;
      }
    }
  }
  if (!contest) return { ok: false, error: "contest_not_found" };
  if (contest.status !== "waiting") return { ok: false, error: "contest_started" };
  if (contest.players[me.userId]) return { ok: false, error: "already_joined" };
  contest.players[me.userId] = { player: me, isHost: false, score: 0, correct: 0, answered: 0, totalElapsedMs: 0, awardedPoints: null };
  upsertContest(me.userId, contest);
  await openContestRoom(me, contest);
  await sleep(400);
  return { ok: true, error: null };
}

export async function rtLeaveContest(me: SocialPlayer, contestId: number): Promise<{ ok: boolean; error: string | null }> {
  const contest = findContest(me.userId, contestId);
  if (!contest) return { ok: false, error: "contest_not_found" };
  if (contest.status !== "waiting") return { ok: false, error: "contest_started" };
  if (contest.hostId === me.userId) {
    contest.status = "cancelled";
    broadcast(contestTopic(contest.code), "cancel", { contestId: contest.id });
    retrack(CONTEST_LOBBY_TOPIC, { player: me, contest: null });
  } else {
    delete contest.players[me.userId];
    broadcast(contestTopic(contest.code), "leave", { contestId: contest.id, userId: me.userId });
  }
  upsertContest(me.userId, contest);
  return { ok: true, error: null };
}

export async function rtStartContest(me: SocialPlayer, contestId: number): Promise<{ ok: boolean; error: string | null }> {
  const contest = findContest(me.userId, contestId);
  if (!contest) return { ok: false, error: "contest_not_found" };
  if (contest.hostId !== me.userId) return { ok: false, error: "not_host" };
  if (contest.status !== "waiting") return { ok: false, error: "contest_started" };
  if (Object.keys(contest.players).length < 2) return { ok: false, error: "need_players" };
  contest.status = "active";
  contest.startedAt = Date.now();
  upsertContest(me.userId, contest);
  retrack(contestTopic(contest.code), {
    player: me, code: contest.code, isHost: true, seed: contest.seed, startedAt: contest.startedAt,
  });
  retrack(CONTEST_LOBBY_TOPIC, { player: me, contest: null });
  broadcast(contestTopic(contest.code), "start", { contestId: contest.id, startedAt: contest.startedAt });
  return { ok: true, error: null };
}

const contestQuestionsCache = new Map<number, Promise<BankQuestion[]>>();
function contestQuestions(contest: RtContest): Promise<BankQuestion[]> {
  const have = contestQuestionsCache.get(contest.id);
  if (have) return have;
  const p = sampleBank({ bankId: contest.bankId, count: CONTEST_QUESTION_COUNT, seed: contest.seed })
    .then((r) => r.questions)
    .catch(() => [] as BankQuestion[]);
  contestQuestionsCache.set(contest.id, p);
  return p;
}

function contestCurrentQ(contest: RtContest): number {
  if (contest.status !== "active" || !contest.startedAt) return -1;
  const elapsed = Date.now() - contest.startedAt;
  return Math.min(CONTEST_QUESTION_COUNT, Math.floor(elapsed / (CONTEST_SECONDS_PER_Q * 1000)));
}

/** Settles a finished contest locally: places + my placement award. */
function settleContest(me: SocialPlayer, contest: RtContest): void {
  if (contest.status !== "active" || !contest.startedAt) return;
  const endMs = contest.startedAt + CONTEST_QUESTION_COUNT * CONTEST_SECONDS_PER_Q * 1000 + CONTEST_END_GRACE_MS;
  if (Date.now() < endMs) return;
  contest.status = "finished";
  const ranked = Object.values(contest.players).sort(
    (a, b) => b.score - a.score || b.correct - a.correct || a.totalElapsedMs - b.totalElapsedMs || a.player.numId - b.player.numId,
  );
  if (ranked.length >= 2 && !contest.settled) {
    contest.settled = true;
    for (let i = 0; i < ranked.length && i < CONTEST_PLACE_POINTS.length; i++) {
      const row = ranked[i]!;
      row.awardedPoints = CONTEST_PLACE_POINTS[i]!;
      if (row.player.userId === me.userId && hooks) {
        hooks.award({
          gameType: "contest",
          points: CONTEST_PLACE_POINTS[i]!,
          ref: `contest:${contest.id}`,
          subject: contest.subject,
          correct: row.correct,
          total: CONTEST_QUESTION_COUNT,
          localDate: hooks.today(),
        });
      }
    }
  }
  upsertContest(me.userId, contest);
}

export async function rtGetContest(me: SocialPlayer, contestId: number): Promise<{ ok: boolean; error: string | null; contest: Record<string, unknown> | null }> {
  const contest = findContest(me.userId, contestId);
  if (!contest) return { ok: false, error: "contest_not_found", contest: null };
  if (!contest.players[me.userId]) return { ok: false, error: "not_a_player", contest: null };
  // Keep the room channel open while the room screen polls.
  void openContestRoom(me, contest);
  settleContest(me, contest);
  const currentQ = contestCurrentQ(contest);
  let secondsLeft = 0;
  if (contest.status === "active" && contest.startedAt && currentQ < CONTEST_QUESTION_COUNT) {
    const windowEnd = contest.startedAt + (currentQ + 1) * CONTEST_SECONDS_PER_Q * 1000;
    secondsLeft = Math.max(0, Math.ceil((windowEnd - Date.now()) / 1000));
  }
  const ranked = Object.values(contest.players).sort(
    (a, b) => b.score - a.score || b.correct - a.correct || a.totalElapsedMs - b.totalElapsedMs || a.player.numId - b.player.numId,
  );
  const placeOf = new Map(ranked.map((p, i) => [p.player.userId, i + 1]));
  const players = Object.values(contest.players)
    .sort((a, b) => b.score - a.score || b.correct - a.correct || a.player.numId - b.player.numId)
    .map((p) => ({
      ...personOf(p.player),
      isHost: p.isHost,
      isMe: p.player.userId === me.userId,
      score: p.score,
      correct: p.correct,
      answered: p.answered,
      place: contest.status === "finished" ? (placeOf.get(p.player.userId) ?? null) : null,
      awardedPoints: p.awardedPoints,
    }));
  let questions: { q: string; options: string[] }[] = [];
  if (contest.status === "active") {
    const sampled = await contestQuestions(contest);
    questions = sampled.map((q) => ({ q: q.q, options: q.options }));
  }
  return {
    ok: true,
    error: null,
    contest: {
      id: contest.id,
      code: contest.code,
      bankId: contest.bankId,
      stage: contest.grade.replace(/[0-9]/g, ""),
      grade: contest.grade,
      subject: contest.subject,
      status: contest.status,
      isHost: contest.hostId === me.userId,
      iAmPlayer: true,
      currentQ,
      secondsLeft,
      questionCount: CONTEST_QUESTION_COUNT,
      secondsPerQ: CONTEST_SECONDS_PER_Q,
      players,
      questions,
      myAnswers: contest.myAnswers,
    },
  };
}

export async function rtSubmitContestAnswer(
  me: SocialPlayer,
  contestId: number,
  qIndex: number,
  chosen: number,
  elapsedMs: number,
): Promise<{ ok: boolean; error: string | null; correct: boolean | null; correctAnswer: number | null; points: number; myScore: number; myAnswered: number }> {
  const fail = { ok: false, correct: null, correctAnswer: null, points: 0, myScore: 0, myAnswered: 0 };
  const contest = findContest(me.userId, contestId);
  if (!contest || contest.status !== "active") return { ...fail, error: "contest_not_active" };
  const row = contest.players[me.userId];
  if (!row) return { ...fail, error: "not_a_player" };
  const currentQ = contestCurrentQ(contest);
  if (qIndex !== currentQ || currentQ >= CONTEST_QUESTION_COUNT) {
    return { ...fail, error: "too_late", myScore: row.score, myAnswered: row.answered };
  }
  const existing = contest.myAnswers.find((a) => a.qIndex === qIndex);
  if (existing) {
    return { ok: true, error: null, correct: existing.correct, correctAnswer: null, points: existing.points, myScore: row.score, myAnswered: row.answered };
  }
  const sampled = await contestQuestions(contest);
  const question = sampled[qIndex];
  if (!question) return { ...fail, error: "server_error" };
  const correct = chosen === question.answer;
  const clamped = Math.max(0, Math.min(CONTEST_SECONDS_PER_Q * 1000, elapsedMs));
  const points = correct ? 100 + Math.round(50 * (1 - clamped / (CONTEST_SECONDS_PER_Q * 1000))) : 0;
  contest.myAnswers.push({ qIndex, chosen, correct, points });
  row.score += points;
  row.correct += correct ? 1 : 0;
  row.answered += 1;
  row.totalElapsedMs += clamped;
  upsertContest(me.userId, contest);
  broadcast(contestTopic(contest.code), "score", {
    contestId: contest.id, userId: me.userId, score: row.score, correct: row.correct, answered: row.answered, totalElapsedMs: row.totalElapsedMs,
  });
  return { ok: true, error: null, correct, correctAnswer: question.answer, points, myScore: row.score, myAnswered: row.answered };
}

// ============================================================================
// Weekly knockout tournament (البطولة الأسبوعية)
// ============================================================================

const TOURNAMENT_QUESTION_COUNT = 10;
const TOURNAMENT_QUESTION_SECONDS = 15;
const TOURNAMENT_MATCH_WIN_POINTS = 30;
const TOURNAMENT_CHAMPION_POINTS = 200;
const TOURNAMENT_SUBJECTS = ["math", "arabic", "science", "english"] as const;

interface RtTMatchInfo {
  id: number;
  weekStart: string;
  round: number;
  bankId: string;
  seed: number;
  aId: string;
  bId: string;
}

interface RtTProgress {
  score: number;
  correct: number;
  answered: number;
  totalElapsedMs: number;
}

interface RtTResult {
  matchId: number;
  winnerId: string | null;
  aScore: number;
  bScore: number;
  aCorrect: number;
  bCorrect: number;
}

interface RtTAnswer {
  qIndex: number;
  chosen: number;
  correct: boolean;
  points: number;
  elapsedMs: number;
}

interface RtTournamentStore {
  entries: Record<string, SocialPlayer[]>;
  joined: string[];
  matches: Record<number, RtTMatchInfo>;
  progress: Record<number, Record<string, RtTProgress>>;
  myAnswers: Record<number, RtTAnswer[]>;
  results: Record<number, RtTResult>;
  championAwarded: string[];
}

const TOURNEY_STORE_PREFIX = "emtehanak.rt.tournament.v1.";

function emptyTourneyStore(): RtTournamentStore {
  return { entries: {}, joined: [], matches: {}, progress: {}, myAnswers: {}, results: {}, championAwarded: [] };
}

function loadTourney(userId: string): RtTournamentStore {
  try {
    const raw = localStorage.getItem(`${TOURNEY_STORE_PREFIX}${userId}`);
    if (!raw) return emptyTourneyStore();
    const parsed = JSON.parse(raw) as Partial<RtTournamentStore>;
    return {
      entries: parsed.entries ?? {},
      joined: parsed.joined ?? [],
      matches: parsed.matches ?? {},
      progress: parsed.progress ?? {},
      myAnswers: parsed.myAnswers ?? {},
      results: parsed.results ?? {},
      championAwarded: parsed.championAwarded ?? [],
    };
  } catch {
    return emptyTourneyStore();
  }
}

function saveTourney(userId: string, store: RtTournamentStore): void {
  try {
    localStorage.setItem(`${TOURNEY_STORE_PREFIX}${userId}`, JSON.stringify(store));
  } catch { /* storage unavailable */ }
}

function tourneyTopic(weekStart: string): string {
  return `realtime:emtehanak-tournament-${weekStart}`;
}

function shiftDate(d: string, delta: number): string {
  const dt = new Date(`${d}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}

function weekStartOf(today: string): string {
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay();
  return shiftDate(today, -((dow + 6) % 7));
}

function tMatchId(weekStart: string, aId: string, bId: string, round: number): number {
  return hashNum(`tmatch:${weekStart}:${aId}:${bId}:${round}`);
}

interface DerivedWeek {
  entries: (SocialPlayer & { wins: number; eliminated: boolean; champion: boolean })[];
  matches: (RtTMatchInfo & { result: RtTResult | null })[];
  champion: SocialPlayer | null;
}

/**
 * Derives one week's bracket from the shared entry/result set,
 * applying the hosted edition's settle rules: finished matches
 * eliminate their loser and credit the winner; at week's end a
 * player who showed up beats a no-show and double no-shows eliminate
 * both; a single surviving entrant with at least one win is the
 * champion (at week's end, the best surviving record is crowned the
 * same way); otherwise free entrants are paired — equal win counts
 * first — into new matches. Pure and deterministic: every client
 * holding the same entries and results derives the same bracket.
 */
function deriveWeek(store: RtTournamentStore, weekStart: string, today: string): DerivedWeek {
  const weekEnd = shiftDate(weekStart, 6);
  const weekOver = today > weekEnd;
  const baseEntries = store.entries[weekStart] ?? [];
  const wins = new Map<string, number>();
  const eliminated = new Set<string>();
  const weekMatches = Object.values(store.matches).filter((m) => m.weekStart === weekStart);
  const results = new Map<number, RtTResult>();
  for (const m of weekMatches) {
    const r = store.results[m.id];
    if (r) results.set(m.id, r);
  }
  const applyResult = (m: RtTMatchInfo, r: RtTResult) => {
    if (r.winnerId) {
      wins.set(r.winnerId, (wins.get(r.winnerId) ?? 0) + 1);
      eliminated.add(r.winnerId === m.aId ? m.bId : m.aId);
    } else {
      eliminated.add(m.aId);
      eliminated.add(m.bId);
    }
  };
  for (const m of weekMatches) {
    const r = results.get(m.id);
    if (r) applyResult(m, r);
  }
  // Week-end forfeits for matches still open (server settle rules).
  if (weekOver) {
    for (const m of weekMatches) {
      if (results.has(m.id)) continue;
      const pa = store.progress[m.id]?.[m.aId];
      const pb = store.progress[m.id]?.[m.bId];
      const aPlayed = (pa?.answered ?? 0) > 0;
      const bPlayed = (pb?.answered ?? 0) > 0;
      const virtual: RtTResult = {
        matchId: m.id,
        winnerId: aPlayed !== bPlayed ? (aPlayed ? m.aId : m.bId) : null,
        aScore: pa?.score ?? 0,
        bScore: pb?.score ?? 0,
        aCorrect: pa?.correct ?? 0,
        bCorrect: pb?.correct ?? 0,
      };
      results.set(m.id, virtual);
      applyResult(m, virtual);
    }
  }
  const alive = baseEntries.filter((e) => !eliminated.has(e.userId));
  let champion: SocialPlayer | null = null;
  const activeMatches = weekMatches.filter((m) => !results.has(m.id));
  if (baseEntries.length >= 2 && activeMatches.length === 0) {
    if (alive.length === 1 && (wins.get(alive[0]!.userId) ?? 0) >= 1) {
      champion = alive[0]!;
    } else if (weekOver && alive.length > 1) {
      const totalScore = (uid: string) => weekMatches.reduce((s, m) => {
        const p = store.progress[m.id]?.[uid];
        return s + (p?.score ?? 0);
      }, 0);
      const scored = [...alive].sort(
        (x, y) => (wins.get(y.userId) ?? 0) - (wins.get(x.userId) ?? 0) || totalScore(y.userId) - totalScore(x.userId) || x.numId - y.numId,
      );
      const top = scored[0];
      if (top && (wins.get(top.userId) ?? 0) >= 1) {
        champion = top;
        for (const s of scored.slice(1)) eliminated.add(s.userId);
      }
    }
  }
  return {
    entries: baseEntries.map((e) => ({
      ...e,
      wins: wins.get(e.userId) ?? 0,
      eliminated: eliminated.has(e.userId),
      champion: champion?.userId === e.userId,
    })),
    matches: weekMatches.map((m) => ({ ...m, result: results.get(m.id) ?? null })),
    champion,
  };
}

/** Forms new pairings for a week (server settle pairing rules) and
 *  stores them; returns the matches that were newly created. */
function formPairs(store: RtTournamentStore, weekStart: string, today: string): RtTMatchInfo[] {
  const weekEnd = shiftDate(weekStart, 6);
  if (today > weekEnd) return [];
  const derived = deriveWeek(store, weekStart, today);
  if (derived.champion) return [];
  const busy = new Set<string>();
  for (const m of derived.matches) {
    if (!m.result) {
      busy.add(m.aId);
      busy.add(m.bId);
    }
  }
  const free = derived.entries
    .filter((e) => !e.eliminated && !busy.has(e.userId))
    .sort((a, b) => a.wins - b.wins || a.numId - b.numId);
  const pairs: [DerivedWeek["entries"][number], DerivedWeek["entries"][number]][] = [];
  const used = new Set<string>();
  const byWins = new Map<number, DerivedWeek["entries"][number][]>();
  for (const e of free) {
    const group = byWins.get(e.wins) ?? [];
    group.push(e);
    byWins.set(e.wins, group);
  }
  const leftovers: DerivedWeek["entries"][number][] = [];
  for (const group of byWins.values()) {
    for (let i = 0; i + 1 < group.length; i += 2) {
      pairs.push([group[i]!, group[i + 1]!]);
      used.add(group[i]!.userId);
      used.add(group[i + 1]!.userId);
    }
    if (group.length % 2 === 1) leftovers.push(group[group.length - 1]!);
  }
  leftovers.sort((a, b) => a.wins - b.wins || a.numId - b.numId);
  for (let i = 0; i + 1 < leftovers.length; i += 2) {
    pairs.push([leftovers[i]!, leftovers[i + 1]!]);
    used.add(leftovers[i]!.userId);
    used.add(leftovers[i + 1]!.userId);
  }
  const created: RtTMatchInfo[] = [];
  for (const [a, b] of pairs) {
    const round = Math.max(a.wins, b.wins) + 1;
    const id = tMatchId(weekStart, a.userId, b.userId, round);
    if (store.matches[id]) continue;
    const subject = TOURNAMENT_SUBJECTS[hashSeed(`tsubj:${weekStart}:${a.userId}:${b.userId}`) % TOURNAMENT_SUBJECTS.length]!;
    const info: RtTMatchInfo = {
      id,
      weekStart,
      round,
      bankId: `${a.grade ?? "prim1"}-${subject}`,
      seed: hashSeed(`tseed:${weekStart}:${a.userId}:${b.userId}:${round}`),
      aId: a.userId,
      bId: b.userId,
    };
    store.matches[id] = info;
    created.push(info);
  }
  return created;
}

function mergeTourneySync(store: RtTournamentStore, payload: Record<string, unknown>): void {
  const entries = (payload.entries ?? {}) as Record<string, SocialPlayer[]>;
  for (const [week, list] of Object.entries(entries)) {
    const cur = store.entries[week] ?? [];
    const byId = new Map(cur.map((e) => [e.userId, e]));
    for (const e of list) byId.set(e.userId, e);
    store.entries[week] = [...byId.values()];
  }
  const matches = (payload.matches ?? {}) as Record<number, RtTMatchInfo>;
  for (const [id, m] of Object.entries(matches)) {
    if (!store.matches[Number(id)]) store.matches[Number(id)] = m;
  }
  const progress = (payload.progress ?? {}) as Record<number, Record<string, RtTProgress>>;
  for (const [id, per] of Object.entries(progress)) {
    const mid = Number(id);
    const cur = store.progress[mid] ?? {};
    for (const [uid, p] of Object.entries(per)) {
      if (!cur[uid] || p.answered >= cur[uid]!.answered) cur[uid] = p;
    }
    store.progress[mid] = cur;
  }
  const results = (payload.results ?? {}) as Record<number, RtTResult>;
  for (const [id, r] of Object.entries(results)) {
    if (!store.results[Number(id)]) store.results[Number(id)] = r;
  }
}

/** Awards the outcome of one finished match / championship to ME
 *  when I am the winner (the hooks dedupe by ref, so this is safe
 *  to call on every read). */
function awardMyOutcomes(me: SocialPlayer, store: RtTournamentStore, weekStart: string): void {
  if (!hooks) return;
  const today = hooks.today();
  for (const m of Object.values(store.matches)) {
    if (m.weekStart !== weekStart) continue;
    const r = store.results[m.id];
    if (r && r.winnerId === me.userId) {
      hooks.award({
        gameType: "tournament",
        points: TOURNAMENT_MATCH_WIN_POINTS,
        ref: `tmatch:${m.id}`,
        subject: m.bankId.split("-").slice(1).join("-") || "math",
        correct: 1,
        total: 1,
        localDate: today,
      });
    }
  }
  const derived = deriveWeek(store, weekStart, today);
  if (derived.champion?.userId === me.userId && !store.championAwarded.includes(weekStart)) {
    store.championAwarded.push(weekStart);
    saveTourney(me.userId, store);
    hooks.award({
      gameType: "tournament",
      points: TOURNAMENT_CHAMPION_POINTS,
      ref: `tchamp:${weekStart}`,
      subject: "tournament",
      correct: 1,
      total: 1,
      localDate: today,
    });
    hooks.notify("tournament", `tchamp:${weekStart}`);
  }
}

const tourneyHandlersByTopic = new Map<string, { onBroadcast: BroadcastHandler; onPresence: PresenceHandler }>();
const tourneySyncAt = new Map<string, number>();

function tourneyHandlersFor(weekStart: string): { onBroadcast: BroadcastHandler; onPresence: PresenceHandler } {
  const topic = tourneyTopic(weekStart);
  const have = tourneyHandlersByTopic.get(topic);
  if (have) return have;
  const onBroadcast = (msg: BroadcastMsg) => {
    const userId = activeUserId;
    if (!userId) return;
    const store = loadTourney(userId);
    const p = msg.payload;
    if (msg.event === "joined" && p.player) {
      const player = p.player as SocialPlayer;
      const list = store.entries[weekStart] ?? [];
      if (!list.some((e) => e.userId === player.userId)) {
        list.push(player);
        store.entries[weekStart] = list;
        saveTourney(userId, store);
      }
    } else if (msg.event === "match_formed" && p.match) {
      const info = p.match as RtTMatchInfo;
      if (!store.matches[info.id]) {
        store.matches[info.id] = info;
        saveTourney(userId, store);
        if ((info.aId === userId || info.bId === userId) && hooks) {
          hooks.notify("tournament", `tmatch:${info.id}`);
        }
      }
    } else if (msg.event === "match_progress" && typeof p.matchId === "number") {
      const mid = p.matchId;
      const per = store.progress[mid] ?? {};
      const uid = String(p.userId ?? "");
      const prog = p.progress as RtTProgress | undefined;
      if (uid && prog && (!per[uid] || prog.answered >= per[uid]!.answered)) {
        per[uid] = prog;
        store.progress[mid] = per;
        saveTourney(userId, store);
        // If this progress completes a match I play in, settle it
        // locally too (the result computation is deterministic).
        const match = store.matches[mid];
        if (match && (match.aId === userId || match.bId === userId)) {
          finishTourneyMatchIfDone({ userId } as SocialPlayer, store, match);
        }
      }
    } else if (msg.event === "match_result" && p.result) {
      const r = p.result as RtTResult;
      if (!store.results[r.matchId]) {
        store.results[r.matchId] = r;
        saveTourney(userId, store);
        awardMyOutcomes({ userId } as SocialPlayer, store, weekStart);
      }
    } else if (msg.event === "sync_state" && p.store) {
      mergeTourneySync(store, p.store as Record<string, unknown>);
      saveTourney(userId, store);
    } else if (msg.event === "sync_request") {
      broadcast(topic, "sync_state", {
        store: {
          entries: store.entries, matches: store.matches, progress: store.progress, results: store.results,
        },
      });
    }
  };
  const onPresence = (players: { key: string; payload: Record<string, unknown> }[]) => {
    const userId = activeUserId;
    if (!userId) return;
    const store = loadTourney(userId);
    let changed = false;
    for (const { payload } of players) {
      const player = payload.player as SocialPlayer | undefined;
      if (!player || payload.entered !== true) continue;
      const list = store.entries[weekStart] ?? [];
      if (!list.some((e) => e.userId === player.userId)) {
        list.push(player);
        store.entries[weekStart] = list;
        changed = true;
      }
    }
    if (changed) saveTourney(userId, store);
  };
  const handlers = { onBroadcast, onPresence };
  tourneyHandlersByTopic.set(topic, handlers);
  return handlers;
}

async function openTournamentWeek(me: SocialPlayer, weekStart: string, entered: boolean): Promise<void> {
  activeUserId = me.userId;
  const { onBroadcast, onPresence } = tourneyHandlersFor(weekStart);
  await openChannel(tourneyTopic(weekStart), me, { player: me, entered }, onBroadcast, onPresence);
  const last = tourneySyncAt.get(weekStart) ?? 0;
  if (Date.now() - last > 10_000) {
    tourneySyncAt.set(weekStart, Date.now());
    broadcast(tourneyTopic(weekStart), "sync_request", {});
  }
}

export async function rtJoinTournament(me: SocialPlayer, today: string): Promise<{ ok: boolean; error: string | null }> {
  activeUserId = me.userId;
  const weekStart = weekStartOf(today);
  const store = loadTourney(me.userId);
  if (store.joined.includes(weekStart)) return { ok: false, error: "already_joined" };
  store.joined.push(weekStart);
  const list = store.entries[weekStart] ?? [];
  if (!list.some((e) => e.userId === me.userId)) list.push(me);
  store.entries[weekStart] = list;
  saveTourney(me.userId, store);
  await openTournamentWeek(me, weekStart, true);
  broadcast(tourneyTopic(weekStart), "joined", { player: me });
  return { ok: true, error: null };
}

export async function rtGetTournament(
  me: SocialPlayer,
  today: string,
  weekStartArg?: string,
): Promise<Record<string, unknown>> {
  activeUserId = me.userId;
  const currentWeek = weekStartOf(today);
  const weekStart = weekStartArg ?? currentWeek;
  const weekEnd = shiftDate(weekStart, 6);
  const store = loadTourney(me.userId);
  const joined = store.joined.includes(weekStart);
  if (weekStart === currentWeek) {
    await openTournamentWeek(me, weekStart, joined);
    await sleep(500);
  }
  // Re-read after the sync window, then settle pairings locally.
  const fresh = loadTourney(me.userId);
  if (joined && !(fresh.entries[weekStart] ?? []).some((e) => e.userId === me.userId)) {
    fresh.entries[weekStart] = [...(fresh.entries[weekStart] ?? []), me];
  }
  const created = formPairs(fresh, weekStart, today);
  if (created.length > 0) {
    saveTourney(me.userId, fresh);
    for (const info of created) {
      broadcast(tourneyTopic(weekStart), "match_formed", { match: info });
      if ((info.aId === me.userId || info.bId === me.userId) && hooks) {
        hooks.notify("tournament", `tmatch:${info.id}`);
      }
    }
  }
  awardMyOutcomes(me, fresh, weekStart);
  const derived = deriveWeek(fresh, weekStart, today);
  const playerOf = (uid: string): SocialPlayer =>
    derived.entries.find((e) => e.userId === uid) ?? { userId: uid, numId: 0, name: "", avatarPreset: null, points: 0, level: 1, rankTier: "bronze", grade: null };
  const entries = derived.entries
    .map((e) => ({
      ...personOf(e),
      wins: e.wins,
      eliminated: e.eliminated,
      champion: e.champion,
      isMe: e.userId === me.userId,
    }))
    .sort((a, b) => Number(b.champion) - Number(a.champion) || b.wins - a.wins || b.points - a.points);
  const matches = derived.matches
    .sort((a, b) => a.id - b.id)
    .map((m) => {
      const pa = fresh.progress[m.id]?.[m.aId];
      const pb = fresh.progress[m.id]?.[m.bId];
      const aPlayer = playerOf(m.aId);
      const bPlayer = playerOf(m.bId);
      return {
        id: m.id,
        round: m.round,
        bankId: m.bankId,
        subject: m.bankId.split("-").slice(1).join("-"),
        grade: m.bankId.split("-")[0] ?? "",
        status: m.result ? "finished" : "active",
        a: { userId: aPlayer.numId, name: aPlayer.name, avatarPreset: aPlayer.avatarPreset, avatarUrl: null, score: pa?.score ?? 0, correct: pa?.correct ?? 0, answered: pa?.answered ?? 0 },
        b: { userId: bPlayer.numId, name: bPlayer.name, avatarPreset: bPlayer.avatarPreset, avatarUrl: null, score: pb?.score ?? 0, correct: pb?.correct ?? 0, answered: pb?.answered ?? 0 },
        winnerUserId: m.result?.winnerId ? playerOf(m.result.winnerId).numId : null,
        isMine: m.aId === me.userId || m.bId === me.userId,
      };
    });
  const myEntry = derived.entries.find((e) => e.userId === me.userId);
  const myOpenMatch = derived.matches.find(
    (m) => !m.result && (m.aId === me.userId || m.bId === me.userId),
  );
  return {
    ok: true,
    weekStart,
    weekEnd,
    isCurrentWeek: weekStart === currentWeek,
    joined,
    myState: !myEntry ? "none" : myEntry.champion ? "champion" : myEntry.eliminated ? "eliminated" : "playing",
    myMatchId: myOpenMatch?.id ?? null,
    champion: derived.champion ? personOf(derived.champion) : null,
    entries,
    matches,
  };
}

const tourneyQuestionsCache = new Map<number, Promise<BankQuestion[]>>();
function tourneyQuestions(match: RtTMatchInfo): Promise<BankQuestion[]> {
  const have = tourneyQuestionsCache.get(match.id);
  if (have) return have;
  const p = sampleBank({ bankId: match.bankId, count: TOURNAMENT_QUESTION_COUNT, seed: match.seed })
    .then((r) => r.questions)
    .catch(() => [] as BankQuestion[]);
  tourneyQuestionsCache.set(match.id, p);
  return p;
}

export async function rtGetTournamentMatch(
  me: SocialPlayer,
  matchId: number,
  today: string,
): Promise<{ ok: boolean; error: string | null; match: Record<string, unknown> | null }> {
  activeUserId = me.userId;
  const store = loadTourney(me.userId);
  const match = store.matches[matchId];
  if (!match || (match.aId !== me.userId && match.bId !== me.userId)) {
    return { ok: false, error: "match_not_found", match: null };
  }
  await openTournamentWeek(me, match.weekStart, store.joined.includes(match.weekStart));
  const fresh = loadTourney(me.userId);
  const result = fresh.results[matchId] ?? null;
  const isA = match.aId === me.userId;
  const opponentId = isA ? match.bId : match.aId;
  const entries = fresh.entries[match.weekStart] ?? [];
  const playerOf = (uid: string): SocialPlayer =>
    entries.find((e) => e.userId === uid) ?? (uid === me.userId ? me : { userId: uid, numId: 0, name: "", avatarPreset: null, points: 0, level: 1, rankTier: "bronze", grade: null });
  const questions = await tourneyQuestions(match);
  const myProgress = fresh.progress[matchId]?.[me.userId];
  const oppProgress = fresh.progress[matchId]?.[opponentId];
  const myAnswers = fresh.myAnswers[matchId] ?? [];
  const side = (player: SocialPlayer, prog: RtTProgress | undefined) => ({
    name: player.name,
    avatarPreset: player.avatarPreset,
    avatarUrl: null,
    score: prog?.score ?? 0,
    correct: prog?.correct ?? 0,
    answered: prog?.answered ?? 0,
    finished: (prog?.answered ?? 0) >= TOURNAMENT_QUESTION_COUNT,
  });
  void today;
  return {
    ok: true,
    error: null,
    match: {
      id: match.id,
      round: match.round,
      bankId: match.bankId,
      subject: match.bankId.split("-").slice(1).join("-"),
      grade: match.bankId.split("-")[0] ?? "",
      status: result ? "finished" : "active",
      me: side(playerOf(me.userId), myProgress),
      opponent: side(playerOf(opponentId), oppProgress),
      winner: !result || !result.winnerId ? null : result.winnerId === me.userId ? "me" : "opponent",
      questions: questions.map((q) => ({ q: q.q, options: q.options })),
      myAnswers: myAnswers.map((a) => ({
        qIndex: a.qIndex,
        chosen: a.chosen,
        correct: a.correct,
        points: a.points,
        correctAnswer: questions[a.qIndex]?.answer ?? -1,
      })),
      questionCount: TOURNAMENT_QUESTION_COUNT,
      questionSeconds: TOURNAMENT_QUESTION_SECONDS,
    },
  };
}

function finishTourneyMatchIfDone(me: SocialPlayer, store: RtTournamentStore, match: RtTMatchInfo): void {
  if (store.results[match.id]) return;
  const per = store.progress[match.id] ?? {};
  const pa = per[match.aId];
  const pb = per[match.bId];
  if (!pa || !pb || pa.answered < TOURNAMENT_QUESTION_COUNT || pb.answered < TOURNAMENT_QUESTION_COUNT) return;
  let winnerId: string;
  if (pa.score !== pb.score) winnerId = pa.score > pb.score ? match.aId : match.bId;
  else if (pa.correct !== pb.correct) winnerId = pa.correct > pb.correct ? match.aId : match.bId;
  else if (pa.totalElapsedMs !== pb.totalElapsedMs) winnerId = pa.totalElapsedMs < pb.totalElapsedMs ? match.aId : match.bId;
  else {
    const aPlayer = (store.entries[match.weekStart] ?? []).find((e) => e.userId === match.aId);
    const bPlayer = (store.entries[match.weekStart] ?? []).find((e) => e.userId === match.bId);
    winnerId = (aPlayer?.numId ?? 0) <= (bPlayer?.numId ?? 0) ? match.aId : match.bId;
  }
  const result: RtTResult = {
    matchId: match.id,
    winnerId,
    aScore: pa.score,
    bScore: pb.score,
    aCorrect: pa.correct,
    bCorrect: pb.correct,
  };
  store.results[match.id] = result;
  saveTourney(me.userId, store);
  broadcast(tourneyTopic(match.weekStart), "match_result", { result });
  awardMyOutcomes(me, store, match.weekStart);
}

export async function rtSubmitTournamentAnswer(
  me: SocialPlayer,
  matchId: number,
  qIndex: number,
  chosen: number,
  elapsedMs: number,
  today: string,
): Promise<{ ok: boolean; error: string | null; correct: boolean | null; correctAnswer: number | null; points: number; myScore: number; myAnswered: number; matchFinished: boolean; winner: string | null }> {
  activeUserId = me.userId;
  const fail = { ok: false, correct: null, correctAnswer: null, points: 0, myScore: 0, myAnswered: 0, matchFinished: false, winner: null };
  const store = loadTourney(me.userId);
  const match = store.matches[matchId];
  if (!match || (match.aId !== me.userId && match.bId !== me.userId)) {
    return { ...fail, error: "match_not_found" };
  }
  if (store.results[matchId]) return { ...fail, error: "match_not_active" };
  const questions = await tourneyQuestions(match);
  const question = questions[qIndex];
  if (!question) return { ...fail, error: "match_not_found" };
  const myAnswers = store.myAnswers[matchId] ?? [];
  const existing = myAnswers.find((a) => a.qIndex === qIndex);
  const myProgress = store.progress[matchId]?.[me.userId];
  if (existing) {
    return {
      ok: true, error: null, correct: existing.correct, correctAnswer: question.answer, points: existing.points,
      myScore: myProgress?.score ?? 0, myAnswered: myProgress?.answered ?? 0, matchFinished: false, winner: null,
    };
  }
  const clamped = Math.max(0, Math.min(elapsedMs, TOURNAMENT_QUESTION_SECONDS * 1000 + 5000));
  const correct = chosen === question.answer;
  const points = duelPointsFor(correct, clamped, TOURNAMENT_QUESTION_SECONDS);
  myAnswers.push({ qIndex, chosen, correct, points, elapsedMs: clamped });
  store.myAnswers[matchId] = myAnswers;
  const progress: RtTProgress = {
    score: myAnswers.reduce((s, a) => s + a.points, 0),
    correct: myAnswers.reduce((s, a) => s + (a.correct ? 1 : 0), 0),
    answered: myAnswers.length,
    totalElapsedMs: myAnswers.reduce((s, a) => s + a.elapsedMs, 0),
  };
  const per = store.progress[matchId] ?? {};
  per[me.userId] = progress;
  store.progress[matchId] = per;
  saveTourney(me.userId, store);
  void openTournamentWeek(me, match.weekStart, store.joined.includes(match.weekStart));
  broadcast(tourneyTopic(match.weekStart), "match_progress", { matchId, userId: me.userId, progress });
  finishTourneyMatchIfDone(me, store, match);
  const result = loadTourney(me.userId).results[matchId] ?? null;
  void today;
  return {
    ok: true,
    error: null,
    correct,
    correctAnswer: question.answer,
    points,
    myScore: progress.score,
    myAnswered: progress.answered,
    matchFinished: result !== null,
    winner: result?.winnerId ? (result.winnerId === me.userId ? "me" : "opponent") : null,
  };
}
