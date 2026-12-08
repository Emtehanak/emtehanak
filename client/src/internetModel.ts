// نموذج محاكاة شبكة الإنترنت — pure model for the internet-network
// simulation (batch queue #7 of 14, 2026-12-07).
//
// Everything here is deterministic and testable: the router graph with
// Dijkstra shortest paths (by latency), IPv4 classification and binary
// conversion, the DNS lookup chain, packet splitting, and the
// bandwidth / latency / congestion arithmetic. The component only
// renders and animates what this model computes.
//
// Example IPs use the documentation ranges (192.0.2.0/24,
// 198.51.100.0/24, 203.0.113.0/24 — RFC 5737), which are reserved for
// examples and never belong to a real site, so no invented address is
// presented as a real one.

// ------------------------------------------------------------------
// Router graph — nodes are routers/places, edges carry a one-way
// latency in milliseconds (illustrative teaching values).
// ------------------------------------------------------------------
export interface NetNode {
  id: string;
  ar: string;
  en: string;
  x: number; // 0..100 in the diagram
  y: number; // 0..62 in the diagram
  kind: "device" | "router" | "server";
}

export const NODES: NetNode[] = [
  { id: "phone", ar: "هاتفك", en: "Your phone", x: 8, y: 50, kind: "device" },
  { id: "home", ar: "راوتر البيت", en: "Home router", x: 24, y: 34, kind: "router" },
  { id: "cairo", ar: "القاهرة", en: "Cairo", x: 42, y: 50, kind: "router" },
  { id: "alex", ar: "الإسكندرية", en: "Alexandria", x: 40, y: 16, kind: "router" },
  { id: "suez", ar: "السويس", en: "Suez", x: 58, y: 58, kind: "router" },
  { id: "med", ar: "كابل بحري", en: "Undersea cable", x: 62, y: 24, kind: "router" },
  { id: "europe", ar: "أوروبا", en: "Europe", x: 80, y: 14, kind: "router" },
  { id: "server", ar: "خادم الموقع", en: "Website server", x: 92, y: 42, kind: "server" },
];

export interface NetEdge {
  a: string;
  b: string;
  ms: number; // one-way latency, illustrative
}

export const EDGES: NetEdge[] = [
  { a: "phone", b: "home", ms: 2 },
  { a: "home", b: "cairo", ms: 6 },
  { a: "home", b: "alex", ms: 14 },
  { a: "cairo", b: "alex", ms: 9 },
  { a: "cairo", b: "suez", ms: 7 },
  { a: "alex", b: "med", ms: 18 },
  { a: "suez", b: "med", ms: 26 },
  { a: "suez", b: "server", ms: 55 },
  { a: "med", b: "europe", ms: 22 },
  { a: "europe", b: "server", ms: 12 },
  { a: "med", b: "server", ms: 48 },
];

export const edgeKey = (a: string, b: string) => [a, b].sort().join("|");

export function nodeById(id: string): NetNode {
  return NODES.find((n) => n.id === id) ?? (NODES[0] as NetNode);
}

export interface RouteResult {
  path: string[]; // node ids, start..end
  totalMs: number; // one-way sum
  hops: number; // edges travelled
}

/** Dijkstra shortest path by latency, skipping broken edges. */
export function shortestRoute(
  start: string,
  end: string,
  broken: ReadonlySet<string> = new Set(),
): RouteResult | null {
  if (start === end) return { path: [start], totalMs: 0, hops: 0 };
  const dist = new Map<string, number>();
  const prev = new Map<string, string>();
  const visited = new Set<string>();
  dist.set(start, 0);
  for (;;) {
    let cur: string | null = null;
    let best = Infinity;
    for (const [id, d] of dist) {
      if (!visited.has(id) && d < best) {
        best = d;
        cur = id;
      }
    }
    if (cur === null) break;
    if (cur === end) break;
    visited.add(cur);
    for (const e of EDGES) {
      if (broken.has(edgeKey(e.a, e.b))) continue;
      const next = e.a === cur ? e.b : e.b === cur ? e.a : null;
      if (!next || visited.has(next)) continue;
      const nd = best + e.ms;
      if (nd < (dist.get(next) ?? Infinity)) {
        dist.set(next, nd);
        prev.set(next, cur);
      }
    }
  }
  if (!dist.has(end)) return null;
  const path: string[] = [end];
  let cur = end;
  while (cur !== start) {
    const p = prev.get(cur);
    if (!p) return null;
    path.unshift(p);
    cur = p;
  }
  return { path, totalMs: dist.get(end) ?? 0, hops: path.length - 1 };
}

// ------------------------------------------------------------------
// Packets — a message is chopped into numbered packets, each carrying
// source/destination addresses; they may arrive out of order and are
// reassembled by number (that's TCP's job in real life).
// ------------------------------------------------------------------
export interface Packet {
  seq: number; // 1-based
  of: number;
  bytes: number;
}

