// محاكاة شبكة الإنترنت — the internet-network simulation.
// (Batch queue #7 of 14, 2026-12-07; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// How the internet really moves things, hands-on: a message chopped
// into numbered packets that travel router to router and are
// reassembled (possibly out of order), the DNS lookup chain that
// turns a name into an address, an IPv4 explorer with binary octets
// and private/public classification, a routing map where breaking a
// link forces Dijkstra rerouting, and a bandwidth / latency /
// congestion lab with honest arithmetic from internetModel.ts.
// Six learn cards, six challenges and an 8-question final quiz
// paying real account points through recordChallengeResult (kind
// "internet", 2 points per correct answer). Progress persists on
// the device; finishing all six challenges earns the
// «مهندس شبكة الإنترنت» badge. Example IPs are RFC 5737
// documentation addresses, labelled as examples.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
Award, BookOpen, Check, ChevronLeft, ChevronRight, Flag, Gauge,
Globe, GraduationCap, Lightbulb, Moon, Network, Package, Play,
RotateCcw, Route, Router, Send, Server, Smartphone, Sun, Timer,
TrafficCone, Trophy, Wifi, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";
import {
DNS_EXAMPLES, DNS_STEPS, EDGES, NODES, classifyIpv4, edgeKey,
lightTimeMs, linkMath, nodeById, octetToBinary, parseIpv4,
shortestRoute, splitIntoPackets, type DnsStepId,
} from "./internetModel";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const arDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = String(n);
  return lang === "ar" ? arDigits(s) : s;
};
const fmtStr = (lang: Lang, s: string) => (lang === "ar" ? arDigits(s) : s);

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i] as T;
    a[i] = a[j] as T;
    a[j] = tmp;
  }
  return a;
}

// ------------------------------------------------------------------
// Persistent progress + challenges.
// ------------------------------------------------------------------
interface NetStore {
  messages: number;
  dnsResolved: string[];
  ipRight: number;
  reroutes: number;
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-internet-v1";
const EMPTY_STORE: NetStore = {
  messages: 0,
  dnsResolved: [],
  ipRight: 0,
  reroutes: 0,
  cardsRead: [],
  quizBest: 0,
};

function loadStore(): NetStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<NetStore>;
    const num = (v: unknown) =>
      typeof v === "number" && Number.isFinite(v) ? v : 0;
    return {
      messages: num(p.messages),
      dnsResolved: Array.isArray(p.dnsResolved)
        ? p.dnsResolved.filter((x): x is string => typeof x === "string")
        : [],
      ipRight: num(p.ipRight),
      reroutes: num(p.reroutes),
      cardsRead: Array.isArray(p.cardsRead)
        ? p.cardsRead.filter((x): x is number => typeof x === "number")
        : [],
      quizBest: num(p.quizBest),
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: NetStore) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* private mode */
  }
}

interface ChallengeDef {
  id: string;
  ar: string;
  en: string;
  done: (s: NetStore) => boolean;
  progress: (s: NetStore) => string;
}

const CHALLENGES: ChallengeDef[] = [
  {
    id: "packets",
    ar: "وصّل رسالتين كاملتين بالحزم",
    en: "Deliver 2 complete messages as packets",
    done: (s) => s.messages >= 2,
    progress: (s) => `${Math.min(s.messages, 2)}/2`,
  },
  {
    id: "dns",
    ar: "حوّل ٣ أسماء مواقع لعناوين IP بـDNS",
    en: "Resolve 3 site names to IP addresses with DNS",
    done: (s) => s.dnsResolved.length >= 3,
    progress: (s) => `${Math.min(s.dnsResolved.length, 3)}/3`,
  },
  {
    id: "ip",
    ar: "صنّف ٥ عناوين IP صح (خاص / عام / محلي)",
    en: "Classify 5 IP addresses correctly (private / public / loopback)",
    done: (s) => s.ipRight >= 5,
    progress: (s) => `${Math.min(s.ipRight, 5)}/5`,
  },
  {
    id: "routing",
    ar: "أعد توجيه الحزم حول كابل مقطوع بطريقتين مختلفتين",
    en: "Reroute packets around a broken cable in 2 different ways",
    done: (s) => s.reroutes >= 2,
    progress: (s) => `${Math.min(s.reroutes, 2)}/2`,
  },
  {
    id: "learn",
    ar: "اقرأ بطاقات التعلّم الست كلها",
    en: "Read all six learn cards",
    done: (s) => s.cardsRead.length >= 6,
    progress: (s) => `${Math.min(s.cardsRead.length, 6)}/6`,
  },
  {
    id: "quiz",
    ar: "هات ٦ من ٨ أو أكثر في الاختبار الختامي",
    en: "Score 6 of 8 or more in the final quiz",
    done: (s) => s.quizBest >= 6,
    progress: (s) => `${Math.min(s.quizBest, 8)}/8`,
  },
];

