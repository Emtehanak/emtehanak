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
// Platform matchmaking (quick match + the open-challenges lobby)
// works over the same transport: waiting PUBLIC matches are
// advertised by their hosts in one shared lobby presence channel
// (see the lobby section below), so any signed-in student can find
// and join them exactly like the hosted edition's lobby.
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
  /** "code" = a private friend match shared by its code (the original
   *  Pages-edition transport); "public" = a platform matchmaking
   *  match: while it waits, its host advertises it in the shared
   *  lobby channel (see the lobby section below), so quick match and
   *  the open-challenges list work exactly like the hosted edition. */
  visibility: "code" | "public";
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
  /** True once a full presence_state snapshot has been applied for
   *  this channel since the last (re)join. presence_diff events can
   *  arrive BEFORE that snapshot (the diff for our own track beats
   *  it), so readers that need the complete picture — the lobby —
   *  must wait for this flag instead of trusting the first event. */
  stateReceived: boolean;
  joinWaiters: ((ok: boolean) => void)[];
  broadcastHandlers: BroadcastHandler[];
  presenceHandlers: PresenceHandler[];
  presencePayload: Record<string, unknown>;
  presenceKey: string;
  /** Local copy of the channel's presence (key → metas), kept in
   *  sync by presence_state + presence_diff — the same bookkeeping
   *  supabase-js does internally. Handlers always receive the FULL
   *  merged player list, whichever event updated it. */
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
  ch.stateReceived = false;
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
  ch.stateReceived = true;
  emitPresence(ch);
}

/** Applies a Phoenix presence_diff (joins/leaves, metas identified by
 *  presence_ref) to the local presence map and re-emits the merged
 *  list. Without this, anyone who joins a channel AFTER we did never
 *  reaches the handlers — the original code only re-tracked and hoped
 *  for a fresh state push, which Realtime does not guarantee. */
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
    try {
      ws.close();
    } catch {
      /* the close handler runs the reconnect */
    }
  };
}

function getOrCreateChannel(topic: string, presenceKey: string, presencePayload: Record<string, unknown>): ChannelState {
  let ch = channels.get(topic);
  if (!ch) {
    ch = {
      topic,
      joined: false,
      stateReceived: false,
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

/** Opens (or reuses) the channel for one match code and waits for the join. */
function openChannel(
  code: string,
  me: RtPlayer,
  role: "host" | "guest",
  onBroadcast: BroadcastHandler,
  onPresence: PresenceHandler,
): Promise<boolean> {
  const topic = `realtime:emtehanak-match-${code}`;
  const ch = getOrCreateChannel(topic, me.userId, { role, user: me });
  if (!ch.broadcastHandlers.includes(onBroadcast)) ch.broadcastHandlers.push(onBroadcast);
  if (!ch.presenceHandlers.includes(onPresence)) ch.presenceHandlers.push(onPresence);
  return waitForJoin(ch);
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
    visibility: m.visibility,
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
    visibility: snap.visibility === "public" ? "public" : "code",
  };
}

/** Merges a remote snapshot into the local copy: the longer move list / further-along status wins. */
function mergeSnapshot(me: RtPlayer, snap: Record<string, unknown>): RtMatch | null {
  const remote = matchFromSnapshot(snap);
  if (!remote) return null;
  const local = findMatch(me.userId, remote.id);
  // A snapshot with NO host is a joining guest's placeholder, not
  // match state: it must never be adopted — least of all by the host,
  // whose authoritative record it would wipe (host id and status),
  // leaving the match waiting forever and the guest to time out
  // with "match not found" (the code-join failure, diagnosed live
  // 2026-12-05: the guest answered sync-requests — including its
  // own, broadcast self:true — with its placeholder, and this merge
  // let the placeholder overwrite the host's record).
  if (!remote.host.userId) return local;
  if (!local) {
    upsertMatch(me.userId, remote);
    return remote;
  }
  const statusRank = (s: RtMatchStatus): number =>
    s === "waiting" ? 0 : s === "active" ? 1 : 2;
  const takeRemote =
    remote.moves.length > local.moves.length ||
    (remote.moves.length === local.moves.length && statusRank(remote.status) > statusRank(local.status)) ||
    (remote.guest !== null && local.guest === null) ||
    // A local record whose host was wiped by an old placeholder
    // sync heals from the first real snapshot that names the host.
    !local.host.userId;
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
      // Only a side holding a REAL match record answers: a joining
      // guest's placeholder (empty host) is not state worth syncing,
      // and broadcasting it poisoned the host's record (see
      // mergeSnapshot). Broadcasts are self:true, so without this
      // guard a guest also answers its own request with the
      // placeholder.
      if (local && local.host.userId) broadcast(code, "sync", { match: snapshotOf(local) });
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
      if (next.visibility === "public") setLobbyAdvertise(me, null);
      broadcast(code, "sync", { match: snapshotOf(next) });
    } else if (local.status === "waiting" && !local.host.userId) {
      // Guest side, host not known yet: ask for the state snapshot.
      // (Once a real snapshot has named the host, the host's own
      // presence branch drives the start — re-asking on every
      // presence event only spams the channel.)
      broadcast(code, "sync-request", {});
    }
  };
  const handlers = { onBroadcast, onPresence };
  matchHandlerCache.set(code, handlers);
  return handlers;
}