export const PACKET_BYTES = 1500; // typical Ethernet MTU payload scale

export function splitIntoPackets(totalBytes: number): Packet[] {
  const count = Math.max(1, Math.ceil(totalBytes / PACKET_BYTES));
  const out: Packet[] = [];
  let left = totalBytes;
  for (let i = 1; i <= count; i++) {
    const bytes = Math.min(PACKET_BYTES, left);
    out.push({ seq: i, of: count, bytes });
    left -= bytes;
  }
  return out;
}

// ------------------------------------------------------------------
// IPv4 — four octets 0..255, private ranges per RFC 1918, loopback,
// and the documentation ranges used for examples.
// ------------------------------------------------------------------
export type IpClass = "private" | "public" | "loopback" | "documentation" | "invalid";

export function parseIpv4(s: string): number[] | null {
  const parts = s.trim().split(".");
  if (parts.length !== 4) return null;
  const nums: number[] = [];
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const n = Number(p);
    if (n > 255) return null;
    nums.push(n);
  }
  return nums;
}

export function classifyIpv4(octets: number[]): IpClass {
  const [a = -1, b = -1, c = -1] = octets;
  if (octets.length !== 4 || octets.some((n) => n < 0 || n > 255)) return "invalid";
  if (a === 127) return "loopback";
  if (a === 10) return "private";
  if (a === 172 && b >= 16 && b <= 31) return "private";
  if (a === 192 && b === 168) return "private";
  if (a === 192 && b === 0 && c === 2) return "documentation";
  if (a === 198 && b === 51 && c === 100) return "documentation";
  if (a === 203 && b === 0 && c === 113) return "documentation";
  if (a === 0 || a >= 224) return "invalid"; // reserved / multicast-ish for kids' level
  return "public";
}

export const octetToBinary = (n: number) =>
  Math.max(0, Math.min(255, Math.floor(n))).toString(2).padStart(8, "0");

export const IPV4_TOTAL = 2 ** 32; // 4,294,967,296 addresses

// ------------------------------------------------------------------
// DNS — the lookup chain for a name. Example answers are
// documentation IPs, clearly labelled as examples in the UI.
// ------------------------------------------------------------------
export interface DnsExample {
  domain: string;
  ip: string;
  tld: string;
}

export const DNS_EXAMPLES: DnsExample[] = [
  { domain: "emtehanak.example", ip: "203.0.113.10", tld: ".example" },
  { domain: "school-library.example", ip: "198.51.100.25", tld: ".example" },
  { domain: "weather.example", ip: "192.0.2.44", tld: ".example" },
  { domain: "games.example", ip: "203.0.113.77", tld: ".example" },
];

export type DnsStepId = "cache" | "resolver" | "root" | "tld" | "authoritative" | "answer";
export const DNS_STEPS: DnsStepId[] = [
  "cache",
  "resolver",
  "root",
  "tld",
  "authoritative",
  "answer",
];

// ------------------------------------------------------------------
// Bandwidth, latency, congestion.
//   download time = file bits / effective bandwidth
//   effective bandwidth per user = link bandwidth shared by users
//   utilisation = offered load / link capacity; queue delay grows
//   sharply as utilisation approaches 1 (simple M/M/1-style factor
//   1/(1-u), capped) — the honest shape of congestion.
// ------------------------------------------------------------------
export interface LinkResult {
  perUserMbps: number;
  downloadSec: number;
  utilisation: number; // 0..>1
  queueMs: number; // extra waiting in router queues
  totalPingMs: number; // base latency + queue
  congested: boolean;
}

export function linkMath(args: {
  bandwidthMbps: number;
  users: number;
  fileMB: number;
  baseLatencyMs: number;
  demandPerUserMbps?: number;
}): LinkResult {
  const bw = Math.max(0.1, args.bandwidthMbps);
  const users = Math.max(1, Math.floor(args.users));
  const perUserMbps = bw / users;
  const downloadSec = (args.fileMB * 8) / perUserMbps;
  const demand = (args.demandPerUserMbps ?? 5) * users;
  const utilisation = demand / bw;
  const u = Math.min(utilisation, 0.99);
  const queueMs = utilisation >= 1 ? 900 : Math.round(4 * (u / (1 - u)) * 10) / 10;
  return {
    perUserMbps: Math.round(perUserMbps * 100) / 100,
    downloadSec: Math.round(downloadSec * 10) / 10,
    utilisation: Math.round(utilisation * 100) / 100,
    queueMs,
    totalPingMs: Math.round((args.baseLatencyMs + queueMs) * 10) / 10,
    congested: utilisation >= 0.85,
  };
}

/** Light travels in fibre at roughly 200,000 km/s (2/3 of c). */
export const FIBRE_KM_PER_MS = 200;
export function lightTimeMs(distanceKm: number): number {
  return Math.round((distanceKm / FIBRE_KM_PER_MS) * 10) / 10;
}
