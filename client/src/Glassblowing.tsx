// ورشة نفخ الزجاج — Glassblowing workshop.
// (Wow queue wave 2, #12 of 14, 2026-12-12.) Gather molten glass from
// the furnace, blow it into a vessel, keep rotating so it does not sag,
// reheat in the glory hole, add colour, shape the neck, then anneal it
// slowly so it does not crack — temperature, wall thickness and timing
// decide the quality of your piece. Six learn cards, six challenges,
// 8-question final quiz (kind "glassblowing"), badge «نافخ الزجاج».
import { useEffect, useRef, useState } from "react";
import {
  Flame, Palette, RotateCcw, RotateCw, Sparkles, Wind,
} from "lucide-react";
import {
  L, Meter, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

const COLORS: { id: string; ar: string; en: string; hex: string }[] = [
  { id: "clear", ar: "شفاف", en: "Clear", hex: "#bfe3f2" },
  { id: "cobalt", ar: "أزرق كوبالت", en: "Cobalt blue", hex: "#2471a3" },
  { id: "emerald", ar: "أخضر زمردي", en: "Emerald", hex: "#178a50" },
  { id: "amber", ar: "كهرماني", en: "Amber", hex: "#e07b2a" },
  { id: "ruby", ar: "أحمر ياقوتي", en: "Ruby red", hex: "#c93a3a" },
  { id: "violet", ar: "بنفسجي", en: "Violet", hex: "#7a4a9e" },
];

const LEARN: LearnCard[] = [
  { ar: "الزجاج: رمل ونار", en: "Glass: sand and fire",
    bAr: "الزجاج أساسه رمل السيليكا اللي بيذوب على حرارة حوالي ١٧٠٠ درجة، وبيتضاف له صودا عشان يذوب أسهل وجير عشان يبقى قوي. المصريين القدام من أوائل من صنعوا الزجاج الملون من آلاف السنين.",
    bEn: "Glass is mainly silica sand melted near 1,700 °C, with soda to melt easier and lime for strength. Ancient Egyptians were among the first to make coloured glass thousands of years ago." },
  { ar: "نافخ الزجاج وأنبوب النفخ", en: "The blowpipe",
    bAr: "الحرفي بياخد كتلة زجاج منصهر على طرف أنبوب حديد طويل (بيكسل)، وينفخ فيها بهدوء فتتمدد زي البالونة. اختراع أنبوب النفخ من حوالي ٢٠٠٠ سنة غيّر صناعة الزجاج كلها.",
    bEn: "The artisan gathers molten glass on a long iron blowpipe and blows gently so it expands like a balloon. The blowpipe's invention about 2,000 years ago transformed glassmaking." },
  { ar: "ليه بيلف الأنبوب على طول؟", en: "Why keep rotating?",
    bAr: "الزجاج السخن طري والجاذبية بتشده لتحت، فالحرفي بيلف الأنبوب باستمرار عشان الكتلة تفضل متناسقة وما تقعش. التوقف ثواني ممكن يبوّظ شكل القطعة كلها.",
    bEn: "Hot glass is soft and gravity pulls it down, so the artisan rotates the pipe constantly to keep the gather centred. Stopping for seconds can ruin the whole shape." },
  { ar: "ألوان الزجاج من المعادن", en: "Glass colours from metals",
    bAr: "أكاسيد المعادن بتلوّن الزجاج: الكوبالت يعمل أزرق غامق، والنحاس أخضر أو أحمر، والحديد أخضر مائل للبني، وحتى الدهب بيعمل أحمر ياقوتي فاخر.",
    bEn: "Metal oxides colour glass: cobalt makes deep blue, copper green or red, iron brownish-green, and even gold makes luxurious ruby red." },
  { ar: "التلدين: تبريد بطيء", en: "Annealing: slow cooling",
    bAr: "لو الزجاج برد بسرعة بيتصدع من الإجهاد الداخلي. عشان كده القطعة بتدخل فرن تلدين يبردها ببطء شديد على ساعات، فتطلع قوية وتعيش مئات السنين.",
    bEn: "Glass cooled too fast cracks from internal stress. So pieces enter an annealing oven that cools them very slowly over hours, emerging strong enough to last centuries." },
  { ar: "زجاج معاد تدويره", en: "Recycled glass",
    bAr: "الزجاج قابل لإعادة التدوير ١٠٠٪ من غير ما يفقد جودته، وصهر الزجاج المكسّر المعاد تدويره (الكوليت) بيوفّر طاقة كبيرة مقارنة بصهر الرمل الخام.",
    bEn: "Glass is 100% recyclable without losing quality, and melting recycled cullet saves much energy compared with melting raw sand." },
];
const QUIZ: QuizQ[] = [
  { qAr: "المادة الأساسية في الزجاج…", qEn: "The main ingredient of glass is…",
    optsAr: ["الحديد", "رمل السيليكا", "الخشب", "البلاستيك"], optsEn: ["Iron", "Silica sand", "Wood", "Plastic"],
    answer: 1, whyAr: "وبيذوب على حرارة عالية جدًا.", whyEn: "Melting at very high temperature." },
  { qAr: "الحرفي بينفخ الزجاج بـ…", qEn: "The artisan blows glass with…",
    optsAr: ["منفاخ هواء", "أنبوب حديد طويل (بيكسل)", "شفاطة", "مضخة ماء"], optsEn: ["Bellows", "A long iron blowpipe", "A straw", "Water pump"],
    answer: 1, whyAr: "الكتلة المنصهرة بتتمدد زي البالونة.", whyEn: "The molten gather expands like a balloon." },
  { qAr: "ليه الحرفي بيلف الأنبوب باستمرار؟", qEn: "Why rotate the pipe constantly?",
    optsAr: ["للزينة", "عشان الجاذبية ما تشدش الزجاج الطري لتحت", "لتبريد الزجاج", "لعمل صوت"], optsEn: ["Decoration", "So gravity does not pull soft glass down", "To cool it", "To make sound"],
    answer: 1, whyAr: "التوقف ثواني بيبوّظ التناسق.", whyEn: "Stopping seconds ruins symmetry." },
  { qAr: "الأزرق الغامق في الزجاج من…", qEn: "Deep blue glass comes from…",
    optsAr: ["الكوبالت", "الفحم", "الملح", "السكر"], optsEn: ["Cobalt", "Coal", "Salt", "Sugar"],
    answer: 0, whyAr: "أكاسيد المعادن هي ملونات الزجاج.", whyEn: "Metal oxides colour glass." },
  { qAr: "التلدين معناه…", qEn: "Annealing means…",
    optsAr: ["تسخين سريع", "تبريد بطيء جدًا عشان الزجاج ما يتصدعش", "تلوين", "نفخ أقوى"], optsEn: ["Fast heating", "Very slow cooling so glass does not crack", "Colouring", "Harder blowing"],
    answer: 1, whyAr: "بيشيل الإجهاد الداخلي من القطعة.", whyEn: "It removes internal stress." },
  { qAr: "الزجاج قابل لإعادة التدوير…", qEn: "Glass recycling is…",
    optsAr: ["مستحيل", "١٠٠٪ من غير فقد جودة", "مرة واحدة بس", "بيضعف كل مرة"], optsEn: ["Impossible", "100% without quality loss", "Once only", "Weaker each time"],
    answer: 1, whyAr: "والكوليت بيوفّر طاقة الصهر.", whyEn: "And cullet saves melting energy." },
  { qAr: "الصودا بتتضاف لخلطة الزجاج عشان…", qEn: "Soda is added to glass batch to…",
    optsAr: ["تلوّنه", "تخلي الرمل يذوب أسهل", "تقوّيه بس", "تعمل فقاعات"], optsEn: ["Colour it", "Help sand melt easier", "Only strengthen", "Make bubbles"],
    answer: 1, whyAr: "والجير بيدي القوة والثبات.", whyEn: "While lime gives strength and stability." },
  { qAr: "من أوائل صانعي الزجاج الملون…", qEn: "Among the first coloured-glass makers were…",
    optsAr: ["المصريون القدام", "الرومان بس", "الصينيون بس", "الأزتك"], optsEn: ["Ancient Egyptians", "Only Romans", "Only Chinese", "Aztecs"],
    answer: 0, whyAr: "من آلاف السنين في مصر القديمة.", whyEn: "Thousands of years ago in ancient Egypt." },
];

interface Piece {
  temp: number; radius: number; symmetry: number;
  colorsUsed: string[]; shaped: boolean; annealed: boolean;
  cracked: boolean; log: string; finished: boolean; quality: number;
}
const fresh = (): Piece => ({
  temp: 1150, radius: 18, symmetry: 92, colorsUsed: ["clear"],
  shaped: false, annealed: false, cracked: false, log: "",
  finished: false, quality: 0,
});

export function GlassblowingScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-glassblowing-v1");
  const [p, setP] = useState<Piece>(fresh);
  const [gallery, setGallery] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem("emtehanak-glass-gallery");
      return raw ? (JSON.parse(raw) as number[]) : [];
    } catch { return []; }
  });
  const stateRef = useRef(p);
  stateRef.current = p;

  // Cooling: glass loses heat every second; sagging if not rotated.
  useEffect(() => {
    const id = window.setInterval(() => {
      setP((prev) => {
        if (prev.finished) return prev;
        const temp = Math.max(420, prev.temp - 16);
        const sag = temp > 980 ? 1.1 : 0.3;
        return { ...prev, temp, symmetry: Math.max(30, prev.symmetry - sag) };
      });
    }, 700);
    return () => window.clearInterval(id);
  }, []);

  const thickness = Math.max(0.8, Math.round((140 / Math.max(18, p.radius)) * 10) / 10);
  const workable = p.temp >= 880 && p.temp <= 1180;
  const mainColor = COLORS.find((c) => c.id === p.colorsUsed[p.colorsUsed.length - 1]) ?? COLORS[0]!;

  const act = (kind: "heat" | "blow" | "rotate" | "shape" | "anneal") => {
    if (p.finished) return;
    setP((prev) => {
      let { temp, radius, symmetry, shaped, annealed, cracked, log } = prev;
      if (kind === "heat") {
        temp = Math.min(1220, temp + 190);
        log = temp > 1180
          ? L(lang, "سخنت زيادة! الزجاج بقى سائل قوي وممكن يتدلى — لفّ بسرعة.",
              "Too hot! Glass is very runny and may sag — rotate fast.")
          : L(lang, "سخّنت القطعة في فرن إعادة التسخين (الجلي هول).", "Reheated in the glory hole.");
      }
      if (kind === "blow") {
        if (temp < 880) {
          symmetry = Math.max(30, symmetry - 7);
          log = L(lang, "الزجاج بارد وقاسي، النفخ مش بيوسّعه وبيشوّه الشكل — سخّنه الأول.",
            "Glass is cold and stiff; blowing distorts it — reheat first.");
        } else {
          radius = Math.min(64, radius + 7);
          symmetry = Math.max(30, symmetry - 1.5);
          log = L(lang, `نفخت فكبرت القطعة. سمك الجدار دلوقتي حوالي ${fmtNum(lang, Math.round((140 / radius) * 10) / 10)} مم.`,
            `You blew it larger. Wall thickness now about ${(Math.round((140 / radius) * 10) / 10)} mm.`);
        }
      }
      if (kind === "rotate") {
        symmetry = Math.min(99, symmetry + 9);
        log = L(lang, "لفّيت الأنبوب فالقطعة رجعت متناسقة حوالين المحور.", "Rotated the pipe; the piece is centred again.");
      }
      if (kind === "shape") {
        if (!workable) {
          log = L(lang, "التشكيل محتاج حرارة شغل بين ٨٨٠ و١١٨٠ درجة.", "Shaping needs working heat between 880–1180 °C.");
        } else {
          shaped = true;
          symmetry = Math.min(99, symmetry + 4);
          log = L(lang, "شكّلت رقبة الإناء بأدوات التشكيل الخشبية المبللة.", "Shaped the vessel's neck with wet wooden tools.");
        }
      }
      if (kind === "anneal") {
        if (radius < 30) {
          log = L(lang, "القطعة لسه صغيرة — انفخها أكتر قبل التلدين.", "Piece is still small — blow it bigger before annealing.");
          return { ...prev, log };
        }
        annealed = true;
        // Quality from symmetry, size, shaping, colours, temp control.
        let quality = Math.round(
          symmetry * 0.55
          + Math.min(24, radius * 0.42)
          + (shaped ? 12 : 0)
          + Math.min(9, prev.colorsUsed.length * 3),
        );
        if (temp > 1120) {
          cracked = true;
          quality = Math.max(15, quality - 38);
          log = L(lang, "دخلت التلدين وهي سخنة زيادة فتصدعت! برّدها شوية باللف قبل التلدين.",
            "It entered annealing too hot and cracked! Let it cool a little by rotating first.");
        } else {
          log = L(lang, `اتلدنت ببطء وطلعت سليمة! جودة القطعة ${fmtNum(lang, quality)}٪.`,
            `Annealed slowly and came out whole! Piece quality ${quality}%.`);
        }
        const next = { ...prev, temp, radius, symmetry, shaped, annealed, cracked, log,
          finished: true, quality };
        mark("first");
        if (!cracked && thickness <= 2.6) mark("thin");
        if (prev.colorsUsed.length >= 2 && !cracked) mark("colorful");
        if (quality >= 85 && !cracked) mark("master");
        setGallery((g) => {
          const ng = [...g, quality].slice(-12);
          try { localStorage.setItem("emtehanak-glass-gallery", JSON.stringify(ng)); } catch { /* private */ }
          return ng;
        });
        return next;
      }
      return { ...prev, temp, radius, symmetry, shaped, annealed, cracked, log };
    });
  };

  const addColor = (id: string) => {
    if (p.finished) return;
    if (p.temp < 900) {
      setP((prev) => ({ ...prev, log: L(lang, "اللون محتاج زجاج سخن عشان يلتحم — سخّن القطعة الأول.",
        "Colour needs hot glass to fuse — reheat first.") }));
      return;
    }
    setP((prev) => ({
      ...prev,
      colorsUsed: prev.colorsUsed.includes(id) ? prev.colorsUsed : [...prev.colorsUsed, id],
      log: L(lang, `أضفت لون ${COLORS.find((c) => c.id === id)?.ar} بأكسيد معدني.`,
        `Added ${COLORS.find((c) => c.id === id)?.en} with a metal oxide.`),
    }));
  };

  const challenges = [
    flagChallenge("first", "اصنع أول قطعة زجاجية كاملة", "Make your first complete glass piece"),
    flagChallenge("thin", "اعمل جدار رقيق ٢٫٦ مم أو أقل من غير كسر", "Make a wall 2.6 mm or thinner without cracking"),
    flagChallenge("colorful", "اخلص قطعة بلونين أو أكثر", "Finish a piece with two or more colours"),
    flagChallenge("master", "حقّق جودة ٨٥٪ أو أكثر", "Reach 85% quality or more"),
    learnChallenge, quizChallenge,
  ];

  const glow = p.temp > 1050 ? "#ffb03a" : p.temp > 880 ? "#e07b2a" : "#8a6d4a";

  return (
    <WowScreenShell {...props}
      titleAr="ورشة نفخ الزجاج" titleEn="Glassblowing Workshop"
      icon={<Flame className="h-5 w-5" />}
      introAr="خد كتلة زجاج منصهر وانفخها إناءً: سخّن، انفخ، لفّ الأنبوب عشان ما تتدلاش، ضيف ألوان أكاسيد المعادن، شكّل الرقبة، وبعدين لدّنها ببطء عشان ما تتصدعش. الحرارة وسمك الجدار والتوقيت بيحددوا جودة قطعتك. خلّص التحديات الستة واكسب شارة «نافخ الزجاج»."
      introEn="Gather molten glass and blow it into a vessel: reheat, blow, rotate so it does not sag, add metal-oxide colours, shape the neck, then anneal slowly so it does not crack. Temperature, wall thickness and timing decide quality. Finish all six challenges and earn the “Glassblower” badge."
      badgeAr="نافخ الزجاج" badgeEn="Glassblower"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="glassblowing"
      quizIntroAr="٨ أسئلة عن رمل السيليكا وأنبوب النفخ وألوان المعادن والتلدين — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on silica sand, the blowpipe, metal colours and annealing — every correct answer earns 2 real account points."
      footnoteAr="درجات الحرارة والألوان والتلدين حقيقية؛ زمن التبريد مضغوط للعب."
      footnoteEn="Temperatures, colours and annealing are real; cooling time is compressed for play.">
      <StationShell icon={<Flame className="h-5 w-5" />}
        title={L(lang, "فرن الزجاج وطاولة الشغل", "Furnace & Workbench")}>
        <svg viewBox="0 0 400 215" className="mt-3 block w-full rounded-2xl" role="img"
          aria-label={L(lang, "قطعة زجاج على أنبوب النفخ", "Glass piece on the blowpipe")}>
          <rect x="0" y="0" width="400" height="215" fill="#2b1d16" />
          <rect x="0" y="178" width="400" height="37" fill="#4a3423" />
          <circle cx="356" cy="66" r="34" fill="#ff8a2a" opacity="0.9" />
          <circle cx="356" cy="66" r="22" fill="#ffc53d" />
          <text x="356" y="118" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#ffd9a8">
            {L(lang, "الفرن", "Furnace")}
          </text>
          <line x1="8" y1="104" x2="196" y2="104" stroke="#9b8f7d" strokeWidth="7" strokeLinecap="round" />
          <g transform="translate(196 104)">
            <ellipse cx={p.radius * 0.82} cy={p.symmetry < 70 ? 7 : 0}
              rx={p.radius} ry={p.radius * (p.shaped ? 0.92 : 0.8)}
              fill={mainColor.hex} opacity={p.temp > 880 ? 0.92 : 0.75}
              stroke={glow} strokeWidth={p.temp > 880 ? 4 : 1.5} />
            <ellipse cx={p.radius * 0.55} cy={-p.radius * 0.32}
              rx={p.radius * 0.34} ry={p.radius * 0.18} fill="#ffffff" opacity="0.5" />
            {p.colorsUsed.length > 1 && (
              <path d={`M${p.radius * 0.1} ${-p.radius * 0.6} Q${p.radius * 0.9} ${-p.radius * 0.1} ${p.radius * 0.3} ${p.radius * 0.62}`}
                stroke={COLORS.find((c) => c.id === p.colorsUsed[0])?.hex ?? "#fff"}
                strokeWidth="6" fill="none" opacity="0.75" />
            )}
            {p.cracked && (
              <path d={`M${p.radius * 0.2} ${-p.radius * 0.7} L${p.radius * 0.7} ${-p.radius * 0.1} L${p.radius * 0.35} ${p.radius * 0.3} L${p.radius * 0.9} ${p.radius * 0.75}`}
                stroke="#2b1d16" strokeWidth="2.5" fill="none" />
            )}
          </g>
          <text x="200" y="28" textAnchor="middle" fontSize="13.5" fontWeight="900" fill="#ffd9a8">
            {p.finished
              ? L(lang, `القطعة خلصت — جودة ${fmtNum(lang, p.quality)}٪`, `Piece finished — quality ${p.quality}%`)
              : L(lang, `الحرارة ${fmtNum(lang, Math.round(p.temp))}° ${workable ? "· جاهزة للشغل" : p.temp < 880 ? "· باردة، سخّنها" : "· سخنة زيادة"}`,
                  `Temperature ${Math.round(p.temp)} °C ${workable ? "· workable" : p.temp < 880 ? "· too cold, reheat" : "· too hot"}`)}
          </text>
        </svg>

        <div className="mt-3 grid grid-cols-4 gap-2">
          <StatCard label={L(lang, "الحرارة °", "Temp °C")} value={fmtNum(lang, Math.round(p.temp))}
            color={workable ? "var(--good)" : "var(--bad)"} />
          <StatCard label={L(lang, "قطر القطعة", "Piece size")} value={fmtNum(lang, Math.round(p.radius * 2))} />
          <StatCard label={L(lang, "سمك الجدار مم", "Wall mm")} value={fmtNum(lang, thickness)} />
          <StatCard label={L(lang, "التناسق", "Symmetry")} value={`${fmtNum(lang, Math.round(p.symmetry))}٪`}
            color={p.symmetry < 65 ? "var(--bad)" : "var(--good)"} />
        </div>
        <div className="mt-3 grid gap-2.5">
          <Meter label={L(lang, "حرارة الشغل (٨٨٠–١١٨٠)", "Working heat (880–1180)")}
            pct={((p.temp - 420) / 800) * 100}
            color={workable ? "#e07b2a" : "#8a6d4a"} right={`${fmtNum(lang, Math.round(p.temp))}°`} />
          <Meter label={L(lang, "تناسق الشكل", "Shape symmetry")} pct={p.symmetry}
            color={p.symmetry < 65 ? "#d64545" : "var(--good)"} right={`${fmtNum(lang, Math.round(p.symmetry))}٪`} />
        </div>
        {p.log && (
          <p className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
            {p.log}
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-1.5" role="group"
          aria-label={L(lang, "ألوان الزجاج", "Glass colours")}>
          {COLORS.slice(1).map((c) => (
            <button key={c.id} type="button" onClick={() => addColor(c.id)} disabled={p.finished}
              aria-label={L(lang, `أضف لون ${c.ar}`, `Add ${c.en}`)}
              className="flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink disabled:opacity-40">
              <span className="h-4 w-4 rounded-full border border-line" style={{ background: c.hex }} />
              {L(lang, c.ar, c.en)}
            </button>
          ))}
        </div>

        {!p.finished && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => act("heat")}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl px-3 font-display font-bold text-white"
              style={{ background: "#c95a1a" }}>
              <Flame className="h-5 w-5" /> {L(lang, "سخّن في الفرن", "Reheat")}
            </button>
            <button type="button" onClick={() => act("blow")}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-accent px-3 font-display font-bold text-white">
              <Wind className="h-5 w-5" /> {L(lang, "انفخ", "Blow")}
            </button>
            <button type="button" onClick={() => act("rotate")}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-3 font-display font-bold text-ink">
              <RotateCw className="h-5 w-5 text-accent" /> {L(lang, "لفّ الأنبوب", "Rotate pipe")}
            </button>
            <button type="button" onClick={() => act("shape")}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-3 font-display font-bold text-ink">
              <Sparkles className="h-5 w-5 text-accent" /> {L(lang, "شكّل الرقبة", "Shape neck")}
            </button>
          </div>
        )}
        {!p.finished && (
          <button type="button" onClick={() => act("anneal")}
            className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 font-display font-bold text-white"
            style={{ background: "#7a4a9e" }}>
            <Palette className="h-5 w-5" />
            {L(lang, "لدّن ببطء واخلص القطعة (ما تدخلهاش سخنة زيادة)", "Anneal slowly & finish (not too hot)")}
          </button>
        )}
        <button type="button" onClick={() => setP(fresh())}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {L(lang, "قطعة جديدة", "New piece")}
        </button>
        {gallery.length > 0 && (
          <p className="mt-2.5 text-xs font-bold text-dim">
            {L(lang, `معرضك: ${gallery.map((q) => `${fmtNum(lang, q)}٪`).join(" · ")}`,
              `Your gallery: ${gallery.map((q) => `${q}%`).join(" · ")}`)}
          </p>
        )}
      </StationShell>
    </WowScreenShell>
  );
}
