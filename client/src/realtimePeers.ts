// ============================================================================
// المبارزات وسباق الكلمات وغرف المذاكرة في نسخة GitHub Pages — live
// duels, word races and group study rooms over Supabase Realtime (no
// platform server, no new tables), the same transport the Pages
// edition's board matches, contests and tournament already use.
//
// The hosted edition runs these on the platform server with its own
// database and server-side grading. The Pages edition has no server,
// so each game lives on a broadcast channel named after its code
// (`emtehanak-duel-<CODE>`, `emtehanak-race-<CODE>`,
// `emtehanak-room-<CODE>`):
//  • the host's presence payload carries the game seed and bank, so
//    every client samples the IDENTICAL questions from the shipped
//    banks (staticBanks.ts — the same seeded sampler as the server)
//    and grades locally against the same answer key the server
//    would re-derive;
//  • players broadcast their score after every answer, each client
//    settles the game with the hosted edition's exact finish rules
//    (both done, or the time cap) and winner rules (score, then
//    correct count, then total answer time);
//  • pool points follow the owner's anti-farming rule exactly:
//    friends play for fun (0 points either way); against a
//    non-friend a duel/race win pays a flat 10, a draw 5, and a loss
//    −1/−2/−5 by school stage; a finished study room pays each member
//    their correct count. Awards go through the hooks staticBackend
//    registers, into the same points pool with the same dedupe refs
//    as the server (`duel:<id>`, `wordrace:<id>`, `studyroom:<id>`).
//  • public word races are advertised by their hosts in one shared
//    lobby presence channel, so the open-races lobby and quick race
//    work like the hosted edition.
//
// Honest limits (also in PUBLISHING.md): the two (or more) players
// must be online at the same time — nothing is stored on a server,
// so a game lives in the participants' browsers (each device keeps
// its own copy in localStorage for history/resume); opponents'
// clients are trusted to follow the protocol (questions and grading
// come from the shared seeded banks, but there is no referee
// server); and a waiting game whose host has gone away cannot be
// joined — joining by code waits for the host's presence and answers
// with the server's own `duel_not_found` / `race_not_found` /
// `room_not_found` error when it never appears.
// ============================================================================

import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabasePublic";
import { sampleBank, type BankQuestion } from "./staticBanks";
import type { SocialPlayer } from "./realtimeSocial";

// ---------- hooks (registered by staticBackend) ----------

export interface PeerHooks {
  /** Awards pool points (deduped by ref) in the static backend;
   *  returns the points recorded for that ref. */
  award: (a: { gameType: string; points: number; ref: string; subject: string; correct?: number; total?: number; localDate: string }) => number;
  notify: (kind: string, ref: string, meta?: Record<string, string>) => void;
  today: () => string;
  /** True when the other account is on the caller's friends list
   *  (the anti-farming check, read from the shared friendships). */
  isFriend: (otherUserId: string) => Promise<boolean>;
  /** Points already recorded locally for a pool ref, if any. */
  pointsForRef: (ref: string) => number | null;
}

let hooks: PeerHooks | null = null;
export function setPeerHooks(h: PeerHooks): void {
  hooks = h;
}

// ---------- shared helpers ----------

function hashNum(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 2_000_000_000 + 1;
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

type StageKey = "prim" | "prep" | "sec";
function stageKeyOf(stage: string | null | undefined): StageKey {
  return stage === "prim" || stage === "prep" ? stage : "sec";
}
const STAGE_LOSS_POINTS: Record<StageKey, number> = { prim: -1, prep: -2, sec: -5 };

/** The hosted edition's online-match award (onlineMatchPoints):
 *  friends play for fun (0); against a non-friend a win pays a flat
 *  10, a draw a flat 5, and a loss follows the player's stage. */
function onlineMatchPoints(outcome: "win" | "draw" | "loss", stage: string | null | undefined, vsFriend: boolean): number {
  if (vsFriend) return 0;
  if (outcome === "win") return 10;
  if (outcome === "draw") return 5;
  return STAGE_LOSS_POINTS[stageKeyOf(stage)];
}

function stageOfGrade(grade: string | null): string {
  return (grade ?? "").replace(/[0-9]/g, "");
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => window.setTimeout(r, ms));
}

// ---------- the realtime socket (Phoenix protocol, one shared socket) ----------
//
// Same framing as realtimeMatch.ts / realtimeSocial.ts (kept separate
// so the transports can evolve independently).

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
  // Test hook only: the two-process verification harness points the
  // socket at a local Phoenix-semantics mock via this global.
  // Nothing in production ever sets it.
  const override = (globalThis as { __EMTEHANAK_RT_WS_URL__?: string }).__EMTEHANAK_RT_WS_URL__;
  if (override) return override;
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

/** Polls a channel's presence until `pick` finds what the caller is
 *  waiting for (usually the host's meta) or the timeout passes. */
async function waitForPresence<T>(
  topic: string,
  pick: (players: { key: string; payload: Record<string, unknown> }[]) => T | null,
  timeoutMs: number,
): Promise<T | null> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const found = pick(presenceList(topic));
    if (found) return found;
    if (Date.now() >= deadline) return null;
    await sleep(250);
  }
}

// Handlers are created ONCE per topic (the game screens poll every
// couple of seconds — re-registering closures each time would pile
// up duplicate handlers). They act for the session's signed-in
// account, kept in `activeUserId` by every public entry point.
let activeUserId = "";

// ============================================================================
// Two-player live games — duels and word races share one engine
// ============================================================================
//
// Both games are: a host creates a waiting game on a code channel, a
// guest joins by code, the game starts at once, both players answer
// the same seeded set at their own pace, and the finish/winner/points
// rules are the hosted edition's. They differ only in content source
// (bank questions vs the built-in word list), counts, clocks and caps.

interface RtAnswer {
  qIndex: number;
  chosen: number;
  correct: boolean;
  points: number;
  elapsedMs: number;
}

interface RtScore {
  player: SocialPlayer;
  isHost: boolean;
  score: number;
  correct: number;
  answered: number;
  totalElapsedMs: number;
  awardedPoints: number | null;
}

type TwoKind = "duel" | "race";

interface TwoGame {
  kind: TwoKind;
  id: number;
  code: string;
  bankId: string;
  stage: string;
  grade: string;
  subject: string;
  visibility: "code" | "public";
  seed: number;
  hostId: string;
  status: "waiting" | "active" | "finished" | "cancelled";
  createdAt: number;
  startedAt: number | null;
  finishedAt: number | null;
  players: Record<string, RtScore>;
  myAnswers: RtAnswer[];
  winnerId: string | null;
  settled: boolean;
}

const TWO_CONFIG: Record<TwoKind, {
  count: number;
  seconds: number;
  activeCapMs: number;
  waitingCapMs: number | null;
  topicPrefix: string;
  storePrefix: string;
  refPrefix: string;
  gameType: string;
}> = {
  duel: {
    count: 10, seconds: 15, activeCapMs: 10 * 60 * 1000, waitingCapMs: null,
    topicPrefix: "duel", storePrefix: "emtehanak.rt.duels.v1.", refPrefix: "duel", gameType: "duel",
  },
  race: {
    count: 12, seconds: 10, activeCapMs: 5 * 60 * 1000, waitingCapMs: 30 * 60 * 1000,
    topicPrefix: "race", storePrefix: "emtehanak.rt.races.v1.", refPrefix: "wordrace", gameType: "wordrace",
  },
};

function twoTopic(kind: TwoKind, code: string): string {
  return `realtime:emtehanak-${TWO_CONFIG[kind].topicPrefix}-${code}`;
}
function twoId(kind: TwoKind, code: string): number {
  return hashNum(`emtehanak-${kind}:${code}`);
}

