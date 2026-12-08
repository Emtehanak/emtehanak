// مختبر الطب الشرعي — the forensic-science lab.
// (Batch queue #5 of 14, 2026-12-07; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// Four stations on real forensic evidence, computed by the pure
// model in forensicModel.ts: (1) fingerprints — identify the three
// pattern families (loop / whorl / arch) on drawn ridge prints and
// match an evidence print to its owner by pattern and minutiae;
// (2) fibres under the microscope — cotton's twisted ribbon, wool's
// scales, polyester's smooth rod, silk's shiny triangle; (3) ink
// chromatography — run four pens' inks up paper strips and match
// the evidence ink by its dye bands and Rf values; (4) two
// deduction cases solved from the three evidence types together.
// Six learn cards, six challenges and an 8-question final quiz
// paying real account points through recordChallengeResult (kind
// "forensic", 2 points per correct answer). Progress persists on
// the device; finishing all six challenges earns the
// «المحقق العلمي» badge.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
Award, BookOpen, Check, ChevronLeft, ChevronRight, FileSearch, Flag,
FlaskConical, GraduationCap, Lightbulb, Microscope, Moon, Play,
RotateCcw, ScanSearch, Sun, Trophy, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";
import {
CASES, FIBERS, FIBER_IDS, PRINT_SHARE, PRINT_TYPES, caseEvidence,
makeInkRound, makePrint, rfValue, ridgePaths, suspectMatches,
type FiberId, type PenInk, type PrintSpec, type PrintType,
} from "./forensicModel";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const arDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = String(n);
  return lang === "ar" ? arDigits(s) : s;
};
const fmtRf = (lang: Lang, n: number) => {
  const s = n.toFixed(2);
  return lang === "ar" ? arDigits(s).replace(".", "٫") : s;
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
const randSeed = () => Math.floor(Math.random() * 100000) + 1;

// ------------------------------------------------------------------
// Names.
// ------------------------------------------------------------------
const PRINT_INFO: Record<PrintType, { ar: string; en: string; descAr: string; descEn: string }> = {
  loop: {
    ar: "حلقة", en: "Loop",
    descAr: "خطوط تدخل من جهة وتلتف حول القلب وتخرج من الجهة نفسها",
    descEn: "Ridges enter from one side, loop around the core and exit the same side",
  },
  whorl: {
    ar: "دوّامة", en: "Whorl",
    descAr: "دوائر متحدة المركز حول قلب البصمة مثل دوّامة الماء",
    descEn: "Concentric circles around the core, like a whirlpool",
  },
  arch: {
    ar: "قوس", en: "Arch",
    descAr: "خطوط ترتفع كتلّ في المنتصف دون التفاف حول قلب",
    descEn: "Ridges rise like a hill in the middle with no looping core",
  },
};

const FIBER_INFO: Record<FiberId, { ar: string; en: string }> = {
  cotton: { ar: "قطن", en: "Cotton" },
  wool: { ar: "صوف", en: "Wool" },
  polyester: { ar: "بوليستر", en: "Polyester" },
  silk: { ar: "حرير", en: "Silk" },
};

const ORIGIN_LABEL: Record<string, { ar: string; en: string }> = {
  plant: { ar: "نباتية", en: "Plant" },
  animal: { ar: "حيوانية", en: "Animal" },
  synthetic: { ar: "مصنّعة", en: "Synthetic" },
};

// ------------------------------------------------------------------
// Persistent progress + challenges.
// ------------------------------------------------------------------
interface ForensicStore {
  printsRight: number;
  fibersRight: number;
  inkRight: number;
  casesSolved: string[];
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-forensic-v1";
const EMPTY_STORE: ForensicStore = {
  printsRight: 0,
  fibersRight: 0,
  inkRight: 0,
  casesSolved: [],
  cardsRead: [],
  quizBest: 0,
};

function loadStore(): ForensicStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<ForensicStore>;
    const num = (v: unknown) =>
      typeof v === "number" && Number.isFinite(v) ? v : 0;
    return {
      printsRight: num(p.printsRight),
      fibersRight: num(p.fibersRight),
      inkRight: num(p.inkRight),
      casesSolved: Array.isArray(p.casesSolved)
        ? p.casesSolved.filter((x): x is string => typeof x === "string")
        : [],
      cardsRead: Array.isArray(p.cardsRead)
        ? p.cardsRead.filter((x): x is number => typeof x === "number")
        : [],
      quizBest: num(p.quizBest),
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: ForensicStore) {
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
  done: (s: ForensicStore) => boolean;
  progress: (s: ForensicStore) => string;
}

const CHALLENGES: ChallengeDef[] = [
  {
    id: "prints",
    ar: "تعرّف على البصمات وطابقها صح ٦ مرات",
    en: "Identify and match fingerprints correctly 6 times",
    done: (s) => s.printsRight >= 6,
    progress: (s) => `${Math.min(s.printsRight, 6)}/6`,
  },
  {
    id: "fibers",
    ar: "تعرّف على الألياف تحت المجهر صح ٦ مرات",
    en: "Identify fibres under the microscope correctly 6 times",
    done: (s) => s.fibersRight >= 6,
    progress: (s) => `${Math.min(s.fibersRight, 6)}/6`,
  },
  {
    id: "ink",
    ar: "طابق حبر الدليل مع قلمه الصح ٣ مرات",
    en: "Match the evidence ink to its pen 3 times",
    done: (s) => s.inkRight >= 3,
    progress: (s) => `${Math.min(s.inkRight, 3)}/3`,
  },
  {
    id: "cases",
    ar: "حلّ القضيتين بالأدلة الثلاثة",
    en: "Solve both cases from the three pieces of evidence",
    done: (s) => s.casesSolved.length >= 2,
    progress: (s) => `${Math.min(s.casesSolved.length, 2)}/2`,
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

function Feedback({ ok, text }: { ok: boolean; text: string }) {
  return (
    <p
      className="pop-in mt-3 flex items-start gap-2 rounded-2xl p-3 text-sm font-bold leading-relaxed text-ink"
      style={{ background: ok ? "var(--good-soft)" : "var(--bad-soft)" }}
      role="status"
    >
      {ok ? (
        <Check className="mt-0.5 h-5 w-5 shrink-0" style={{ color: "var(--good)" }} />
      ) : (
        <X className="mt-0.5 h-5 w-5 shrink-0" style={{ color: "var(--bad)" }} />
      )}
      {text}
    </p>
  );
}

// ------------------------------------------------------------------
// Drawings: fingerprint + fibre.
// ------------------------------------------------------------------
function PrintDrawing({
  spec,
  showMinutiae,
  label,
  className,
}: {
  spec: PrintSpec;
  showMinutiae?: boolean;
  label: string;
  className?: string;
}) {
  const paths = useMemo(() => ridgePaths(spec), [spec]);
  return (
    <svg viewBox="0 0 100 120" className={className ?? "h-40 w-auto"} role="img" aria-label={label}>
      <defs>
        <clipPath id={`print-clip-${spec.seed}-${spec.type}`}>
          <ellipse cx={50} cy={60} rx={47} ry={57} />
        </clipPath>
      </defs>
      <ellipse cx={50} cy={60} rx={47} ry={57} fill="var(--surface-2)" opacity={0.55} />
      <g clipPath={`url(#print-clip-${spec.seed}-${spec.type})`}>
        {paths.map((d, i) => (
          <path key={i} d={d} fill="none" stroke="var(--text)" strokeWidth={2.1} strokeLinecap="round" opacity={0.82} />
        ))}
        {showMinutiae &&
          spec.minutiae.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={2.6} fill="var(--bad)" stroke="#fff" strokeWidth={0.8} />
          ))}
      </g>
    </svg>
  );
}

function FiberDrawing({ fiber, label }: { fiber: FiberId; label: string }) {
  return (
    <svg viewBox="0 0 200 200" className="h-44 w-44" role="img" aria-label={label}>
      <circle cx={100} cy={100} r={94} fill="#101418" />
      <circle cx={100} cy={100} r={94} fill="none" stroke="var(--border)" strokeWidth={3} />
      <clipPath id={`fiber-clip-${fiber}`}>
        <circle cx={100} cy={100} r={90} />
      </clipPath>
      <g clipPath={`url(#fiber-clip-${fiber})`}>
        {fiber === "cotton" && (
          <>
            <path d="M -10 130 C 40 70, 70 150, 105 95 C 135 50, 165 120, 215 70 L 215 105 C 170 150, 140 85, 108 128 C 75 172, 42 100, -10 162 Z" fill="#e8e3d5" />
            <path d="M -10 146 C 40 88, 70 164, 105 110" fill="none" stroke="#b9b09a" strokeWidth={3} />
            <path d="M 105 110 C 135 66, 165 134, 215 86" fill="none" stroke="#b9b09a" strokeWidth={3} />
          </>
        )}
        {fiber === "wool" && (
          <>
            <rect x={-10} y={78} width={220} height={46} rx={23} fill="#c9a877" transform="rotate(-14 100 100)" />
            {Array.from({ length: 9 }, (_, i) => (
              <path
                key={i}
                d={`M ${8 + i * 22} ${118 - i * 5.5} q 14 -26 30 -24 q -4 20 -16 30`}
                fill="none" stroke="#8a6d42" strokeWidth={3.4} strokeLinecap="round"
              />
            ))}
          </>
        )}
        {fiber === "polyester" && (
          <>
            <rect x={-10} y={84} width={220} height={34} rx={17} fill="#7dd3fc" transform="rotate(-14 100 100)" />
            <rect x={-10} y={90} width={220} height={8} rx={4} fill="#e0f2fe" transform="rotate(-14 100 100)" />
          </>
        )}
        {fiber === "silk" && (
          <>
            <path d="M -10 128 L 215 62 L 215 96 L -10 162 Z" fill="#f5d76e" />
            <path d="M -10 140 L 215 74" stroke="#fff7d6" strokeWidth={7} />
            <path d="M -10 154 L 215 88" stroke="#d9a92c" strokeWidth={4} />
          </>
        )}
      </g>
    </svg>
  );
}

// ------------------------------------------------------------------
// Station 1 — fingerprints: identify the family, match the owner.
// ------------------------------------------------------------------
function FingerprintStation({
  lang,
  onRight,
}: {
  lang: Lang;
  onRight: () => void;
}) {
  const [mode, setMode] = useState<"identify" | "match">("identify");
  const [round, setRound] = useState(() => ({
    spec: makePrint(PRINT_TYPES[Math.floor(Math.random() * 3)] as PrintType, randSeed()),
  }));
  const [picked, setPicked] = useState<PrintType | null>(null);

  const [match, setMatch] = useState(() => makeMatchRound());
  const [matchPicked, setMatchPicked] = useState<number | null>(null);

  function makeMatchRound() {
    const type = PRINT_TYPES[Math.floor(Math.random() * 3)] as PrintType;
    const evidence = makePrint(type, randSeed());
    const others = shuffle(PRINT_TYPES.filter((x) => x !== type));
    const suspects = shuffle([
      evidence,
      makePrint(others[0] as PrintType, randSeed()),
      makePrint(type, randSeed()),
    ]);
    return { evidence, suspects, answer: suspects.indexOf(evidence) };
  }

  const nextIdentify = () => {
    setPicked(null);
    setRound({
      spec: makePrint(PRINT_TYPES[Math.floor(Math.random() * 3)] as PrintType, randSeed()),
    });
  };
  const nextMatch = () => {
    setMatchPicked(null);
    setMatch(makeMatchRound());
  };

  const pickType = (tp: PrintType) => {
    if (picked !== null) return;
    setPicked(tp);
    if (tp === round.spec.type) onRight();
  };
  const pickMatch = (i: number) => {
    if (matchPicked !== null) return;
    setMatchPicked(i);
    if (i === match.answer) onRight();
  };

  return (
    <StationShell
      icon={<ScanSearch className="h-5 w-5" />}
      title={L(lang, "محطة البصمات", "Fingerprint Station")}
    >
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "بصمتك تتكوّن قبل ولادتك ولا تتغير طوال حياتك، ولا يطابقها أي إنسان آخر — حتى التوأم المتماثل بصمته مختلفة. العائلات الثلاث: الحلقة (نحو ٦٥٪ من الناس) والدوّامة (٣٠٪) والقوس (٥٪).",
          "Your fingerprint forms before birth and never changes, and no one else shares it — even identical twins differ. The three families: loop (about 65% of people), whorl (30%) and arch (5%).",
        )}
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2" role="tablist" aria-label={L(lang, "وضع البصمات", "Fingerprint mode")}>
        {(
          [
            ["identify", L(lang, "تعرّف على النوع", "Identify the pattern")],
            ["match", L(lang, "طابق بصمة الدليل", "Match the evidence print")],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className="min-h-11 rounded-2xl border-2 px-3 font-display text-sm font-bold text-ink"
            style={{
              borderColor: mode === m ? "var(--accent)" : "var(--border)",
              background: mode === m ? "var(--accent-soft)" : "var(--bg)",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "identify" && (
        <div className="pop-in mt-3" key={round.spec.seed}>
          <div className="flex justify-center">
            <PrintDrawing
              spec={round.spec}
              label={L(lang, "بصمة مجهولة النوع", "A fingerprint of unknown pattern")}
            />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {PRINT_TYPES.map((tp) => {
              const isAnswer = tp === round.spec.type;
              const isPicked = picked === tp;
              return (
                <button
                  key={tp}
                  type="button"
                  onClick={() => pickType(tp)}
                  disabled={picked !== null}
                  className="min-h-12 rounded-2xl border-2 px-2 font-display text-base font-bold text-ink"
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
                  {L(lang, PRINT_INFO[tp].ar, PRINT_INFO[tp].en)}
                  <span className="block text-xs font-bold text-dim">
                    {fmtNum(lang, PRINT_SHARE[tp])}%
                  </span>
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <>
              <Feedback
                ok={picked === round.spec.type}
                text={L(
                  lang,
                  `${picked === round.spec.type ? "صح!" : "مش دي."} دي بصمة «${PRINT_INFO[round.spec.type].ar}»: ${PRINT_INFO[round.spec.type].descAr}.`,
                  `${picked === round.spec.type ? "Correct!" : "Not that one."} This is a ${PRINT_INFO[round.spec.type].en.toLowerCase()}: ${PRINT_INFO[round.spec.type].descEn}.`,
                )}
              />
              <button
                type="button"
                onClick={nextIdentify}
                className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
              >
                <RotateCcw className="h-5 w-5" /> {L(lang, "بصمة جديدة", "New fingerprint")}
              </button>
            </>
          )}
        </div>
      )}

      {mode === "match" && (
        <div className="pop-in mt-3" key={match.evidence.seed}>
          <p className="text-sm leading-relaxed text-dim">
            {L(
              lang,
              "بصمة الدليل على اليسار بنقاط حمراء على علاماتها الدقيقة (نهايات الخطوط وتفرعاتها). أي مشتبه بصمته مطابقة تمامًا؟ انتبه: مشتبه آخر عنده النوع نفسه لكن علاماته مختلفة.",
              "The evidence print carries red dots on its minutiae (ridge endings and bifurcations). Which suspect's print is identical? Careful: another suspect shares the pattern family but their minutiae differ.",
            )}
          </p>
          <div className="mt-3 flex items-start justify-center gap-3" dir="ltr">
            <figure className="text-center">
              <PrintDrawing
                spec={match.evidence}
                showMinutiae
                label={L(lang, "بصمة الدليل", "Evidence fingerprint")}
                className="h-36 w-auto"
              />
              <figcaption className="mt-1 text-xs font-black text-ink">
                {L(lang, "الدليل", "Evidence")}
              </figcaption>
            </figure>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2" dir="ltr">
            {match.suspects.map((spec, i) => {
              const isAnswer = i === match.answer;
              const isPicked = matchPicked === i;
              return (
                <button
                  key={`${spec.seed}-${i}`}
                  type="button"
                  onClick={() => pickMatch(i)}
                  disabled={matchPicked !== null}
                  aria-label={L(lang, `المشتبه ${fmtNum(lang, i + 1)}`, `Suspect ${i + 1}`)}
                  className="rounded-2xl border-2 px-1 py-2"
                  style={{
                    borderColor:
                      matchPicked !== null && isAnswer
                        ? "var(--good)"
                        : isPicked
                          ? "var(--bad)"
                          : "var(--border)",
                    background:
                      matchPicked !== null && isAnswer
                        ? "var(--good-soft)"
                        : isPicked
                          ? "var(--bad-soft)"
                          : "var(--bg)",
                  }}
                >
                  <span className="flex justify-center">
                    <PrintDrawing
                      spec={spec}
                      showMinutiae
                      label={L(lang, `بصمة المشتبه ${fmtNum(lang, i + 1)}`, `Suspect ${i + 1} fingerprint`)}
                      className="h-28 w-auto"
                    />
                  </span>
                  <span className="mt-1 block text-xs font-black text-ink">
                    {L(lang, `مشتبه ${fmtNum(lang, i + 1)}`, `Suspect ${i + 1}`)}
                  </span>
                </button>
              );
            })}
          </div>
          {matchPicked !== null && (
            <>
              <Feedback
                ok={matchPicked === match.answer}
                text={L(
                  lang,
                  matchPicked === match.answer
                    ? "مطابقة تامة! النوع نفسه والعلامات الدقيقة في الأماكن نفسها — هكذا يطابق خبراء البصمات الأدلة."
                    : "لا — قارن النقاط الحمراء: المطابقة الحقيقية لها النوع نفسه وكل علامة دقيقة في مكانها بالضبط.",
                  matchPicked === match.answer
                    ? "A perfect match! Same pattern and every minutia in the same place — this is how fingerprint experts match evidence."
                    : "No — compare the red dots: the true match has the same pattern and every minutia in exactly the same place.",
                )}
              />
              <button
                type="button"
                onClick={nextMatch}
                className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
              >
                <RotateCcw className="h-5 w-5" /> {L(lang, "قضية مطابقة جديدة", "New matching case")}
              </button>
            </>
          )}
        </div>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 2 — fibres under the microscope.
// ------------------------------------------------------------------
function FiberStation({
  lang,
  onRight,
}: {
  lang: Lang;
  onRight: () => void;
}) {
  const [fiber, setFiber] = useState<FiberId>(
    () => FIBER_IDS[Math.floor(Math.random() * FIBER_IDS.length)] as FiberId,
  );
  const [picked, setPicked] = useState<FiberId | null>(null);

  const next = () => {
    setPicked(null);
    setFiber((prev) => {
      const pool = FIBER_IDS.filter((f) => f !== prev);
      return pool[Math.floor(Math.random() * pool.length)] as FiberId;
    });
  };
  const pick = (f: FiberId) => {
    if (picked !== null) return;
    setPicked(f);
    if (f === fiber) onRight();
  };

  return (
    <StationShell
      icon={<Microscope className="h-5 w-5" />}
      title={L(lang, "الألياف تحت المجهر", "Fibres Under the Microscope")}
    >
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "ليفة واحدة عالقة على ملابس أو أداة قد تربط شخصًا بمسرح الحدث. تحت المجهر لكل ليفة شكل لا يخطئه الخبير: القطن شريط ملتوٍ، والصوف قشور متراكبة، والبوليستر قضيب أملس، والحرير خيط لامع مثلث المقطع.",
          "A single fibre caught on clothing can link a person to a scene. Under the microscope each fibre has an unmistakable shape: cotton a twisted ribbon, wool overlapping scales, polyester a smooth rod, silk a shiny triangular thread.",
        )}
      </p>
      <div className="pop-in mt-3" key={fiber + String(picked === null)}>
        <div className="flex justify-center">
          <FiberDrawing fiber={fiber} label={L(lang, "ليفة مجهولة تحت المجهر", "An unknown fibre under the microscope")} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {FIBER_IDS.map((f) => {
            const isAnswer = f === fiber;
            const isPicked = picked === f;
            return (
              <button
                key={f}
                type="button"
                onClick={() => pick(f)}
                disabled={picked !== null}
                className="min-h-12 rounded-2xl border-2 px-3 font-display text-base font-bold text-ink"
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
                {L(lang, FIBER_INFO[f].ar, FIBER_INFO[f].en)}
                <span className="block text-xs font-bold text-dim">
                  {L(lang, ORIGIN_LABEL[FIBERS[f].origin]?.ar ?? "", ORIGIN_LABEL[FIBERS[f].origin]?.en ?? "")}
                </span>
              </button>
            );
          })}
        </div>
        {picked !== null && (
          <>
            <Feedback
              ok={picked === fiber}
              text={L(
                lang,
                `${picked === fiber ? "صح!" : "مش دي."} دي ليفة ${FIBER_INFO[fiber].ar}: ${FIBERS[fiber].microscopeAr}. ${FIBERS[fiber].factAr}`,
                `${picked === fiber ? "Correct!" : "Not that one."} This is ${FIBER_INFO[fiber].en.toLowerCase()}: ${FIBERS[fiber].microscopeEn}. ${FIBERS[fiber].factEn}`,
              )}
            />
            <button
              type="button"
              onClick={next}
              className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
            >
              <RotateCcw className="h-5 w-5" /> {L(lang, "ليفة جديدة", "New fibre")}
            </button>
          </>
        )}
      </div>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 3 — ink chromatography.
// ------------------------------------------------------------------
function InkStrip({
  ink,
  progress,
  label,
  lang,
}: {
  ink: PenInk;
  progress: number;
  label: string;
  lang: Lang;
}) {
  // Strip geometry: baseline at y=104, solvent front rises to y=12.
  // Motion is a CSS transition on transform (progress flips 0 -> 1),
  // so the separation animates without any timer.
  const baseY = 104;
  const rise = "transform 2600ms ease-out";
  return (
    <figure className="text-center">
      <svg viewBox="0 0 44 118" className="mx-auto h-40 w-auto" role="img" aria-label={label}>
        <rect x={4} y={2} width={36} height={112} rx={4} fill="#fdfcf8" stroke="var(--border)" strokeWidth={1.5} />
        <rect
          x={4} y={12} width={36} height={102} fill="#dbeafe" opacity={0.55}
          style={{
            transform: `scaleY(${progress})`,
            transformOrigin: "22px 114px",
            transition: rise,
          }}
        />
        <line
          x1={4} y1={baseY} x2={40} y2={baseY} stroke="#2563eb" strokeWidth={1.4} strokeDasharray="3 2"
          style={{ transform: `translateY(${-92 * progress}px)`, transition: rise }}
        />
        <line x1={4} y1={baseY} x2={40} y2={baseY} stroke="#94a3b8" strokeWidth={1.2} strokeDasharray="2 2" />
        {ink.bands.map((band, i) => (
          <ellipse
            key={i} cx={22} cy={baseY} rx={11} ry={4.6} fill={band.color} opacity={0.88}
            style={{
              transform: `translateY(${-band.rf * progress * 92}px)`,
              transition: rise,
            }}
          />
        ))}
        <circle cx={22} cy={baseY} r={3.4} fill="#1e293b" />
      </svg>
      <figcaption className="mt-1 text-xs font-black text-ink">{label}</figcaption>
      {progress >= 1 && (
        <span className="mt-0.5 block text-[11px] font-bold text-dim" dir="ltr">
          Rf {ink.bands.map((b) => fmtRf(lang, b.rf)).join(" · ")}
        </span>
      )}
    </figure>
  );
}

function ChromatographyStation({
  lang,
  onRight,
}: {
  lang: Lang;
  onRight: () => void;
}) {
  const [seed, setSeed] = useState(() => randSeed());
  const round = useMemo(() => makeInkRound(seed), [seed]);
  const [progress, setProgress] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);

  // Flip progress 0 -> 1; the strips animate the separation with a
  // CSS transition, and the pens become pickable right away.
  const run = () => setProgress(1);

  const next = () => {
    setPicked(null);
    setProgress(0);
    setSeed(randSeed());
  };

  const pick = (i: number) => {
    if (picked !== null || progress < 1) return;
    setPicked(i);
    if (i === round.culprit) onRight();
  };

  return (
    <StationShell
      icon={<FlaskConical className="h-5 w-5" />}
      title={L(lang, "تحليل الحبر بالكروماتوجرافيا", "Ink Chromatography")}
    >
      <p className="mt-2 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "حبر القلم ليس لونًا واحدًا بل خليط أصباغ. عندما يصعد المذيب في ورقة الترشيح يحمل كل صبغة مسافة مختلفة، فتنفصل الألوان. قيمة Rf لكل صبغة = مسافة الصبغة ÷ مسافة جبهة المذيب، وهي بصمة الحبر. شغّل الأقلام الأربعة وطابق شريط الدليل.",
          "Pen ink is not one colour but a mixture of dyes. As solvent climbs the filter paper it carries each dye a different distance, separating the colours. Each dye's Rf = dye distance ÷ solvent-front distance — the ink's fingerprint. Run the four pens and match the evidence strip.",
        )}
      </p>

      <div className="mt-3 flex justify-center" dir="ltr">
        <InkStrip
          ink={round.evidence}
          progress={1}
          lang={lang}
          label={L(lang, "حبر الدليل", "Evidence ink")}
        />
      </div>

      {progress === 0 && (
        <button
          type="button"
          onClick={run}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
        >
          <Play className="h-5 w-5" /> {L(lang, "شغّل المذيب في أشرطة الأقلام", "Run the solvent up the pen strips")}
        </button>
      )}
      {progress === 1 && picked === null && (
        <p className="mt-3 text-center text-sm font-bold text-dim" role="status">
          {L(
            lang,
            "المذيب يصعد والأصباغ تنفصل… استنى لما تقف ثم اختر القلم المطابق لحبر الدليل.",
            "The solvent is climbing and the dyes are separating… wait for them to settle, then pick the pen matching the evidence ink.",
          )}
        </p>
      )}

      <div className="mt-3 grid grid-cols-4 gap-2" dir="ltr">
        {round.pens.map((pen, i) => {
          const isAnswer = i === round.culprit;
          const isPicked = picked === i;
          return (
            <button
              key={pen.id + i}
              type="button"
              onClick={() => pick(i)}
              disabled={picked !== null || progress < 1}
              aria-label={L(lang, `القلم ${fmtNum(lang, i + 1)}`, `Pen ${i + 1}`)}
              className="rounded-2xl border-2 px-1 py-2"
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
              <InkStrip
                ink={pen}
                progress={progress}
                lang={lang}
                label={L(lang, `قلم ${fmtNum(lang, i + 1)}`, `Pen ${i + 1}`)}
              />
            </button>
          );
        })}
      </div>

      {picked !== null && (
        <>
          <Feedback
            ok={picked === round.culprit}
            text={L(
              lang,
              picked === round.culprit
                ? `مطابقة تامة! الأصباغ نفسها وقيم Rf نفسها (${round.evidence.bands.map((b) => fmtRf(lang, b.rf)).join("، ")}) — هذا هو قلم الدليل.`
                : "لا — قارن عدد الأشرطة الملونة وألوانها وقيم Rf تحت كل شريط؛ الحبر نفسه يعطي النقشة نفسها دائمًا.",
              picked === round.culprit
                ? `A perfect match! The same dyes with the same Rf values (${round.evidence.bands.map((b) => b.rf.toFixed(2)).join(", ")}) — this is the evidence pen.`
                : "No — compare the number of coloured bands, their colours and the Rf values under each strip; the same ink always gives the same pattern.",
            )}
          />
          <button
            type="button"
            onClick={next}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
          >
            <RotateCcw className="h-5 w-5" /> {L(lang, "تحليل حبر جديد", "New ink analysis")}
          </button>
        </>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 4 — deduction cases.
// ------------------------------------------------------------------
function CaseStation({
  lang,
  solved,
  onSolve,
}: {
  lang: Lang;
  solved: string[];
  onSolve: (caseId: string) => void;
}) {
  const [caseIdx, setCaseIdx] = useState(0);
  const [examined, setExamined] = useState<string[]>([]);
  const [accused, setAccused] = useState<number | null>(null);
  const caseDef = CASES[caseIdx] as (typeof CASES)[number];
  const evidence = caseEvidence(caseDef);
  const isSolved = solved.includes(caseDef.id) || accused === caseDef.culprit;

  const switchCase = (i: number) => {
    setCaseIdx(i);
    setExamined([]);
    setAccused(null);
  };
  const examine = (key: string) =>
    setExamined((prev) => (prev.includes(key) ? prev : [...prev, key]));
  const accuse = (i: number) => {
    if (isSolved) return;
    setAccused(i);
    if (i === caseDef.culprit) onSolve(caseDef.id);
  };

  const evidencePrint = useMemo(
    () => makePrint(evidence.print, caseIdx * 977 + 31),
    [evidence.print, caseIdx],
  );

  return (
    <StationShell
      icon={<FileSearch className="h-5 w-5" />}
      title={L(lang, "حل القضية بالأدلة", "Solve the Case from the Evidence")}
    >
      <div className="mt-3 grid grid-cols-2 gap-2" role="tablist" aria-label={L(lang, "اختر القضية", "Choose the case")}>
        {CASES.map((c, i) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={caseIdx === i}
            onClick={() => switchCase(i)}
            className="min-h-11 rounded-2xl border-2 px-3 font-display text-sm font-bold text-ink"
            style={{
              borderColor: caseIdx === i ? "var(--accent)" : "var(--border)",
              background: caseIdx === i ? "var(--accent-soft)" : "var(--bg)",
            }}
          >
            {L(lang, c.titleAr, c.titleEn)}
            {solved.includes(c.id) && (
              <Check className="ms-1.5 inline h-4 w-4" style={{ color: "var(--good)" }} />
            )}
          </button>
        ))}
      </div>

      <p className="mt-3 text-sm leading-relaxed text-dim">
        {L(lang, caseDef.storyAr, caseDef.storyEn)}
      </p>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => examine("print")}
          aria-pressed={examined.includes("print")}
          className="min-h-11 rounded-2xl border-2 px-2 font-display text-sm font-bold text-ink"
          style={{
            borderColor: examined.includes("print") ? "var(--accent)" : "var(--border)",
            background: examined.includes("print") ? "var(--accent-soft)" : "var(--bg)",
          }}
        >
          {L(lang, "افحص البصمة", "Examine print")}
        </button>
        <button
          type="button"
          onClick={() => examine("fiber")}
          aria-pressed={examined.includes("fiber")}
          className="min-h-11 rounded-2xl border-2 px-2 font-display text-sm font-bold text-ink"
          style={{
            borderColor: examined.includes("fiber") ? "var(--accent)" : "var(--border)",
            background: examined.includes("fiber") ? "var(--accent-soft)" : "var(--bg)",
          }}
        >
          {L(lang, "افحص الليفة", "Examine fibre")}
        </button>
        <button
          type="button"
          onClick={() => examine("ink")}
          aria-pressed={examined.includes("ink")}
          className="min-h-11 rounded-2xl border-2 px-2 font-display text-sm font-bold text-ink"
          style={{
            borderColor: examined.includes("ink") ? "var(--accent)" : "var(--border)",
            background: examined.includes("ink") ? "var(--accent-soft)" : "var(--bg)",
          }}
        >
          {L(lang, "افحص الحبر", "Examine ink")}
        </button>
      </div>

      {examined.length > 0 && (
        <div className="pop-in mt-3 flex flex-wrap items-center justify-center gap-4 rounded-2xl border border-line bg-bg p-3">
          {examined.includes("print") && (
            <figure className="text-center">
              <PrintDrawing
                spec={evidencePrint}
                label={L(lang, "بصمة الدليل في القضية", "The case evidence fingerprint")}
                className="h-24 w-auto"
              />
              <figcaption className="mt-1 text-xs font-black text-ink">
                {L(lang, `بصمة ${PRINT_INFO[evidence.print].ar}`, `${PRINT_INFO[evidence.print].en} print`)}
              </figcaption>
            </figure>
          )}
          {examined.includes("fiber") && (
            <figure className="text-center">
              <span className="flex justify-center [&>svg]:h-24 [&>svg]:w-24">
                <FiberDrawing fiber={evidence.fiber} label={L(lang, "ليفة الدليل في القضية", "The case evidence fibre")} />
              </span>
              <figcaption className="mt-1 text-xs font-black text-ink">
                {L(lang, `ليفة ${FIBER_INFO[evidence.fiber].ar}`, `${FIBER_INFO[evidence.fiber].en} fibre`)}
              </figcaption>
            </figure>
          )}
          {examined.includes("ink") && (
            <figure className="text-center">
              <span
                className="mx-auto block h-16 w-16 rounded-full border-4 border-white shadow"
                style={{ background: evidence.inkColor }}
                role="img"
                aria-label={L(lang, "لون حبر الدليل", "Evidence ink colour")}
              />
              <figcaption className="mt-1 text-xs font-black text-ink">
                {L(lang, "لون الحبر", "Ink colour")}
              </figcaption>
            </figure>
          )}
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        {caseDef.suspects.map((s, i) => {
          const isCulprit = i === caseDef.culprit;
          const isAccused = accused === i;
          return (
            <div
              key={s.nameEn}
              className="rounded-2xl border-2 p-3"
              style={{
                borderColor:
                  isSolved && isCulprit
                    ? "var(--good)"
                    : isAccused
                      ? "var(--bad)"
                      : "var(--border)",
                background:
                  isSolved && isCulprit
                    ? "var(--good-soft)"
                    : isAccused
                      ? "var(--bad-soft)"
                      : "var(--bg)",
              }}
            >
              <p className="font-display text-base font-black text-ink">
                {L(lang, s.nameAr, s.nameEn)}
              </p>
              <ul className="mt-1.5 flex flex-col gap-1 text-xs font-bold text-dim">
                <li>
                  {L(lang, "البصمة:", "Print:")}{" "}
                  <span className="text-ink">{L(lang, PRINT_INFO[s.print].ar, PRINT_INFO[s.print].en)}</span>
                </li>
                <li>
                  {L(lang, "الملابس:", "Clothing:")}{" "}
                  <span className="text-ink">{L(lang, FIBER_INFO[s.fiber].ar, FIBER_INFO[s.fiber].en)}</span>
                </li>
                <li className="flex items-center gap-1.5">
                  {L(lang, "القلم:", "Pen:")}
                  <span
                    className="inline-block h-3.5 w-3.5 rounded-full border border-white shadow-sm"
                    style={{ background: s.inkColor }}
                  />
                </li>
              </ul>
              <button
                type="button"
                onClick={() => accuse(i)}
                disabled={isSolved || examined.length < 3}
                className="mt-2.5 min-h-10 w-full rounded-xl bg-accent px-3 font-display text-sm font-bold text-white disabled:opacity-40"
              >
                {L(lang, `اتّهم ${s.nameAr}`, `Accuse ${s.nameEn}`)}
              </button>
            </div>
          );
        })}
      </div>

      {examined.length < 3 && !isSolved && (
        <p className="mt-3 text-center text-xs font-bold text-dim" role="status">
          {L(
            lang,
            "افحص الأدلة الثلاثة كلها قبل الاتهام — دليل واحد لا يكفي أبدًا.",
            "Examine all three pieces of evidence before accusing — one clue is never enough.",
          )}
        </p>
      )}
      {accused !== null && accused !== caseDef.culprit && (
        <Feedback
          ok={false}
          text={L(
            lang,
            `لا — ${caseDef.suspects[accused]?.nameAr} يطابق ${fmtNum(lang, suspectMatches(caseDef, accused))} من الأدلة الثلاثة فقط. صاحب الأدلة يطابقها كلها.`,
            `No — ${caseDef.suspects[accused]?.nameEn} matches only ${suspectMatches(caseDef, accused)} of the three clues. The evidence owner matches all of them.`,
          )}
        />
      )}
      {isSolved && (
        <Feedback
          ok
          text={L(
            lang,
            `حُلّت القضية! ${caseDef.suspects[caseDef.culprit]?.nameAr} وحده يطابق البصمة والليفة والحبر معًا — ثلاثة أدلة مستقلة تشير لشخص واحد.`,
            `Case solved! Only ${caseDef.suspects[caseDef.culprit]?.nameEn} matches the print, the fibre and the ink together — three independent clues pointing at one person.`,
          )}
        />
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: Array<{ ar: string; en: string; bodyAr: string; bodyEn: string }> = [
  {
    ar: "مبدأ لوكارد للتبادل",
    en: "Locard's exchange principle",
    bodyAr: "«كل تلامس يترك أثرًا» — قالها إدموند لوكارد مؤسس أول مختبر طب شرعي (1910). من يدخل مكانًا يترك شيئًا منه (شعر، ألياف، بصمات) ويأخذ شيئًا معه (تراب، ألياف، غبار).",
    bodyEn: "“Every contact leaves a trace” — Edmond Locard, founder of the first forensic laboratory (1910). Whoever enters a place leaves something behind (hair, fibres, prints) and takes something away (soil, fibres, dust).",
  },
  {
    ar: "لماذا البصمة فريدة؟",
    en: "Why is a fingerprint unique?",
    bodyAr: "خطوط البصمة تتكوّن في الجنين وتتأثر بحركة الجنين وضغط السائل حوله، لذلك لا تتطابق بصمتان أبدًا — حتى التوأم المتماثل الذي يشارك الحمض النووي نفسه بصمته مختلفة.",
    bodyEn: "Fingerprint ridges form in the womb, shaped by the baby's movements and fluid pressure, so no two prints ever match — even identical twins, who share the same DNA, have different prints.",
  },
  {
    ar: "العلامات الدقيقة",
    en: "Minutiae",
    bodyAr: "الخبراء لا يقارنون شكل البصمة العام فقط، بل علاماتها الدقيقة: نهايات الخطوط وتفرعاتها وأماكنها بالضبط. تطابق العلامات في أماكنها هو ما يثبت أن بصمتين لشخص واحد.",
    bodyEn: "Experts compare not just the overall pattern but the minutiae: ridge endings and bifurcations and their exact positions. Matching minutiae in place is what proves two prints belong to one person.",
  },
  {
    ar: "الألياف شاهد صامت",
    en: "Fibres, the silent witness",
    bodyAr: "الألياف تنتقل بسهولة بين الملابس والمقاعد والأدوات. ليفة واحدة تحت المجهر تخبر الخبير بنوع القماش، ومطابقتها مع ملابس مشتبه قد تربطه بالمكان.",
    bodyEn: "Fibres transfer easily between clothing, seats and tools. One fibre under the microscope tells the expert the fabric type, and matching it to a suspect's clothing can link them to the scene.",
  },
  {
    ar: "الكروماتوجرافيا وقيمة Rf",
    en: "Chromatography and Rf",
    bodyAr: "في كروماتوجرافيا الورق يصعد المذيب بالخاصية الشعرية حاملًا مكونات الخليط بسرعات مختلفة حسب ذوبانها وتشبثها بالورق. قيمة Rf = مسافة المادة ÷ مسافة جبهة المذيب، وهي ثابتة للمادة في الظروف نفسها.",
    bodyEn: "In paper chromatography the solvent climbs by capillary action, carrying mixture components at different speeds depending on how they dissolve and cling to the paper. Rf = substance distance ÷ solvent-front distance, constant for a substance under the same conditions.",
  },
  {
    ar: "دليل واحد لا يكفي",
    en: "One clue is never enough",
    bodyAr: "بصمة حلقة عند ٦٥٪ من الناس، فهي وحدها لا تدين أحدًا. قوة الطب الشرعي في اجتماع أدلة مستقلة — بصمة وليفة وحبر — حتى لا يبقى إلا تفسير واحد.",
    bodyEn: "A loop print belongs to 65% of people, so alone it accuses nobody. Forensic strength comes from independent clues agreeing — print, fibre and ink — until only one explanation remains.",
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
  const withAnswer = (right: QuizOption, wrongs: QuizOption[]) => {
    const options = shuffle([right, ...wrongs]);
    return { options, answer: options.indexOf(right) };
  };
  const add = (textAr: string, textEn: string, right: QuizOption, wrongs: QuizOption[]) => {
    const { options, answer } = withAnswer(right, wrongs);
    qs.push({ textAr, textEn, options, answer });
  };

  // Two computed Rf questions.
  for (const [band, front] of shuffle([
    [6, 10],
    [3, 12],
    [8, 10],
    [4.5, 9],
  ] as Array<[number, number]>).slice(0, 2)) {
    const rf = rfValue(band, front);
    const wrongs = [rf + 0.2, Math.max(0.05, rf - 0.15), Math.min(0.95, rf * 1.6)].map(
      (v) => Math.round(v * 100) / 100,
    );
    add(
      `صبغة تحركت ${band} سم وجبهة المذيب تحركت ${front} سم. ما قيمة Rf للصبغة؟`,
      `A dye moved ${band} cm and the solvent front moved ${front} cm. What is the dye's Rf?`,
      { ar: fmtRf("ar", rf), en: rf.toFixed(2) },
      wrongs.map((v) => ({ ar: fmtRf("ar", v), en: v.toFixed(2) })),
    );
  }
  add(
    "ما أكثر عائلات البصمات انتشارًا بين الناس؟",
    "Which fingerprint family is most common?",
    { ar: "الحلقة (نحو ٦٥٪)", en: "Loop (about 65%)" },
    [
      { ar: "الدوّامة (نحو ٦٥٪)", en: "Whorl (about 65%)" },
      { ar: "القوس (نحو ٦٥٪)", en: "Arch (about 65%)" },
      { ar: "الثلاثة متساوية", en: "All three are equal" },
    ],
  );
  add(
    "ليفة تحت المجهر سطحها قشور متراكبة مثل قرميد السطح. ما هي؟",
    "A fibre under the microscope has overlapping scales like roof tiles. What is it?",
    { ar: "صوف", en: "Wool" },
    [
      { ar: "قطن", en: "Cotton" },
      { ar: "بوليستر", en: "Polyester" },
      { ar: "حرير", en: "Silk" },
    ],
  );
  add(
    "لماذا تنفصل أصباغ الحبر في الكروماتوجرافيا؟",
    "Why do ink dyes separate in chromatography?",
    {
      ar: "لأن كل صبغة تذوب وتتشبث بالورق بدرجة مختلفة فتسافر مسافة مختلفة",
      en: "Because each dye dissolves and clings to the paper differently, so it travels a different distance",
    },
    [
      { ar: "لأن المذيب يغيّر ألوانها", en: "Because the solvent changes their colours" },
      { ar: "لأن الورق يمتص الألوان الفاتحة فقط", en: "Because the paper absorbs only light colours" },
      { ar: "بسبب حرارة الغرفة", en: "Because of room temperature" },
    ],
  );
  add(
    "ماذا يقول مبدأ لوكارد للتبادل؟",
    "What does Locard's exchange principle say?",
    { ar: "كل تلامس يترك أثرًا", en: "Every contact leaves a trace" },
    [
      { ar: "البصمات تتغير مع العمر", en: "Fingerprints change with age" },
      { ar: "الألياف لا تنتقل بين الملابس", en: "Fibres never transfer between clothes" },
      { ar: "دليل واحد يكفي دائمًا", en: "One clue is always enough" },
    ],
  );
  add(
    "هل بصمة التوأم المتماثل مطابقة لبصمة أخيه؟",
    "Is an identical twin's fingerprint the same as their sibling's?",
    {
      ar: "لا — البصمة تتكوّن في الرحم وتتأثر بحركة الجنين، فتختلف دائمًا",
      en: "No — prints form in the womb and are shaped by fetal movement, so they always differ",
    },
    [
      { ar: "نعم — لأنهما يشاركان الحمض النووي نفسه", en: "Yes — because they share the same DNA" },
      { ar: "نعم في اليد اليمنى فقط", en: "Yes, on the right hand only" },
      { ar: "تتطابق حتى سن العاشرة ثم تختلف", en: "They match until age ten, then differ" },
    ],
  );
  add(
    "قارن الخبير بصمتين فوجد النوع نفسه لكن العلامات الدقيقة في أماكن مختلفة. النتيجة؟",
    "An expert compares two prints: same pattern family, but the minutiae are in different places. The conclusion?",
    {
      ar: "ليستا لشخص واحد — المطابقة تحتاج العلامات الدقيقة في أماكنها",
      en: "They are not from one person — a match needs the minutiae in place",
    },
    [
      { ar: "لشخص واحد لأن النوع نفسه", en: "Same person, because the pattern matches" },
      { ar: "لتوأم متماثل", en: "From identical twins" },
      { ar: "لا يمكن الحكم أبدًا", en: "It can never be decided" },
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
        kind: "forensic",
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
              "٨ أسئلة عن البصمات والألياف والكروماتوجرافيا وقيمة Rf ومبدأ لوكارد — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on fingerprints, fibres, chromatography, Rf and Locard's principle — every correct answer earns 2 real account points.",
            )}
          </p>
          <button
            type="button"
            onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
          >
            <ScanSearch className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
          </button>
        </div>
      )}

      {started && !done && q && (
        <div className="pop-in mt-3" key={idx}>
          <p className="font-display text-lg font-bold leading-relaxed text-ink">
            {fmtStr(lang, L(lang, q.textAr, q.textEn))}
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
export function ForensicLabScreen({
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
  const [store, setStore] = useState<ForensicStore>(() => loadStore());

  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);

  const update = (fn: (s: ForensicStore) => ForensicStore) => {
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
          <ScanSearch className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مختبر الطب الشرعي", "Forensic Science Lab")}</span>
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
              "كل تلامس يترك أثرًا: بصمة على زجاج، ليفة على ملابس، وحبر على ورقة. في هذا المختبر تتعرّف على عائلات البصمات الثلاث وتطابق بصمة الدليل بعلاماتها الدقيقة، وتميّز الألياف تحت المجهر، وتفصل أصباغ الحبر بالكروماتوجرافيا وقيم Rf، ثم تحل قضيتين بالأدلة الثلاثة معًا وتكسب شارة «المحقق العلمي».",
              "Every contact leaves a trace: a print on glass, a fibre on clothing, ink on paper. In this lab you identify the three fingerprint families and match an evidence print by its minutiae, tell fibres apart under the microscope, separate ink dyes by chromatography and Rf values, then solve two cases from all three clues and earn the “Scientific Detective” badge.",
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
                "شارة «المحقق العلمي» — خلّصت التحديات الستة كلها!",
                "The “Scientific Detective” badge — you finished all six challenges!",
              )}
            </p>
          )}
        </section>

        <FingerprintStation
          lang={lang}
          onRight={() => update((s) => ({ ...s, printsRight: s.printsRight + 1 }))}
        />
        <FiberStation
          lang={lang}
          onRight={() => update((s) => ({ ...s, fibersRight: s.fibersRight + 1 }))}
        />
        <ChromatographyStation
          lang={lang}
          onRight={() => update((s) => ({ ...s, inkRight: s.inkRight + 1 }))}
        />
        <CaseStation
          lang={lang}
          solved={store.casesSolved}
          onSolve={(caseId) =>
            update((s) =>
              s.casesSolved.includes(caseId)
                ? s
                : { ...s, casesSolved: [...s.casesSolved, caseId] },
            )
          }
        />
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
            {L(
              lang,
              "الكوالا لها بصمات تشبه بصمات الإنسان جدًا حتى إنها قد تربك مسرح حدث — خطوطها وعلاماتها الدقيقة قريبة من بصماتنا بشكل مدهش.",
              "Koalas have fingerprints so similar to humans' they could confuse a crime scene — their ridges and minutiae are remarkably close to ours.",
            )}
          </p>
        </section>
      </div>
    </main>
  );
}
