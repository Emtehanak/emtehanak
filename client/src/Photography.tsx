// ورشة تصوير فوتوغرافي — photography workshop.
// (Wow queue #5 of 14, 2026-12-11.) A working camera simulator:
// three scenes (portrait, landscape, action) react instantly to
// aperture (background blur / depth of field), shutter speed
// (motion blur), ISO (noise), focal length (zoom), time of day
// (light colour and sun position), camera angle and the rule-of-
// thirds grid. Exposure is computed from the real exposure triangle
// and judged live; four photo missions check your settings, and
// captures save to a device gallery. Six learn cards, six
// challenges, 8-question final quiz (kind "photography"),
// badge «عين المصوّر».
import { useState } from "react";
import {
  Aperture, Camera, Focus, Image as ImageIcon, Sun, Trash2, ZoomIn,
} from "lucide-react";
import {
  ChipRow, L, SliderRow, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmt1, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

type Scene = "portrait" | "landscape" | "action";
type Angle = "low" | "eye" | "high";
const APERTURES = [1.8, 2.8, 4, 5.6, 8, 11, 16];
const SHUTTERS = ["1/1000", "1/500", "1/250", "1/125", "1/60", "1/30", "1/8", "1\""];
const ISOS = [100, 200, 400, 800, 1600, 3200, 6400];

interface Mission {
  id: string; ar: string; en: string;
  check: (s: Settings) => boolean;
}
interface Settings {
  scene: Scene; apertureIdx: number; shutterIdx: number; isoIdx: number;
  focal: number; hour: number; angle: Angle; exposure: number;
}
const MISSIONS: Mission[] = [
  { id: "golden", ar: "بورتريه الساعة الذهبية: بورتريه وقت الغروب (٥–٧ مساءً) بفتحة واسعة f/٢٫٨ أو أوسع وتعريض سليم",
    en: "Golden-hour portrait: portrait at sunset (5–7pm), aperture f/2.8 or wider, good exposure",
    check: (s) => s.scene === "portrait" && s.hour >= 17 && s.hour <= 19
      && (APERTURES[s.apertureIdx] ?? 16) <= 2.8 && Math.abs(s.exposure) <= 1 },
  { id: "freeze", ar: "تجميد الحركة: مشهد حركة بسرعة غالق ١/٥٠٠ أو أسرع وتعريض سليم",
    en: "Freeze the action: action scene at 1/500 or faster with good exposure",
    check: (s) => s.scene === "action" && s.shutterIdx <= 1 && Math.abs(s.exposure) <= 1 },
  { id: "deep", ar: "منظر حاد كله: طبيعة بفتحة ضيقة f/١١ أو أضيق وISO منخفض (٤٠٠ أو أقل)",
    en: "All-sharp landscape: landscape at f/11 or narrower and low ISO (400 or less)",
    check: (s) => s.scene === "landscape" && (APERTURES[s.apertureIdx] ?? 0) >= 11
      && (ISOS[s.isoIdx] ?? 9999) <= 400 && Math.abs(s.exposure) <= 1.2 },
  { id: "night", ar: "تصوير ليلي: أي مشهد بعد ٨ مساءً بتعريض سليم من غير ما ترفع ISO فوق ٣٢٠٠",
    en: "Night shot: any scene after 8pm with good exposure without ISO above 3200",
    check: (s) => s.hour >= 20 && Math.abs(s.exposure) <= 1
      && (ISOS[s.isoIdx] ?? 9999) <= 3200 },
];
interface Capture {
  scene: Scene; aperture: number; shutter: string; iso: number;
  focal: number; hour: number; score: number; missionId: string | null;
}
const GALLERY_KEY = "emtehanak-photography-gallery-v1";
function loadGallery(): Capture[] {
  try {
    const raw = localStorage.getItem(GALLERY_KEY);
    if (!raw) return [];
    const p = JSON.parse(raw) as Capture[];
    return Array.isArray(p) ? p : [];
  } catch { return []; }
}

const LEARN: LearnCard[] = [
  { ar: "مثلث التعريض", en: "The exposure triangle",
    bAr: "سطوع الصورة بيتحكم فيه ٣ حاجات: فتحة العدسة، وسرعة الغالق، وحساسية ISO. كل ما تزود واحدة تقدر تقلل التانية. فهم المثلث ده هو الفرق بين صورة صدفة وصورة مقصودة.",
    bEn: "Image brightness is controlled by three things: aperture, shutter speed and ISO sensitivity. Raise one and you can lower another. Understanding this triangle is the difference between an accidental photo and an intentional one." },
  { ar: "فتحة العدسة وعمق الميدان", en: "Aperture and depth of field",
    bAr: "فتحة واسعة (رقم f صغير زي ١٫٨) بتدخل نور كتير وبتعزل الشخص عن خلفية ضبابية جميلة. فتحة ضيقة (f/١١) بتخلي كل حاجة حادة من قدام لورا — مثالية للمناظر الطبيعية.",
    bEn: "A wide aperture (small f-number like 1.8) lets in lots of light and isolates your subject against a creamy blurred background. A narrow aperture (f/11) keeps everything sharp front to back — perfect for landscapes." },
  { ar: "سرعة الغالق والحركة", en: "Shutter speed and motion",
    bAr: "غالق سريع (١/١٠٠٠) بيجمّد الحركة في لحظة. غالق بطيء (١/٨ أو أطول) بيرسم الحركة خطوط ضبابية — جميل للشلالات وأنوار العربيات، ووحش لو إيدك بتتهز.",
    bEn: "A fast shutter (1/1000) freezes motion in an instant. A slow shutter (1/8 or longer) paints motion as blurry streaks — beautiful for waterfalls and car lights, terrible if your hand shakes." },
  { ar: "ISO والتشويش", en: "ISO and noise",
    bAr: "ISO عالي بيخلي الحساس أسرع في الضلمة، بس بيدفع التمن تشويش (حبيبات) وفقدان تفاصيل. القاعدة: أقل ISO يقدر يديك تعريض سليم هو الأفضل.",
    bEn: "High ISO makes the sensor faster in darkness, but you pay with noise (grain) and lost detail. The rule: the lowest ISO that still gives good exposure is best." },
  { ar: "قاعدة الأثلاث", en: "The rule of thirds",
    bAr: "قسّم الكادر ٣×٣ وحط موضوعك على خط أو نقطة تقاطع بدل النص بالظبط. الصورة بتبقى متوازنة وحيوية أكتر، وسيب مساحة قدام اتجاه نظر الشخص أو حركته.",
    bEn: "Divide the frame 3×3 and place your subject on a line or intersection instead of dead centre. The photo feels balanced and alive; leave space in front of where the person looks or moves." },
  { ar: "الساعة الذهبية والزوايا", en: "Golden hour and angles",
    bAr: "أول ساعة بعد الشروق وآخر ساعة قبل الغروب نورهم دافئ وناعم وظلالهم طويلة — أحلى وقت للبورتريه. وزاوية منخفضة بتخلي الموضوع عملاق، وزاوية عالية بتصغّره وبتوري السياق.",
    bEn: "The first hour after sunrise and last before sunset have warm, soft light and long shadows — the best portrait time. A low angle makes a subject monumental; a high angle shrinks it and shows context." },
];
const QUIZ: QuizQ[] = [
  { qAr: "مثلث التعريض بيتكون من إيه؟", qEn: "What is the exposure triangle made of?",
    optsAr: ["فتحة وغالق وISO", "عدسة وبطارية وكارت", "فلاش وزوم وترايبود", "ألوان وتباين وحدة"], optsEn: ["Aperture, shutter and ISO", "Lens, battery and card", "Flash, zoom and tripod", "Colour, contrast and sharpness"],
    answer: 0, whyAr: "التلاتة بيتحكموا مع بعض في سطوع الصورة.", whyEn: "The three together control image brightness." },
  { qAr: "عايز خلفية ضبابية ورا شخص. تختار فتحة…", qEn: "You want a blurred background behind a person. Choose aperture…",
    optsAr: ["f/١٦ ضيقة", "f/١٫٨ واسعة", "f/٨ متوسطة دايمًا", "الفتحة ملهاش علاقة"], optsEn: ["Narrow f/16", "Wide f/1.8", "Always f/8", "Aperture is unrelated"],
    answer: 1, whyAr: "الفتحة الواسعة عمق ميدانها ضحل فالخلفية بتضبب.", whyEn: "A wide aperture has shallow depth of field, blurring the background." },
  { qAr: "تجميد لاعب بيجري محتاج غالق…", qEn: "Freezing a running player needs a shutter of…",
    optsAr: ["ثانية كاملة", "١/٨", "١/١٠٠٠", "١/٣٠"], optsEn: ["A full second", "1/8", "1/1000", "1/30"],
    answer: 2, whyAr: "كل ما الغالق أسرع، الحركة بتتجمد أكتر.", whyEn: "The faster the shutter, the more motion freezes." },
  { qAr: "رفع ISO بيعمل إيه؟", qEn: "What does raising ISO do?",
    optsAr: ["بيزود الحساسية والتشويش", "بيجمّد الحركة", "بيضبب الخلفية", "بيغيّر الزاوية"], optsEn: ["Raises sensitivity and noise", "Freezes motion", "Blurs the background", "Changes the angle"],
    answer: 0, whyAr: "حساسية أعلى في الضلمة مقابل حبيبات تشويش.", whyEn: "More sensitivity in darkness, at the cost of grain." },
  { qAr: "قاعدة الأثلاث بتقول إيه؟", qEn: "What does the rule of thirds say?",
    optsAr: ["حط الموضوع في النص دايمًا", "حط الموضوع على خطوط تقسيم الكادر ٣×٣", "صوّر ٣ صور", "٣ أشخاص بس"], optsEn: ["Always centre the subject", "Place the subject on 3×3 grid lines", "Take 3 photos", "Only 3 people"],
    answer: 1, whyAr: "الموضوع على خط أو تقاطع بيدي توازن وحيوية.", whyEn: "Subject on a line or intersection gives balance and life." },
  { qAr: "الساعة الذهبية هي…", qEn: "Golden hour is…",
    optsAr: ["الضهر", "أول/آخر ساعة من ضوء الشمس", "نص الليل", "وقت المطر"], optsEn: ["Midday", "The first/last hour of sunlight", "Midnight", "Rain time"],
    answer: 1, whyAr: "نور دافئ ناعم وظلال طويلة — أحلى بورتريه.", whyEn: "Warm soft light and long shadows — the best portraits." },
  { qAr: "صورة ضلمة جدًا. أنهي تعديل يفتحها؟", qEn: "A photo is too dark. Which change brightens it?",
    optsAr: ["فتحة أضيق", "غالق أسرع", "ISO أعلى أو فتحة أوسع", "ISO أقل"], optsEn: ["Narrower aperture", "Faster shutter", "Higher ISO or wider aperture", "Lower ISO"],
    answer: 2, whyAr: "نور أكتر أو حساسية أعلى يعني صورة أفتح.", whyEn: "More light or more sensitivity means a brighter photo." },
  { qAr: "زاوية تصوير منخفضة بتخلي الموضوع يبان…", qEn: "A low camera angle makes the subject look…",
    optsAr: ["أصغر", "أضخم وأقوى", "مختفي", "أسرع"], optsEn: ["Smaller", "Bigger and more powerful", "Invisible", "Faster"],
    answer: 1, whyAr: "عشان كده الأبطال والمباني بيتصوروا من تحت.", whyEn: "That is why heroes and buildings are shot from below." },
];

export function PhotographyScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-photography-v1");
  const [scene, setScene] = useState<Scene>("portrait");
  const [apertureIdx, setApertureIdx] = useState(1);
  const [shutterIdx, setShutterIdx] = useState(3);
  const [isoIdx, setIsoIdx] = useState(1);
  const [focal, setFocal] = useState(50);
  const [hour, setHour] = useState(17);
  const [angle, setAngle] = useState<Angle>("eye");
  const [gridOn, setGridOn] = useState(true);
  const [gallery, setGallery] = useState<Capture[]>(() => loadGallery());
  const [lastShot, setLastShot] = useState<string>("");

  const aperture = APERTURES[apertureIdx] ?? 2.8;
  const shutter = SHUTTERS[shutterIdx] ?? "1/125";
  const iso = ISOS[isoIdx] ?? 200;
  // Scene light: brightest at midday, golden at 6/18, dark at night.
  const daylight = Math.max(0.06, Math.sin(((hour - 5.5) / 13.5) * Math.PI));
  const golden = Math.max(0, 1 - Math.min(Math.abs(hour - 6.5), Math.abs(hour - 18)) / 2.2);
  // Exposure in stops relative to a "correct" reference
  // (f/5.6, 1/125, ISO 200 at daylight 0.75).
  const exposure = Math.log2((5.6 / aperture) ** 2)
    + (3 - shutterIdx) + Math.log2(iso / 200)
    + Math.log2(Math.max(0.05, daylight) / 0.75);
  const brightness = Math.max(0.25, Math.min(2.1, Math.pow(2, exposure / 2.4)));
  const bgBlur = Math.max(0, (5.6 - aperture) * 1.9);
  const motionBlur = scene === "action" ? Math.max(0, (shutterIdx - 2) * 2.2) : Math.max(0, (shutterIdx - 5) * 1.2);
  const noise = Math.max(0, (isoIdx - 2) * 0.09);
  const zoom = 0.75 + (focal - 24) / 111 * 0.85;
  const sunX = 12 + ((hour - 5.5) / 13.5) * 76;
  const sunY = 62 - daylight * 48;
  const skyTop = hour >= 20 || hour <= 5 ? "#16233d"
    : golden > 0.45 ? "#f2a65a" : "#7ec8e3";
  const skyBottom = hour >= 20 || hour <= 5 ? "#2c3e5d"
    : golden > 0.45 ? "#f7d08a" : "#dff3fb";
  const exposureVerdict = Math.abs(exposure) <= 0.7
    ? L(lang, "تعريض سليم ✓", "Good exposure ✓")
    : exposure > 0.7
      ? L(lang, "الصورة محروقة (فاتحة زيادة)", "Overexposed (too bright)")
      : L(lang, "الصورة ضلمة (تعريض ناقص)", "Underexposed (too dark)");

  const settings: Settings = {
    scene, apertureIdx, shutterIdx, isoIdx, focal, hour, angle, exposure,
  };
  const missionsDone = MISSIONS.filter((m) =>
    gallery.some((c) => c.missionId === m.id));

  const capture = () => {
    const mission = MISSIONS.find((m) => m.check(settings)) ?? null;
    const score = Math.max(10, Math.round(100 - Math.abs(exposure) * 26
      - noise * 60 + (mission ? 15 : 0)));
    const shot: Capture = {
      scene, aperture, shutter, iso, focal, hour, score,
      missionId: mission?.id ?? null,
    };
    const next = [shot, ...gallery].slice(0, 24);
    setGallery(next);
    try { localStorage.setItem(GALLERY_KEY, JSON.stringify(next)); } catch { /* private mode */ }
    mark("captured");
    if (aperture <= 2.8 && Math.abs(exposure) <= 1) mark("shallow");
    const doneIds = new Set(next.map((c) => c.missionId).filter(Boolean));
    if (doneIds.size >= 2) mark("missions2");
    if (doneIds.size >= 4) mark("missions4");
    setLastShot(mission
      ? L(lang, `لقطة ${fmtNum(lang, score)}/١٠٠ — أنجزت مهمة: ${mission.ar.split(":")[0]}`,
          `Shot ${score}/100 — mission complete: ${mission.en.split(":")[0]}`)
      : L(lang, `لقطة ${fmtNum(lang, score)}/١٠٠ — ${exposureVerdict}`,
          `Shot ${score}/100 — ${exposureVerdict}`));
  };
  const deleteCapture = (i: number) => {
    const next = gallery.filter((_, j) => j !== i);
    setGallery(next);
    try { localStorage.setItem(GALLERY_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  };

  const challenges = [
    flagChallenge("captured", "التقط أول صورة بإعداداتك", "Capture your first photo with your settings"),
    flagChallenge("shallow", "صوّر بفتحة واسعة f/٢٫٨ أو أوسع وتعريض سليم", "Shoot at f/2.8 or wider with good exposure"),
    flagChallenge("missions2", "أنجز مهمتين من مهام التصوير الأربع", "Complete two of the four photo missions"),
    flagChallenge("missions4", "أنجز مهام التصوير الأربع كلها", "Complete all four photo missions"),
    learnChallenge, quizChallenge,
  ];

  const sceneSvg = (mini: boolean) => (
    <svg viewBox="0 0 400 260" className="block w-full" role="img"
      aria-label={L(lang, "مشهد التصوير", "Photography scene")}
      style={{ filter: `brightness(${brightness}) saturate(${1 + golden * 0.35})` }}>
      <defs>
        <linearGradient id={mini ? "sky-m" : "sky"} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={skyTop} />
          <stop offset="100%" stopColor={skyBottom} />
        </linearGradient>
        <filter id={mini ? "bgblur-m" : "bgblur"} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={bgBlur} />
        </filter>
        <filter id={mini ? "motion-m" : "motion"} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={`${motionBlur} 0`} />
        </filter>
      </defs>
      <rect x="0" y="0" width="400" height="260" fill={`url(#${mini ? "sky-m" : "sky"})`} />
      <g transform={`translate(200 150) scale(${zoom}) translate(-200 -150) translate(0 ${angle === "low" ? 14 : angle === "high" ? -14 : 0})`}>
        <circle cx={sunX * 4} cy={sunY * 2.6} r="17"
          fill={golden > 0.4 ? "#ff9d45" : "#ffd94d"} opacity={hour >= 20 ? 0.25 : 0.95} />
        <g filter={`url(#${mini ? "bgblur-m" : "bgblur"})`}>
          <polygon points="0,210 90,110 180,210" fill="#5b7fa6" />
          <polygon points="120,210 230,85 340,210" fill="#476b8f" />
          <polygon points="250,210 340,130 400,210" fill="#5b7fa6" />
          <rect x="30" y="165" width="26" height="48" fill="#8a5a2b" />
          <circle cx="43" cy="150" r="26" fill="#2e7d46" />
          <rect x="345" y="170" width="22" height="43" fill="#8a5a2b" />
          <circle cx="356" cy="156" r="22" fill="#35945a" />
        </g>
        <rect x="0" y="208" width="400" height="52" fill={hour >= 20 ? "#274435" : "#4c9a5f"} />
        {scene === "portrait" && (
          <g>
            <ellipse cx="200" cy="238" rx="52" ry="9" fill="#000" opacity="0.18" />
            <path d="M168 238 L178 168 Q200 156 222 168 L232 238 Z" fill="#0e6b5c" />
            <circle cx="200" cy="132" r="27" fill="#e8b08a" />
            <path d="M173 130 Q176 100 200 100 Q224 100 227 130 Q214 112 200 113 Q186 112 173 130Z" fill="#3a2a1c" />
            <circle cx="190" cy="133" r="3" fill="#17352d" />
            <circle cx="210" cy="133" r="3" fill="#17352d" />
            <path d="M190 146 Q200 153 210 146" stroke="#17352d" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          </g>
        )}
        {scene === "landscape" && (
          <g>
            <path d="M0 226 Q110 208 200 222 T400 218 L400 260 L0 260Z" fill="#3d8a50" />
            <path d="M185 260 Q205 232 235 224" stroke="#c9b18a" strokeWidth="13" fill="none" strokeLinecap="round" />
            <circle cx="90" cy="232" r="5" fill="#f2d16b" />
            <circle cx="300" cy="240" r="5" fill="#ef8fb5" />
            <circle cx="330" cy="230" r="4" fill="#f2d16b" />
          </g>
        )}
        {scene === "action" && (
          <g filter={`url(#${mini ? "motion-m" : "motion"})`}>
            <ellipse cx="205" cy="240" rx="58" ry="8" fill="#000" opacity="0.18" />
            <circle cx="218" cy="128" r="19" fill="#e8b08a" />
            <path d="M205 148 L185 192" stroke="#c93a3a" strokeWidth="17" strokeLinecap="round" />
            <path d="M192 178 L150 205" stroke="#2471a3" strokeWidth="13" strokeLinecap="round" />
            <path d="M190 190 L228 222" stroke="#2471a3" strokeWidth="13" strokeLinecap="round" />
            <path d="M202 156 L240 176" stroke="#e8b08a" strokeWidth="11" strokeLinecap="round" />
            <path d="M200 158 L162 140" stroke="#e8b08a" strokeWidth="11" strokeLinecap="round" />
            <circle cx="272" cy="228" r="14" fill="#ffffff" stroke="#17352d" strokeWidth="2.5" />
            <polygon points="272,220 279,226 276,234 268,234 265,226" fill="#17352d" />
          </g>
        )}
      </g>
      {noise > 0.02 && (
        <rect x="0" y="0" width="400" height="260" fill="#888" opacity={noise} />
      )}
      {gridOn && !mini && (
        <g stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1.4">
          <line x1="133" y1="0" x2="133" y2="260" />
          <line x1="266" y1="0" x2="266" y2="260" />
          <line x1="0" y1="86" x2="400" y2="86" />
          <line x1="0" y1="173" x2="400" y2="173" />
        </g>
      )}
    </svg>
  );

  return (
    <WowScreenShell {...props}
      titleAr="ورشة تصوير فوتوغرافي" titleEn="Photography Workshop"
      icon={<Camera className="h-5 w-5" />}
      introAr="كاميرا حقيقية الإعدادات: فتحة عدسة بتضبب الخلفية، وغالق بيجمّد الحركة أو يرسمها، وISO بيشوّش في الضلمة، وبعد بؤري بيقرّب، ووقت يوم بيغيّر لون النور — وكل ده بيتحسب بمثلث التعريض الحقيقي وبيبان فورًا على المشهد. أنجز ٤ مهام تصوير واحفظ لقطاتك. خلّص التحديات الستة واكسب شارة «عين المصوّر»."
      introEn="A camera with real settings: aperture blurs the background, shutter freezes or streaks motion, ISO adds noise in the dark, focal length zooms, and time of day changes the light's colour — all computed by the real exposure triangle and shown instantly on the scene. Complete 4 photo missions and save your shots. Finish all six challenges and earn the “Photographer's Eye” badge."
      badgeAr="عين المصوّر" badgeEn="Photographer's Eye"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="photography"
      quizIntroAr="٨ أسئلة عن مثلث التعريض وعمق الميدان والغالق وقاعدة الأثلاث — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on the exposure triangle, depth of field, shutter and the rule of thirds — every correct answer earns 2 real account points."
      footnoteAr="المشاهد مرسومة تعليميًا والمحاكاة بتقرب سلوك الكاميرا الحقيقية: الأرقام والعلاقات (فتحة/غالق/ISO) هي نفسها اللي هتلاقيها في أي كاميرا أو موبايل بوضع احترافي."
      footnoteEn="Scenes are drawn for teaching and the simulation approximates a real camera: the numbers and relationships (aperture/shutter/ISO) are the same ones on any camera or phone pro mode.">
      <StationShell icon={<Focus className="h-5 w-5" />}
        title={L(lang, "عدسة الكاميرا", "The Camera Lens")}>
        <div className="mt-3">
          <ChipRow lang={lang} value={scene} set={setScene}
            ariaLabel={L(lang, "المشهد", "Scene")}
            options={[
              { id: "portrait", ar: "بورتريه", en: "Portrait" },
              { id: "landscape", ar: "منظر طبيعي", en: "Landscape" },
              { id: "action", ar: "حركة ورياضة", en: "Action & sport" },
            ]} />
        </div>
        <div className="mt-3 overflow-hidden rounded-2xl border border-line">
          {sceneSvg(false)}
        </div>
        <div className="mt-2.5 flex items-center gap-2" role="status">
          <span className="flex-1 rounded-full px-3 py-1.5 text-center text-xs font-black"
            style={{
              background: Math.abs(exposure) <= 0.7 ? "var(--good-soft)" : "var(--bad-soft)",
              color: Math.abs(exposure) <= 0.7 ? "var(--good)" : "var(--bad)",
            }}>
            {exposureVerdict} ({exposure >= 0 ? "+" : ""}{fmt1(lang, exposure)} EV)
          </span>
          <button type="button" aria-pressed={gridOn} onClick={() => setGridOn((g) => !g)}
            className="min-h-9 shrink-0 rounded-full border border-line bg-surface px-3 text-xs font-bold text-ink">
            {L(lang, gridOn ? "شبكة الأثلاث: شغالة" : "شبكة الأثلاث: مطفية",
              gridOn ? "Thirds grid: on" : "Thirds grid: off")}
          </button>
        </div>
        <button type="button" onClick={capture}
          className="mt-3 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-black text-white">
          <Camera className="h-6 w-6" /> {L(lang, "التقط الصورة", "Capture the photo")}
        </button>
        {lastShot && (
          <p className="pop-in mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-center text-sm font-bold text-accent" role="status">
            {lastShot}
          </p>
        )}
      </StationShell>

      <StationShell icon={<Aperture className="h-5 w-5" />}
        title={L(lang, "إعدادات الكاميرا", "Camera Settings")}>
        <div className="mt-3 grid gap-4">
          <SliderRow label={L(lang, "فتحة العدسة", "Aperture")}
            value={`f/${fmt1(lang, aperture)}`} min={0} max={APERTURES.length - 1} step={1}
            val={apertureIdx} set={setApertureIdx} ariaLabel={L(lang, "فتحة العدسة", "Aperture")} />
          <SliderRow label={L(lang, "سرعة الغالق", "Shutter speed")}
            value={shutter} min={0} max={SHUTTERS.length - 1} step={1}
            val={shutterIdx} set={setShutterIdx} ariaLabel={L(lang, "سرعة الغالق", "Shutter speed")} />
          <SliderRow label="ISO" value={fmtNum(lang, iso)}
            min={0} max={ISOS.length - 1} step={1}
            val={isoIdx} set={setIsoIdx} ariaLabel="ISO" />
          <SliderRow label={L(lang, "البعد البؤري (الزوم)", "Focal length (zoom)")}
            value={`${fmtNum(lang, focal)}mm`} min={24} max={135} step={1}
            val={focal} set={setFocal} ariaLabel={L(lang, "البعد البؤري", "Focal length")} />
          <SliderRow label={L(lang, "وقت اليوم", "Time of day")}
            value={`${fmtNum(lang, hour)}:٠٠`.replace("٠٠", lang === "ar" ? "٠٠" : "00")}
            min={5} max={22} step={1} val={hour} set={setHour}
            ariaLabel={L(lang, "وقت اليوم", "Time of day")} />
        </div>
        <p className="mt-3.5 text-xs font-bold text-dim">{L(lang, "زاوية الكاميرا", "Camera angle")}</p>
        <div className="mt-1.5">
          <ChipRow lang={lang} value={angle} set={setAngle}
            ariaLabel={L(lang, "زاوية الكاميرا", "Camera angle")}
            options={[
              { id: "low", ar: "منخفضة (بطولية)", en: "Low (heroic)" },
              { id: "eye", ar: "مستوى العين", en: "Eye level" },
              { id: "high", ar: "عالية", en: "High" },
            ]} />
        </div>
        <div className="mt-3.5 grid grid-cols-3 gap-2">
          <StatCard label={L(lang, "ضبابية الخلفية", "Background blur")}
            value={bgBlur > 4 ? L(lang, "قوية", "Strong") : bgBlur > 1 ? L(lang, "متوسطة", "Medium") : L(lang, "مفيش", "None")} />
          <StatCard label={L(lang, "ضبابية الحركة", "Motion blur")}
            value={motionBlur > 4 ? L(lang, "قوية", "Strong") : motionBlur > 0.5 ? L(lang, "خفيفة", "Light") : L(lang, "مجمدة", "Frozen")} />
          <StatCard label={L(lang, "التشويش", "Noise")}
            value={noise > 0.25 ? L(lang, "عالي", "High") : noise > 0.05 ? L(lang, "متوسط", "Medium") : L(lang, "نضيف", "Clean")} />
        </div>
      </StationShell>

      <StationShell icon={<Sun className="h-5 w-5" />}
        title={L(lang, "مهام التصوير", "Photo Missions")}>
        <ul className="mt-3 grid gap-2">
          {MISSIONS.map((m) => {
            const done = missionsDone.some((d) => d.id === m.id);
            const ready = m.check(settings);
            return (
              <li key={m.id} className="flex items-center gap-2.5 rounded-2xl border border-line px-3.5 py-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black"
                  style={{
                    background: done ? "var(--good-soft)" : ready ? "var(--gold-soft)" : "var(--surface-2)",
                    color: done ? "var(--good)" : ready ? "var(--gold)" : "var(--dim)",
                  }}>
                  {done ? "✓" : ready ? "!" : "•"}
                </span>
                <span className="flex-1 text-sm font-bold text-ink">{L(lang, m.ar, m.en)}</span>
                {ready && !done && (
                  <span className="shrink-0 text-xs font-black" style={{ color: "var(--gold)" }}>
                    {L(lang, "جاهزة — التقط!", "Ready — capture!")}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </StationShell>

      <StationShell icon={<ImageIcon className="h-5 w-5" />}
        title={L(lang, "معرض لقطاتك", "Your Gallery")}>
        {gallery.length === 0 ? (
          <p className="mt-2.5 flex items-center gap-1.5 text-sm text-dim">
            <ZoomIn className="h-4 w-4 text-accent" />
            {L(lang, "لسه مفيش لقطات — ظبط إعداداتك والتقط أول صورة.",
              "No shots yet — set your settings and capture your first photo.")}
          </p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {gallery.map((c, i) => (
              <li key={i} className="flex items-center gap-2.5 rounded-2xl border border-line bg-bg px-3.5 py-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accentsoft font-display text-sm font-black text-accent">
                  {fmtNum(lang, c.score)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-sm font-bold text-ink">
                    {c.scene === "portrait" ? L(lang, "بورتريه", "Portrait")
                      : c.scene === "landscape" ? L(lang, "منظر طبيعي", "Landscape")
                      : L(lang, "حركة", "Action")}
                    {c.missionId ? L(lang, " · مهمة منجزة ✓", " · mission ✓") : ""}
                  </span>
                  <span className="block text-xs text-dim" dir="ltr">
                    f/{c.aperture} · {c.shutter} · ISO {c.iso} · {c.focal}mm · {c.hour}:00
                  </span>
                </span>
                <button type="button" onClick={() => deleteCapture(i)}
                  aria-label={L(lang, "امسح اللقطة", "Delete shot")}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-bad">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </StationShell>
    </WowScreenShell>
  );
}