// ---------- the platform lobby (quick match + open challenges) ----------
//
// The hosted edition keeps waiting public matches in a database table
// the lobby reads. The Pages edition has no table, so the waiting
// hosts advertise themselves in ONE shared Realtime presence channel
// (`emtehanak-lobby`): every player who opens the arcade joins it,
// hosts of waiting public matches track a presence payload carrying
// their match (code / game / host / createdAt), and anyone can read
// the current presence state as the open-challenges list. Quick match
// reads the same state: join the oldest advertised match for the
// game, or open (and advertise) a new one. Presence is live-only —
// a host who closes the page stops advertising at once, which is
// exactly the hosted lobby's "still waiting" semantics.

const LOBBY_TOPIC = "realtime:emtehanak-lobby";

export interface RtLobbyEntry {
  code: string;
  game: BoardGameKind;
  host: RtPlayer;
  createdAt: number;
}

let lobbyPlayers: { key: string; payload: Record<string, unknown> }[] = [];

function lobbyEntries(): RtLobbyEntry[] {
  const out: RtLobbyEntry[] = [];
  for (const p of lobbyPlayers) {
    const m = (p.payload as { match?: Record<string, unknown> }).match;
    if (!m) continue;
    const code = typeof m.code === "string" ? m.code : "";
    const host = m.host as RtPlayer | undefined;
    if (!code || !host || !host.userId) continue;
    out.push({
      code,
      game: m.game as BoardGameKind,
      host,
      createdAt: typeof m.createdAt === "number" ? m.createdAt : Date.now(),
    });
  }
  return out.filter((e) => Date.now() - e.createdAt <= WAITING_TIMEOUT_MS);
}

function handleLobbyPresence(players: { key: string; payload: Record<string, unknown> }[]): void {
  lobbyPlayers = players;
}

function lobbyChannel(me: RtPlayer): ChannelState {
  const ch = getOrCreateChannel(LOBBY_TOPIC, me.userId, { role: "browser", user: me });
  if (!ch.presenceHandlers.includes(handleLobbyPresence)) ch.presenceHandlers.push(handleLobbyPresence);
  return ch;
}

/** Joins the lobby and reads its open challenges. The read MUST
 *  wait for the channel's full presence_state: the presence_diff
 *  for our OWN track is delivered first and shows an empty lobby,
 *  so resolving on the first presence event made quick match see
 *  nobody waiting and open a second waiting match instead of
 *  joining the one already advertised (diagnosed live 2026-12-05
 *  with a two-client harness against this module). The state flag
 *  is already set when the lobby has been open for a while, in
 *  which case the continuously-maintained presence map is read
 *  at once. */