function loadTwo(userId: string, kind: TwoKind): TwoGame[] {
  try {
    const raw = localStorage.getItem(`${TWO_CONFIG[kind].storePrefix}${userId}`);
    const parsed = raw ? (JSON.parse(raw) as TwoGame[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
function saveTwo(userId: string, kind: TwoKind, rows: TwoGame[]): void {
  try {
    localStorage.setItem(`${TWO_CONFIG[kind].storePrefix}${userId}`, JSON.stringify(rows.slice(0, 30)));
  } catch { /* storage unavailable */ }
}
function upsertTwo(userId: string, game: TwoGame): void {
  const all = loadTwo(userId, game.kind);
  const idx = all.findIndex((g) => g.id === game.id);
  if (idx >= 0) all[idx] = game;
  else all.unshift(game);
  saveTwo(userId, game.kind, all);
}
function findTwo(userId: string, kind: TwoKind, id: number): TwoGame | null {
  return loadTwo(userId, kind).find((g) => g.id === id) ?? null;
}
function findTwoByCode(userId: string, kind: TwoKind, code: string): TwoGame | null {
  return loadTwo(userId, kind).find((g) => g.code === code) ?? null;
}

/** Sync helper for the certificates surface: my finished-duel wins
 *  recorded on THIS device (the duel-champion certificates). */
export function readDuelWins(userId: string): number {
  return loadTwo(userId, "duel").filter(
    (g) => g.status === "finished" && g.winnerId === userId,
  ).length;
}

function twoSnapshot(g: TwoGame): Record<string, unknown> {
  return {
    id: g.id, code: g.code, bankId: g.bankId, grade: g.grade, subject: g.subject,
    visibility: g.visibility, seed: g.seed, hostId: g.hostId, status: g.status,
    createdAt: g.createdAt, startedAt: g.startedAt, finishedAt: g.finishedAt,
    winnerId: g.winnerId, players: g.players,
  };
}

function mergeTwoSnapshot(mine: TwoGame, snap: Record<string, unknown>): void {
  const statusOrder = { waiting: 0, active: 1, finished: 2, cancelled: 2 };
  const snapStatus = (typeof snap.status === "string" ? snap.status : mine.status) as TwoGame["status"];
  if (statusOrder[snapStatus] > statusOrder[mine.status]) mine.status = snapStatus;
  if (typeof snap.startedAt === "number" && snap.startedAt) mine.startedAt = snap.startedAt;
  if (typeof snap.finishedAt === "number" && snap.finishedAt) mine.finishedAt = snap.finishedAt;
  if (typeof snap.seed === "number" && snap.seed) mine.seed = snap.seed;
  if (typeof snap.winnerId === "string") mine.winnerId = snap.winnerId;
  const players = (snap.players ?? {}) as Record<string, RtScore>;
  for (const [uid, p] of Object.entries(players)) {
    const cur = mine.players[uid];
    if (!cur) mine.players[uid] = p;
    else if (p.answered >= cur.answered) {
      mine.players[uid] = {
        ...cur,
        score: p.score, correct: p.correct, answered: p.answered,
        totalElapsedMs: p.totalElapsedMs, awardedPoints: p.awardedPoints ?? cur.awardedPoints,
      };
    }
  }
}

const twoHandlersByTopic = new Map<string, { onBroadcast: BroadcastHandler; onPresence: PresenceHandler }>();
const twoSyncAskedAt = new Map<number, number>();

function twoHandlersFor(kind: TwoKind, code: string): { onBroadcast: BroadcastHandler; onPresence: PresenceHandler } {
  const topic = twoTopic(kind, code);
  const have = twoHandlersByTopic.get(topic);
  if (have) return have;
  const onBroadcast = (msg: BroadcastMsg) => {
    const userId = activeUserId;
    if (!userId) return;
    const p = msg.payload;
    const gameId = typeof p.gameId === "number" ? p.gameId : 0;
    const game = findTwo(userId, kind, gameId);
    if (!game) return;
    if (msg.event === "start") {
      if (game.status === "waiting") {
        game.status = "active";
        game.startedAt = typeof p.startedAt === "number" ? p.startedAt : Date.now();
      }
      upsertTwo(userId, game);
    } else if (msg.event === "score") {
      const uid = String(p.userId ?? "");
      const row = game.players[uid];
      if (row && typeof p.answered === "number" && p.answered >= row.answered) {
        row.score = Number(p.score ?? row.score);
        row.correct = Number(p.correct ?? row.correct);
        row.answered = p.answered;
        row.totalElapsedMs = Number(p.totalElapsedMs ?? row.totalElapsedMs);
        upsertTwo(userId, game);
      }
    } else if (msg.event === "forfeit") {
      const by = String(p.by ?? "");
      if (game.status === "active" && by && by !== userId) {
        const other = Object.keys(game.players).find((u) => u !== by) ?? null;
        game.status = "finished";
        game.winnerId = other;
        game.finishedAt = Date.now();
        upsertTwo(userId, game);
        void settleTwo(game, userId);
      }
    } else if (msg.event === "cancel") {
      if (game.status === "waiting") {
        game.status = "cancelled";
        upsertTwo(userId, game);
      }
    } else if (msg.event === "sync_state" && p.snapshot) {
      mergeTwoSnapshot(game, p.snapshot as Record<string, unknown>);
      upsertTwo(userId, game);
    } else if (msg.event === "sync_request") {
      broadcast(topic, "sync_state", { gameId: game.id, snapshot: twoSnapshot(game) });
    }
  };
  const onPresence = (players: { key: string; payload: Record<string, unknown> }[]) => {
    const userId = activeUserId;
    if (!userId) return;
    const game = findTwoByCode(userId, kind, code);
    if (!game) return;
    let touched = false;
    for (const { payload } of players) {
      const player = payload.player as SocialPlayer | undefined;
      if (!player || String(payload.code ?? "") !== code) continue;
      const cur = game.players[player.userId];
      game.players[player.userId] = {
        player,
        isHost: Boolean(payload.isHost),
        score: cur?.score ?? 0,
        correct: cur?.correct ?? 0,
        answered: cur?.answered ?? 0,
        totalElapsedMs: cur?.totalElapsedMs ?? 0,
        awardedPoints: cur?.awardedPoints ?? null,
      };
      touched = true;
      if (payload.isHost) {
        if (typeof payload.seed === "number" && payload.seed) game.seed = payload.seed;
        if (typeof payload.bankId === "string" && payload.bankId) {
          game.bankId = payload.bankId;
          game.grade = game.bankId.split("-")[0] ?? "";
          game.subject = game.bankId.split("-").slice(1).join("-");
          game.stage = stageOfGrade(game.grade);
        }
        if (typeof payload.startedAt === "number" && payload.startedAt) {
          game.startedAt = payload.startedAt;
          if (game.status === "waiting") game.status = "active";
        }
      }
    }
    // The host starts the game the moment a guest is present.
    if (
      touched && game.hostId === userId && game.status === "waiting" &&
      Object.keys(game.players).length >= 2
    ) {
      game.status = "active";
      game.startedAt = Date.now();
      broadcast(topic, "start", { gameId: game.id, startedAt: game.startedAt });
      retrack(topic, twoPresencePayload(game, game.players[userId]!.player));
      if (game.kind === "race") retrack(RACE_LOBBY_TOPIC, { player: game.players[userId]!.player, race: null });
    }
    if (touched) upsertTwo(userId, game);
  };
  const handlers = { onBroadcast, onPresence };
  twoHandlersByTopic.set(topic, handlers);
  return handlers;
}

function twoPresencePayload(game: TwoGame, me: SocialPlayer): Record<string, unknown> {
  const isHost = game.hostId === me.userId;
  return {
    player: me,
    code: game.code,
    isHost,
    seed: isHost ? game.seed : undefined,
    bankId: isHost ? game.bankId : undefined,
    startedAt: isHost ? game.startedAt : undefined,
  };
}

async function openTwoRoom(me: SocialPlayer, game: TwoGame): Promise<boolean> {
  activeUserId = me.userId;
  const { onBroadcast, onPresence } = twoHandlersFor(game.kind, game.code);
  const ok = await openChannel(twoTopic(game.kind, game.code), me, twoPresencePayload(game, me), onBroadcast, onPresence);
  const last = twoSyncAskedAt.get(game.id) ?? 0;
  if (Date.now() - last > 10_000) {
    twoSyncAskedAt.set(game.id, Date.now());
    broadcast(twoTopic(game.kind, game.code), "sync_request", { gameId: game.id });
  }
  return ok;
}

/** Closes a game by the hosted edition's finish rules and awards MY
 *  pool points (each player's own client awards theirs). */
async function settleTwo(game: TwoGame, userId: string): Promise<void> {
  const cfg = TWO_CONFIG[game.kind];
  if (game.status === "waiting") {
    if (cfg.waitingCapMs !== null && Date.now() - game.createdAt > cfg.waitingCapMs) {
      game.status = "cancelled";
      upsertTwo(userId, game);
    }
    return;
  }
  if (game.status !== "active") return;
  const rows = Object.values(game.players);
  const me = game.players[userId];
  if (!me) return;
  const bothDone = rows.length >= 2 && rows.every((r) => r.answered >= cfg.count);
  const capped = game.startedAt !== null && Date.now() - game.startedAt > cfg.activeCapMs;
  if (!bothDone && !capped && game.winnerId === null) return;
  if (game.status === "active") {
    game.status = "finished";
    game.finishedAt = Date.now();
  }
  if (game.winnerId === null && rows.length >= 2) {
    const [a, b] = [rows[0]!, rows[1]!];
    if (a.score !== b.score) game.winnerId = a.score > b.score ? a.player.userId : b.player.userId;
    else if (a.correct !== b.correct) game.winnerId = a.correct > b.correct ? a.player.userId : b.player.userId;
    else {
      // Unanswered questions count the full question time: a player
      // who never answered must not win the speed tie-break at 0 ms.
      const eff = (r: typeof a) => r.totalElapsedMs + Math.max(0, cfg.count - r.answered) * cfg.seconds * 1000;
      if (eff(a) !== eff(b)) game.winnerId = eff(a) < eff(b) ? a.player.userId : b.player.userId;
    }
  }
  if (!game.settled && hooks) {
    const opp = rows.find((r) => r.player.userId !== userId);
    if (opp) {
      game.settled = true;
      const outcome: "win" | "draw" | "loss" =
        game.winnerId === null ? "draw" : game.winnerId === userId ? "win" : "loss";
      const vsFriend = await hooks.isFriend(opp.player.userId).catch(() => false);
      const points = onlineMatchPoints(outcome, stageOfGrade(me.player.grade), vsFriend);
      const awarded = hooks.award({
        gameType: cfg.gameType,
        points,
        ref: `${cfg.refPrefix}:${game.id}`,
        subject: game.subject,
        correct: outcome === "win" ? 1 : 0,
        total: 1,
        localDate: hooks.today(),
      });
      me.awardedPoints = awarded;
    }
  }
  upsertTwo(userId, game);
}

function twoPlayerBlock(row: RtScore, count: number): { name: string; avatarPreset: string | null; score: number; correct: number; answered: number; finished: boolean } {
  return {
    name: row.player.name,
    avatarPreset: row.player.avatarPreset,
    score: row.score,
    correct: row.correct,
    answered: row.answered,
    finished: row.answered >= count,
  };
}

// ---------- content: bank questions (duels) ----------

const duelQuestionsCache = new Map<number, Promise<BankQuestion[]>>();
function duelQuestions(game: TwoGame): Promise<BankQuestion[]> {
  const have = duelQuestionsCache.get(game.id);
  if (have) return have;
  const p = sampleBank({ bankId: game.bankId, count: TWO_CONFIG.duel.count, seed: game.seed })
    .then((r) => r.questions)
    .catch(() => [] as BankQuestion[]);
  duelQuestionsCache.set(game.id, p);
  return p;
}

// ---------- content: word-race rounds (the server's own derivation) ----------
//
// Copied verbatim from server/src/actions.ts (WORD_RACE_WORDS +
// wordRaceRounds): one seed deals both players the identical 12
// rounds, so grading here matches the hosted edition exactly.

const WORD_RACE_COUNT = 12;

const WORD_RACE_WORDS: readonly (readonly [string, string])[] = [
  ["apple", "تفاحة"], ["book", "كتاب"], ["school", "مدرسة"], ["teacher", "معلم"],
  ["student", "طالب"], ["friend", "صديق"], ["family", "عائلة"], ["house", "بيت"],
  ["water", "ماء"], ["bread", "خبز"], ["sun", "شمس"], ["moon", "قمر"],
  ["star", "نجمة"], ["tree", "شجرة"], ["flower", "زهرة"], ["bird", "طائر"],
  ["cat", "قطة"], ["dog", "كلب"], ["horse", "حصان"], ["fish", "سمكة"],
  ["happy", "سعيد"], ["sad", "حزين"], ["big", "كبير"], ["small", "صغير"],
  ["fast", "سريع"], ["slow", "بطيء"], ["hot", "حار"], ["cold", "بارد"],
  ["day", "يوم"], ["night", "ليل"], ["morning", "صباح"], ["evening", "مساء"],
  ["red", "أحمر"], ["blue", "أزرق"], ["green", "أخضر"], ["yellow", "أصفر"],
  ["white", "أبيض"], ["black", "أسود"], ["door", "باب"], ["window", "نافذة"],
  ["table", "طاولة"], ["chair", "كرسي"], ["pen", "قلم"], ["pencil", "قلم رصاص"],
  ["bag", "حقيبة"], ["key", "مفتاح"], ["car", "سيارة"], ["bus", "حافلة"],
  ["train", "قطار"], ["ship", "سفينة"], ["plane", "طائرة"], ["road", "طريق"],
  ["city", "مدينة"], ["village", "قرية"], ["river", "نهر"], ["sea", "بحر"],
  ["mountain", "جبل"], ["rain", "مطر"], ["wind", "رياح"], ["cloud", "سحابة"],
  ["king", "ملك"], ["queen", "ملكة"], ["doctor", "طبيب"], ["farmer", "فلاح"],
  ["cook", "طباخ"], ["driver", "سائق"], ["singer", "مغني"], ["player", "لاعب"],
  ["eat", "يأكل"], ["drink", "يشرب"], ["read", "يقرأ"], ["write", "يكتب"],
  ["run", "يجري"], ["walk", "يمشي"], ["sleep", "ينام"], ["play", "يلعب"],
  ["learn", "يتعلم"], ["teach", "يعلّم"], ["open", "يفتح"], ["close", "يغلق"],
  ["love", "حب"], ["peace", "سلام"], ["work", "عمل"], ["money", "مال"],
  ["time", "وقت"], ["year", "سنة"], ["week", "أسبوع"], ["hour", "ساعة"],
  ["hand", "يد"], ["eye", "عين"], ["head", "رأس"], ["heart", "قلب"],
  ["milk", "حليب"], ["egg", "بيضة"], ["rice", "أرز"], ["cake", "كعكة"],
  ["garden", "حديقة"], ["market", "سوق"], ["hospital", "مستشفى"], ["library", "مكتبة"],
  ["summer", "صيف"], ["winter", "شتاء"], ["spring", "ربيع"], ["autumn", "خريف"],
  ["beautiful", "جميل"], ["strong", "قوي"], ["weak", "ضعيف"], ["rich", "غني"],
  ["poor", "فقير"], ["young", "شاب"], ["old", "عجوز"], ["new", "جديد"],
  ["easy", "سهل"], ["difficult", "صعب"], ["clean", "نظيف"], ["kind", "طيب"],
] as const;

interface WordRound { prompt: string; direction: "en" | "ar"; options: string[]; answer: number }

function wordRaceRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function wordRaceRounds(seed: number): WordRound[] {
  const rand = wordRaceRng(seed);
  const pool = WORD_RACE_WORDS.map((_, i) => i);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = pool[i]!;
    pool[i] = pool[j]!;
    pool[j] = tmp;
  }
  const picked = pool.slice(0, WORD_RACE_COUNT);
  return picked.map((wordIdx, roundIdx) => {
    const direction: "en" | "ar" = roundIdx % 2 === 0 ? "en" : "ar";
    const pair = WORD_RACE_WORDS[wordIdx]!;
    const correctText = direction === "en" ? pair[1] : pair[0];
    const distractors: string[] = [];
    const used = new Set<number>([wordIdx]);
    while (distractors.length < 3) {
      const cand = Math.floor(rand() * WORD_RACE_WORDS.length);
      if (used.has(cand)) continue;
      used.add(cand);
      const text = direction === "en" ? WORD_RACE_WORDS[cand]![1] : WORD_RACE_WORDS[cand]![0];
      if (text !== correctText && !distractors.includes(text)) distractors.push(text);
    }
    const options = [...distractors];
    const answer = Math.floor(rand() * 4);
    options.splice(answer, 0, correctText);
    return { prompt: direction === "en" ? pair[0] : pair[1], direction, options, answer };
  });
}

function speedPoints(correct: boolean, elapsedMs: number, seconds: number): number {
  if (!correct) return 0;
  const frac = Math.max(0, Math.min(1, 1 - elapsedMs / (seconds * 1000)));
  return 100 + Math.round(50 * frac);
}

// ---------- two-player public API (mirrors the server actions) ----------

function newTwoGame(me: SocialPlayer, kind: TwoKind, bankId: string, visibility: "code" | "public"): TwoGame {
  const code = randomCode();
  const grade = bankId.split("-")[0] ?? "";
  return {
    kind,
    id: twoId(kind, code),
    code,
    bankId,
    stage: stageOfGrade(grade),
    grade,
    subject: kind === "race" ? "english" : bankId.split("-").slice(1).join("-"),
    visibility,
    seed: randomSeed(),
    hostId: me.userId,
    status: "waiting",
    createdAt: Date.now(),
    startedAt: null,
    finishedAt: null,
    players: {
      [me.userId]: { player: me, isHost: true, score: 0, correct: 0, answered: 0, totalElapsedMs: 0, awardedPoints: null },
    },
    myAnswers: [],
    winnerId: null,
    settled: false,
  };
}

function cancelMyWaitingTwo(me: SocialPlayer, kind: TwoKind): void {
  for (const g of loadTwo(me.userId, kind)) {
    if (g.hostId === me.userId && g.status === "waiting") {
      g.status = "cancelled";
      upsertTwo(me.userId, g);
      broadcast(twoTopic(kind, g.code), "cancel", { gameId: g.id });
      if (kind === "race" && g.visibility === "public") {
        retrack(RACE_LOBBY_TOPIC, { player: me, race: null });
      }
    }
  }
}

async function createTwo(me: SocialPlayer, kind: TwoKind, bankId: string, visibility: "code" | "public"): Promise<TwoGame> {
  cancelMyWaitingTwo(me, kind);
  const game = newTwoGame(me, kind, bankId, visibility);
  upsertTwo(me.userId, game);
  await openTwoRoom(me, game);
  if (kind === "race") await openRaceLobby(me, game.visibility === "public" && game.status === "waiting" ? game : null);
  return game;
}

/** Joins a waiting game by code. The guest learns the game from the
 *  host's presence meta; when no host appears on the channel the game
 *  does not exist (or its host is gone) — the server's not_found. */
async function joinTwo(me: SocialPlayer, kind: TwoKind, rawCode: string): Promise<{ game: TwoGame | null; error: string | null }> {
  const code = rawCode.trim().toUpperCase();
  const notFound = kind === "duel" ? "duel_not_found" : "race_not_found";
  const full = kind === "duel" ? "duel_full" : "race_full";
  const own = kind === "duel" ? "duel_own" : "race_own";
  const existing = findTwoByCode(me.userId, kind, code);
  if (existing && existing.hostId === me.userId) return { game: null, error: own };
  if (existing && existing.players[me.userId] && existing.status !== "cancelled") {
    return { game: existing, error: null };
  }
  const stub: TwoGame = existing ?? {
    kind,
    id: twoId(kind, code),
    code,
    bankId: "",
    stage: "",
    grade: "",
    subject: kind === "race" ? "english" : "",
    visibility: "code",
    seed: 0,
    hostId: "",
    status: "waiting",
    createdAt: Date.now(),
    startedAt: null,
    finishedAt: null,
    players: {
      [me.userId]: { player: me, isHost: false, score: 0, correct: 0, answered: 0, totalElapsedMs: 0, awardedPoints: null },
    },
    myAnswers: [],
    winnerId: null,
    settled: false,
  };
  if (!existing) upsertTwo(me.userId, stub);
  const topic = twoTopic(kind, code);
  const { onBroadcast, onPresence } = twoHandlersFor(kind, code);
  activeUserId = me.userId;
  await openChannel(topic, me, twoPresencePayload(stub, me), onBroadcast, onPresence);
  const hostMeta = await waitForPresence(topic, (players) => {
    for (const { payload } of players) {
      const player = payload.player as SocialPlayer | undefined;
      if (player && payload.isHost && String(payload.code ?? "") === code) {
        return { player, payload };
      }
    }
    return null;
  }, 7_000);
  if (!hostMeta) {
    // No host on the channel: keep the stub out of the local store so
    // a later retry starts clean.
    if (!existing) {
      const rows = loadTwo(me.userId, kind).filter((g) => g.id !== stub.id);
      saveTwo(me.userId, kind, rows);
    }
    return { game: null, error: notFound };
  }
  const game = findTwoByCode(me.userId, kind, code) ?? stub;
  game.hostId = hostMeta.player.userId;
  const presentOthers = new Set(
    presenceList(topic)
      .map(({ payload }) => (payload.player as SocialPlayer | undefined)?.userId)
      .filter((u): u is string => typeof u === "string" && u !== me.userId && u !== game.hostId),
  );
  if (game.startedAt !== null || presentOthers.size > 0 || (game.status !== "waiting" && game.status !== "active")) {
    if (game.status === "finished" || game.status === "cancelled" || presentOthers.size > 0) {
      return { game: null, error: full };
    }
  }
  if (!game.players[me.userId]) {
    game.players[me.userId] = { player: me, isHost: false, score: 0, correct: 0, answered: 0, totalElapsedMs: 0, awardedPoints: null };
  }
  upsertTwo(me.userId, game);
  // Give the host's presence handler a moment to start the game.
  await sleep(350);
  const fresh = findTwoByCode(me.userId, kind, code) ?? game;
  return { game: fresh, error: null };
}

async function getTwo(me: SocialPlayer, kind: TwoKind, id: number): Promise<TwoGame | null> {
  const game = findTwo(me.userId, kind, id);
  if (!game || !game.players[me.userId]) return null;
  void openTwoRoom(me, game);
  await settleTwo(game, me.userId);
  return findTwo(me.userId, kind, id) ?? game;
}

async function submitTwo(
  me: SocialPlayer,
  kind: TwoKind,
  id: number,
  qIndex: number,
  chosen: number,
  elapsedMs: number,
): Promise<{
  ok: boolean; error: string | null; correct: boolean | null; correctAnswer: number | null;
  points: number; myScore: number; myAnswered: number; finished: boolean;
  winner: "me" | "opponent" | "draw" | null;
}> {
  const fail = { ok: false, correct: null, correctAnswer: null, points: 0, myScore: 0, myAnswered: 0, finished: false, winner: null };
  const notFound = kind === "duel" ? "duel_not_found" : "race_not_found";
  const notActive = kind === "duel" ? "duel_not_active" : "race_not_active";
  const game = findTwo(me.userId, kind, id);
  if (!game || !game.players[me.userId]) return { ...fail, error: notFound };
  if (game.status !== "active") return { ...fail, error: notActive };
  const cfg = TWO_CONFIG[kind];
  const row = game.players[me.userId]!;
  const answerOf = async (): Promise<number | null> => {
    if (kind === "duel") {
      const qs = await duelQuestions(game);
      return qs[qIndex]?.answer ?? null;
    }
    return wordRaceRounds(game.seed)[qIndex]?.answer ?? null;
  };
  const correctAnswer = await answerOf();
  if (correctAnswer === null) return { ...fail, error: notFound };
  const clamped = Math.max(0, Math.min(elapsedMs, cfg.seconds * 1000 + 5000));
  const existingAnswer = game.myAnswers.find((a) => a.qIndex === qIndex);
  if (existingAnswer) {
    await settleTwo(game, me.userId);
    const fresh = findTwo(me.userId, kind, id) ?? game;
    const meRow = fresh.players[me.userId] ?? row;
    return {
      ok: true, error: null,
      correct: existingAnswer.correct, correctAnswer, points: existingAnswer.points,
      myScore: meRow.score, myAnswered: meRow.answered,
      finished: fresh.status === "finished",
      winner: fresh.status !== "finished" || !fresh ? null
        : fresh.winnerId === null ? "draw" : fresh.winnerId === me.userId ? "me" : "opponent",
    };
  }
  const correct = chosen === correctAnswer;
  const points = speedPoints(correct, clamped, cfg.seconds);
  game.myAnswers.push({ qIndex, chosen, correct, points, elapsedMs: clamped });
  row.score += points;
  row.correct += correct ? 1 : 0;
  row.answered += 1;
  row.totalElapsedMs += clamped;
  upsertTwo(me.userId, game);
  broadcast(twoTopic(kind, game.code), "score", {
    gameId: game.id, userId: me.userId,
    score: row.score, correct: row.correct, answered: row.answered, totalElapsedMs: row.totalElapsedMs,
  });
  await settleTwo(game, me.userId);
  const fresh = findTwo(me.userId, kind, id) ?? game;
  const meRow = fresh.players[me.userId] ?? row;
  return {
    ok: true, error: null,
    correct, correctAnswer, points,
    myScore: meRow.score, myAnswered: meRow.answered,
    finished: fresh.status === "finished",
    winner: fresh.status !== "finished"
      ? null
      : fresh.winnerId === null ? "draw" : fresh.winnerId === me.userId ? "me" : "opponent",
  };
}

async function leaveTwo(me: SocialPlayer, kind: TwoKind, id: number): Promise<{ ok: boolean; error: string | null }> {
  const notFound = kind === "duel" ? "duel_not_found" : "race_not_found";
  const game = findTwo(me.userId, kind, id);
  if (!game || !game.players[me.userId]) return { ok: false, error: notFound };
  if (game.status === "waiting") {
    game.status = "cancelled";
    upsertTwo(me.userId, game);
    broadcast(twoTopic(kind, game.code), "cancel", { gameId: game.id });
    if (kind === "race" && game.visibility === "public") {
      retrack(RACE_LOBBY_TOPIC, { player: me, race: null });
    }
  } else if (game.status === "active") {
    const other = Object.keys(game.players).find((u) => u !== me.userId) ?? null;
    game.status = "finished";
    game.winnerId = other;
    game.finishedAt = Date.now();
    upsertTwo(me.userId, game);
    broadcast(twoTopic(kind, game.code), "forfeit", { gameId: game.id, by: me.userId });
    await settleTwo(game, me.userId);
  }
  return { ok: true, error: null };
}

function twoHistory(me: SocialPlayer, kind: TwoKind): TwoGame[] {
  return loadTwo(me.userId, kind)
    .filter((g) => g.status === "finished" && g.players[me.userId])
    .sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0));
}

function twoOpen(me: SocialPlayer, kind: TwoKind): TwoGame | null {
  return loadTwo(me.userId, kind).find(
    (g) => (g.status === "waiting" || g.status === "active") && g.players[me.userId],
  ) ?? null;
}

// ---------- duels: the exported action surface ----------

export async function rtCreateDuel(me: SocialPlayer, bankId: string): Promise<{ ok: boolean; error: string | null; duelId: number | null; code: string | null }> {
  const game = await createTwo(me, "duel", bankId, "code");
  return { ok: true, error: null, duelId: game.id, code: game.code };
}

export async function rtJoinDuel(me: SocialPlayer, code: string): Promise<{ ok: boolean; error: string | null; duelId: number | null }> {
  const { game, error } = await joinTwo(me, "duel", code);
  if (!game) return { ok: false, error, duelId: null };
  return { ok: true, error: null, duelId: game.id };
}

export async function rtGetDuel(me: SocialPlayer, duelId: number): Promise<{ ok: boolean; error: string | null; duel: Record<string, unknown> | null }> {
  const game = await getTwo(me, "duel", duelId);
  if (!game) return { ok: false, error: "duel_not_found", duel: null };
  const cfg = TWO_CONFIG.duel;
  const meRow = game.players[me.userId]!;
  const oppRow = Object.values(game.players).find((r) => r.player.userId !== me.userId) ?? null;
  let questions: { q: string; options: string[] }[] = [];
  let myAnswers: Record<string, unknown>[] = [];
  if (game.status === "active" || game.status === "finished") {
    const sampled = await duelQuestions(game);
    questions = sampled.map((q) => ({ q: q.q, options: q.options }));
    myAnswers = [...game.myAnswers]
      .sort((a, b) => a.qIndex - b.qIndex)
      .map((a) => ({
        qIndex: a.qIndex, chosen: a.chosen, correct: a.correct, points: a.points,
        correctAnswer: sampled[a.qIndex]?.answer ?? -1,
      }));
  }
  const vsFriend = oppRow && hooks ? await hooks.isFriend(oppRow.player.userId).catch(() => false) : false;
  return {
    ok: true,
    error: null,
    duel: {
      id: game.id,
      code: game.code,
      bankId: game.bankId,
      stage: game.stage,
      grade: game.grade,
      subject: game.subject,
      status: game.status,
      isHost: game.hostId === me.userId,
      me: twoPlayerBlock(meRow, cfg.count),
      opponent: oppRow ? twoPlayerBlock(oppRow, cfg.count) : null,
      winner: game.status !== "finished" ? null
        : game.winnerId === null ? "draw" : game.winnerId === me.userId ? "me" : "opponent",
      myPoints: game.status === "finished"
        ? (meRow.awardedPoints ?? (hooks ? hooks.pointsForRef(`duel:${game.id}`) : null))
        : null,
      vsFriend,
      questions,
      myAnswers,
      questionCount: cfg.count,
      questionSeconds: cfg.seconds,
      createdAt: new Date(game.createdAt).toISOString(),
      startedAt: game.startedAt ? new Date(game.startedAt).toISOString() : null,
      finishedAt: game.finishedAt ? new Date(game.finishedAt).toISOString() : null,
    },
  };
}

export async function rtSubmitDuelAnswer(
  me: SocialPlayer, duelId: number, qIndex: number, chosen: number, elapsedMs: number,
): Promise<{ ok: boolean; error: string | null; correct: boolean | null; correctAnswer: number | null; points: number; myScore: number; myAnswered: number; duelFinished: boolean; winner: "me" | "opponent" | "draw" | null }> {
  const r = await submitTwo(me, "duel", duelId, qIndex, chosen, elapsedMs);
  return {
    ok: r.ok, error: r.error, correct: r.correct, correctAnswer: r.correctAnswer,
    points: r.points, myScore: r.myScore, myAnswered: r.myAnswered,
    duelFinished: r.finished, winner: r.winner,
  };
}

export async function rtLeaveDuel(me: SocialPlayer, duelId: number): Promise<{ ok: boolean; error: string | null }> {
  return leaveTwo(me, "duel", duelId);
}

export function rtDuelHistory(me: SocialPlayer): {
  duels: { id: number; subject: string; grade: string; myScore: number; opponentScore: number; opponentName: string; result: "win" | "loss" | "draw"; finishedAt: string | null }[];
  wins: number;
  openDuelId: number | null;
} {
  const finished = twoHistory(me, "duel");
  const open = twoOpen(me, "duel");
  return {
    wins: finished.filter((g) => g.winnerId === me.userId).length,
    openDuelId: open?.id ?? null,
    duels: finished.slice(0, 10).map((g) => {
      const meRow = g.players[me.userId]!;
      const oppRow = Object.values(g.players).find((r) => r.player.userId !== me.userId);
      return {
        id: g.id,
        subject: g.subject,
        grade: g.grade,
        myScore: meRow.score,
        opponentScore: oppRow?.score ?? 0,
        opponentName: oppRow?.player.name ?? "",
        result: g.winnerId === null ? ("draw" as const) : g.winnerId === me.userId ? ("win" as const) : ("loss" as const),
        finishedAt: g.finishedAt ? new Date(g.finishedAt).toISOString() : null,
      };
    }),
  };
}

/** Cancels my still-waiting game of this kind with this code (used
 *  when a friend challenge I sent was declined/cancelled). */
export function rtCloseChallengeEntity(me: SocialPlayer, kind: "duel" | "race", code: string): void {
  const game = findTwoByCode(me.userId, kind, code);
  if (game && game.hostId === me.userId && game.status === "waiting") {
    game.status = "cancelled";
    upsertTwo(me.userId, game);
    broadcast(twoTopic(kind, game.code), "cancel", { gameId: game.id });
    if (kind === "race" && game.visibility === "public") {
      retrack(RACE_LOBBY_TOPIC, { player: me, race: null });
    }
  }
}

// ---------- word races: lobby + the exported action surface ----------

const RACE_LOBBY_TOPIC = "realtime:emtehanak-wordrace-lobby";

interface LobbyRace { id: number; code: string; hostId: string; hostName: string; createdAt: number }

const lobbyHandlers: { onBroadcast: BroadcastHandler; onPresence: PresenceHandler } = {
  onBroadcast: () => undefined,
  onPresence: () => undefined,
};

function lobbyPresencePayload(me: SocialPlayer, myOpenRace: TwoGame | null): Record<string, unknown> {
  return {
    player: me,
    race: myOpenRace
      ? { id: myOpenRace.id, code: myOpenRace.code, createdAt: myOpenRace.createdAt }
      : null,
  };
}

async function openRaceLobby(me: SocialPlayer, myOpenRace: TwoGame | null): Promise<boolean> {
  activeUserId = me.userId;
  return openChannel(RACE_LOBBY_TOPIC, me, lobbyPresencePayload(me, myOpenRace), lobbyHandlers.onBroadcast, lobbyHandlers.onPresence);
}

function lobbyRaces(): LobbyRace[] {
  const out: LobbyRace[] = [];
  const seen = new Set<string>();
  for (const { payload } of presenceList(RACE_LOBBY_TOPIC)) {
    const player = payload.player as SocialPlayer | undefined;
    const race = payload.race as { id?: number; code?: string; createdAt?: number } | null | undefined;
    if (!player || !race || typeof race.id !== "number" || typeof race.code !== "string") continue;
    if (seen.has(player.userId)) continue;
    seen.add(player.userId);
    out.push({
      id: race.id,
      code: race.code,
      hostId: player.userId,
      hostName: player.name,
      createdAt: typeof race.createdAt === "number" ? race.createdAt : Date.now(),
    });
  }
  return out;
}

export async function rtCreateWordRace(me: SocialPlayer): Promise<{ ok: boolean; error: string | null; raceId: number | null; code: string | null }> {
  const game = await createTwo(me, "race", "", "code");
  return { ok: true, error: null, raceId: game.id, code: game.code };
}

/** Creates a PUBLIC waiting race (the friend-challenge and
 *  quick-race paths); visibility is an internal detail — the action
 *  surface creates code races and quick races separately. */
export async function rtCreatePublicWordRace(me: SocialPlayer): Promise<TwoGame> {
  return createTwo(me, "race", "", "public");
}

export async function rtQuickWordRace(me: SocialPlayer): Promise<{ ok: boolean; error: string | null; raceId: number | null; created: boolean }> {
  activeUserId = me.userId;
  const mine = twoOpen(me, "race");
  if (mine && mine.status === "waiting" && mine.visibility === "public" && mine.hostId === me.userId) {
    void openTwoRoom(me, mine);
    void openRaceLobby(me, mine);
    return { ok: true, error: null, raceId: mine.id, created: false };
  }
  await openRaceLobby(me, null);
  await sleep(900);
  const candidates = lobbyRaces()
    .filter((r) => r.hostId !== me.userId)
    .sort((a, b) => a.createdAt - b.createdAt);
  for (const cand of candidates) {
    const { game, error } = await joinTwo(me, "race", cand.code);
    if (game) return { ok: true, error: null, raceId: game.id, created: false };
    if (error === "race_full") continue;
    break;
  }
  const created = await rtCreatePublicWordRace(me);
  return { ok: true, error: null, raceId: created.id, created: true };
}

export async function rtJoinWordRace(me: SocialPlayer, code: string): Promise<{ ok: boolean; error: string | null; raceId: number | null }> {
  const { game, error } = await joinTwo(me, "race", code);
  if (!game) return { ok: false, error, raceId: null };
  return { ok: true, error: null, raceId: game.id };
}

export async function rtListOpenWordRaces(me: SocialPlayer): Promise<{
  races: { id: number; code: string; hostName: string; isMine: boolean; createdAt: string }[];
}> {
  activeUserId = me.userId;
  const mine = twoOpen(me, "race");
  await openRaceLobby(me, mine && mine.status === "waiting" && mine.visibility === "public" ? mine : null);
  await sleep(900);
  const byId = new Map<number, { id: number; code: string; hostName: string; isMine: boolean; createdAt: string }>();
  for (const r of lobbyRaces()) {
    byId.set(r.id, {
      id: r.id, code: r.code, hostName: r.hostName,
      isMine: r.hostId === me.userId,
      createdAt: new Date(r.createdAt).toISOString(),
    });
  }
  if (mine && mine.status === "waiting" && mine.visibility === "public" && !byId.has(mine.id)) {
    byId.set(mine.id, {
      id: mine.id, code: mine.code, hostName: me.name, isMine: true,
      createdAt: new Date(mine.createdAt).toISOString(),
    });
  }
  return { races: [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 20) };
}

export async function rtJoinOpenWordRace(me: SocialPlayer, raceId: number): Promise<{ ok: boolean; error: string | null; raceId: number | null }> {
  activeUserId = me.userId;
  const local = findTwo(me.userId, "race", raceId);
  if (local && local.hostId === me.userId) return { ok: false, error: "race_own", raceId: null };
  if (local?.code) return rtJoinWordRace(me, local.code);
  await openRaceLobby(me, null);
  await sleep(700);
  const found = lobbyRaces().find((r) => r.id === raceId);
  if (!found) return { ok: false, error: "race_not_found", raceId: null };
  if (found.hostId === me.userId) return { ok: false, error: "race_own", raceId: null };
  return rtJoinWordRace(me, found.code);
}

export async function rtGetWordRace(me: SocialPlayer, raceId: number): Promise<{ ok: boolean; error: string | null; race: Record<string, unknown> | null }> {
  const game = await getTwo(me, "race", raceId);
  if (!game) return { ok: false, error: "race_not_found", race: null };
  const cfg = TWO_CONFIG.race;
  const meRow = game.players[me.userId]!;
  const oppRow = Object.values(game.players).find((r) => r.player.userId !== me.userId) ?? null;
  let rounds: WordRound[] = [];
  let myAnswers: Record<string, unknown>[] = [];
  if (game.status === "active" || game.status === "finished") {
    rounds = wordRaceRounds(game.seed);
    myAnswers = [...game.myAnswers]
      .sort((a, b) => a.qIndex - b.qIndex)
      .map((a) => ({
        qIndex: a.qIndex, chosen: a.chosen, correct: a.correct, points: a.points,
        correctAnswer: rounds[a.qIndex]?.answer ?? -1,
      }));
  }
  const vsFriend = oppRow && hooks ? await hooks.isFriend(oppRow.player.userId).catch(() => false) : false;
  return {
    ok: true,
    error: null,
    race: {
      id: game.id,
      code: game.code,
      visibility: game.visibility,
      status: game.status,
      isHost: game.hostId === me.userId,
      me: twoPlayerBlock(meRow, cfg.count),
      opponent: oppRow ? twoPlayerBlock(oppRow, cfg.count) : null,
      winner: game.status !== "finished" ? null
        : game.winnerId === null ? "draw" : game.winnerId === me.userId ? "me" : "opponent",
      myPoints: game.status === "finished"
        ? (meRow.awardedPoints ?? (hooks ? hooks.pointsForRef(`wordrace:${game.id}`) : null))
        : null,
      vsFriend,
      rounds: rounds.map((r) => ({ prompt: r.prompt, direction: r.direction, options: r.options })),
      myAnswers,
      roundCount: cfg.count,
      roundSeconds: cfg.seconds,
      createdAt: new Date(game.createdAt).toISOString(),
      startedAt: game.startedAt ? new Date(game.startedAt).toISOString() : null,
      finishedAt: game.finishedAt ? new Date(game.finishedAt).toISOString() : null,
    },
  };
}

export async function rtSubmitWordRaceAnswer(
  me: SocialPlayer, raceId: number, roundIndex: number, chosen: number, elapsedMs: number,
): Promise<{ ok: boolean; error: string | null; correct: boolean | null; correctAnswer: number | null; points: number; myScore: number; myAnswered: number; raceFinished: boolean; winner: "me" | "opponent" | "draw" | null }> {
  const r = await submitTwo(me, "race", raceId, roundIndex, chosen, elapsedMs);
  return {
    ok: r.ok, error: r.error, correct: r.correct, correctAnswer: r.correctAnswer,
    points: r.points, myScore: r.myScore, myAnswered: r.myAnswered,
    raceFinished: r.finished, winner: r.winner,
  };
}

export async function rtLeaveWordRace(me: SocialPlayer, raceId: number): Promise<{ ok: boolean; error: string | null }> {
  return leaveTwo(me, "race", raceId);
}

export function rtWordRaceHistory(me: SocialPlayer): {
  races: { id: number; myScore: number; opponentScore: number; opponentName: string; result: "win" | "loss" | "draw"; finishedAt: string | null }[];
  wins: number;
  openRaceId: number | null;
} {
  const finished = twoHistory(me, "race");
  const open = twoOpen(me, "race");
  return {
    wins: finished.filter((g) => g.winnerId === me.userId).length,
    openRaceId: open?.id ?? null,
    races: finished.slice(0, 10).map((g) => {
      const meRow = g.players[me.userId]!;
      const oppRow = Object.values(g.players).find((r) => r.player.userId !== me.userId);
      return {
        id: g.id,
        myScore: meRow.score,
        opponentScore: oppRow?.score ?? 0,
        opponentName: oppRow?.player.name ?? "",
        result: g.winnerId === null ? ("draw" as const) : g.winnerId === me.userId ? ("win" as const) : ("loss" as const),
        finishedAt: g.finishedAt ? new Date(g.finishedAt).toISOString() : null,
      };
    }),
  };
}

// ============================================================================
// Group study rooms (غرف المذاكرة الجماعية)
// ============================================================================
//
// Same pattern with a roster: the host's presence payload carries the
// seed + bank + topic, members track their player card, scores move
// by broadcast, and the room finishes when everyone is done or the
// 30-minute cap passes. The award is cooperative: each member earns
// their own correct count, awarded by their own client.

const ROOM_COUNT = 10;
const ROOM_CAP_MS = 30 * 60 * 1000;
const ROOM_WAITING_CAP_MS = 60 * 60 * 1000;
const ROOM_MAX_MEMBERS = 8;
const ROOM_STORE_PREFIX = "emtehanak.rt.rooms.v1.";

interface RtRoomMember {
  player: SocialPlayer;
  isHost: boolean;
  score: number;
  correct: number;
  answered: number;
  awardedPoints: number | null;
}

interface RtRoom {
  id: number;
  code: string;
  bankId: string;
  stage: string;
  grade: string;
  subject: string;
  topic: string | null;
  seed: number;
  hostId: string;
  status: "waiting" | "active" | "finished" | "cancelled";
  createdAt: number;
  startedAt: number | null;
  finishedAt: number | null;
  members: Record<string, RtRoomMember>;
  memberOrder: string[];
  myAnswers: RtAnswer[];
  settled: boolean;
  left: boolean;
}

function roomTopic(code: string): string {
  return `realtime:emtehanak-room-${code}`;
}
function roomIdOf(code: string): number {
  return hashNum(`emtehanak-room:${code}`);
}

function loadRooms(userId: string): RtRoom[] {
  try {
    const raw = localStorage.getItem(`${ROOM_STORE_PREFIX}${userId}`);
    const parsed = raw ? (JSON.parse(raw) as RtRoom[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
function saveRooms(userId: string, rows: RtRoom[]): void {
  try {
    localStorage.setItem(`${ROOM_STORE_PREFIX}${userId}`, JSON.stringify(rows.slice(0, 30)));
  } catch { /* storage unavailable */ }
}
function upsertRoom(userId: string, room: RtRoom): void {
  const all = loadRooms(userId);
  const idx = all.findIndex((r) => r.id === room.id);
  if (idx >= 0) all[idx] = room;
  else all.unshift(room);
  saveRooms(userId, all);
}
function findRoom(userId: string, id: number): RtRoom | null {
  return loadRooms(userId).find((r) => r.id === id) ?? null;
}
function findRoomByCode(userId: string, code: string): RtRoom | null {
  return loadRooms(userId).find((r) => r.code === code) ?? null;
}

const roomQuestionsCache = new Map<number, Promise<BankQuestion[]>>();
function roomQuestions(room: RtRoom): Promise<BankQuestion[]> {
  const have = roomQuestionsCache.get(room.id);
  if (have) return have;
  const p = sampleBank({ bankId: room.bankId, count: ROOM_COUNT, seed: room.seed, topic: room.topic ?? undefined })
    .then((r) => r.questions)
    .catch(() => [] as BankQuestion[]);
  roomQuestionsCache.set(room.id, p);
  return p;
}

function roomSnapshot(room: RtRoom): Record<string, unknown> {
  return {
    id: room.id, code: room.code, bankId: room.bankId, topic: room.topic, seed: room.seed,
    hostId: room.hostId, status: room.status, createdAt: room.createdAt,
    startedAt: room.startedAt, finishedAt: room.finishedAt,
    members: room.members, memberOrder: room.memberOrder,
  };
}

function roomPresencePayload(room: RtRoom, me: SocialPlayer): Record<string, unknown> {
  const isHost = room.hostId === me.userId;
  return {
    player: me,
    code: room.code,
    isHost,
    seed: isHost ? room.seed : undefined,
    bankId: isHost ? room.bankId : undefined,
    topic: isHost ? room.topic : undefined,
    startedAt: isHost ? room.startedAt : undefined,
  };
}

const roomHandlersByTopic = new Map<string, { onBroadcast: BroadcastHandler; onPresence: PresenceHandler }>();
const roomSyncAskedAt = new Map<number, number>();

function roomHandlersFor(code: string): { onBroadcast: BroadcastHandler; onPresence: PresenceHandler } {
  const topic = roomTopic(code);
  const have = roomHandlersByTopic.get(topic);
  if (have) return have;
  const onBroadcast = (msg: BroadcastMsg) => {
    const userId = activeUserId;
    if (!userId) return;
    const p = msg.payload;
    const roomId = typeof p.roomId === "number" ? p.roomId : 0;
    const room = findRoom(userId, roomId);
    if (!room) return;
    if (msg.event === "start") {
      if (room.status === "waiting") {
        room.status = "active";
        room.startedAt = typeof p.startedAt === "number" ? p.startedAt : Date.now();
      }
      upsertRoom(userId, room);
    } else if (msg.event === "score") {
      const uid = String(p.userId ?? "");
      const row = room.members[uid];
      if (row && typeof p.answered === "number" && p.answered >= row.answered) {
        row.score = Number(p.score ?? row.score);
        row.correct = Number(p.correct ?? row.correct);
        row.answered = p.answered;
        upsertRoom(userId, room);
      }
    } else if (msg.event === "cancel") {
      if (room.status === "waiting") {
        room.status = "cancelled";
        upsertRoom(userId, room);
      }
    } else if (msg.event === "leave_room") {
      const uid = String(p.userId ?? "");
      if (room.status === "waiting" && uid && uid !== room.hostId && room.members[uid]) {
        delete room.members[uid];
        room.memberOrder = room.memberOrder.filter((u) => u !== uid);
        upsertRoom(userId, room);
      }
    } else if (msg.event === "sync_state" && p.snapshot) {
      const snap = p.snapshot as Record<string, unknown>;
      const order = { waiting: 0, active: 1, finished: 2, cancelled: 2 };
      const snapStatus = (typeof snap.status === "string" ? snap.status : room.status) as RtRoom["status"];
      if (order[snapStatus] > order[room.status]) room.status = snapStatus;
      if (typeof snap.startedAt === "number" && snap.startedAt) room.startedAt = snap.startedAt;
      if (typeof snap.finishedAt === "number" && snap.finishedAt) room.finishedAt = snap.finishedAt;
      if (typeof snap.seed === "number" && snap.seed) room.seed = snap.seed;
      const members = (snap.members ?? {}) as Record<string, RtRoomMember>;
      for (const [uid, m] of Object.entries(members)) {
        const cur = room.members[uid];
        if (!cur) room.members[uid] = m;
        else if (m.answered >= cur.answered) {
          room.members[uid] = { ...cur, score: m.score, correct: m.correct, answered: m.answered, awardedPoints: m.awardedPoints ?? cur.awardedPoints };
        }
        if (!room.memberOrder.includes(uid)) room.memberOrder.push(uid);
      }
      upsertRoom(userId, room);
    } else if (msg.event === "sync_request") {
      broadcast(topic, "sync_state", { roomId: room.id, snapshot: roomSnapshot(room) });
    }
  };
  const onPresence = (players: { key: string; payload: Record<string, unknown> }[]) => {
    const userId = activeUserId;
    if (!userId) return;
    const room = findRoomByCode(userId, code);
    if (!room) return;
    const presentIds = new Set<string>();
    let touched = false;
    for (const { payload } of players) {
      const player = payload.player as SocialPlayer | undefined;
      if (!player || String(payload.code ?? "") !== code) continue;
      presentIds.add(player.userId);
      const cur = room.members[player.userId];
      room.members[player.userId] = {
        player,
        isHost: Boolean(payload.isHost),
        score: cur?.score ?? 0,
        correct: cur?.correct ?? 0,
        answered: cur?.answered ?? 0,
        awardedPoints: cur?.awardedPoints ?? null,
      };
      if (!room.memberOrder.includes(player.userId)) room.memberOrder.push(player.userId);
      touched = true;
      if (payload.isHost) {
        if (typeof payload.seed === "number" && payload.seed) room.seed = payload.seed;
        if (typeof payload.bankId === "string" && payload.bankId) {
          room.bankId = payload.bankId;
          room.grade = room.bankId.split("-")[0] ?? "";
          room.subject = room.bankId.split("-").slice(1).join("-");
          room.stage = stageOfGrade(room.grade);
        }
        if (typeof payload.topic === "string") room.topic = payload.topic;
        if (typeof payload.startedAt === "number" && payload.startedAt) {
          room.startedAt = payload.startedAt;
          if (room.status === "waiting") room.status = "active";
        }
      }
    }
    // While the room still waits, the roster is exactly who is
    // present (a member who closed the page is out, like the
    // server's leave). Once started the roster is frozen.
    if (room.status === "waiting" && presentIds.size > 0) {
      for (const uid of Object.keys(room.members)) {
        if (!presentIds.has(uid)) {
          delete room.members[uid];
          room.memberOrder = room.memberOrder.filter((u) => u !== uid);
          touched = true;
        }
      }
    }
    if (touched) upsertRoom(userId, room);
  };
  const handlers = { onBroadcast, onPresence };
  roomHandlersByTopic.set(topic, handlers);
  return handlers;
}

async function openRoomChannel(me: SocialPlayer, room: RtRoom): Promise<boolean> {
  activeUserId = me.userId;
  const { onBroadcast, onPresence } = roomHandlersFor(room.code);
  const ok = await openChannel(roomTopic(room.code), me, roomPresencePayload(room, me), onBroadcast, onPresence);
  const last = roomSyncAskedAt.get(room.id) ?? 0;
  if (Date.now() - last > 10_000) {
    roomSyncAskedAt.set(room.id, Date.now());
    broadcast(roomTopic(room.code), "sync_request", { roomId: room.id });
  }
  return ok;
}

function settleRoom(room: RtRoom, userId: string): void {
  if (room.status === "waiting") {
    if (Date.now() - room.createdAt > ROOM_WAITING_CAP_MS) {
      room.status = "cancelled";
      upsertRoom(userId, room);
    }
    return;
  }
  if (room.status !== "active") return;
  const rows = Object.values(room.members);
  const everyoneDone = rows.length > 0 && rows.every((m) => m.answered >= ROOM_COUNT);
  const capped = room.startedAt !== null && Date.now() - room.startedAt > ROOM_CAP_MS;
  if (!everyoneDone && !capped) return;
  room.status = "finished";
  room.finishedAt = Date.now();
  const me = room.members[userId];
  if (me && !room.settled && hooks) {
    room.settled = true;
    if (me.correct > 0) {
      me.awardedPoints = hooks.award({
        gameType: "studyroom",
        points: me.correct,
        ref: `studyroom:${room.id}`,
        subject: room.subject,
        correct: me.correct,
        total: ROOM_COUNT,
        localDate: hooks.today(),
      });
    } else {
      me.awardedPoints = 0;
    }
  }
  upsertRoom(userId, room);
}

export async function rtCreateStudyRoom(
  me: SocialPlayer, bankId: string, topic: string | null,
): Promise<{ ok: boolean; error: string | null; roomId: number | null; code: string | null }> {
  activeUserId = me.userId;
  for (const r of loadRooms(me.userId)) {
    if (r.hostId === me.userId && r.status === "waiting") {
      r.status = "cancelled";
      upsertRoom(me.userId, r);
      broadcast(roomTopic(r.code), "cancel", { roomId: r.id });
    }
  }
  const code = randomCode();
  const grade = bankId.split("-")[0] ?? "";
  const room: RtRoom = {
    id: roomIdOf(code),
    code,
    bankId,
    stage: stageOfGrade(grade),
    grade,
    subject: bankId.split("-").slice(1).join("-"),
    topic,
    seed: randomSeed(),
    hostId: me.userId,
    status: "waiting",
    createdAt: Date.now(),
    startedAt: null,
    finishedAt: null,
    members: {
      [me.userId]: { player: me, isHost: true, score: 0, correct: 0, answered: 0, awardedPoints: null },
    },
    memberOrder: [me.userId],
    myAnswers: [],
    settled: false,
    left: false,
  };
  upsertRoom(me.userId, room);
  await openRoomChannel(me, room);
  return { ok: true, error: null, roomId: room.id, code: room.code };
}

export async function rtJoinStudyRoom(me: SocialPlayer, rawCode: string): Promise<{ ok: boolean; error: string | null; roomId: number | null }> {
  activeUserId = me.userId;
  const code = rawCode.trim().toUpperCase();
  const existing = findRoomByCode(me.userId, code);
  if (existing?.members[me.userId] && !existing.left && existing.status !== "cancelled") {
    return { ok: true, error: null, roomId: existing.id };
  }
  const stub: RtRoom = existing ?? {
    id: roomIdOf(code),
    code,
    bankId: "",
    stage: "",
    grade: "",
    subject: "",
    topic: null,
    seed: 0,
    hostId: "",
    status: "waiting",
    createdAt: Date.now(),
    startedAt: null,
    finishedAt: null,
    members: {
      [me.userId]: { player: me, isHost: false, score: 0, correct: 0, answered: 0, awardedPoints: null },
    },
    memberOrder: [me.userId],
    myAnswers: [],
    settled: false,
    left: false,
  };
  stub.left = false;
  if (!existing) upsertRoom(me.userId, stub);
  const topicName = roomTopic(code);
  const { onBroadcast, onPresence } = roomHandlersFor(code);
  await openChannel(topicName, me, roomPresencePayload(stub, me), onBroadcast, onPresence);
  const hostMeta = await waitForPresence(topicName, (players) => {
    for (const { payload } of players) {
      const player = payload.player as SocialPlayer | undefined;
      if (player && payload.isHost && String(payload.code ?? "") === code) return { player, payload };
    }
    return null;
  }, 7_000);
  if (!hostMeta) {
    if (!existing) saveRooms(me.userId, loadRooms(me.userId).filter((r) => r.id !== stub.id));
    return { ok: false, error: "room_not_found", roomId: null };
  }
  const room = findRoomByCode(me.userId, code) ?? stub;
  room.hostId = hostMeta.player.userId;
  if (room.status === "active" || room.status === "finished") {
    // Rejoining my own started room is fine; a NEW member is not.
    if (!existing?.members[me.userId]) return { ok: false, error: "room_started", roomId: null };
  }
  const presentCount = new Set(
    presenceList(topicName)
      .map(({ payload }) => (payload.player as SocialPlayer | undefined)?.userId)
      .filter((u): u is string => typeof u === "string"),
  ).size;
  if (room.status === "waiting" && presentCount > ROOM_MAX_MEMBERS) {
    return { ok: false, error: "room_full", roomId: null };
  }
  if (!room.members[me.userId]) {
    room.members[me.userId] = { player: me, isHost: false, score: 0, correct: 0, answered: 0, awardedPoints: null };
    if (!room.memberOrder.includes(me.userId)) room.memberOrder.push(me.userId);
  }
  room.left = false;
  upsertRoom(me.userId, room);
  return { ok: true, error: null, roomId: room.id };
}

export function rtListStudyRooms(me: SocialPlayer): {
  openRoomId: number | null;
  rooms: { id: number; code: string; bankId: string; grade: string; subject: string; topic: string | null; status: string; memberCount: number; myCorrect: number; myAnswered: number; createdAt: string }[];
} {
  activeUserId = me.userId;
  const all = loadRooms(me.userId).filter((r) => !r.left);
  for (const r of all) settleRoom(r, me.userId);
  const fresh = loadRooms(me.userId).filter((r) => !r.left);
  const open = fresh.find((r) => r.status === "waiting" || r.status === "active") ?? null;
  return {
    openRoomId: open?.id ?? null,
    rooms: fresh.slice(0, 12).map((r) => ({
      id: r.id,
      code: r.code,
      bankId: r.bankId,
      grade: r.grade,
      subject: r.subject,
      topic: r.topic,
      status: r.status,
      memberCount: Object.keys(r.members).length,
      myCorrect: r.members[me.userId]?.correct ?? 0,
      myAnswered: r.members[me.userId]?.answered ?? 0,
      createdAt: new Date(r.createdAt).toISOString(),
    })),
  };
}

export async function rtGetStudyRoom(me: SocialPlayer, roomId: number): Promise<{ ok: boolean; error: string | null; room: Record<string, unknown> | null }> {
  activeUserId = me.userId;
  const room = findRoom(me.userId, roomId);
  if (!room) return { ok: false, error: "room_not_found", room: null };
  if (!room.members[me.userId] || room.left) return { ok: false, error: "not_a_member", room: null };
  void openRoomChannel(me, room);
  settleRoom(room, me.userId);
  const fresh = findRoom(me.userId, roomId) ?? room;
  const members = fresh.memberOrder
    .map((uid) => fresh.members[uid])
    .filter((m): m is RtRoomMember => Boolean(m))
    .map((m) => ({
      userId: m.player.userId ? hashNum(m.player.userId) : 0,
      name: m.player.name,
      avatarPreset: m.player.avatarPreset,
      isHost: m.isHost,
      isMe: m.player.userId === me.userId,
      score: m.score,
      correct: m.correct,
      answered: m.answered,
      finished: m.answered >= ROOM_COUNT,
    }));
  let questions: { q: string; options: string[]; explanation: string | null }[] = [];
  let myAnswers: Record<string, unknown>[] = [];
  if (fresh.status === "active" || fresh.status === "finished") {
    const sampled = await roomQuestions(fresh);
    questions = sampled.map((q) => ({
      q: q.q,
      options: q.options,
      explanation: fresh.status === "finished" ? q.why : null,
    }));
    myAnswers = [...fresh.myAnswers]
      .sort((a, b) => a.qIndex - b.qIndex)
      .map((a) => ({
        qIndex: a.qIndex, chosen: a.chosen, correct: a.correct, points: a.points,
        correctAnswer: sampled[a.qIndex]?.answer ?? -1,
        explanation: sampled[a.qIndex]?.why ?? null,
      }));
  }
  const meMember = fresh.members[me.userId]!;
  return {
    ok: true,
    error: null,
    room: {
      id: fresh.id,
      code: fresh.code,
      bankId: fresh.bankId,
      stage: fresh.stage,
      grade: fresh.grade,
      subject: fresh.subject,
      topic: fresh.topic,
      status: fresh.status,
      isHost: fresh.hostId === me.userId,
      members,
      totalAnswered: members.reduce((s, m) => s + m.answered, 0),
      totalCorrect: members.reduce((s, m) => s + m.correct, 0),
      questions,
      myAnswers,
      myPoints: fresh.status === "finished"
        ? (meMember.awardedPoints ?? (hooks ? hooks.pointsForRef(`studyroom:${fresh.id}`) : null))
        : null,
      questionCount: ROOM_COUNT,
      createdAt: new Date(fresh.createdAt).toISOString(),
      startedAt: fresh.startedAt ? new Date(fresh.startedAt).toISOString() : null,
      finishedAt: fresh.finishedAt ? new Date(fresh.finishedAt).toISOString() : null,
    },
  };
}

export async function rtStartStudyRoom(me: SocialPlayer, roomId: number): Promise<{ ok: boolean; error: string | null }> {
  activeUserId = me.userId;
  const room = findRoom(me.userId, roomId);
  if (!room) return { ok: false, error: "room_not_found" };
  if (room.hostId !== me.userId) return { ok: false, error: "not_host" };
  if (room.status !== "waiting") return { ok: false, error: "room_started" };
  room.status = "active";
  room.startedAt = Date.now();
  upsertRoom(me.userId, room);
  broadcast(roomTopic(room.code), "start", { roomId: room.id, startedAt: room.startedAt });
  const meMember = room.members[me.userId];
  if (meMember) retrack(roomTopic(room.code), roomPresencePayload(room, meMember.player));
  return { ok: true, error: null };
}

export async function rtSubmitStudyRoomAnswer(
  me: SocialPlayer, roomId: number, qIndex: number, chosen: number,
): Promise<{ ok: boolean; error: string | null; correct: boolean | null; correctAnswer: number | null; explanation: string | null; points: number; myScore: number; myAnswered: number; roomFinished: boolean }> {
  const fail = { ok: false, correct: null, correctAnswer: null, explanation: null, points: 0, myScore: 0, myAnswered: 0, roomFinished: false };
  activeUserId = me.userId;
  const room = findRoom(me.userId, roomId);
  if (!room) return { ...fail, error: "room_not_found" };
  const member = room.members[me.userId];
  if (!member || room.left) return { ...fail, error: "not_a_member" };
  if (room.status !== "active") return { ...fail, error: "room_not_active" };
  const sampled = await roomQuestions(room);
  const question = sampled[qIndex];
  if (!question) return { ...fail, error: "room_not_found" };
  const existingAnswer = room.myAnswers.find((a) => a.qIndex === qIndex);
  if (existingAnswer) {
    settleRoom(room, me.userId);
    const fresh = findRoom(me.userId, roomId) ?? room;
    const fm = fresh.members[me.userId] ?? member;
    return {
      ok: true, error: null,
      correct: existingAnswer.correct, correctAnswer: question.answer, explanation: question.why,
      points: existingAnswer.points, myScore: fm.score, myAnswered: fm.answered,
      roomFinished: fresh.status === "finished",
    };
  }
  const correct = chosen === question.answer;
  const points = correct ? 100 : 0;
  room.myAnswers.push({ qIndex, chosen, correct, points, elapsedMs: 0 });
  member.score += points;
  member.correct += correct ? 1 : 0;
  member.answered += 1;
  upsertRoom(me.userId, room);
  broadcast(roomTopic(room.code), "score", {
    roomId: room.id, userId: me.userId,
    score: member.score, correct: member.correct, answered: member.answered,
  });
  settleRoom(room, me.userId);
  const fresh = findRoom(me.userId, roomId) ?? room;
  const fm = fresh.members[me.userId] ?? member;
  return {
    ok: true, error: null,
    correct, correctAnswer: question.answer, explanation: question.why,
    points, myScore: fm.score, myAnswered: fm.answered,
    roomFinished: fresh.status === "finished",
  };
}

export async function rtLeaveStudyRoom(me: SocialPlayer, roomId: number): Promise<{ ok: boolean; error: string | null }> {
  activeUserId = me.userId;
  const room = findRoom(me.userId, roomId);
  if (!room) return { ok: false, error: "room_not_found" };
  if (room.status === "waiting") {
    if (room.hostId === me.userId) {
      room.status = "cancelled";
      upsertRoom(me.userId, room);
      broadcast(roomTopic(room.code), "cancel", { roomId: room.id });
    } else {
      room.left = true;
      delete room.members[me.userId];
      room.memberOrder = room.memberOrder.filter((u) => u !== me.userId);
      upsertRoom(me.userId, room);
      broadcast(roomTopic(room.code), "leave_room", { roomId: room.id, userId: me.userId });
    }
  }
  return { ok: true, error: null };
}
