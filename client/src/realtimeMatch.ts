// ============================================================================
// اللعب الجماعي في نسخة GitHub Pages — online board matches over
// Supabase Realtime (no platform server, no new tables).
//
// The hosted edition stores board matches on the platform server and
// the clients poll it. The Pages edition has no server, so a match
// lives on a Supabase Realtime BROADCAST channel named after its code
// (`emtehanak-match-<CODE>`): the two browsers talk to each other
// through Supabase's realtime service with the public anon key — no
// database table is involved (broadcast channels are ephemeral), so
// nothing about the current Supabase permissions had to change.
//
// Protocol (the standard Phoenix/Realtime framing supabase-js uses):
//   • both sides join the channel and track presence with their role
//     and public player info (name / avatar / stage);
//   • the host marks the match active when the guest's presence
//     appears, and broadcasts a full "sync" snapshot;
//   • every move is broadcast with the FULL move list after it, and
//     the receiver only adopts it after replaying it through the same
//     shared rules module the server uses (boardgames.ts) — an
//     illegal or out-of-turn list is rejected and a fresh sync is
//     requested instead;
//   • resign/leave is broadcast as "resign"; a waiting host leaving
//     broadcasts "cancel".
//
// Honest limits of this transport (also stated in PUBLISHING.md):
// both players must be online at the same time (nothing is stored
// server-side, so a match cannot be resumed after both sides close
// it), the opponent's client is trusted to follow the protocol (each
// side validates moves with the full rules, but there is no referee
// server), and these matches award NO game points in the Pages
// edition (points there come from the student's own saved results).
// Match state is kept in this browser's localStorage so the arcade
// history and an in-progress match survive a page reload on the same
// device while the channel reconnects.
// ============================================================================

import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabasePublic";
import {
  boardApplyEncoded,
  boardSideToMove,
  boardTurnOf,
  type BoardGameKind,
} from "../../server/src/boardgames";

// ---------- shapes ----------

export interface RtPlayer {
  userId: string;
  name: string;
  avatarPreset: string | null;
  stage: string | null;
}

export type RtMatchStatus = "waiting" | "active" | "finished" | "cancelled";

export interface RtMatch {
  /** Stable numeric id derived from the code — identical on both devices. */
  id: number;
  code: string;
  game: BoardGameKind;
  host: RtPlayer;
  guest: RtPlayer | null;
  moves: string[];
  status: RtMatchStatus;
  winnerSide: "host" | "guest" | "draw" | null;
  createdAt: number;
  startedAt: number | null;
  finishedAt: number | null;
}

const STORE_PREFIX = "emtehanak.rt.matches.v1.";
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const WAITING_TIMEOUT_MS = 30 * 60 * 1000;

