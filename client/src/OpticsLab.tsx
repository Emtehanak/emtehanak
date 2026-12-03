// مختبر الضوء والعدسات والمرايا — the light, lenses & mirrors lab.
//
// A hands-on optics bench with four stations — a convex (converging)
// lens, a concave (diverging) lens, a concave mirror and a convex
// mirror. At every station the student drags the object (its distance
// and its height) and the element's focal length, and the image forms
// LIVE in front of them: the three principal rays are traced with the
// real thin-lens / mirror geometry (1/f = 1/do + 1/di, m = −di/do),
// so the drawn image tip is exactly where the rays meet — real and
// inverted beyond the focal point, virtual and upright inside it,
// shrunk by a diverging element, equal at the centre of curvature.
// Live readouts give the image distance and magnification, an
// identity card names the image (real/virtual, upright/inverted,
// magnified/shrunk/equal) with the everyday use of the station, ready
// presets stage the classic textbook positions, a "golden image"
// challenge asks for a specified image, and a short quiz closes the
// screen. All content is built-in curriculum physics computed locally;
// nothing is fetched, no server action.

import { useState } from "react";
import {
Check, ChevronLeft, ChevronRight, Eye, Lightbulb, Moon,
RotateCcw, Ruler, Sun, Target, Trophy, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

// ------------------------------------------------------------------
// Stations
// ------------------------------------------------------------------
type Mode = "lens-convex" | "lens-concave" | "mirror-concave" | "mirror-convex";

interface ModeDef {
  id: Mode;
  nameAr: string; nameEn: string;
  kindAr: string; kindEn: string; // عدسة / مرآة
  useAr: string; useEn: string;   // everyday use
}

const MODES: ModeDef[] = [
  {
    id: "lens-convex",
    nameAr: "عدسة محدبة", nameEn: "Convex lens",
    kindAr: "عدسة مجمّعة", kindEn: "Converging lens",
    useAr: "في العدسة المكبرة والكاميرا وآلة العرض وعينك نفسها — تجمّع الضوء في نقطة.",
    useEn: "In magnifiers, cameras, projectors and your own eye — it gathers light to a point.",
  },
  {
    id: "lens-concave",
    nameAr: "عدسة مقعرة", nameEn: "Concave lens",
    kindAr: "عدسة مفرّقة", kindEn: "Diverging lens",
    useAr: "في نظارات قصر النظر وثقب باب الشقة — تفرّق الضوء فتصغّر الصورة وتوسّع المشهد.",
    useEn: "In glasses for short sight and door peepholes — it spreads light out, shrinking the image and widening the view.",
  },
  {
    id: "mirror-concave",
    nameAr: "مرآة مقعرة", nameEn: "Concave mirror",
    kindAr: "مرآة مجمّعة", kindEn: "Converging mirror",
    useAr: "في مرآة طبيب الأسنان وكشافات السيارة والتلسكوبات — تجمّع الضوء وتكبّر القريب منها.",
    useEn: "In dentists' mirrors, car headlights and telescopes — it gathers light and magnifies what is close to it.",
  },
  {
    id: "mirror-convex",
    nameAr: "مرآة محدبة", nameEn: "Convex mirror",
    kindAr: "مرآة مفرّقة", kindEn: "Diverging mirror",
    useAr: "في مرايا السيارة الجانبية ومرايا أمان المحلات والطرق — صورة مصغّرة لكن مجال رؤية واسع.",
    useEn: "In car side mirrors and shop & road safety mirrors — a smaller image but a much wider field of view.",
  },
];

const isLens = (m: Mode) => m === "lens-convex" || m === "lens-concave";
const isConverging = (m: Mode) => m === "lens-convex" || m === "mirror-concave";

// ------------------------------------------------------------------
// The physics — thin lens / mirror equations, sign convention:
// distances in front of the element (object side) are positive,
// f is positive for a converging element, negative for a diverging
// one; di > 0 means a real image on the outgoing side.
// ------------------------------------------------------------------
interface Optics {
  di: number | null; // cm; null = image at infinity (object at the focal point)
  m: number | null;  // magnification (signed)
  real: boolean;
  upright: boolean;
}

function computeOptics(mode: Mode, fAbs: number, doCm: number): Optics {
  const f = isConverging(mode) ? fAbs : -fAbs;
  if (f > 0 && Math.abs(doCm - f) < 0.6) {
    return { di: null, m: null, real: false, upright: false };
  }
  const di = (f * doCm) / (doCm - f);
  const m = -di / doCm;
  return { di, m, real: di > 0, upright: m > 0 };
}

// ------------------------------------------------------------------
// Stage geometry (SVG units): the element stands at cx on the
// optical axis; horizontal scale HS px per cm, vertical VS px per cm
// of object height (heights are drawn enlarged, as in textbooks).
// ------------------------------------------------------------------
const W = 400;
const H = 240;
const AXIS_Y = 138;
const CX = 200;
const HS = 1.45;
const VS = 9;

function yAtX(x1: number, y1: number, x2: number, y2: number, x: number): number {
  if (x2 === x1) return y1;
  return y1 + ((y2 - y1) * (x - x1)) / (x2 - x1);
}

function ext(x: number, y: number, dx: number, dy: number, len: number): [number, number] {
  const n = Math.hypot(dx, dy) || 1;
  return [x + (dx / n) * len, y + (dy / n) * len];
}

// Mirror surface x at height y: the arc bulges 22 units at the axis.
function mirrorSurfX(mode: Mode, y: number): number {
  const k = Math.max(0, 1 - ((y - AXIS_Y) / 90) ** 2);
  return mode === "mirror-concave" ? CX + 22 * k : CX - 22 * k;
}

interface RayPt { ex: number; ey: number; retrace?: boolean }

// The three principal rays: where each meets the element plane.
function principalRays(mode: Mode, fAbs: number, objX: number, tipY: number): RayPt[] {
  const f = isConverging(mode) ? fAbs : -fAbs;
  if (isLens(mode)) {
    const aimX = mode === "lens-convex" ? CX - f * HS : CX + fAbs * HS;
    return [
      { ex: CX, ey: tipY },
      { ex: CX, ey: yAtX(objX, tipY, aimX, AXIS_Y, CX) },
      { ex: CX, ey: AXIS_Y },
    ];
  }
  const cX = isConverging(mode) ? CX - 2 * f * HS : CX + 2 * fAbs * HS;
  const fX = isConverging(mode) ? CX - f * HS : CX + fAbs * HS;
  const mk = (ey: number, retrace = false): RayPt => ({ ex: mirrorSurfX(mode, ey), ey, retrace });
  return [
    mk(tipY),
    mk(yAtX(objX, tipY, cX, AXIS_Y, CX), true),
    mk(yAtX(objX, tipY, fX, AXIS_Y, CX)),
  ];
}

// ------------------------------------------------------------------
// Presets — the classic textbook positions per station.
// ------------------------------------------------------------------
interface Preset { labelAr: string; labelEn: string; f: number; d: number }

const PRESETS: Record<Mode, Preset[]> = {
  "lens-convex": [
    { labelAr: "جسم بعيد", labelEn: "Far object", f: 25, d: 100 },
    { labelAr: "عند ضعف البعد البؤري (2F)", labelEn: "At twice the focal length (2F)", f: 25, d: 50 },
    { labelAr: "بين البؤرة وضعفها", labelEn: "Between F and 2F", f: 25, d: 35 },
    { labelAr: "أقرب من البؤرة — عدسة مكبرة", labelEn: "Closer than F — a magnifier", f: 25, d: 15 },
  ],
  "lens-concave": [
    { labelAr: "جسم بعيد", labelEn: "Far object", f: 20, d: 70 },
    { labelAr: "جسم متوسط البعد", labelEn: "Medium distance", f: 20, d: 35 },
    { labelAr: "جسم قريب", labelEn: "Close object", f: 20, d: 14 },
  ],
  "mirror-concave": [
    { labelAr: "جسم بعيد", labelEn: "Far object", f: 25, d: 95 },
    { labelAr: "عند مركز التكور (C)", labelEn: "At the centre of curvature (C)", f: 25, d: 50 },
    { labelAr: "بين البؤرة ومركز التكور", labelEn: "Between F and C", f: 25, d: 35 },
    { labelAr: "أقرب من البؤرة — مرآة مكياج", labelEn: "Closer than F — a make-up mirror", f: 25, d: 15 },
  ],
  "mirror-convex": [
    { labelAr: "سيارة بعيدة", labelEn: "A far car", f: 25, d: 95 },
    { labelAr: "سيارة متوسطة البعد", labelEn: "A mid-distance car", f: 25, d: 45 },
    { labelAr: "سيارة قريبة", labelEn: "A close car", f: 25, d: 18 },
  ],
};

// ------------------------------------------------------------------
// The golden-image challenge
// ------------------------------------------------------------------
interface Target {
  mode: Mode;
  labelAr: string; labelEn: string;
  hintAr: string; hintEn: string;
  test: (o: Optics) => boolean;
}

const TARGETS: Target[] = [
  {
    mode: "lens-convex",
    labelAr: "صورة حقيقية مقلوبة مكبّرة من مرتين لثلاث مرات",
    labelEn: "A real, inverted image magnified 2× to 3×",
    hintAr: "الصورة المكبرة الحقيقية بتتكون لما الجسم يبقى بين البؤرة وضعف البعد البؤري — قرّبه من البؤرة يكبّر أكتر.",
    hintEn: "A magnified real image forms when the object sits between F and 2F — closer to F magnifies more.",
    test: (o) => o.di !== null && o.real && o.m !== null && o.m <= -2 && o.m >= -3.2,
  },
  {
    mode: "lens-convex",
    labelAr: "عدسة مكبرة: صورة خيالية معتدلة مكبّرة مرة ونصف على الأقل",
    labelEn: "A magnifier: a virtual, upright image magnified at least 1.5×",
    hintAr: "حط الجسم أقرب للعدسة من البؤرة نفسها — الصورة هتتكون خيالية على نفس ناحية الجسم.",
    hintEn: "Put the object closer to the lens than the focal point itself — the image turns virtual, on the object's own side.",
    test: (o) => o.di !== null && !o.real && o.upright && o.m !== null && o.m >= 1.5,
  },
  {
    mode: "mirror-concave",
    labelAr: "صورة حقيقية مساوية للجسم بالضبط في مرآة مقعرة",
    labelEn: "A real image exactly the object's size in a concave mirror",
    hintAr: "الصورة المساوية بتتكون لما الجسم يبقى عند مركز التكور بالضبط: بُعده = ضعف البعد البؤري.",
    hintEn: "An equal image forms when the object is exactly at the centre of curvature: its distance = twice the focal length.",
    test: (o) => o.di !== null && o.real && o.m !== null && Math.abs(o.m + 1) <= 0.12,
  },
  {
    mode: "lens-concave",
    labelAr: "صورة خيالية مصغّرة لأقل من ٠٫٦ من الجسم بعدسة مقعرة",
    labelEn: "A virtual image shrunk below 0.6× by a concave lens",
    hintAr: "العدسة المقعرة دايمًا تصغّر — وكل ما الجسم يبعد، الصورة تصغر أكتر وتقرّب من البؤرة.",
    hintEn: "A concave lens always shrinks — the farther the object, the smaller the image and the closer to the focal point.",
    test: (o) => o.di !== null && !o.real && o.upright && o.m !== null && o.m <= 0.6,
  },
  {
    mode: "mirror-convex",
    labelAr: "أي صورة في مرآة محدبة — ولاحظ إنها دايمًا خيالية معتدلة مصغّرة",
    labelEn: "Any image in a convex mirror — notice it is always virtual, upright and shrunk",
    hintAr: "المرآة المحدبة ما تعرفش تعمل غير صورة واحدة النوع مهما حرّكت الجسم — جرّب بنفسك وتأكد.",
    hintEn: "A convex mirror can only ever make one kind of image, however you move the object — try it and check.",
    test: (o) => o.di !== null && !o.real && o.upright && o.m !== null && o.m < 1,
  },
];

const BEST_KEY = "emtehanak-optics-best-v1";
function loadBest(): number {
  try { return Number(localStorage.getItem(BEST_KEY) ?? 0) || 0; } catch { return 0; }
}

// ------------------------------------------------------------------
// Quiz
// ------------------------------------------------------------------
interface QuizQ {
  qAr: string; qEn: string;
  optsAr: string[]; optsEn: string[];
  answer: number;
  whyAr: string; whyEn: string;
}

const QUIZ: QuizQ[] = [
  {
    qAr: "جسم بين البؤرة وضعف البعد البؤري لعدسة محدبة — صورته تكون…",
    qEn: "An object between F and 2F of a convex lens — its image is…",
    optsAr: ["خيالية معتدلة مكبرة", "حقيقية مقلوبة مكبرة", "حقيقية مقلوبة مصغرة", "خيالية معتدلة مصغرة"],
    optsEn: ["Virtual, upright, magnified", "Real, inverted, magnified", "Real, inverted, shrunk", "Virtual, upright, shrunk"],
    answer: 1,
    whyAr: "برّه البؤرة الصورة حقيقية دايمًا، وبين البؤرة وضعفها بتطلع أكبر من الجسم — دي وضعية آلة العرض.",
    whyEn: "Beyond the focal point the image is always real, and between F and 2F it comes out larger than the object — the projector's position.",
  },
  {
    qAr: "العدسة المقعرة مهما كان مكان الجسم تعطي صورة…",
    qEn: "Whatever the object's position, a concave lens gives an image that is…",
    optsAr: ["حقيقية ومقلوبة", "خيالية ومعتدلة ومصغرة", "حقيقية ومعتدلة", "خيالية ومقلوبة ومكبرة"],
    optsEn: ["Real and inverted", "Virtual, upright and shrunk", "Real and upright", "Virtual, inverted and magnified"],
    answer: 1,
    whyAr: "العدسة المقعرة تفرّق الأشعة، فامتداداتها بس هي اللي بتتقابل — صورة خيالية معتدلة وأصغر من الجسم دايمًا.",
    whyEn: "A concave lens spreads the rays out, so only their extensions meet — always a virtual, upright image smaller than the object.",
  },
  {
    qAr: "مرايا السيارة الجانبية محدبة لأنها…",
    qEn: "Car side mirrors are convex because they…",
    optsAr: ["تكبّر السيارات القريبة", "توسّع مجال الرؤية رغم تصغير الصورة", "تعطي صورة حقيقية", "تجمّع ضوء الشمس"],
    optsEn: ["Magnify nearby cars", "Widen the field of view despite shrinking the image", "Give a real image", "Gather sunlight"],
    answer: 1,
    whyAr: "المرآة المحدبة تضغط مشهدًا واسعًا في صورة صغيرة معتدلة، فالسائق يشوف سيارات أكتر حوله — عشان كده مكتوب عليها «الأجسام أقرب مما تبدو».",
    whyEn: "A convex mirror squeezes a wide scene into a small upright image, so the driver sees more cars around — that is why it says “objects are closer than they appear”.",
  },
  {
    qAr: "وُضع جسم عند مركز تكوّر مرآة مقعرة (ضعف البعد البؤري) — صورته تتكون…",
    qEn: "An object at a concave mirror's centre of curvature (2F) — its image forms…",
    optsAr: ["عند البؤرة، مصغرة", "عند مركز التكور نفسه، حقيقية مقلوبة ومساوية للجسم", "خلف المرآة، خيالية", "عند اللانهاية"],
    optsEn: ["At the focal point, shrunk", "At the centre of curvature itself — real, inverted and equal in size", "Behind the mirror, virtual", "At infinity"],
    answer: 1,
    whyAr: "عند مركز التكور الأشعة بترجع على نفسها، فالصورة بتتكون في نفس المكان وبنفس الحجم لكن مقلوبة وحقيقية.",
    whyEn: "At the centre of curvature the rays retrace themselves, so the image forms in the same place and size — but inverted and real.",
  },
  {
    qAr: "البعد البؤري لأي مرآة كروية يساوي…",
    qEn: "The focal length of any spherical mirror equals…",
    optsAr: ["نصف قطر التكور كله", "نصف نصف قطر التكور", "ضعف نصف قطر التكور", "قطر التكور"],
    optsEn: ["The whole radius of curvature", "Half the radius of curvature", "Twice the radius of curvature", "The diameter of curvature"],
    answer: 1,
    whyAr: "البؤرة في منتصف المسافة بين قطب المرآة ومركز تكوّرها بالضبط: f = R ÷ 2.",
    whyEn: "The focal point sits exactly halfway between the mirror's pole and its centre of curvature: f = R ÷ 2.",
  },
];

const fmt = (n: number, digits = 1) =>
  Math.abs(n) >= 100 ? String(Math.round(n)) : n.toFixed(digits).replace(/\.0$/, "");

// ------------------------------------------------------------------
// Screen
// ------------------------------------------------------------------
export function OpticsLabScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const [mode, setMode] = useState<Mode>("lens-convex");
  const [fAbs, setFAbs] = useState(25);
  const [doCm, setDoCm] = useState(60);
  const [hoCm, setHoCm] = useState(4);
  const [showRays, setShowRays] = useState(true);

  const modeDef = MODES.find((md) => md.id === mode) ?? MODES[0]!;
  const lens = isLens(mode);
  const opt = computeOptics(mode, fAbs, doCm);

  // --- stage geometry ---------------------------------------------
  const objX = CX - doCm * HS;
  const tipY = AXIS_Y - hoCm * VS;
  const imgRawX = opt.di === null ? null : lens ? CX + opt.di * HS : CX - opt.di * HS;
  const imgX = imgRawX === null ? null : Math.max(16, Math.min(W - 16, imgRawX));
  const offStage = imgRawX !== null && imgX !== null && Math.abs(imgRawX - imgX) > 1;
  const imgHiPx = opt.m === null ? 0 : Math.max(-118, Math.min(118, opt.m * hoCm * VS));
  const imgTip = opt.di === null || opt.m === null || imgRawX === null
    ? null
    : { x: imgRawX, y: AXIS_Y - opt.m * hoCm * VS };
  const rays = principalRays(mode, fAbs, objX, tipY);

  const bundleDir: [number, number] = lens
    ? [1, (AXIS_Y - tipY) / (doCm * HS)]
    : [-1, (AXIS_Y - tipY) / (doCm * HS)];

  const raySegs = rays.map((r) => {
    const incoming: [number, number, number, number] = [objX, tipY, r.ex, r.ey];
    let outgoing: [number, number, number, number] | null = null;
    let dashed: [number, number, number, number] | null = null;
    if (r.retrace) {
      const [x2, y2] = ext(r.ex, r.ey, objX - r.ex, tipY - r.ey, 300);
      outgoing = [r.ex, r.ey, x2, y2];
    } else if (imgTip && opt.real) {
      const [x2, y2] = ext(r.ex, r.ey, imgTip.x - r.ex, imgTip.y - r.ey, 340);
      outgoing = [r.ex, r.ey, x2, y2];
    } else if (imgTip) {
      dashed = [r.ex, r.ey, imgTip.x, imgTip.y];
      const [x2, y2] = ext(r.ex, r.ey, r.ex - imgTip.x, r.ey - imgTip.y, 230);
      outgoing = [r.ex, r.ey, x2, y2];
    } else {
      const [x2, y2] = ext(r.ex, r.ey, bundleDir[0], bundleDir[1], 340);
      outgoing = [r.ex, r.ey, x2, y2];
    }
    return { incoming, outgoing, dashed };
  });

  // Focal / centre markers.
  const markers: { x: number; label: string; virtual: boolean }[] = lens
    ? [
        { x: CX - fAbs * HS, label: "F", virtual: !isConverging(mode) },
        { x: CX + fAbs * HS, label: "F′", virtual: !isConverging(mode) },
        ...(isConverging(mode)
          ? [
              { x: CX - 2 * fAbs * HS, label: "2F", virtual: false },
              { x: CX + 2 * fAbs * HS, label: "2F", virtual: false },
            ]
          : []),
      ]
    : [
        {
          x: isConverging(mode) ? CX - fAbs * HS : CX + fAbs * HS,
          label: "F", virtual: !isConverging(mode),
        },
        {
          x: isConverging(mode) ? CX - 2 * fAbs * HS : CX + 2 * fAbs * HS,
          label: "C", virtual: !isConverging(mode),
        },
      ];

  const sizeWord = opt.m === null
    ? ""
    : Math.abs(Math.abs(opt.m) - 1) <= 0.08
      ? L(lang, "مساوية للجسم", "Equal to the object")
      : Math.abs(opt.m) > 1
        ? L(lang, "مكبّرة", "Magnified")
        : L(lang, "مصغّرة", "Shrunk");

  const diText = opt.di === null
    ? L(lang, "عند اللانهاية", "At infinity")
    : Math.abs(opt.di) > 400
      ? L(lang, "بعيدة جدًا (أكثر من ٤٠٠ سم)", "Very far (over 400 cm)")
      : `${fmt(Math.abs(opt.di))} ${L(lang, "سم", "cm")}${opt.di < 0 ? L(lang, " خلف " + (lens ? "العدسة" : "المرآة"), " behind the " + (lens ? "lens" : "mirror")) : ""}`;

  // --- challenge ----------------------------------------------------
  const [targetIdx, setTargetIdx] = useState(0);
  const [verdict, setVerdict] = useState<"none" | "win" | "miss">("none");
  const [score, setScore] = useState(0);
  const [wins, setWins] = useState(0);
  const [best, setBest] = useState<number>(loadBest);
  const target = TARGETS[targetIdx % TARGETS.length] ?? TARGETS[0]!;

  const nextTarget = () => {
    setTargetIdx((i) => i + 1);
    setVerdict("none");
  };

  const checkTarget = () => {
    if (mode === target.mode && target.test(opt)) {
      setVerdict("win");
      setWins((w) => w + 1);
      setScore((s) => {
        const next = s + 100;
        setBest((b) => {
          const nb = Math.max(b, next);
          try { localStorage.setItem(BEST_KEY, String(nb)); } catch { /* private mode */ }
          return nb;
        });
        return next;
      });
    } else {
      setVerdict("miss");
    }
  };

  const applyPreset = (p: Preset) => {
    setFAbs(p.f);
    setDoCm(p.d);
  };

  const switchMode = (m: Mode) => {
    setMode(m);
    setVerdict("none");
  };

  // --- quiz ---------------------------------------------------------
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPicked, setQuizPicked] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const quizQ = QUIZ[quizIdx] ?? QUIZ[0]!;

  const pickAnswer = (i: number) => {
    if (quizPicked !== null) return;
    setQuizPicked(i);
    if (i === quizQ.answer) setQuizScore((s) => s + 1);
  };
  const nextQuiz = () => {
    if (quizIdx + 1 >= QUIZ.length) setQuizDone(true);
    else { setQuizIdx(quizIdx + 1); setQuizPicked(null); }
  };
  const restartQuiz = () => {
    setQuizIdx(0); setQuizPicked(null); setQuizScore(0); setQuizDone(false);
  };

  const sliderRow = (
    label: string,
    value: string,
    min: number, max: number, step: number,
    val: number,
    set: (n: number) => void,
    ariaLabel: string,
  ) => (
    <div>
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="font-bold text-ink">{label}</span>
        <span className="rounded-full bg-accentsoft px-2.5 py-0.5 text-xs font-bold text-accent">{value}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={val} aria-label={ariaLabel}
        onChange={(e) => set(Number(e.target.value))}
        className="w-full accent-[var(--accent)]" />
    </div>
  );

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Eye className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مختبر الضوء والعدسات والمرايا", "Light, Lenses & Mirrors Lab")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <p className="mb-4 text-sm leading-relaxed text-dim">
        {L(lang,
          "الضوء بيمشي في خطوط مستقيمة — والعدسات والمرايا بتوجّهه من جديد. هنا انت اللي بتحرّك الجسم والعدسة أو المرآة بنفسك، والأشعة الأساسية الثلاثة بتترسم بفيزياء حقيقية (١ ÷ البعد البؤري = ١ ÷ بُعد الجسم + ١ ÷ بُعد الصورة) فالصورة بتتكوّن قدامك لحظيًا في مكانها الصحيح: حقيقية ومقلوبة، أو خيالية ومعتدلة، مكبّرة أو مصغّرة.",
          "Light travels in straight lines — and lenses and mirrors redirect it. Here you move the object and the lens or mirror yourself, and the three principal rays are traced with the real physics (1/f = 1/do + 1/di), so the image forms live in front of you in its true place: real and inverted, or virtual and upright, magnified or shrunk.")}
      </p>

      {/* ---------- stations ---------- */}
      <div className="mb-4 grid grid-cols-2 gap-2.5" role="tablist"
        aria-label={L(lang, "محطات المختبر", "Lab stations")}>
        {MODES.map((md) => (
          <button key={md.id} type="button" role="tab" aria-selected={mode === md.id}
            onClick={() => switchMode(md.id)}
            className={`rounded-3xl border p-3.5 text-start shadow-sm transition active:scale-[0.99] ${
              mode === md.id
                ? "border-accent bg-accentsoft"
                : "border-line bg-surface"
            }`}>
            <span className="block font-display text-base font-bold leading-snug text-ink">
              {lang === "ar" ? md.nameAr : md.nameEn}
            </span>
            <span className="mt-0.5 block text-xs text-dim">
              {lang === "ar" ? md.kindAr : md.kindEn}
            </span>
          </button>
        ))}
      </div>

      {/* ---------- the bench ---------- */}
      <section aria-label={L(lang, "منصة رسم الأشعة والصورة", "Ray diagram bench")}
        className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img"
          aria-label={L(lang,
            `رسم أشعة ${lang === "ar" ? modeDef.nameAr : modeDef.nameEn}: جسم على بُعد ${doCm} سم، وصورته ${opt.di === null ? "عند اللانهاية" : opt.real ? "حقيقية" : "خيالية"}`,
            `Ray diagram of a ${modeDef.nameEn}: object at ${doCm} cm, its image ${opt.di === null ? "at infinity" : opt.real ? "real" : "virtual"}`)}>
          <defs>
            <clipPath id="opticsClip"><rect x="0" y="0" width={W} height={H} /></clipPath>
          </defs>
          <rect x="0" y="0" width={W} height={H} fill="var(--accent-soft)" opacity="0.35" />
          <g clipPath="url(#opticsClip)">
            {/* optical axis */}
            <line x1="0" y1={AXIS_Y} x2={W} y2={AXIS_Y} stroke="var(--dim)" strokeWidth="1.2" strokeDasharray="6 4" opacity="0.7" />

            {/* rays (under the element and the arrows) */}
            {showRays && raySegs.map((s, i) => (
              <g key={i}>
                <line x1={s.incoming[0]} y1={s.incoming[1]} x2={s.incoming[2]} y2={s.incoming[3]}
                  stroke="var(--accent)" strokeWidth="1.8" opacity="0.85" />
                {s.outgoing && (
                  <line x1={s.outgoing[0]} y1={s.outgoing[1]} x2={s.outgoing[2]} y2={s.outgoing[3]}
                    stroke="var(--gold)" strokeWidth="1.8" opacity="0.9" />
                )}
                {s.dashed && (
                  <line x1={s.dashed[0]} y1={s.dashed[1]} x2={s.dashed[2]} y2={s.dashed[3]}
                    stroke="var(--gold)" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.75" />
                )}
              </g>
            ))}

            {/* the element */}
            {mode === "lens-convex" && (
              <path d={`M ${CX} 44 Q ${CX + 16} ${AXIS_Y} ${CX} 232 Q ${CX - 16} ${AXIS_Y} ${CX} 44 Z`}
                fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="2" />
            )}
            {mode === "lens-concave" && (
              <path d={`M ${CX - 10} 44 L ${CX + 10} 44 Q ${CX - 4} ${AXIS_Y} ${CX + 10} 232 L ${CX - 10} 232 Q ${CX + 4} ${AXIS_Y} ${CX - 10} 44 Z`}
                fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="2" />
            )}
            {mode === "mirror-concave" && (
              <>
                <path d={`M ${CX} 44 Q ${CX + 44} ${AXIS_Y} ${CX} 232`} fill="none"
                  stroke="var(--text)" strokeWidth="3.5" strokeLinecap="round" />
                {[58, 86, 114, 162, 190, 218].map((y) => {
                  const sx = mirrorSurfX(mode, y);
                  return <line key={y} x1={sx + 2} y1={y} x2={sx + 11} y2={y - 8} stroke="var(--dim)" strokeWidth="1.6" />;
                })}
              </>
            )}
            {mode === "mirror-convex" && (
              <>
                <path d={`M ${CX} 44 Q ${CX - 44} ${AXIS_Y} ${CX} 232`} fill="none"
                  stroke="var(--text)" strokeWidth="3.5" strokeLinecap="round" />
                {[58, 86, 114, 162, 190, 218].map((y) => {
                  const sx = mirrorSurfX(mode, y);
                  return <line key={y} x1={sx + 2} y1={y} x2={sx + 11} y2={y - 8} stroke="var(--dim)" strokeWidth="1.6" />;
                })}
              </>
            )}

            {/* focal / centre markers */}
            {markers.filter((mk) => mk.x >= 8 && mk.x <= W - 8).map((mk, i) => (
              <g key={i}>
                <circle cx={mk.x} cy={AXIS_Y} r="3" fill={mk.virtual ? "var(--surface)" : "var(--gold)"}
                  stroke="var(--gold)" strokeWidth="1.4" strokeDasharray={mk.virtual ? "2 2" : undefined} />
                <text x={mk.x} y={AXIS_Y + 16} fontSize="10" fontWeight="700" fill="var(--dim)" textAnchor="middle">
                  {mk.label}
                </text>
              </g>
            ))}

            {/* the object arrow */}
            <line x1={objX} y1={AXIS_Y} x2={objX} y2={tipY} stroke="var(--text)" strokeWidth="3" />
            <polygon points={`${objX - 5},${tipY + 8} ${objX + 5},${tipY + 8} ${objX},${tipY - 2}`} fill="var(--text)" />
            <text x={objX} y={AXIS_Y + 28} fontSize="10.5" fontWeight="700" fill="var(--text)" textAnchor="middle">
              {L(lang, "الجسم", "Object")}
            </text>

            {/* the image arrow */}
            {imgX !== null && opt.di !== null && (
              <g opacity={opt.real ? 1 : 0.9}>
                <line x1={imgX} y1={AXIS_Y} x2={imgX} y2={AXIS_Y - imgHiPx}
                  stroke={opt.real ? "var(--accent)" : "var(--gold)"} strokeWidth="3"
                  strokeDasharray={opt.real ? undefined : "5 4"} />
                <polygon
                  points={imgHiPx >= 0
                    ? `${imgX - 5},${AXIS_Y - imgHiPx + 8} ${imgX + 5},${AXIS_Y - imgHiPx + 8} ${imgX},${AXIS_Y - imgHiPx - 2}`
                    : `${imgX - 5},${AXIS_Y - imgHiPx - 8} ${imgX + 5},${AXIS_Y - imgHiPx - 8} ${imgX},${AXIS_Y - imgHiPx + 2}`}
                  fill={opt.real ? "var(--accent)" : "var(--gold)"} />
                <text x={imgX} y={AXIS_Y + 28} fontSize="10.5" fontWeight="700"
                  fill={opt.real ? "var(--accent)" : "var(--gold)"} textAnchor="middle">
                  {L(lang, "الصورة", "Image")}
                </text>
              </g>
            )}
            {opt.di === null && (
              <text x={lens ? W - 10 : 10} y={30} fontSize="11" fontWeight="700" fill="var(--gold)"
                textAnchor={lens ? "end" : "start"}>
                {L(lang, "الأشعة متوازية ← الصورة عند اللانهاية", "Parallel rays → image at infinity")}
              </text>
            )}
          </g>
        </svg>
        <div className="border-t border-line px-4 py-3">
          {offStage && (
            <p className="mb-2 rounded-xl bg-goldsoft px-3 py-2 text-xs font-bold leading-relaxed text-gold">
              {L(lang,
                "الصورة الحقيقية أبعد من حدود الشاشة — السهم مرسوم عند الحافة، وبُعدها الحقيقي مكتوب تحت. قرّب الجسم من البؤرة أكتر هتبعد أكتر!",
                "The real image lies beyond the stage edge — its arrow is drawn at the edge and its true distance is written below. Move the object closer to F and it goes even farther!")}
            </p>
          )}
          <div className="flex flex-wrap gap-1.5 text-xs font-bold">
            <span className="rounded-full bg-accentsoft px-2.5 py-1 text-accent">
              {L(lang, `بُعد الجسم: ${doCm} سم`, `Object distance: ${doCm} cm`)}
            </span>
            <span className="rounded-full bg-accentsoft px-2.5 py-1 text-accent">
              {L(lang, `البعد البؤري: ${fAbs} سم`, `Focal length: ${fAbs} cm`)}
            </span>
            <span className="rounded-full bg-goldsoft px-2.5 py-1 text-gold">
              {L(lang, `بُعد الصورة: ${diText}`, `Image distance: ${diText}`)}
            </span>
            {opt.m !== null && (
              <span className="rounded-full bg-goldsoft px-2.5 py-1 text-gold">
                {L(lang, `التكبير: ×${fmt(Math.abs(opt.m))}`, `Magnification: ×${fmt(Math.abs(opt.m))}`)}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* ---------- controls ---------- */}
      <section aria-label={L(lang, "أدوات التحكم", "Controls")}
        className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <div className="grid gap-4">
          {sliderRow(
            L(lang, "بُعد الجسم عن " + (lens ? "العدسة" : "المرآة"), `Object distance from the ${lens ? "lens" : "mirror"}`),
            `${doCm} ${L(lang, "سم", "cm")}`,
            10, 110, 1, doCm, setDoCm,
            L(lang, "بُعد الجسم", "Object distance"),
          )}
          {sliderRow(
            L(lang, "البعد البؤري", "Focal length"),
            `${fAbs} ${L(lang, "سم", "cm")}`,
            10, 35, 1, fAbs, setFAbs,
            L(lang, "البعد البؤري", "Focal length"),
          )}
          {sliderRow(
            L(lang, "طول الجسم", "Object height"),
            `${fmt(hoCm)} ${L(lang, "سم", "cm")}`,
            2, 8, 0.5, hoCm, setHoCm,
            L(lang, "طول الجسم", "Object height"),
          )}
        </div>
        <button type="button" onClick={() => setShowRays((v) => !v)} aria-pressed={showRays}
          className={`mt-4 rounded-full px-4 py-2 text-sm font-bold ${
            showRays ? "bg-accent text-white" : "border border-line bg-surface text-ink"
          }`}>
          {showRays
            ? L(lang, "الأشعة الأساسية: ظاهرة", "Principal rays: shown")
            : L(lang, "الأشعة الأساسية: مخفية", "Principal rays: hidden")}
        </button>
        <div className="mt-4">
          <p className="mb-2 text-xs font-bold text-dim">
            {L(lang, "أوضاع جاهزة من الكتاب:", "Ready-made textbook positions:")}
          </p>
          <div className="flex flex-wrap gap-2">
            {PRESETS[mode].map((p) => (
              <button key={p.labelEn} type="button" onClick={() => applyPreset(p)}
                className="rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink transition active:scale-[0.98]">
                {lang === "ar" ? p.labelAr : p.labelEn}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- image identity card ---------- */}
      <section aria-label={L(lang, "بطاقة هوية الصورة", "Image identity card")}
        className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <Eye className="h-5 w-5 text-accent" />
          {L(lang, "بطاقة هوية الصورة", "The image's identity card")}
        </h2>
        {opt.di === null ? (
          <p className="mt-2 text-sm leading-relaxed text-dim">
            {L(lang,
              "الجسم واقف عند البؤرة بالضبط! الأشعة بتطلع متوازية وما بتتقابلش أبدًا — فالصورة بتتكون عند اللانهاية. حرّك الجسم خطوة واحدة وهتلاقيها ظهرت.",
              "The object is standing exactly at the focal point! The rays leave parallel and never meet — the image forms at infinity. Move the object one step and it will appear.")}
          </p>
        ) : (
          <>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-accentsoft px-2 py-2.5">
                <span className="block text-[11px] font-bold text-dim">{L(lang, "نوعها", "Kind")}</span>
                <span className="block font-display text-sm font-bold text-ink">
                  {opt.real ? L(lang, "حقيقية", "Real") : L(lang, "خيالية", "Virtual")}
                </span>
              </div>
              <div className="rounded-2xl bg-accentsoft px-2 py-2.5">
                <span className="block text-[11px] font-bold text-dim">{L(lang, "اتجاهها", "Direction")}</span>
                <span className="block font-display text-sm font-bold text-ink">
                  {opt.upright ? L(lang, "معتدلة", "Upright") : L(lang, "مقلوبة", "Inverted")}
                </span>
              </div>
              <div className="rounded-2xl bg-accentsoft px-2 py-2.5">
                <span className="block text-[11px] font-bold text-dim">{L(lang, "حجمها", "Size")}</span>
                <span className="block font-display text-sm font-bold text-ink">{sizeWord}</span>
              </div>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-dim">
              {opt.real
                ? L(lang,
                    "حقيقية يعني الأشعة نفسها اتقابلت فعلًا بعد " + (lens ? "العدسة" : "المرآة") + " — تقدر تستقبلها على شاشة أو ورقة. وعشان الأشعة عدّت من نقطة التقابل، الصورة بتطلع مقلوبة.",
                    "Real means the rays themselves actually met after the " + (lens ? "lens" : "mirror") + " — you can catch it on a screen or paper. And because the rays crossed at the meeting point, the image comes out inverted.")
                : L(lang,
                    "خيالية يعني الأشعة ما اتقابلتش — امتداداتها بس هي اللي اتقابلت، فعينك بتشوف الصورة " + (lens ? (mode === "lens-convex" ? "على نفس ناحية الجسم" : "بين العدسة والجسم") : "خلف المرآة") + "، وما تقدرش تستقبلها على شاشة.",
                    "Virtual means the rays never met — only their extensions did, so your eye sees the image " + (lens ? "on the object's side" : "behind the mirror") + ", and it cannot be caught on a screen.")}
            </p>
          </>
        )}
        <p className="mt-3 flex items-start gap-2 rounded-2xl bg-goldsoft px-3 py-2.5 text-xs leading-relaxed text-gold">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>{L(lang, "في حياتك: ", "In your life: ")}</strong>
            {lang === "ar" ? modeDef.useAr : modeDef.useEn}
          </span>
        </p>
      </section>

      {/* ---------- golden image challenge ---------- */}
      <section aria-label={L(lang, "تحدي الصورة الذهبية", "The golden image challenge")}
        className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <Target className="h-5 w-5 text-gold" />
          {L(lang, "تحدي الصورة الذهبية", "The Golden Image Challenge")}
        </h2>
        <p className="mt-2 rounded-2xl bg-goldsoft px-3 py-2.5 font-display text-sm font-bold leading-relaxed text-gold">
          {lang === "ar" ? target.labelAr : target.labelEn}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-dim">
          {L(lang, "المحطة المطلوبة: ", "Required station: ")}
          <strong className="text-ink">
            {lang === "ar"
              ? (MODES.find((md) => md.id === target.mode)?.nameAr ?? "")
              : target.mode}
          </strong>
          {" — "}{lang === "ar" ? target.hintAr : target.hintEn}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="rounded-full bg-accentsoft px-2.5 py-1 text-accent">
            {L(lang, `نقاطك: ${score}`, `Your score: ${score}`)} · {L(lang, `صور ذهبية: ${wins}`, `Golden images: ${wins}`)}
          </span>
          {best > 0 && (
            <span className="flex items-center gap-1 text-gold">
              <Trophy className="h-3.5 w-3.5" />
              {L(lang, `الأفضل: ${best}`, `Best: ${best}`)}
            </span>
          )}
        </div>
        {verdict === "win" ? (
          <div className="pop-in mt-3 text-center">
            <Trophy className="mx-auto h-9 w-9 text-gold" />
            <p className="mt-1.5 font-display text-base font-bold text-ink">
              {L(lang, "كوّنت الصورة الذهبية! +١٠٠ نقطة", "You formed the golden image! +100 points")}
            </p>
            <button type="button" onClick={nextTarget}
              className="mt-2.5 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
              {L(lang, "هدف جديد", "New target")}
            </button>
          </div>
        ) : (
          <>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={checkTarget}
                className="rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-white">
                {L(lang, "تحقق من صورتي", "Check my image")}
              </button>
              <button type="button" onClick={nextTarget}
                className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink">
                <RotateCcw className="h-4 w-4" />
                {L(lang, "هدف آخر", "Another target")}
              </button>
            </div>
            {verdict === "miss" && (
              <p className="pop-in mt-3 rounded-xl bg-badsoft px-3 py-2 text-xs font-bold leading-relaxed text-bad">
                {mode !== target.mode
                  ? L(lang, "لسه مش هي دي — روح لمحطة " + (MODES.find((md) => md.id === target.mode)?.nameAr ?? "") + " الأول من أزرار المحطات فوق.",
                      "Not yet — switch to the required station first, from the station buttons above.")
                  : opt.di === null
                    ? L(lang, "صورتك عند اللانهاية دلوقتي — حرّك الجسم بعيد عن البؤرة.", "Your image is at infinity right now — move the object away from the focal point.")
                    : L(lang,
                        `لسه مش هي دي: صورتك الحالية ${opt.real ? "حقيقية" : "خيالية"} ${opt.upright ? "معتدلة" : "مقلوبة"} بتكبير ×${fmt(Math.abs(opt.m ?? 1))} — قرّب أكتر من الوصف المطلوب وجرّب تاني.`,
                        `Not yet: your current image is ${opt.real ? "real" : "virtual"}, ${opt.upright ? "upright" : "inverted"}, at ×${fmt(Math.abs(opt.m ?? 1))} — get closer to the target description and try again.`)}
              </p>
            )}
          </>
        )}
      </section>

      {/* ---------- concepts ---------- */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-base font-bold text-ink">
        <Ruler className="h-5 w-5 text-accent" />
        {L(lang, "قوانين اللعبة", "The rules of the game")}
      </h2>
      <div className="grid gap-2.5">
        <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="font-display text-sm font-bold text-ink">
            {L(lang, "قانون العدسات والمرايا", "The lens & mirror law")}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-dim">
            {L(lang,
              "١ ÷ البعد البؤري = ١ ÷ بُعد الجسم + ١ ÷ بُعد الصورة. منه تقدر تحسب مكان أي صورة قبل ما ترسمها — والمختبر ده بيحسبها لك لحظيًا ويتحقق منها بالأشعة.",
              "1/f = 1/do + 1/di. From it you can compute any image's place before drawing it — this bench computes it live and checks it with the rays.")}
          </p>
        </div>
        <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="font-display text-sm font-bold text-ink">
            {L(lang, "التكبير: الصورة بتكبر لما تقرّب من البؤرة", "Magnification: images grow near the focal point")}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-dim">
            {L(lang,
              "التكبير = بُعد الصورة ÷ بُعد الجسم = طول الصورة ÷ طول الجسم. كل ما الجسم يقرب من البؤرة (من برّه) الصورة تبعد وتكبر — وعلى البؤرة بالضبط بتطير لللانهاية.",
              "Magnification = image distance ÷ object distance = image height ÷ object height. The closer the object gets to F (from outside), the farther and bigger the image — and exactly at F it flies off to infinity.")}
          </p>
        </div>
        <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="font-display text-sm font-bold text-ink">
            {L(lang, "البؤرة ومركز التكور", "The focal point and the centre of curvature")}
          </p>
          <p className="mt-1 text-sm leading-relaxed text-dim">
            {L(lang,
              "المرآة الكروية جزء من كرة: مركز الكرة دي هو مركز التكور C، والبؤرة F في نص الطريق بينه وبين المرآة — فالبعد البؤري دايمًا نصف نصف قطر التكور. أما 2F في العدسة فهي النقطة اللي عندها الصورة بتساوي الجسم.",
              "A spherical mirror is part of a ball: the ball's centre is the centre of curvature C, and the focal point F is halfway between it and the mirror — so the focal length is always half the radius of curvature. A lens's 2F is the point where the image equals the object.")}
          </p>
        </div>
      </div>

      {/* ---------- quiz ---------- */}
      <section aria-label={L(lang, "اختبار سريع", "Quick quiz")}
        className="mt-6 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
          <Check className="h-5 w-5 text-accent" />
          {L(lang, "اختبار سريع", "Quick quiz")}
          {!quizDone && (
            <span className="ms-auto rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">
              {quizIdx + 1} / {QUIZ.length}
            </span>
          )}
        </h2>
        {quizDone ? (
          <div className="pop-in mt-3 text-center">
            <Trophy className="mx-auto h-9 w-9 text-gold" />
            <p className="mt-1.5 font-display text-base font-bold text-ink">
              {L(lang, `جبت ${quizScore} من ${QUIZ.length}`, `You scored ${quizScore} of ${QUIZ.length}`)}
            </p>
            <p className="mt-1 text-sm text-dim">
              {quizScore === QUIZ.length
                ? L(lang, "علامة كاملة — بقيت خبير عدسات ومرايا!", "A perfect score — you are a lenses & mirrors expert!")
                : quizScore >= 3
                  ? L(lang, "كويس جدًا — ارجع للمختبر وجرّب الأوضاع اللي غلطت فيها.", "Very good — go back to the bench and retry the positions you missed.")
                  : L(lang, "ارجع للمختبر وحرّك الجسم حوالين البؤرة ومركز التكور، وهتلاقي الإجابات بتتكون قدامك.", "Return to the bench and move the object around F and C — you will watch the answers form in front of you.")}
            </p>
            <button type="button" onClick={restartQuiz}
              className="mt-3 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
              {L(lang, "العب تاني", "Play again")}
            </button>
          </div>
        ) : (
          <>
            <p className="mt-3 font-display text-base font-bold leading-relaxed text-ink">
              {lang === "ar" ? quizQ.qAr : quizQ.qEn}
            </p>
            <div className="mt-3 grid gap-2">
              {(lang === "ar" ? quizQ.optsAr : quizQ.optsEn).map((op, i) => {
                const picked = quizPicked === i;
                const correct = i === quizQ.answer;
                const show = quizPicked !== null;
                return (
                  <button key={i} type="button" onClick={() => pickAnswer(i)} disabled={show}
                    className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-start text-sm font-bold transition ${
                      show && correct
                        ? "border-good bg-goodsoft text-good"
                        : show && picked
                          ? "border-bad bg-badsoft text-bad"
                          : "border-line bg-surface text-ink"
                    }`}>
                    <span className="flex-1">{op}</span>
                    {show && correct && <Check className="h-4 w-4 shrink-0" />}
                    {show && picked && !correct && <X className="h-4 w-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
            {quizPicked !== null && (
              <>
                <p className={`pop-in mt-3 rounded-xl px-3 py-2 text-xs font-bold leading-relaxed ${
                  quizPicked === quizQ.answer ? "bg-goodsoft text-good" : "bg-badsoft text-bad"
                }`}>
                  {lang === "ar" ? quizQ.whyAr : quizQ.whyEn}
                </p>
                <button type="button" onClick={nextQuiz}
                  className="mt-3 rounded-full bg-accent px-5 py-2 text-sm font-bold text-white">
                  {quizIdx + 1 >= QUIZ.length
                    ? L(lang, "شوف النتيجة", "See the result")
                    : L(lang, "السؤال اللي بعده", "Next question")}
                </button>
              </>
            )}
          </>
        )}
      </section>
    </main>
  );
}