async function ensureLobby(me: RtPlayer, waitMs = 1500): Promise<RtLobbyEntry[]> {
  const ch = lobbyChannel(me);
  const joined = await waitForJoin(ch);
  if (!joined) return lobbyEntries();
  const deadline = Date.now() + waitMs;
  while (!ch.stateReceived && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 100));
  }
  return lobbyEntries();
}

/** Starts (or stops, with null) advertising my waiting public match
 *  in the lobby. Re-tracking with an unchanged payload is skipped:
 *  rtGetMatch calls this on every room poll, and a presence track
 *  per poll floods the channel (the Realtime server answers the
 *  excess tracks with error replies, observed live 2026-12-05) for
 *  no benefit — presence only changes when the advertised match
 *  does. A (re)join re-tracks the current payload automatically. */
let lobbyAdvertisedCode: string | null | undefined;
function setLobbyAdvertise(me: RtPlayer, match: RtMatch | null): void {
  const ch = lobbyChannel(me);
  const code = match?.code ?? null;
  if (ch.joined && lobbyAdvertisedCode === code) return;
  lobbyAdvertisedCode = code;
  ch.presencePayload = match
    ? {
        role: "host",
        user: me,
        match: { code: match.code, game: match.game, host: match.host, createdAt: match.createdAt },
      }
    : { role: "browser", user: me };
  ensureSocket();
  if (ch.joined) trackPresence(ch);
  else void waitForJoin(ch).then((ok) => { if (ok) trackPresence(ch); });
}

// ---------- the API staticBackend exposes as board-match actions ----------