// ------------------------------------------------------------------
// Shared small pieces.
// ------------------------------------------------------------------
function StationShell({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <span className="text-accent">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function NetworkDiagram({
  lang,
  highlightPath,
  broken,
  packetsAt,
}: {
  lang: Lang;
  highlightPath: string[];
  broken: ReadonlySet<string>;
  packetsAt?: Map<string, number[]>;
}) {
  const onPath = new Set<string>();
  for (let i = 0; i + 1 < highlightPath.length; i++) {
    onPath.add(edgeKey(highlightPath[i] as string, highlightPath[i + 1] as string));
  }
  return (
    <svg
      viewBox="0 0 100 68"
      className="mt-3 w-full rounded-2xl border border-line bg-bg"
      style={{ direction: "ltr" }}
      role="img"
      aria-label={L(lang, "خريطة شبكة: هاتف وراوترات وخادم", "Network map: phone, routers and a server")}
    >
      {EDGES.map((e) => {
        const a = nodeById(e.a);
        const b = nodeById(e.b);
        const key = edgeKey(e.a, e.b);
        const isBroken = broken.has(key);
        const isPath = onPath.has(key);
        return (
          <g key={key}>
            <line
              x1={a.x} y1={a.y} x2={b.x} y2={b.y}
              stroke={isBroken ? "var(--bad)" : isPath ? "var(--accent)" : "var(--border)"}
              strokeWidth={isPath ? 1.6 : 0.9}
              strokeDasharray={isBroken ? "2 1.6" : undefined}
            />
            <text
              x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 1.2}
              textAnchor="middle" fontSize="3.1"
              fill={isBroken ? "var(--bad)" : "var(--dim)"}
              fontWeight={isPath ? 800 : 600}
            >
              {isBroken ? "✕" : e.ms}
            </text>
          </g>
        );
      })}
      {NODES.map((n) => {
        const seqs = packetsAt?.get(n.id) ?? [];
        const labelDy =
          n.id === "alex" || n.id === "europe" || n.id === "home" ? -5.6 : 7.6;
        return (
          <g key={n.id}>
            <circle
              cx={n.x} cy={n.y} r={n.kind === "router" ? 3.4 : 4}
              fill={highlightPath.includes(n.id) ? "var(--accent-soft)" : "var(--surface)"}
              stroke="var(--accent)" strokeWidth="0.7"
            />
            {n.kind === "device" ? (
              <rect x={n.x - 1.3} y={n.y - 2.2} width="2.6" height="4.4" rx="0.6"
                fill="none" stroke="var(--accent)" strokeWidth="0.6" />
            ) : n.kind === "server" ? (
              <g stroke="var(--accent)" strokeWidth="0.6" fill="none">
                <rect x={n.x - 2} y={n.y - 2} width="4" height="1.7" rx="0.4" />
                <rect x={n.x - 2} y={n.y + 0.3} width="4" height="1.7" rx="0.4" />
              </g>
            ) : (
              <circle cx={n.x} cy={n.y} r="1.1" fill="var(--accent)" />
            )}
            <text
              x={n.x} y={n.y + labelDy} textAnchor="middle" fontSize="3.4"
              fill="var(--text)" fontWeight="700"
              style={{ paintOrder: "stroke", stroke: "var(--bg)", strokeWidth: 0.9 }}
            >
              {L(lang, n.ar, n.en)}
            </text>
            {seqs.map((seq, i) => (
              <g key={seq}>
                <circle
                  cx={n.x - 3 + i * 3} cy={n.y - 5.4} r="1.9"
                  fill="var(--gold)" stroke="#fff" strokeWidth="0.4"
                />
                <text
                  x={n.x - 3 + i * 3} y={n.y - 4.3} textAnchor="middle"
                  fontSize="2.6" fontWeight="900" fill="#fff"
                >
                  {seq}
                </text>
              </g>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

// ------------------------------------------------------------------
// Station 1 — packet journey.
// ------------------------------------------------------------------
const PAYLOADS = [
  { id: "text", ar: "رسالة نصية", en: "Text message", bytes: 1500 },
  { id: "voice", ar: "رسالة صوتية", en: "Voice note", bytes: 9000 },
  { id: "photo", ar: "صورة مصغّرة", en: "Thumbnail photo", bytes: 18000 },
] as const;

function PacketStation({
  lang,
  onDelivered,
}: {
  lang: Lang;
  onDelivered: () => void;
}) {
  const route = useMemo(() => shortestRoute("phone", "server"), []);
  const path = route?.path ?? ["phone", "server"];
  const hops = path.length - 1;
  const [payloadId, setPayloadId] = useState<string>("voice");
  const payload = PAYLOADS.find((p) => p.id === payloadId) ?? PAYLOADS[1];
  const packets = useMemo(() => splitIntoPackets(payload.bytes), [payload]);
  // Deterministic per-packet extra delay so arrivals can be out of order.
  const delays = packets.map((p) => (p.seq % 3 === 2 ? 2 : p.seq % 3 === 0 ? 1 : 0));
  const totalTicks = packets.length + hops + 2;
  const [tick, setTick] = useState<number | null>(null);
  const countedRef = useRef(false);

  const running = tick !== null && tick < totalTicks;
  const finished = tick !== null && tick >= totalTicks;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setTick((v) => (v === null ? v : v + 1)), 620);
    return () => window.clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (finished && !countedRef.current) {
      countedRef.current = true;
      onDelivered();
    }
  }, [finished, onDelivered]);

  const send = () => {
    countedRef.current = false;
    setTick(0);
  };

  const packetsAt = new Map<string, number[]>();
  const arrived: number[] = [];
  if (tick !== null) {
    packets.forEach((p, i) => {
      const startAt = i; // one packet leaves per tick
      const delay = delays[i] ?? 0;
      const pos = tick - startAt - delay;
      if (pos < 0) return;
      if (pos >= hops) {
        arrived.push(p.seq);
      } else {
        const nodeId = path[pos] as string;
        const list = packetsAt.get(nodeId) ?? [];
        list.push(p.seq);
        packetsAt.set(nodeId, list);
      }
    });
  }
  const reassembled = [...arrived].sort((a, b) => a - b);
  const outOfOrder = arrived.some((v, i) => v !== reassembled[i]);

  return (
    <StationShell
      icon={<Package className="h-5 w-5" />}
      title={L(lang, "رحلة الحزم — رسالتك تتقطّع وتتجمّع", "Packet Journey — Your Message, Chopped and Rebuilt")}
    >
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "الإنترنت لا يرسل رسالتك قطعة واحدة: تتقطّع إلى حزم مرقّمة، كل حزمة تحمل عنوانك وعنوان الخادم ورقمها، وتسافر من راوتر لراوتر. قد تصل بغير ترتيبها، والخادم يعيد تجميعها بالأرقام. الأرقام على الخطوط هي زمن الرحلة بالملي ثانية (توضيحية).",
          "The internet never sends your message in one piece: it is chopped into numbered packets, each carrying your address, the server's address and its number, hopping router to router. They may arrive out of order — the server rebuilds them by number. Numbers on the lines are travel times in milliseconds (illustrative).",
        )}
      </p>
      <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label={L(lang, "نوع الرسالة", "Message type")}>
        {PAYLOADS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={payloadId === p.id}
            disabled={running}
            onClick={() => {
              setPayloadId(p.id);
              setTick(null);
            }}
            className="min-h-12 rounded-2xl border-2 px-2 font-display text-sm font-bold text-ink disabled:opacity-50"
            style={{
              borderColor: payloadId === p.id ? "var(--accent)" : "var(--border)",
              background: payloadId === p.id ? "var(--accent-soft)" : "var(--bg)",
            }}
          >
            {L(lang, p.ar, p.en)}
            <span className="block text-xs font-bold text-dim">
              {fmtNum(lang, splitIntoPackets(p.bytes).length)}{" "}
              {L(lang, "حزمة", "packets")}
            </span>
          </button>
        ))}
      </div>

      <NetworkDiagram lang={lang} highlightPath={path} broken={new Set()} packetsAt={packetsAt} />

      <div className="mt-3 flex flex-wrap items-center gap-1.5" aria-live="polite">
        <span className="text-sm font-bold text-dim">
          {L(lang, "وصلت للخادم:", "Arrived at the server:")}
        </span>
        {packets.map((p) => {
          const here = arrived.includes(p.seq);
          return (
            <span
              key={p.seq}
              className="flex h-7 w-7 items-center justify-center rounded-lg font-display text-sm font-black"
              style={{
                background: here ? "var(--good-soft)" : "var(--surface-2)",
                color: here ? "var(--good)" : "var(--dim)",
              }}
            >
              {fmtNum(lang, p.seq)}
            </span>
          );
        })}
      </div>
      {tick !== null && arrived.length > 0 && !finished && (
        <p className="mt-2 text-sm leading-relaxed text-dim" role="status">
          {outOfOrder
            ? L(
                lang,
                `وصلت الحزم بغير ترتيبها (${arrived.map((n) => fmtNum(lang, n)).join("، ")}) — لا مشكلة، الأرقام تعيد ترتيبها.`,
                `Packets arrived out of order (${arrived.join(", ")}) — no problem, the numbers put them back in order.`,
              )
            : L(lang, "الحزم في الطريق من راوتر لراوتر…", "Packets are hopping router to router…")}
        </p>
      )}
      {finished && (
        <p
          className="pop-in mt-3 rounded-2xl p-3 text-sm font-bold leading-relaxed text-ink"
          style={{ background: "var(--good-soft)" }}
          role="status"
        >
          {L(
            lang,
            `اكتملت الرسالة! ${fmtNum(lang, packets.length)} حزمة وصلت وأُعيد تجميعها بالترتيب ${reassembled.map((n) => fmtNum(lang, n)).join("-")} عبر ${fmtNum(lang, hops)} قفزات في نحو ${fmtNum(lang, route?.totalMs ?? 0)} ملي ثانية.`,
            `Message complete! ${packets.length} packets arrived and were reassembled in order ${reassembled.join("-")} over ${hops} hops in about ${route?.totalMs ?? 0} ms.`,
          )}
        </p>
      )}
      <button
        type="button"
        onClick={send}
        disabled={running}
        className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-60"
      >
        <Send className="h-5 w-5" />
        {running
          ? L(lang, "الحزم تسافر…", "Packets travelling…")
          : finished
            ? L(lang, "أرسل رسالة أخرى", "Send another message")
            : L(lang, "أرسل الرسالة", "Send the message")}
      </button>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 2 — DNS lookup chain.
// ------------------------------------------------------------------
function dnsStepText(
  lang: Lang,
  step: DnsStepId,
  domain: string,
  tld: string,
  ip: string,
  cached: boolean,
): { title: string; body: string } {
  switch (step) {
    case "cache":
      return cached
        ? {
            title: L(lang, "الذاكرة المؤقتة (Cache)", "The cache"),
            body: L(
              lang,
              `هاتفك زار ${domain} من قبل وحفظ عنوانه، فلا حاجة لسؤال أحد — الجواب جاهز فورًا.`,
              `Your phone visited ${domain} before and saved its address, so nobody needs asking — the answer is instant.`,
            ),
          }
        : {
            title: L(lang, "الذاكرة المؤقتة (Cache)", "The cache"),
            body: L(
              lang,
              `هاتفك يبحث أولًا في ذاكرته: هل زار ${domain} قريبًا؟ لا — فيسأل خادم DNS.`,
              `Your phone checks its memory first: did it visit ${domain} recently? No — so it asks a DNS server.`,
            ),
          };
    case "resolver":
      return {
        title: L(lang, "المُحلِّل (Resolver)", "The resolver"),
        body: L(
          lang,
          "خادم DNS عند شركة الإنترنت يستلم السؤال ويتولى البحث نيابة عنك، خطوة خطوة.",
          "Your internet provider's DNS server takes the question and does the searching for you, step by step.",
        ),
      };
    case "root":
      return {
        title: L(lang, "خادم الجذر (Root)", "The root server"),
        body: L(
          lang,
          `المُحلِّل يسأل خادم جذر: «من يعرف نطاق ${tld}؟» فيدلّه على خوادم ذلك النطاق. توجد ١٣ مجموعة خوادم جذر حول العالم.`,
          `The resolver asks a root server: “who knows the ${tld} domain?” and is pointed to that domain's servers. There are 13 root server groups worldwide.`,
        ),
      };
    case "tld":
      return {
        title: L(lang, `خادم النطاق (${tld})`, `The ${tld} server`),
        body: L(
          lang,
          `خادم نطاق ${tld} لا يعرف العنوان نفسه، لكنه يعرف الخادم الرسمي المسؤول عن ${domain} فيدلّ المُحلِّل عليه.`,
          `The ${tld} server doesn't know the address itself, but it knows the official server in charge of ${domain} and points the resolver to it.`,
        ),
      };
    case "authoritative":
      return {
        title: L(lang, "الخادم الرسمي (Authoritative)", "The authoritative server"),
        body: L(
          lang,
          `هذا الخادم هو صاحب السجل الرسمي لـ${domain}، وعنده الجواب النهائي.`,
          `This server holds the official record for ${domain} — it has the final answer.`,
        ),
      };
    case "answer":
      return {
        title: L(lang, "الجواب وصل!", "The answer is back!"),
        body: L(
          lang,
          `${domain} عنوانه ${ip} (عنوان مثالي للتوثيق، ليس موقعًا حقيقيًا). الآن يستطيع هاتفك إرسال الحزم إلى هذا العنوان، ويحفظه في ذاكرته للمرة القادمة. كل هذا يحدث عادة في أجزاء من الثانية.`,
          `${domain} lives at ${ip} (a documentation example address, not a real site). Now your phone can send packets to that address, and it saves it in its cache for next time. All of this usually takes a fraction of a second.`,
        ),
      };
  }
}

function DnsStation({
  lang,
  resolved,
  onResolved,
}: {
  lang: Lang;
  resolved: string[];
  onResolved: (domain: string) => void;
}) {
  const [domain, setDomain] = useState(DNS_EXAMPLES[0]?.domain ?? "");
  const example = DNS_EXAMPLES.find((d) => d.domain === domain) ?? DNS_EXAMPLES[0];
  const cached = example ? resolved.includes(example.domain) : false;
  // Cached names answer in 2 steps (cache -> answer); fresh names walk
  // all 6. The cached-ness is frozen when the lookup starts, because
  // finishing a fresh lookup adds the name to the resolved list and
  // would otherwise collapse the chain that was just walked.
  const [wasCached, setWasCached] = useState(false);
  const steps: DnsStepId[] = wasCached ? ["cache", "answer"] : DNS_STEPS;
  const [stepIdx, setStepIdx] = useState(-1);
  const done = stepIdx >= steps.length - 1 && stepIdx >= 0;

  const choose = (d: string) => {
    setDomain(d);
    setStepIdx(-1);
  };
  const next = () => {
    if (stepIdx < 0) setWasCached(cached);
    const n = Math.min(stepIdx + 1, steps.length - 1);
    setStepIdx(n);
    if (n >= steps.length - 1 && example) onResolved(example.domain);
  };

  return (
    <StationShell
      icon={<Globe className="h-5 w-5" />}
      title={L(lang, "دليل الهاتف DNS — من الاسم إلى العنوان", "DNS Phone Book — From Name to Address")}
    >
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "أنت تكتب اسمًا سهلًا، لكن الحزم تحتاج عنوان IP رقميًا. نظام DNS هو دليل الهاتف الذي يترجم الاسم إلى عنوان. اختر اسمًا وامشِ رحلة السؤال خطوة خطوة.",
          "You type an easy name, but packets need a numeric IP address. DNS is the phone book that translates names into addresses. Pick a name and walk the question step by step.",
        )}
      </p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={L(lang, "اختر اسم موقع", "Choose a site name")}>
        {DNS_EXAMPLES.map((d) => (
          <button
            key={d.domain}
            type="button"
            dir="ltr"
            aria-pressed={domain === d.domain}
            onClick={() => choose(d.domain)}
            className="min-h-11 rounded-2xl border-2 px-3 font-display text-sm font-bold text-ink"
            style={{
              borderColor: domain === d.domain ? "var(--accent)" : "var(--border)",
              background: domain === d.domain ? "var(--accent-soft)" : "var(--bg)",
            }}
          >
            {d.domain}
            {resolved.includes(d.domain) && (
              <Check className="ms-1.5 inline h-4 w-4" style={{ color: "var(--good)" }} />
            )}
          </button>
        ))}
      </div>

      {example && stepIdx >= 0 && (
        <ol className="mt-3 flex flex-col gap-2">
          {steps.slice(0, stepIdx + 1).map((step, i) => {
            const info = dnsStepText(lang, step, example.domain, example.tld, example.ip, wasCached);
            const isLast = i === stepIdx;
            return (
              <li
                key={step}
                className={`rounded-2xl border p-3 ${isLast ? "pop-in" : ""}`}
                style={{
                  borderColor: step === "answer" ? "var(--good)" : "var(--border)",
                  background: step === "answer" ? "var(--good-soft)" : "var(--bg)",
                }}
              >
                <p className="font-display text-sm font-black text-ink">
                  <span className="me-1.5 text-accent">{fmtNum(lang, i + 1)}.</span>
                  {info.title}
                </p>
                <p className="mt-0.5 text-sm leading-relaxed text-dim">{info.body}</p>
                {step === "answer" && (
                  <p className="mt-1.5 font-display text-lg font-black text-ink" dir="ltr">
                    {example.domain} → {example.ip}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <button
        type="button"
        onClick={done ? () => setStepIdx(-1) : next}
        className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
      >
        {done ? <RotateCcw className="h-5 w-5" /> : <Play className="h-5 w-5" />}
        {done
          ? L(lang, "اسأل من جديد", "Ask again")
          : stepIdx < 0
            ? cached
              ? L(lang, "ابحث عن العنوان (محفوظ في الذاكرة!)", "Look up the address (it's cached!)")
              : L(lang, "ابحث عن العنوان", "Look up the address")
            : L(lang, "الخطوة التالية", "Next step")}
      </button>
      <p className="mt-2 text-xs font-bold text-dim">
        {L(
          lang,
          `حوّلت ${fmtNum(lang, resolved.length)} من ${fmtNum(lang, DNS_EXAMPLES.length)} أسماء. جرّب اسمًا حوّلته من قبل لترى قوة الذاكرة المؤقتة.`,
          `You resolved ${resolved.length} of ${DNS_EXAMPLES.length} names. Try a name you already resolved to see the cache's power.`,
        )}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 3 — IPv4 explorer + classify game.
// ------------------------------------------------------------------
const IP_PRESETS = [
  { ip: "192.168.1.5", ar: "هاتفك في البيت", en: "Your phone at home" },
  { ip: "10.0.0.7", ar: "جهاز في شبكة مدرسة", en: "A device on a school network" },
  { ip: "203.0.113.10", ar: "خادم موقع (مثال)", en: "A website server (example)" },
  { ip: "127.0.0.1", ar: "الجهاز نفسه", en: "The device itself" },
];

const IP_GAME = [
  "192.168.0.12", "10.20.30.40", "172.16.5.5", "45.90.12.8",
  "127.0.0.1", "172.31.255.1", "193.150.20.4", "192.168.100.2",
  "172.32.0.9", "88.12.44.90",
];

function ipClassLabel(lang: Lang, cls: string): string {
  switch (cls) {
    case "private": return L(lang, "عنوان خاص (داخل شبكة محلية)", "Private address (inside a local network)");
    case "public": return L(lang, "عنوان عام (على الإنترنت)", "Public address (on the internet)");
    case "loopback": return L(lang, "عنوان محلي ذاتي (الجهاز نفسه)", "Loopback (the device itself)");
    case "documentation": return L(lang, "عنوان أمثلة للتوثيق (ليس حقيقيًا)", "Documentation example address (not real)");
    default: return L(lang, "غير صالح", "Invalid");
  }
}

function IpStation({
  lang,
  onRight,
}: {
  lang: Lang;
  onRight: () => void;
}) {
  const [octets, setOctets] = useState<number[]>([192, 168, 1, 5]);
  const cls = classifyIpv4(octets);
  const [order, setOrder] = useState<string[]>(() => shuffle(IP_GAME));
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const gameIp = order[idx % order.length] as string;
  const gameAnswer = classifyIpv4(parseIpv4(gameIp) ?? []);

  const setOctet = (i: number, v: number) =>
    setOctets((prev) => prev.map((n, j) => (j === i ? Math.max(0, Math.min(255, v)) : n)));

  const pick = (choice: string) => {
    if (picked !== null) return;
    setPicked(choice);
    if (choice === gameAnswer) onRight();
  };
  const nextGame = () => {
    setPicked(null);
    if (idx + 1 >= order.length) {
      setOrder(shuffle(IP_GAME));
      setIdx(0);
    } else {
      setIdx(idx + 1);
    }
  };

  return (
    <StationShell
      icon={<Wifi className="h-5 w-5" />}
      title={L(lang, "عنوان IP — رقم كل جهاز على الشبكة", "IP Address — Every Device's Number")}
    >
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "عنوان IPv4 أربعة أرقام، كل رقم من ٠ إلى ٢٥٥ لأنه ٨ بتات. حرّك الأرقام وشاهدها بالنظام الثنائي، ولاحظ متى يكون العنوان خاصًا داخل بيتك ومتى يكون عامًا على الإنترنت.",
          "An IPv4 address is four numbers, each 0–255 because it is 8 bits. Move the numbers, see them in binary, and notice when an address is private inside your home versus public on the internet.",
        )}
      </p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={L(lang, "أمثلة عناوين", "Address examples")}>
        {IP_PRESETS.map((p) => (
          <button
            key={p.ip}
            type="button"
            onClick={() => setOctets(parseIpv4(p.ip) ?? [192, 168, 1, 5])}
            className="min-h-11 rounded-2xl border-2 border-line bg-bg px-3 font-display text-sm font-bold text-ink"
          >
            {L(lang, p.ar, p.en)}
          </button>
        ))}
      </div>

      <div className="mt-3 rounded-2xl border border-line bg-bg p-3">
        <p className="text-center font-display text-2xl font-black text-ink" dir="ltr">
          {octets.join(".")}
        </p>
        <p className="mt-1 text-center text-sm font-black" style={{ color: "var(--accent)" }} role="status">
          {ipClassLabel(lang, cls)}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {octets.map((n, i) => (
            <div key={i} className="rounded-xl border border-line bg-surface p-2">
              <p className="text-center font-mono text-sm font-bold text-ink" dir="ltr">
                {octetToBinary(n)}
              </p>
              <p className="text-center font-display text-lg font-black text-ink" dir="ltr">{n}</p>
              <input
                type="range"
                min={0}
                max={255}
                value={n}
                aria-label={L(lang, `الرقم ${fmtNum(lang, i + 1)} من العنوان`, `Address number ${i + 1}`)}
                onChange={(e) => setOctet(i, Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-dim">
          {L(
            lang,
            "العناوين الخاصة (192.168… و10… و172.16 حتى 172.31) تعيش داخل البيوت والمدارس فقط، وراوتر البيت يترجمها لعنوان عام واحد يخرج للإنترنت — لهذا تكفي عناوين IPv4 رغم أنها ٤٫٣ مليار فقط. العنوان 127.0.0.1 يعني «أنا نفسي» دائمًا.",
            "Private addresses (192.168…, 10…, 172.16–172.31) live only inside homes and schools; the home router translates them to one public address facing the internet — which is how IPv4's mere 4.3 billion addresses still cope. 127.0.0.1 always means “myself”.",
          )}
        </p>
      </div>

      <div className="mt-3 rounded-2xl border border-line bg-bg p-3">
        <p className="font-display text-sm font-black text-ink">
          {L(lang, "لعبة التصنيف: ما نوع هذا العنوان؟", "Classify game: what kind of address is this?")}
        </p>
        <p className="mt-1 text-center font-display text-2xl font-black text-ink" dir="ltr">{gameIp}</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {[
            { id: "private", ar: "خاص", en: "Private" },
            { id: "public", ar: "عام", en: "Public" },
            { id: "loopback", ar: "محلي ذاتي", en: "Loopback" },
          ].map((c) => {
            const isAnswer = c.id === gameAnswer;
            const isPicked = picked === c.id;
            return (
              <button
                key={c.id}
                type="button"
                disabled={picked !== null}
                onClick={() => pick(c.id)}
                className="min-h-12 rounded-2xl border-2 px-2 font-display text-sm font-bold text-ink"
                style={{
                  borderColor:
                    picked !== null && isAnswer
                      ? "var(--good)"
                      : isPicked
                        ? "var(--bad)"
                        : "var(--border)",
                  background:
                    picked !== null && isAnswer
                      ? "var(--good-soft)"
                      : isPicked
                        ? "var(--bad-soft)"
                        : "var(--surface)",
                }}
              >
                {L(lang, c.ar, c.en)}
                {picked !== null && isAnswer && (
                  <Check className="ms-1 inline h-4 w-4" style={{ color: "var(--good)" }} />
                )}
                {isPicked && !isAnswer && (
                  <X className="ms-1 inline h-4 w-4" style={{ color: "var(--bad)" }} />
                )}
              </button>
            );
          })}
        </div>
        {picked !== null && (
          <div className="pop-in mt-2" role="status">
            <p className="text-sm leading-relaxed text-dim">
              {picked === gameAnswer
                ? L(lang, "صح! ", "Correct! ")
                : L(lang, "ليس تمامًا. ", "Not quite. ")}
              {ipClassLabel(lang, gameAnswer)}
              {gameIp.startsWith("172.")
                ? L(
                    lang,
                    " — انتبه: 172 خاص فقط من 172.16 إلى 172.31.",
                    " — careful: 172 is private only from 172.16 to 172.31.",
                  )
                : ""}
            </p>
            <button
              type="button"
              onClick={nextGame}
              className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-sm font-bold text-white"
            >
              {L(lang, "العنوان التالي", "Next address")}
            </button>
          </div>
        )}
      </div>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 4 — routing map: break a link, watch rerouting.
// ------------------------------------------------------------------
const BREAKABLE = [
  { a: "alex", b: "med" },
  { a: "med", b: "europe" },
  { a: "suez", b: "server" },
  { a: "cairo", b: "suez" },
  { a: "home", b: "cairo" },
];

function RoutingStation({
  lang,
  onReroute,
}: {
  lang: Lang;
  onReroute: () => void;
}) {
  const [broken, setBroken] = useState<Set<string>>(new Set());
  const seenRef = useRef<Set<string>>(new Set());
  const route = shortestRoute("phone", "server", broken);
  const baseRoute = shortestRoute("phone", "server");

  const toggle = (a: string, b: string) => {
    const key = edgeKey(a, b);
    const next = new Set(broken);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setBroken(next);
    if (next.size > 0) {
      const sig = [...next].sort().join(",");
      const r = shortestRoute("phone", "server", next);
      if (r && !seenRef.current.has(sig)) {
        seenRef.current.add(sig);
        onReroute();
      }
    }
  };

  return (
    <StationShell
      icon={<Route className="h-5 w-5" />}
      title={L(lang, "خريطة التوجيه — اقطع كابلًا وشاهد البديل", "Routing Map — Cut a Cable, Watch the Detour")}
    >
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "كل راوتر يختار للحزمة أسرع طريق متاح نحو الهدف. اقطع أي كابل وستعيد الشبكة التوجيه فورًا من طريق آخر — لهذا صُمم الإنترنت بلا مركز واحد: لا توجد نقطة واحدة إذا سقطت سقط كل شيء.",
          "Every router picks the fastest available path toward the destination. Cut any cable and the network reroutes instantly another way — that is why the internet has no single centre: no one point whose fall brings everything down.",
        )}
      </p>
      <NetworkDiagram
        lang={lang}
        highlightPath={route?.path ?? []}
        broken={broken}
      />
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={L(lang, "اقطع أو أصلح كابلًا", "Cut or repair a cable")}>
        {BREAKABLE.map(({ a, b }) => {
          const key = edgeKey(a, b);
          const isBroken = broken.has(key);
          return (
            <button
              key={key}
              type="button"
              aria-pressed={isBroken}
              onClick={() => toggle(a, b)}
              className="min-h-11 rounded-2xl border-2 px-3 font-display text-sm font-bold"
              style={{
                borderColor: isBroken ? "var(--bad)" : "var(--border)",
                background: isBroken ? "var(--bad-soft)" : "var(--bg)",
                color: isBroken ? "var(--bad)" : "var(--text)",
              }}
            >
              {isBroken ? "✕ " : ""}
              {L(lang, nodeById(a).ar, nodeById(a).en)} ↔ {L(lang, nodeById(b).ar, nodeById(b).en)}
            </button>
          );
        })}
        {broken.size > 0 && (
          <button
            type="button"
            onClick={() => setBroken(new Set())}
            className="min-h-11 rounded-2xl border-2 border-accent px-3 font-display text-sm font-bold text-accent"
          >
            {L(lang, "أصلح كل الكابلات", "Repair all cables")}
          </button>
        )}
      </div>
      <div
        className="mt-3 rounded-2xl p-3"
        style={{ background: route ? "var(--accent-soft)" : "var(--bad-soft)" }}
        role="status"
      >
        {route ? (
          <p className="text-sm leading-relaxed text-ink">
            <span className="font-display font-black">
              {route.path.map((id) => L(lang, nodeById(id).ar, nodeById(id).en)).join(" ← ")}
            </span>
            <br />
            {L(
              lang,
              `${fmtNum(lang, route.hops)} قفزات، الرحلة ${fmtNum(lang, route.totalMs)} ملي ثانية، والبينج (ذهاب وعودة) نحو ${fmtNum(lang, route.totalMs * 2)} ملي ثانية.`,
              `${route.hops} hops, ${route.totalMs} ms one way, ping (there and back) about ${route.totalMs * 2} ms.`,
            )}
            {broken.size > 0 && baseRoute && route.totalMs > baseRoute.totalMs
              ? L(
                  lang,
                  ` أبطأ من الطريق الأصلي (${fmtNum(lang, baseRoute.totalMs)} ملي ثانية) لكن الرسالة تصل — هذا هو سر قوة الشبكة.`,
                  ` Slower than the original path (${baseRoute.totalMs} ms), but the message still arrives — that is the network's strength.`,
                )
              : ""}
          </p>
        ) : (
          <p className="text-sm font-bold leading-relaxed text-ink">
            {L(
              lang,
              "لا يوجد أي طريق للخادم الآن! قطعت كل المنافذ. أصلح كابلًا واحدًا على الأقل وستعود الحزم للسفر.",
              "No path to the server at all now! You cut every exit. Repair at least one cable and packets will travel again.",
            )}
          </p>
        )}
      </div>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 5 — bandwidth / latency / congestion lab.
// ------------------------------------------------------------------
function fmtDuration(lang: Lang, sec: number): string {
  if (sec < 60) return L(lang, `${fmtNum(lang, Math.round(sec))} ثانية`, `${Math.round(sec)} seconds`);
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return L(
    lang,
    `${fmtNum(lang, m)} دقيقة و${fmtNum(lang, s)} ثانية`,
    `${m} min ${s} sec`,
  );
}

function CongestionStation({ lang }: { lang: Lang }) {
  const [bandwidth, setBandwidth] = useState(30);
  const [users, setUsers] = useState(5);
  const [fileMB, setFileMB] = useState(200);
  const [distance, setDistance] = useState(3500);
  const baseLatency = Math.round(lightTimeMs(distance) * 2 + 8);
  const res = linkMath({
    bandwidthMbps: bandwidth,
    users,
    fileMB,
    baseLatencyMs: baseLatency,
  });
  const queueBoxes = Math.min(14, Math.round(res.utilisation * 10));

  const slider = (
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    unit: string,
    set: (v: number) => void,
  ) => (
    <div>
      <p className="flex items-baseline justify-between text-sm font-bold text-ink">
        <span>{label}</span>
        <span className="font-display font-black text-accent" dir="ltr">
          {fmtStr(lang, String(value))} {unit}
        </span>
      </p>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(e) => set(Number(e.target.value))}
        className="w-full accent-[var(--accent)]"
      />
    </div>
  );

  return (
    <StationShell
      icon={<Gauge className="h-5 w-5" />}
      title={L(lang, "مختبر الازدحام — السرعة والزمن والزحمة", "Congestion Lab — Bandwidth, Latency, Crowds")}
    >
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "«سرعة الإنترنت» شيئان مختلفان: عرض النطاق (كم بيانات تمر في الثانية) وزمن التأخير أو البينج (كم تستغرق الحزمة ذهابًا وعودة). جرّب: زوّد المستخدمين على نفس الخط وشاهد الطابور يطول عند الراوتر.",
          "“Internet speed” is two different things: bandwidth (how much data per second) and latency or ping (how long a packet takes there and back). Try it: add users on the same line and watch the queue grow at the router.",
        )}
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {slider(L(lang, "عرض نطاق الخط", "Line bandwidth"), bandwidth, 5, 200, 5, "Mbps", setBandwidth)}
        {slider(L(lang, "المستخدمون في نفس الوقت", "Users at the same time"), users, 1, 30, 1, "", setUsers)}
        {slider(L(lang, "حجم الملف", "File size"), fileMB, 10, 500, 10, "MB", setFileMB)}
        {slider(L(lang, "بعد الخادم", "Server distance"), distance, 100, 9000, 100, "km", setDistance)}
      </div>

      <div className="mt-3 rounded-2xl border border-line bg-bg p-3">
        <p className="flex items-center gap-2 text-sm font-bold text-ink">
          <TrafficCone className="h-4 w-4 text-accent" />
          {L(lang, "طابور الحزم عند الراوتر", "Packet queue at the router")}
          <span className="ms-auto font-display font-black" style={{ color: res.congested ? "var(--bad)" : "var(--good)" }}>
            {L(lang, `الحمل ${fmtNum(lang, Math.round(res.utilisation * 100))}٪`, `Load ${Math.round(res.utilisation * 100)}%`)}
          </span>
        </p>
        <div className="mt-2 flex min-h-8 flex-wrap items-center gap-1" dir="ltr" aria-hidden="true">
          {Array.from({ length: Math.max(1, queueBoxes) }, (_, i) => (
            <span
              key={i}
              className="flex h-7 w-7 items-center justify-center rounded-lg"
              style={{
                background: res.congested ? "var(--bad-soft)" : "var(--accent-soft)",
                color: res.congested ? "var(--bad)" : "var(--accent)",
              }}
            >
              <Package className="h-4 w-4" />
            </span>
          ))}
          <Router className="ms-1 h-6 w-6 text-dim" />
        </div>
        <div className="mt-2 h-2.5 rounded-full" style={{ background: "var(--surface-2)" }}>
          <div
            className="h-2.5 rounded-full transition-all duration-300"
            style={{
              width: `${Math.min(100, res.utilisation * 100)}%`,
              background: res.congested ? "var(--bad)" : "var(--accent)",
            }}
          />
        </div>
        {res.congested && (
          <p className="pop-in mt-2 text-sm font-bold leading-relaxed" style={{ color: "var(--bad)" }} role="status">
            {L(
              lang,
              "ازدحام! الطلب أكبر من سعة الخط، فالحزم تنتظر في الطابور والبينج يقفز — لهذا تتقطع المكالمات وقت الذروة حتى لو كان اشتراكك سريعًا.",
              "Congestion! Demand exceeds the line's capacity, so packets wait in the queue and ping jumps — that is why calls stutter at peak time even on a fast plan.",
            )}
          </p>
        )}
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl border border-line bg-bg p-2.5">
          <p className="font-display text-base font-black text-ink" dir="ltr">
            {fmtStr(lang, String(res.perUserMbps))} Mbps
          </p>
          <p className="text-xs font-bold text-dim">{L(lang, "نصيب كل مستخدم", "Each user's share")}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg p-2.5">
          <p className="font-display text-base font-black text-ink">
            {fmtDuration(lang, res.downloadSec)}
          </p>
          <p className="text-xs font-bold text-dim">{L(lang, "زمن تنزيل الملف", "File download time")}</p>
        </div>
        <div className="rounded-2xl border border-line bg-bg p-2.5">
          <p className="font-display text-base font-black text-ink" dir="ltr">
            {fmtStr(lang, String(Math.round(res.totalPingMs)))} ms
          </p>
          <p className="text-xs font-bold text-dim">{L(lang, "البينج الكلي", "Total ping")}</p>
        </div>
      </div>
      <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
        <Timer className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <span>
          {L(
            lang,
            `الضوء نفسه يحتاج وقتًا: في الألياف يسافر نحو ٢٠٠ ألف كم/ثانية، فخادم على بعد ${fmtNum(lang, distance)} كم لا يمكن أن يرد أسرع من ${fmtNum(lang, Math.round(lightTimeMs(distance) * 2))} ملي ثانية ذهابًا وعودة مهما كان اشتراكك. التنزيل يحتاج عرض نطاق، والألعاب والمكالمات تحتاج بينج صغيرًا.`,
            `Light itself needs time: in fibre it travels about 200,000 km/s, so a server ${distance} km away cannot answer faster than ${Math.round(lightTimeMs(distance) * 2)} ms round trip whatever your plan. Downloads need bandwidth; games and calls need low ping.`,
          )}
        </span>
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS = [
  {
    ar: "الحزم وبروتوكول TCP",
    en: "Packets and TCP",
    bodyAr: "كل رسالة تتقطع لحزم مرقمة تحمل عنوان المرسل والمستقبل. بروتوكول TCP يتأكد أن كل حزمة وصلت، ويطلب إعادة إرسال الضائعة، ويرتبها من جديد. أما UDP فيرسل بسرعة بلا تأكيد — مناسب للبث المباشر والألعاب حيث التأخير أسوأ من فقدان حزمة.",
    bodyEn: "Every message is chopped into numbered packets carrying sender and receiver addresses. TCP makes sure each packet arrived, asks for lost ones again, and reorders them. UDP sends fast with no confirmation — right for live streams and games, where delay is worse than a lost packet.",
  },
  {
    ar: "عناوين IP وIPv6",
    en: "IP addresses and IPv6",
    bodyAr: "IPv4 يعطي نحو ٤٫٣ مليار عنوان فقط، وقد نفدت تقريبًا. IPv6 الأحدث يعطي عددًا هائلًا (٣٤٠ مليار مليار مليار مليار عنوان) يكفي كل جهاز على الأرض أضعافًا مضاعفة، وعنوانه يُكتب بأرقام وحروف مثل 2001:db8::1.",
    bodyEn: "IPv4 gives only about 4.3 billion addresses, and they have nearly run out. The newer IPv6 gives an enormous number (340 undecillion) — enough for every device on Earth many times over — written with digits and letters like 2001:db8::1.",
  },
  {
    ar: "DNS: دليل هاتف الإنترنت",
    en: "DNS: the internet's phone book",
    bodyAr: "قبل أن تزور أي موقع، يسأل جهازك DNS عن عنوانه الرقمي. الإجابة تُحفظ مؤقتًا (Cache) لتكون الزيارة التالية أسرع. لو تعطل DNS يبدو الإنترنت مقطوعًا رغم أن الاتصال نفسه يعمل — الأسماء فقط لا تُترجم.",
    bodyEn: "Before you visit any site, your device asks DNS for its numeric address. The answer is cached so the next visit is faster. If DNS breaks, the internet looks dead even though the connection works — only the names stop translating.",
  },
  {
    ar: "راوترات بلا مركز",
    en: "Routers with no centre",
    bodyAr: "الإنترنت شبكة شبكات: لا يوجد كمبيوتر مركزي يتحكم فيه. كل راوتر يقرر وحده أين يرسل الحزمة التالية بناء على جداول توجيه تتحدث باستمرار. إذا سقط طريق، تُوجَّه الحزم من غيره — صُمم أصلًا ليصمد أمام الأعطال.",
    bodyEn: "The internet is a network of networks: no central computer controls it. Each router decides alone where to send the next packet, using routing tables that update constantly. If a path falls, packets go another way — it was designed to survive failures.",
  },
  {
    ar: "عرض النطاق ضد البينج",
    en: "Bandwidth versus ping",
    bodyAr: "عرض النطاق = كم بيانات في الثانية (يهم التنزيل والفيديو). البينج = زمن رحلة الحزمة ذهابًا وعودة (يهم الألعاب والمكالمات). خط سريع جدًا لخادم بعيد يعطي تنزيلًا سريعًا وبينج كبيرًا في نفس الوقت.",
    bodyEn: "Bandwidth = how much data per second (matters for downloads and video). Ping = a packet's round-trip time (matters for games and calls). A very fast line to a far server gives fast downloads and high ping at the same time.",
  },
  {
    ar: "كابلات تحت البحر وقفل HTTPS",
    en: "Undersea cables and the HTTPS lock",
    bodyAr: "معظم حركة الإنترنت بين القارات تسافر في كابلات ألياف ضوئية رفيعة ممدودة في قاع المحيطات، لا عبر الأقمار الصناعية. والقفل في المتصفح (HTTPS) يعني أن حزمك مشفرة: الراوترات ترى العنوان لكن لا تستطيع قراءة المحتوى.",
    bodyEn: "Most intercontinental internet traffic travels in thin fibre-optic cables laid on ocean floors, not via satellites. And the browser padlock (HTTPS) means your packets are encrypted: routers see the address but cannot read the contents.",
  },
];

function LearnCards({
  lang,
  read,
  onRead,
}: {
  lang: Lang;
  read: number[];
  onRead: (i: number) => void;
}) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <StationShell
      icon={<BookOpen className="h-5 w-5" />}
      title={L(lang, "بطاقات التعلّم", "Learn Cards")}
    >
      <div className="mt-3 flex flex-col gap-2">
        {LEARN_CARDS.map((card, i) => {
          const isOpen = open === i;
          const isRead = read.includes(i);
          return (
            <div key={card.en} className="rounded-2xl border border-line bg-bg">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => {
                  setOpen(isOpen ? null : i);
                  if (!isOpen) onRead(i);
                }}
                className="flex min-h-12 w-full items-center gap-2 px-3.5 text-start font-display text-sm font-bold text-ink"
              >
                <span className="flex-1">{L(lang, card.ar, card.en)}</span>
                {isRead && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
              </button>
              {isOpen && (
                <p className="pop-in px-3.5 pb-3.5 text-sm leading-relaxed text-dim">
                  {L(lang, card.bodyAr, card.bodyEn)}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Final quiz — 8 questions, real points.
// ------------------------------------------------------------------
interface QuizOption {
  ar: string;
  en: string;
}
interface QuizQ {
  textAr: string;
  textEn: string;
  options: QuizOption[];
  answer: number;
}

function makeQuiz(): QuizQ[] {
  const qs: QuizQ[] = [];
  const add = (textAr: string, textEn: string, right: QuizOption, wrongs: QuizOption[]) => {
    const options = shuffle([right, ...wrongs]);
    qs.push({ textAr, textEn, options, answer: options.indexOf(right) });
  };

  add(
    "ما وظيفة DNS؟",
    "What does DNS do?",
    { ar: "يحوّل اسم الموقع إلى عنوان IP رقمي", en: "Turns a site name into a numeric IP address" },
    [
      { ar: "يخزّن صور المواقع", en: "Stores website pictures" },
      { ar: "يزيد سرعة الخط", en: "Speeds up the line" },
      { ar: "يشفّر الرسائل", en: "Encrypts messages" },
    ],
  );
  add(
    "ماذا تحمل كل حزمة بيانات؟",
    "What does every data packet carry?",
    {
      ar: "عنوان المرسل وعنوان المستقبل ورقم ترتيبها",
      en: "The sender's address, the receiver's address and its sequence number",
    },
    [
      { ar: "الرسالة كاملة دائمًا", en: "Always the whole message" },
      { ar: "اسم صاحب الهاتف", en: "The phone owner's name" },
      { ar: "كلمة سر الواي فاي", en: "The Wi-Fi password" },
    ],
  );
  // Computed: private-address identification.
  const priv = shuffle(["192.168.1.20", "10.5.5.5", "172.20.0.3"])[0] as string;
  add(
    `أي عنوان من هذه عناوين خاصة داخل شبكة محلية؟`,
    "Which of these is a private address inside a local network?",
    { ar: priv, en: priv },
    shuffle(["45.90.12.8", "193.150.20.4", "88.12.44.90", "172.32.0.9"])
      .slice(0, 3)
      .map((ip) => ({ ar: ip, en: ip })),
  );
  // Computed: shortest route on the diagram.
  const route = shortestRoute("phone", "server");
  const ms = route?.totalMs ?? 68;
  add(
    "على خريطة التوجيه في هذه المحاكاة، أسرع طريق من هاتفك لخادم الموقع يستغرق كم ملي ثانية في اتجاه واحد؟",
    "On this simulation's routing map, how many milliseconds does the fastest path from your phone to the website server take one way?",
    { ar: `${ms} ملي ثانية`, en: `${ms} ms` },
    [ms + 14, ms * 2, Math.max(10, ms - 26)].map((n) => ({
      ar: `${n} ملي ثانية`,
      en: `${n} ms`,
    })),
  );
  // Computed: download time = file bits / bandwidth.
  const dl = linkMath({ bandwidthMbps: 50, users: 1, fileMB: 100, baseLatencyMs: 30 });
  add(
    "ملف حجمه ١٠٠ ميجابايت على خط ٥٠ ميجابت/ثانية (مستخدم واحد): كم يستغرق تنزيله تقريبًا؟",
    "A 100 MB file on a 50 Mbps line (one user): about how long does it take to download?",
    { ar: `${Math.round(dl.downloadSec)} ثانية`, en: `${Math.round(dl.downloadSec)} seconds` },
    [
      { ar: "ثانيتين", en: "2 seconds" },
      { ar: "٥٠ ثانية", en: "50 seconds" },
      { ar: "١٠٠ ثانية", en: "100 seconds" },
    ],
  );
  add(
    "لعبة أونلاين تتقطع رغم أن التنزيل سريع. السبب الأقرب؟",
    "An online game stutters even though downloads are fast. The likeliest reason?",
    {
      ar: "البينج كبير: الحزم تستغرق وقتًا طويلًا ذهابًا وعودة",
      en: "High ping: packets take long to go there and back",
    },
    [
      { ar: "عرض النطاق صغير جدًا", en: "Bandwidth is far too small" },
      { ar: "عنوان IP خاص", en: "The IP address is private" },
      { ar: "DNS لا يعمل", en: "DNS is not working" },
    ],
  );
  add(
    "انقطع كابل بحري بين قارتين. ماذا يحدث غالبًا؟",
    "An undersea cable between two continents is cut. What usually happens?",
    {
      ar: "الراوترات توجّه الحزم من طرق بديلة، وقد يزيد البينج",
      en: "Routers send packets via alternative paths, and ping may rise",
    },
    [
      { ar: "يتوقف الإنترنت في العالم كله", en: "The whole world's internet stops" },
      { ar: "تتغير كل عناوين IP", en: "All IP addresses change" },
      { ar: "تضيع كل الرسائل المرسلة قبل القطع", en: "All previously sent messages are lost" },
    ],
  );
  add(
    "وصلت حزم رسالة بغير ترتيبها. من يعيد ترتيبها؟",
    "A message's packets arrived out of order. Who puts them back in order?",
    {
      ar: "بروتوكول TCP عند المستقبل باستخدام أرقام الحزم",
      en: "TCP at the receiver, using the packet numbers",
    },
    [
      { ar: "الراوتر الأول في الطريق", en: "The first router on the path" },
      { ar: "خادم DNS", en: "The DNS server" },
      { ar: "لا أحد — تضيع الرسالة", en: "Nobody — the message is lost" },
    ],
  );
  add(
    "العنوان 127.0.0.1 يعني؟",
    "The address 127.0.0.1 means?",
    { ar: "الجهاز نفسه (أنا)", en: "The device itself (me)" },
    [
      { ar: "راوتر البيت", en: "The home router" },
      { ar: "خادم جذر DNS", en: "A DNS root server" },
      { ar: "أقرب قمر صناعي", en: "The nearest satellite" },
    ],
  );
  add(
    "لماذا ظهر IPv6؟",
    "Why was IPv6 created?",
    {
      ar: "عناوين IPv4 (نحو ٤٫٣ مليار) كادت تنفد",
      en: "IPv4 addresses (about 4.3 billion) were running out",
    },
    [
      { ar: "لجعل البينج صفرًا", en: "To make ping zero" },
      { ar: "لإلغاء الحزم", en: "To abolish packets" },
      { ar: "لاستبدال الكابلات البحرية", en: "To replace undersea cables" },
    ],
  );

  return shuffle(qs).slice(0, 8);
}

function FinalQuiz({
  lang,
  token,
  onScore,
}: {
  lang: Lang;
  token: string | null;
  onScore: (score: number) => void;
}) {
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [questions, setQuestions] = useState<QuizQ[]>([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [awarded, setAwarded] = useState<number | null>(null);
  const startedRef = useRef(Date.now());
  const done = started && idx >= questions.length;
  const q = questions[idx];

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; total: number; durationSec: number }) =>
      await api.recordChallengeResult({
        token: token ?? "",
        kind: "internet",
        correct: args.correct,
        total: args.total,
        durationSec: args.durationSec,
        localDate: localToday(),
      }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
    onError: () => setAwarded(0),
  });

  const start = () => {
    setQuestions(makeQuiz());
    setIdx(0);
    setPicked(null);
    setScore(0);
    setAwarded(null);
    startedRef.current = Date.now();
    setStarted(true);
  };

  const pick = (i: number) => {
    if (picked !== null || !q) return;
    setPicked(i);
    const ok = i === q.answer;
    const nextScore = score + (ok ? 1 : 0);
    if (ok) setScore(nextScore);
    window.setTimeout(() => {
      const nextIdx = idx + 1;
      setPicked(null);
      setIdx(nextIdx);
      if (nextIdx >= questions.length) {
        onScore(nextScore);
        if (token) {
          const dur = Math.max(10, Math.round((Date.now() - startedRef.current) / 1000));
          recordM.mutate({ correct: nextScore, total: questions.length, durationSec: dur });
        }
      }
    }, 900);
  };

  return (
    <StationShell
      icon={<GraduationCap className="h-5 w-5" />}
      title={L(lang, "الاختبار الختامي", "Final Quiz")}
    >
      {started && !done && (
        <p className="mt-1 text-sm font-bold text-dim">
          {fmtNum(lang, idx + 1)}/{fmtNum(lang, questions.length)}
        </p>
      )}

      {!started && (
        <div className="pop-in mt-3 text-center">
          <p className="text-sm leading-relaxed text-dim">
            {L(
              lang,
              "٨ أسئلة عن الحزم وDNS وعناوين IP والتوجيه والازدحام — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on packets, DNS, IP addresses, routing and congestion — every correct answer earns 2 real account points.",
            )}
          </p>
          <button
            type="button"
            onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
          >
            <Network className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
          </button>
        </div>
      )}

      {started && !done && q && (
        <div className="pop-in mt-3" key={idx}>
          <p className="font-display text-lg font-bold leading-relaxed text-ink">
            {L(lang, q.textAr, q.textEn)}
          </p>
          <div className="mt-3 grid gap-2">
            {q.options.map((opt, i) => {
              const isAnswer = i === q.answer;
              const isPicked = picked === i;
              return (
                <button
                  key={`${opt.en}-${i}`}
                  type="button"
                  onClick={() => pick(i)}
                  disabled={picked !== null}
                  className="min-h-12 rounded-2xl border-2 px-4 text-start font-display text-base font-bold text-ink"
                  style={{
                    borderColor:
                      picked !== null && isAnswer
                        ? "var(--good)"
                        : isPicked
                          ? "var(--bad)"
                          : "var(--border)",
                    background:
                      picked !== null && isAnswer
                        ? "var(--good-soft)"
                        : isPicked
                          ? "var(--bad-soft)"
                          : "var(--bg)",
                  }}
                >
                  <span dir="auto" className="inline-block">{L(lang, opt.ar, opt.en)}</span>
                  {picked !== null && isAnswer && (
                    <Check className="ms-2 inline h-5 w-5" style={{ color: "var(--good)" }} />
                  )}
                  {isPicked && !isAnswer && (
                    <X className="ms-2 inline h-5 w-5" style={{ color: "var(--bad)" }} />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {done && (
        <div className="pop-in mt-3 text-center">
          <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
          <p className="mt-2 font-display text-lg font-bold text-ink">
            {L(
              lang,
              `جبت ${fmtNum(lang, score)} من ${fmtNum(lang, questions.length)}`,
              `You scored ${score} of ${questions.length}`,
            )}
          </p>
          <p className="mt-1 text-sm text-dim" role="status">
            {token
              ? awarded !== null
                ? awarded > 0
                  ? L(
                      lang,
                      `كسبت ${fmtNum(lang, awarded)} نقطة انضافت لنقاطك.`,
                      `You earned ${awarded} points, added to your total.`,
                    )
                  : L(lang, "مفيش نقاط المرة دي — جرّب تاني.", "No points this time — try again.")
                : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
              : L(
                  lang,
                  "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.",
                  "Sign in so correct answers turn into points.",
                )}
          </p>
          <button
            type="button"
            onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
          >
            <RotateCcw className="h-5 w-5" /> {L(lang, "اختبار جديد", "New quiz")}
          </button>
        </div>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Screen shell — stations + challenges + badge.
// ------------------------------------------------------------------
export function InternetNetworkScreen({
  lang,
  theme,
  onToggleTheme,
  token,
  onClose,
}: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<NetStore>(() => loadStore());

  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);

  const update = (fn: (s: NetStore) => NetStore) => {
    setStore((prev) => {
      const next = fn(prev);
      saveStore(next);
      return next;
    });
  };

  const doneCount = useMemo(
    () => CHALLENGES.filter((c) => c.done(store)).length,
    [store],
  );
  const allDone = doneCount === CHALLENGES.length;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button
          type="button"
          onClick={onClose}
          aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink"
        >
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Network className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "محاكاة شبكة الإنترنت", "Internet Network Simulation")}</span>
        </h1>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink"
        >
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="flex flex-col gap-4">
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-sm leading-relaxed text-dim">
            {L(
              lang,
              "حين تضغط «إرسال»، رسالتك تتقطع لحزم صغيرة تسافر عبر راوترات وكابلات تحت البحر، بعد أن يترجم DNS اسم الموقع لعنوان رقمي. في هذه المحاكاة ترسل الحزم بنفسك، وتسأل دليل DNS، وتستكشف عناوين IP، وتقطع الكابلات لتشاهد إعادة التوجيه، وتخنق الشبكة بالمستخدمين — وتكسب شارة «مهندس شبكة الإنترنت».",
              "When you press send, your message is chopped into small packets that travel through routers and undersea cables, after DNS translates the site's name into a numeric address. In this simulation you send the packets yourself, query the DNS phone book, explore IP addresses, cut cables to watch rerouting, and crowd the network with users — earning the “Internet Network Engineer” badge.",
            )}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Flag className="h-4 w-4 shrink-0 text-accent" />
            <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div
                className="h-2.5 rounded-full transition-all duration-500"
                style={{ width: `${(doneCount / CHALLENGES.length) * 100}%`, background: "var(--accent)" }}
              />
            </div>
            <span className="text-sm font-bold text-dim">
              {fmtNum(lang, doneCount)}/{fmtNum(lang, CHALLENGES.length)}
            </span>
          </div>
          {allDone && (
            <p
              className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-ink"
              style={{ background: "var(--gold-soft)" }}
              role="status"
            >
              <Award className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
              {L(
                lang,
                "شارة «مهندس شبكة الإنترنت» — خلّصت التحديات الستة كلها!",
                "The “Internet Network Engineer” badge — you finished all six challenges!",
              )}
            </p>
          )}
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
            <span className="flex items-center gap-1"><Smartphone className="h-3.5 w-3.5" /> {L(lang, "هاتفك", "Your phone")}</span>
            <span className="flex items-center gap-1"><Router className="h-3.5 w-3.5" /> {L(lang, "راوتر", "Router")}</span>
            <span className="flex items-center gap-1"><Server className="h-3.5 w-3.5" /> {L(lang, "خادم", "Server")}</span>
          </p>
        </section>

        <PacketStation
          lang={lang}
          onDelivered={() => update((s) => ({ ...s, messages: s.messages + 1 }))}
        />
        <DnsStation
          lang={lang}
          resolved={store.dnsResolved}
          onResolved={(domain) =>
            update((s) =>
              s.dnsResolved.includes(domain)
                ? s
                : { ...s, dnsResolved: [...s.dnsResolved, domain] },
            )
          }
        />
        <IpStation
          lang={lang}
          onRight={() => update((s) => ({ ...s, ipRight: s.ipRight + 1 }))}
        />
        <RoutingStation
          lang={lang}
          onReroute={() => update((s) => ({ ...s, reroutes: s.reroutes + 1 }))}
        />
        <CongestionStation lang={lang} />
        <LearnCards
          lang={lang}
          read={store.cardsRead}
          onRead={(i) =>
            update((s) =>
              s.cardsRead.includes(i) ? s : { ...s, cardsRead: [...s.cardsRead, i] },
            )
          }
        />
        <FinalQuiz
          lang={lang}
          token={token}
          onScore={(sc) => update((s) => ({ ...s, quizBest: Math.max(s.quizBest, sc) }))}
        />

        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Trophy className="h-5 w-5 text-accent" />
            {L(lang, "التحديات", "Challenges")}
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {CHALLENGES.map((c) => {
              const done = c.done(store);
              return (
                <li
                  key={c.id}
                  className="flex items-center gap-2.5 rounded-2xl border border-line px-3.5 py-2.5"
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    style={{
                      background: done ? "var(--good-soft)" : "var(--surface-2)",
                      color: done ? "var(--good)" : "var(--dim)",
                    }}
                  >
                    {done ? <Check className="h-4 w-4" /> : <Flag className="h-4 w-4" />}
                  </span>
                  <span className="flex-1 text-sm font-bold text-ink">{L(lang, c.ar, c.en)}</span>
                  <span className="shrink-0 font-display text-sm font-black text-dim" dir="ltr">
                    {fmtStr(lang, c.progress(store))}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>
              {L(
                lang,
                "كلمة «إنترنت» أصلها «شبكة الشبكات» (Inter-network)، وأول رسالة على جدتها ARPANET سنة ١٩٦٩ كانت كلمة «LOGIN» — لكن الشبكة وقعت بعد حرفين فقط: «LO».",
                "“Internet” is short for “inter-network”, and the first message on its grandmother ARPANET in 1969 was meant to be “LOGIN” — the network crashed after just two letters: “LO”.",
              )}
            </span>
          </p>
        </section>
      </div>
    </main>
  );
}