function matchIdOf(code: string): number {
  let h = 2166136261;
  const s = `emtehanak-match:${code}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 2_000_000_000 + 1;
}

function randomCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

// ---------- per-account local store ----------

function loadMatches(userId: string): RtMatch[] {
  try {
    const raw = localStorage.getItem(`${STORE_PREFIX}${userId}`);
    const parsed = raw ? (JSON.parse(raw) as RtMatch[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveMatches(userId: string, matches: RtMatch[]): void {
  try {
    localStorage.setItem(`${STORE_PREFIX}${userId}`, JSON.stringify(matches.slice(0, 60)));
  } catch {
    /* storage unavailable */
  }
}

function upsertMatch(userId: string, match: RtMatch): void {
  const all = loadMatches(userId);
  const idx = all.findIndex((m) => m.id === match.id);
  if (idx >= 0) all[idx] = match;
  else all.unshift(match);
  saveMatches(userId, all);
}

function findMatch(userId: string, matchId: number): RtMatch | null {
  return loadMatches(userId).find((m) => m.id === matchId) ?? null;
}

// ---------- the realtime socket (Phoenix protocol, one shared socket) ----------

interface BroadcastMsg {
  event: string;
  payload: Record<string, unknown>;
}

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
  sendRaw({
    topic: ch.topic,
    event: "presence",
    payload: { type: "track", event: "", payload: ch.presencePayload },
    ref: nextRef(),
  });
}

function handlePresenceState(ch: ChannelState, payload: Record<string, unknown>): void {
  const players: { key: string; payload: Record<string, unknown> }[] = [];
  for (const [key, value] of Object.entries(payload)) {
    const metas = (value as { metas?: Record<string, unknown>[] })?.metas ?? [];
    for (const meta of metas) players.push({ key, payload: meta });
  }
  for (const h of ch.presenceHandlers) h(players);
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
    // Ask the server for the full state by re-tracking; simpler and
    // always consistent: presence_state follows a track push.
    trackPresence(ch);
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
    try {
      ws.close();
    } catch {
      /* the close handler runs the reconnect */
    }
  };
}

/** Opens (or reuses) the channel for one match code and waits for the join. */
function openChannel(
  code: string,
  me: RtPlayer,
  role: "host" | "guest",
  onBroadcast: BroadcastHandler,
  onPresence: PresenceHandler,
): Promise<boolean> {
  const topic = `realtime:emtehanak-match-${code}`;
  let ch = channels.get(topic);
  if (!ch) {
    ch = {
      topic,
      joined: false,
      joinWaiters: [],
      broadcastHandlers: [],
      presenceHandlers: [],
      presencePayload: { role, user: me },
      presenceKey: me.userId,
    };
    channels.set(topic, ch);
  }
  if (!ch.broadcastHandlers.includes(onBroadcast)) ch.broadcastHandlers.push(onBroadcast);
  if (!ch.presenceHandlers.includes(onPresence)) ch.presenceHandlers.push(onPresence);
  ensureSocket();
  if (ch.joined) return Promise.resolve(true);
  if (socketState === "open") joinChannel(ch);
  return new Promise<boolean>((resolve) => {
    const waiter = (ok: boolean) => resolve(ok);
    ch!.joinWaiters.push(waiter);
    window.setTimeout(() => {
      const idx = ch!.joinWaiters.indexOf(waiter);
      if (idx >= 0) {
        ch!.joinWaiters.splice(idx, 1);
        resolve(ch!.joined);
      }
    }, 12_000);
  });
}

function broadcast(code: string, event: string, payload: Record<string, unknown>): void {
  const topic = `realtime:emtehanak-match-${code}`;
  sendRaw({
    topic,
    event: "broadcast",
    payload: { type: "broadcast", event, payload },
    ref: nextRef(),
  });
}

// ---------- match logic shared by both sides ----------

function replayValid(game: BoardGameKind, moves: string[]): boolean {
  let cur: string[] = [];
  for (const mv of moves) {
    const applied = boardApplyEncoded(game, cur, mv);
    if (!applied) return false;
    cur = applied.moves;
  }
  return true;
}

function outcomeOfMoves(game: BoardGameKind, moves: string[]): { over: boolean; winnerSide: "host" | "guest" | "draw" | null } {
  let cur: string[] = [];
  for (const mv of moves) {
    const applied = boardApplyEncoded(game, cur, mv);
    if (!applied) return { over: false, winnerSide: null };
    cur = applied.moves;
    if (applied.over) return { over: true, winnerSide: applied.winnerSide };
  }
  return { over: false, winnerSide: null };
}

function snapshotOf(m: RtMatch): Record<string, unknown> {
  return {
    code: m.code,
    game: m.game,
    host: m.host,
    guest: m.guest,
    moves: m.moves,
    status: m.status,
    winnerSide: m.winnerSide,
    createdAt: m.createdAt,
    startedAt: m.startedAt,
    finishedAt: m.finishedAt,
  };
}

function matchFromSnapshot(snap: Record<string, unknown>): RtMatch | null {
  const code = typeof snap.code === "string" ? snap.code : "";
  if (!code) return null;
  return {
    id: matchIdOf(code),
    code,
    game: snap.game as BoardGameKind,
    host: snap.host as RtPlayer,
    guest: (snap.guest as RtPlayer | null) ?? null,
    moves: Array.isArray(snap.moves) ? (snap.moves as string[]) : [],
    status: (snap.status as RtMatchStatus) ?? "waiting",
    winnerSide: (snap.winnerSide as RtMatch["winnerSide"]) ?? null,
    createdAt: typeof snap.createdAt === "number" ? snap.createdAt : Date.now(),
    startedAt: typeof snap.startedAt === "number" ? snap.startedAt : null,
    finishedAt: typeof snap.finishedAt === "number" ? snap.finishedAt : null,
  };
}

/** Merges a remote snapshot into the local copy: the longer move list / further-along status wins. */
function mergeSnapshot(me: RtPlayer, snap: Record<string, unknown>): RtMatch | null {
  const remote = matchFromSnapshot(snap);
  if (!remote) return null;
  const local = findMatch(me.userId, remote.id);
  if (!local) {
    upsertMatch(me.userId, remote);
    return remote;
  }
  const statusRank = (s: RtMatchStatus): number =>
    s === "waiting" ? 0 : s === "active" ? 1 : 2;
  const takeRemote =
    remote.moves.length > local.moves.length ||
    (remote.moves.length === local.moves.length && statusRank(remote.status) > statusRank(local.status)) ||
    (remote.guest !== null && local.guest === null);
  const merged = takeRemote ? remote : local;
  upsertMatch(me.userId, merged);
  return merged;
}

const matchHandlerCache = new Map<string, { onBroadcast: BroadcastHandler; onPresence: PresenceHandler }>();

function wireMatchHandlers(me: RtPlayer, code: string): { onBroadcast: BroadcastHandler; onPresence: PresenceHandler } {
  const cached = matchHandlerCache.get(code);
  if (cached) return cached;
  const onBroadcast: BroadcastHandler = (msg) => {
    const local = findMatch(me.userId, matchIdOf(code));
    if (msg.event === "sync" && msg.payload.match) {
      mergeSnapshot(me, msg.payload.match as Record<string, unknown>);
      return;
    }
    if (msg.event === "sync-request") {
      if (local) broadcast(code, "sync", { match: snapshotOf(local) });
      return;
    }
    if (!local) return;
    if (msg.event === "moves") {
      const moves = Array.isArray(msg.payload.moves) ? (msg.payload.moves as string[]) : null;
      const by = typeof msg.payload.by === "string" ? msg.payload.by : "";
      if (!moves || by === me.userId) return;
      if (moves.length > local.moves.length && replayValid(local.game, moves)) {
        const outcome = outcomeOfMoves(local.game, moves);
        const next: RtMatch = {
          ...local,
          moves,
          status: outcome.over ? "finished" : local.status === "waiting" ? "active" : local.status,
          winnerSide: outcome.over ? outcome.winnerSide : local.winnerSide,
          finishedAt: outcome.over ? Date.now() : local.finishedAt,
        };
        upsertMatch(me.userId, next);
      } else if (moves.length !== local.moves.length) {
        broadcast(code, "sync-request", {});
      }
      return;
    }
    if (msg.event === "resign") {
      const by = typeof msg.payload.by === "string" ? msg.payload.by : "";
      if (by === me.userId || local.status === "finished") return;
      if (local.status === "waiting") {
        upsertMatch(me.userId, { ...local, status: "cancelled", finishedAt: Date.now() });
      } else if (local.status === "active") {
        const mySide = local.host.userId === me.userId ? "host" : "guest";
        upsertMatch(me.userId, {
          ...local,
          status: "finished",
          winnerSide: mySide,
          finishedAt: Date.now(),
        });
      }
      return;
    }
  };
  const onPresence: PresenceHandler = (players) => {
    const local = findMatch(me.userId, matchIdOf(code));
    if (!local) return;
    const other = players.find((p) => p.key !== me.userId);
    if (!other) return;
    const otherUser = (other.payload as { user?: RtPlayer }).user;
    if (!otherUser) return;
    if (local.host.userId === me.userId && local.status === "waiting" && otherUser.userId !== me.userId) {
      // The guest arrived: start the match and send the full state.
      const next: RtMatch = {
        ...local,
        guest: otherUser,
        status: "active",
        startedAt: Date.now(),
      };
      upsertMatch(me.userId, next);
      broadcast(code, "sync", { match: snapshotOf(next) });
    } else if (local.status === "waiting" && local.host.userId !== me.userId) {
      // Guest side: the host is here — ask for the state snapshot.
      broadcast(code, "sync-request", {});
    }
  };
  const handlers = { onBroadcast, onPresence };
  matchHandlerCache.set(code, handlers);
  return handlers;
}

// ---------- the API staticBackend exposes as board-match actions ----------

export async function rtCreateMatch(
  me: RtPlayer,
  game: BoardGameKind,
): Promise<{ ok: boolean; error: string | null; matchId: number | null; code: string | null }> {
  // Cancel my still-waiting matches, like the server edition does.
  const mine = loadMatches(me.userId);
  for (const m of mine) {
    if (m.status === "waiting" && m.host.userId === me.userId) {
      upsertMatch(me.userId, { ...m, status: "cancelled" });
      broadcast(m.code, "resign", { by: me.userId });
    }
  }
  const code = randomCode();
  const match: RtMatch = {
    id: matchIdOf(code),
    code,
    game,
    host: me,
    guest: null,
    moves: [],
    status: "waiting",
    winnerSide: null,
    createdAt: Date.now(),
    startedAt: null,
    finishedAt: null,
  };
  upsertMatch(me.userId, match);
  const handlers = wireMatchHandlers(me, code);
  const joined = await openChannel(code, me, "host", handlers.onBroadcast, handlers.onPresence);
  if (!joined) return { ok: false, error: "realtime_unreachable", matchId: null, code: null };
  return { ok: true, error: null, matchId: match.id, code };
}

export async function rtJoinMatch(
  me: RtPlayer,
  rawCode: string,
): Promise<{ ok: boolean; error: string | null; matchId: number | null; game: BoardGameKind | null }> {
  const code = rawCode.trim().toUpperCase();
  const matchId = matchIdOf(code);
  const existing = findMatch(me.userId, matchId);
  if (existing && existing.host.userId === me.userId) {
    return { ok: false, error: "match_own", matchId: null, game: null };
  }
  if (existing && existing.status !== "waiting") {
    return { ok: false, error: "match_full", matchId: null, game: null };
  }
  // Placeholder so the handlers have a local row to merge into; it is
  // replaced by the host's sync snapshot as soon as it arrives.
  if (!existing) {
    upsertMatch(me.userId, {
      id: matchId,
      code,
      game: "chess",
      host: { userId: "", name: "", avatarPreset: null, stage: null },
      guest: me,
      moves: [],
      status: "waiting",
      winnerSide: null,
      createdAt: Date.now(),
      startedAt: null,
      finishedAt: null,
    });
  }
  const handlers = wireMatchHandlers(me, code);
  const joined = await openChannel(code, me, "guest", handlers.onBroadcast, handlers.onPresence);
  if (!joined) return { ok: false, error: "realtime_unreachable", matchId: null, game: null };
  broadcast(code, "sync-request", {});
  // Wait briefly for the host's snapshot (proof the match exists).
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const m = findMatch(me.userId, matchId);
    if (m && m.host.userId && m.host.userId !== me.userId) {
      return { ok: true, error: null, matchId, game: m.game };
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  // No host answered: this code has no live match behind it right now.
  const m = findMatch(me.userId, matchId);
  if (m && !m.host.userId) {
    const all = loadMatches(me.userId).filter((x) => x.id !== matchId);
    saveMatches(me.userId, all);
  }
  return { ok: false, error: "match_not_found", matchId: null, game: null };
}

export function rtGetMatch(me: RtPlayer, matchId: number): RtMatch | null {
  let m = findMatch(me.userId, matchId);
  if (!m) return null;
  if (m.status === "waiting" && Date.now() - m.createdAt > WAITING_TIMEOUT_MS) {
    m = { ...m, status: "cancelled" };
    upsertMatch(me.userId, m);
  }
  if (m.status === "waiting" || m.status === "active") {
    // Keep the channel alive while the room is open (fire and forget).
    const handlers = wireMatchHandlers(me, m.code);
    void openChannel(m.code, me, m.host.userId === me.userId ? "host" : "guest", handlers.onBroadcast, handlers.onPresence);
  }
  return m;
}

export function rtSubmitMove(
  me: RtPlayer,
  matchId: number,
  move: string,
): { ok: boolean; error: string | null } {
  const m = findMatch(me.userId, matchId);
  if (!m || (m.host.userId !== me.userId && m.guest?.userId !== me.userId)) {
    return { ok: false, error: "match_not_found" };
  }
  if (m.status !== "active") return { ok: false, error: "match_not_active" };
  const isHost = m.host.userId === me.userId;
  const turn = boardSideToMove(m.game, m.moves) ?? boardTurnOf(m.moves.length);
  if ((turn === "host") !== isHost) return { ok: false, error: "not_your_turn" };
  const applied = boardApplyEncoded(m.game, m.moves, move);
  if (!applied) return { ok: false, error: "illegal_move" };
  const next: RtMatch = {
    ...m,
    moves: applied.moves,
    status: applied.over ? "finished" : "active",
    winnerSide: applied.over ? applied.winnerSide : null,
    finishedAt: applied.over ? Date.now() : null,
  };
  upsertMatch(me.userId, next);
  broadcast(m.code, "moves", { by: me.userId, moves: applied.moves });
  if (applied.over) broadcast(m.code, "sync", { match: snapshotOf(next) });
  return { ok: true, error: null };
}

export function rtLeaveMatch(me: RtPlayer, matchId: number): { ok: boolean; error: string | null } {
  const m = findMatch(me.userId, matchId);
  if (!m) return { ok: false, error: "match_not_found" };
  broadcast(m.code, "resign", { by: me.userId });
  if (m.status === "waiting") {
    upsertMatch(me.userId, { ...m, status: "cancelled", finishedAt: Date.now() });
  } else if (m.status === "active") {
    const winnerSide = m.host.userId === me.userId ? "guest" : "host";
    upsertMatch(me.userId, { ...m, status: "finished", winnerSide, finishedAt: Date.now() });
  }
  return { ok: true, error: null };
}

export function rtHistory(me: RtPlayer): {
  matches: RtMatch[];
  wins: number;
  openMatch: RtMatch | null;
} {
  const mine = loadMatches(me.userId).filter(
    (m) => m.host.userId === me.userId || m.guest?.userId === me.userId,
  );
  const finished = mine
    .filter((m) => m.status === "finished")
    .sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0));
  const wins = finished.filter((m) => {
    const mySide = m.host.userId === me.userId ? "host" : "guest";
    return m.winnerSide === mySide;
  }).length;
  const openMatch = mine.find((m) => m.status === "waiting" || m.status === "active") ?? null;
  return { matches: finished.slice(0, 10), wins, openMatch };
}

/** The boardMatchState shape the Arcade's OnlineRoom renders (same as the server action). */
export function rtMatchState(m: RtMatch, me: RtPlayer): Record<string, unknown> {
  const isHost = m.host.userId === me.userId;
  const mySide = isHost ? "host" : "guest";
  const opponent = isHost ? m.guest : m.host;
  const sideToMove = m.status === "active"
    ? (boardSideToMove(m.game, m.moves) ?? boardTurnOf(m.moves.length))
    : null;
  return {
    id: m.id,
    code: m.code,
    game: m.game,
    visibility: "code",
    status: m.status,
    isHost,
    moves: m.moves,
    turn: sideToMove ? (sideToMove === mySide ? "me" : "opponent") : null,
    me: { name: me.name, avatarPreset: me.avatarPreset },
    opponent: opponent && opponent.userId
      ? { name: opponent.name, avatarPreset: opponent.avatarPreset }
      : null,
    winner: m.status === "finished"
      ? m.winnerSide === "draw"
        ? "draw"
        : m.winnerSide === mySide
          ? "me"
          : "opponent"
      : null,
    // Pages-edition matches award no points (see the header note).
    myPoints: null,
    vsFriend: false,
    createdAt: new Date(m.createdAt).toISOString(),
    startedAt: m.startedAt ? new Date(m.startedAt).toISOString() : null,
    finishedAt: m.finishedAt ? new Date(m.finishedAt).toISOString() : null,
  };
}