export async function rtCreateMatch(
  me: RtPlayer,
  game: BoardGameKind,
  visibility: "code" | "public" = "code",
): Promise<{ ok: boolean; error: string | null; matchId: number | null; code: string | null }> {
  // Cancel my still-waiting matches, like the server edition does.
  const mine = loadMatches(me.userId);
  for (const m of mine) {
    if (m.status === "waiting" && m.host.userId === me.userId) {
      upsertMatch(me.userId, { ...m, status: "cancelled" });
      broadcast(m.code, "resign", { by: me.userId });
      // A cancelled public match must stop being advertised at once,
      // or the lobby would offer a match nobody is hosting anymore.
      if (m.visibility === "public") setLobbyAdvertise(me, null);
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
    visibility,
  };
  upsertMatch(me.userId, match);
  const handlers = wireMatchHandlers(me, code);
  const joined = await openChannel(code, me, "host", handlers.onBroadcast, handlers.onPresence);
  if (!joined) return { ok: false, error: "realtime_unreachable", matchId: null, code: null };
  if (visibility === "public") setLobbyAdvertise(me, match);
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
      visibility: "code",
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

/** Quick match, mirroring the server action: resume my own waiting
 *  public match for the game; else join the OLDEST advertised public
 *  match hosted by another student (matched=true); else open a new
 *  public waiting match of my own and advertise it in the lobby. */
export async function rtQuickMatch(
  me: RtPlayer,
  game: BoardGameKind,
): Promise<{ ok: boolean; error: string | null; matchId: number | null; matched: boolean }> {
  const mine = loadMatches(me.userId).find(
    (m) => m.status === "waiting" && m.visibility === "public" && m.game === game && m.host.userId === me.userId
      && Date.now() - m.createdAt <= WAITING_TIMEOUT_MS,
  );
  if (mine) {
    const handlers = wireMatchHandlers(me, mine.code);
    await openChannel(mine.code, me, "host", handlers.onBroadcast, handlers.onPresence);
    setLobbyAdvertise(me, mine);
    return { ok: true, error: null, matchId: mine.id, matched: false };
  }
  const entries = await ensureLobby(me, 2500);
  const candidates = entries
    .filter((e) => e.game === game && e.host.userId !== me.userId)
    .sort((a, b) => a.createdAt - b.createdAt);
  for (const cand of candidates) {
    const joined = await rtJoinMatch(me, cand.code);
    if (joined.ok && joined.matchId !== null) {
      // Remember this match is a public one, like the server marks it.
      const local = findMatch(me.userId, joined.matchId);
      if (local && local.visibility !== "public") upsertMatch(me.userId, { ...local, visibility: "public" });
      return { ok: true, error: null, matchId: joined.matchId, matched: true };
    }
    if (joined.error === "match_own") continue;
    // A stale advertisement (host already gone) falls through to the
    // next candidate; a transport failure is reported as-is.
    if (joined.error === "realtime_unreachable") {
      return { ok: false, error: "realtime_unreachable", matchId: null, matched: false };
    }
  }
  const created = await rtCreateMatch(me, game, "public");
  if (!created.ok || created.matchId === null) {
    return { ok: false, error: created.error ?? "realtime_unreachable", matchId: null, matched: false };
  }
  return { ok: true, error: null, matchId: created.matchId, matched: false };
}

/** The open-challenges lobby list (server `listOpenMatches` shape):
 *  every advertised waiting public match, newest first, at most 20 —
 *  merged with my own local waiting public matches so my challenge
 *  shows even before its advertisement has propagated. */
export async function rtListOpenMatches(me: RtPlayer): Promise<{
  entries: {
    id: number;
    game: BoardGameKind;
    hostName: string;
    hostAvatarPreset: string | null;
    hostStage: string | null;
    isMine: boolean;
    createdAt: string;
  }[];
}> {
  const remote = await ensureLobby(me, 1500);
  const byCode = new Map<string, RtLobbyEntry>();
  for (const e of remote) byCode.set(e.code, e);
  for (const m of loadMatches(me.userId)) {
    if (m.status === "waiting" && m.visibility === "public" && Date.now() - m.createdAt <= WAITING_TIMEOUT_MS) {
      if (!byCode.has(m.code)) byCode.set(m.code, { code: m.code, game: m.game, host: m.host, createdAt: m.createdAt });
    }
  }
  const entries = [...byCode.values()]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 20)
    .map((e) => ({
      id: matchIdOf(e.code),
      game: e.game,
      hostName: e.host.name,
      hostAvatarPreset: e.host.avatarPreset,
      hostStage: e.host.stage,
      isMine: e.host.userId === me.userId,
      createdAt: new Date(e.createdAt).toISOString(),
    }));
  return { entries };
}

/** Joins one lobby entry by its id (server `joinOpenMatch` shape). */
export async function rtJoinOpenMatch(
  me: RtPlayer,
  matchId: number,
): Promise<{ ok: boolean; error: string | null; matchId: number | null; game: BoardGameKind | null }> {
  const local = findMatch(me.userId, matchId);
  if (local && local.host.userId === me.userId) {
    return { ok: false, error: "match_own", matchId: null, game: null };
  }
  let code = local?.code ?? null;
  if (!code) {
    const entries = await ensureLobby(me, 1500);
    const found = entries.find((e) => matchIdOf(e.code) === matchId);
    if (found) code = found.code;
  }
  if (!code) return { ok: false, error: "match_not_found", matchId: null, game: null };
  const joined = await rtJoinMatch(me, code);
  if (!joined.ok || joined.matchId === null) {
    return { ok: false, error: joined.error, matchId: null, game: null };
  }
  const m = findMatch(me.userId, joined.matchId);
  if (m && m.visibility !== "public") upsertMatch(me.userId, { ...m, visibility: "public" });
  return { ok: true, error: null, matchId: joined.matchId, game: joined.game };
}

export function rtGetMatch(me: RtPlayer, matchId: number): RtMatch | null {
  let m = findMatch(me.userId, matchId);
  if (!m) return null;
  if (m.status === "waiting" && Date.now() - m.createdAt > WAITING_TIMEOUT_MS) {
    m = { ...m, status: "cancelled" };
    upsertMatch(me.userId, m);
    if (m.visibility === "public" && m.host.userId === me.userId) setLobbyAdvertise(me, null);
  }
  if (m.status === "waiting" && m.visibility === "public" && m.host.userId === me.userId) {
    // Keep the lobby advertisement alive while the room is open.
    setLobbyAdvertise(me, m);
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
  if (m.visibility === "public" && m.host.userId === me.userId) setLobbyAdvertise(me, null);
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
    visibility: m.visibility,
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
