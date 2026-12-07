// رحلة قطار مصر التاريخي — the historic Egypt train journey.
// (Feature #9 of the newly chosen features, 2026-12-07.)
//
// A train ride down the real Cairo–Aswan line: ten stations at
// their real rail distances from Cairo (Beni Suef 124 km, Minya
// 248, Asyut 375, Sohag 467, Qena 604, Luxor 671, Edfu 764,
// Kom Ombo 812, Aswan 879), each with its story and one true
// fact. The train travels station by station on a drawn route
// map beside the Nile; arriving logs the station in the
// traveller's log. A distance & time station computes any
// station-to-station trip on the law time = distance / speed,
// with an arrival clock from a chosen departure hour. Six learn
// cards (Egypt's railways since 1854, how a train moves,
// signals & safety, the distance–speed–time law, the Nile
// valley route, the new high-speed rail), six challenges and an
// 8-question generated final quiz whose numbers are computed
// from the same distances.
//
// The quiz pays real account points server-side through
// recordChallengeResult (kind "egypttrain", 2 points per correct
// answer, the platform's usual rule). Progress — visited
// stations, longest computed trip, a fast long trip, read cards,
// quiz best — persists on the device; finishing all six
// challenges earns the «رحّالة الصعيد» (Upper Egypt Traveller)
// badge.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, BookOpen, Check, ChevronLeft, ChevronRight, Clock, Flag,
  Gauge, GraduationCap, Landmark, Lightbulb, MapPin, Moon, Play,
  RotateCcw, Route, Sun, TrainFront, Trophy, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const arDigits = (s: string) => s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = n.toLocaleString("en-US");
  return lang === "ar" ? arDigits(s).replace(/,/g, "٬") : s;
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
// The line — ten stations at their real rail distances from Cairo.
// ------------------------------------------------------------------
interface Station {
  id: string;
  nameAr: string; nameEn: string;
  km: number; // rail kilometres from Cairo
  storyAr: string; storyEn: string;
  factAr: string; factEn: string;
}

const STATIONS: Station[] = [
  {
    id: "cairo", nameAr: "القاهرة", nameEn: "Cairo", km: 0,
    storyAr: "نبدأ من محطة مصر في رمسيس، قلب سكك حديد مصر. أول خط قطار في مصر والشرق الأوسط كله اتفتح سنة ١٨٥٤ بين الإسكندرية وكفر الزيات، ووصل القاهرة سنة ١٨٥٦ — مصر كانت تاني دولة في العالم بعد بريطانيا تبني سكة حديد!",
    storyEn: "We start at Ramses Station, the heart of Egypt's railways. The first railway in Egypt and the whole Middle East opened in 1854 between Alexandria and Kafr el-Zayyat and reached Cairo in 1856 — Egypt was the second country in the world, after Britain, to build a railway!",
    factAr: "محطة رمسيس الحالية اتبنت سنة ١٨٩٢، وبرجها وساعتها من علامات القاهرة.",
    factEn: "Today's Ramses Station was built in 1892; its tower and clock are Cairo landmarks.",
  },
  {
    id: "benisuef", nameAr: "بني سويف", nameEn: "Beni Suef", km: 124,
    storyAr: "أول محطة كبيرة في الصعيد، وحواليها آثار مصر القديمة: هرم ميدوم المدرّج اللي بناه الملك سنفرو، وهرم هوارة. المدينة كانت ميناءً نهريًا مهمًا على النيل من آلاف السنين.",
    storyEn: "The first big Upper Egypt stop, ringed by ancient monuments: the stepped Meidum pyramid built by King Sneferu, and the Hawara pyramid. The city has been an important Nile port for thousands of years.",
    factAr: "هرم ميدوم هو الحلقة الوسطى في تطور الهرم: من مدرّج لأملس كامل.",
    factEn: "The Meidum pyramid is the missing link in pyramid evolution: from stepped to smooth-sided.",
  },
  {
    id: "minya", nameAr: "المنيا", nameEn: "Minya", km: 248,
    storyAr: "عروس الصعيد. قريب منها مقابر بني حسن المنحوتة في الجبل من عصر الدولة الوسطى، وتل العمارنة عاصمة الملك أخناتون اللي دعا لتوحيد الإله آتون من أكتر من ٣٣٠٠ سنة.",
    storyEn: "The Bride of Upper Egypt. Nearby are the rock-cut Beni Hasan tombs of the Middle Kingdom, and Tell el-Amarna, capital of King Akhenaten, who called for worship of the one god Aten over 3,300 years ago.",
    factAr: "رسومات مقابر بني حسن فيها أقدم رسوم للمصارعة في التاريخ — مئات الحركات مرسومة على الحيطان.",
    factEn: "The Beni Hasan tomb paintings hold the oldest wrestling scenes in history — hundreds of moves on the walls.",
  },
  {
    id: "asyut", nameAr: "أسيوط", nameEn: "Asyut", km: 375,
    storyAr: "أكبر مدن الصعيد وعاصمته التجارية من زمان: كانت نهاية طريق درب الأربعين، طريق القوافل اللي كان بيجيب البضائع من السودان. اسمها القديم «ساوتي» وكانت مدينة الإله أنوبيس.",
    storyEn: "Upper Egypt's largest city and its old trading capital: it was the end of the Darb el-Arba'in caravan road that brought goods from Sudan. Its ancient name was Sauti, city of the god Anubis.",
    factAr: "قناطر أسيوط على النيل من أكبر القناطر في مصر وبتروي آلاف الأفدنة.",
    factEn: "The Asyut barrages on the Nile are among Egypt's largest, watering thousands of acres.",
  },
  {
    id: "sohag", nameAr: "سوهاج", nameEn: "Sohag", km: 467,
    storyAr: "بوابة أبيدوس، المدينة المقدسة عند الفراعنة ومقبرة ملوك الأسرة الأولى. هناك معبد الملك سيتي الأول المشهور بقائمة ملوك أبيدوس اللي سجلت أسماء ملوك مصر بالترتيب.",
    storyEn: "Gateway to Abydos, the pharaohs' holy city and burial place of the First Dynasty kings. There stands Seti I's temple, famous for the Abydos King List recording Egypt's kings in order.",
    factAr: "قائمة ملوك أبيدوس فيها أسماء ٧٦ ملكًا من مينا لحد سيتي الأول.",
    factEn: "The Abydos King List names 76 kings, from Menes to Seti I.",
  },
  {
    id: "qena", nameAr: "قنا", nameEn: "Qena", km: 604,
    storyAr: "هنا النيل بيعمل لفته المشهورة «ثنية قنا». وقريب منها معبد دندرة، معبد الإلهة حتحور، وفي سقفه خريطة فلكية شهيرة للنجوم والأبراج من العصر البطلمي.",
    storyEn: "Here the Nile makes its famous Qena Bend. Nearby is Dendera Temple, temple of the goddess Hathor, whose ceiling carries a famous astronomical map of stars and constellations from the Ptolemaic age.",
    factAr: "سقف معبد دندرة فيه تقويم فلكي كامل مرسوم من أكتر من ٢٠٠٠ سنة.",
    factEn: "Dendera's ceiling holds a complete astronomical calendar drawn over 2,000 years ago.",
  },
  {
    id: "luxor", nameAr: "الأقصر", nameEn: "Luxor", km: 671,
    storyAr: "طيبة القديمة، عاصمة مصر في عصر الإمبراطورية، ومدينة المائة باب. على البر الشرقي معبدا الكرنك والأقصر وطريق الكباش، وعلى البر الغربي وادي الملوك ومقبرة توت عنخ آمون.",
    storyEn: "Ancient Thebes, Egypt's imperial capital, the city of a hundred gates. On the east bank stand Karnak and Luxor temples and the Avenue of Sphinxes; on the west bank, the Valley of the Kings and Tutankhamun's tomb.",
    factAr: "معبد الكرنك هو أكبر دار عبادة اتبنت في العالم القديم — بهو أعمدته فيه ١٣٤ عمودًا عملاقًا.",
    factEn: "Karnak is the largest religious complex of the ancient world — its hypostyle hall holds 134 giant columns.",
  },
  {
    id: "edfu", nameAr: "إدفو", nameEn: "Edfu", km: 764,
    storyAr: "مدينة الإله حورس الصقر. معبد إدفو هو أكمل معبد مصري قديم محفوظ في العالم، اتبنى في العصر البطلمي وفضل مدفون تحت الرمال قرون لحد ما اكتشفوه في القرن التاسع عشر.",
    storyEn: "City of the falcon god Horus. Edfu Temple is the best-preserved ancient Egyptian temple in the world, built in the Ptolemaic age and buried under sand for centuries until its rediscovery in the 1800s.",
    factAr: "على جدران معبد إدفو نصوص بتحكي قصة صراع حورس وست كاملة.",
    factEn: "Edfu's walls tell the complete story of the struggle between Horus and Set.",
  },
  {
    id: "komombo", nameAr: "كوم أمبو", nameEn: "Kom Ombo", km: 812,
    storyAr: "معبد مزدوج فريد: نصفه للإله سوبك التمساح ونصفه للإله حورس الأكبر، وكل نصف ليه بوابته وقاعاته. جنبه مقياس نيل قديم ومتحف للتماسيح المحنطة.",
    storyEn: "A unique double temple: half for Sobek the crocodile god, half for Horus the Elder, each with its own gate and halls. Beside it stand an ancient Nilometer and a museum of mummified crocodiles.",
    factAr: "مقياس النيل في كوم أمبو كان بيقيس ارتفاع الفيضان عشان يحددوا الضرائب على المحاصيل.",
    factEn: "Kom Ombo's Nilometer measured the flood height to set taxes on the harvest.",
  },
  {
    id: "aswan", nameAr: "أسوان", nameEn: "Aswan", km: 879,
    storyAr: "نهاية الخط وبوابة النوبة. هنا الشلال الأول، ومحاجر الجرانيت الوردي اللي اتنحتت منها مسلات مصر، ومعبد فيلة على جزيرته، والسد العالي وبحيرة ناصر وراه — أكبر بحيرة صناعية في العالم.",
    storyEn: "End of the line and gateway to Nubia. Here are the First Cataract, the pink granite quarries where Egypt's obelisks were cut, Philae Temple on its island, and the High Dam with Lake Nasser behind it — one of the world's largest artificial lakes.",
    factAr: "المسلة الناقصة في محاجر أسوان طولها ٤٢ مترًا ولو اكتملت كانت هتبقى أكبر مسلة في التاريخ.",
    factEn: "The Unfinished Obelisk in Aswan's quarries is 42 m long; completed, it would have been the largest obelisk ever.",
  },
];

const TOTAL_KM = 879;
const stationById = (id: string): Station => STATIONS.find((s) => s.id === id) ?? (STATIONS[0] as Station);

/** Trip time in minutes on the law time = distance / speed. */
const tripMinutes = (km: number, kmh: number) => (km / kmh) * 60;

function fmtDuration(lang: Lang, minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (lang === "ar") {
    if (h === 0) return `${fmtNum(lang, m)} دقيقة`;
    return `${fmtNum(lang, h)} ساعة و${fmtNum(lang, m)} دقيقة`;
  }
  if (h === 0) return `${m} min`;
  return `${h} h ${m} min`;
}

function fmtClock(lang: Lang, totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  const suffix = lang === "ar" ? (h24 < 12 ? "صباحًا" : "مساءً") : h24 < 12 ? "AM" : "PM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const s = `${h12}:${String(m).padStart(2, "0")}`;
  return `${fmtStr(lang, s)} ${suffix}`;
}

// ------------------------------------------------------------------
// Persistent device store.
// ------------------------------------------------------------------
interface TrainStore {
  visited: string[];
  maxTripKm: number;
  fastTrip: boolean;
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-egypttrain-v1";
const EMPTY_STORE: TrainStore = {
  visited: [], maxTripKm: 0, fastTrip: false, cardsRead: [], quizBest: 0,
};

function loadStore(): TrainStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const parsed = JSON.parse(raw) as Partial<TrainStore>;
    return {
      visited: Array.isArray(parsed.visited)
        ? parsed.visited.filter((x): x is string => typeof x === "string") : [],
      maxTripKm: typeof parsed.maxTripKm === "number" ? parsed.maxTripKm : 0,
      fastTrip: parsed.fastTrip === true,
      cardsRead: Array.isArray(parsed.cardsRead)
        ? parsed.cardsRead.filter((x): x is number => typeof x === "number") : [],
      quizBest: typeof parsed.quizBest === "number" ? parsed.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: TrainStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Challenges — derived from the store, never checked off by hand.
// ------------------------------------------------------------------
interface ChallengeDef { id: string; ar: string; en: string; done: (s: TrainStore) => boolean; progress: (s: TrainStore) => string }

const CHALLENGES: ChallengeDef[] = [
  {
    id: "visit5", ar: "زور ٥ محطات بالقطار على الخط", en: "Visit 5 stations by train along the line",
    done: (s) => s.visited.length >= 5, progress: (s) => `${Math.min(s.visited.length, 5)}/5`,
  },
  {
    id: "aswan", ar: "كمّل الرحلة كلها لحد أسوان (٨٧٩ كم)", en: "Complete the whole journey to Aswan (879 km)",
    done: (s) => s.visited.includes("aswan"), progress: (s) => `${s.visited.includes("aswan") ? 1 : 0}/1`,
  },
  {
    id: "trip600", ar: "احسب رحلة أطول من ٦٠٠ كم في محطة المسافة والوقت", en: "Compute a trip longer than 600 km in the distance & time station",
    done: (s) => s.maxTripKm > 600, progress: (s) => `${Math.min(Math.round(s.maxTripKm), 600)}/600`,
  },
  {
    id: "fast", ar: "اعمل رحلة ٣٠٠ كم أو أكثر بسرعة ١٢٠ كم/ساعة أو أسرع", en: "Make a trip of 300 km or more at 120 km/h or faster",
    done: (s) => s.fastTrip, progress: (s) => `${s.fastTrip ? 1 : 0}/1`,
  },
  {
    id: "learn", ar: "اقرأ بطاقات التعلّم الست كلها", en: "Read all six learn cards",
    done: (s) => s.cardsRead.length >= 6, progress: (s) => `${Math.min(s.cardsRead.length, 6)}/6`,
  },
  {
    id: "quiz", ar: "هات ٦ من ٨ أو أكثر في الاختبار الختامي", en: "Score 6 of 8 or more in the final quiz",
    done: (s) => s.quizBest >= 6, progress: (s) => `${Math.min(s.quizBest, 8)}/8`,
  },
];

// ------------------------------------------------------------------
// Station 1 — the journey: drawn route map, the train travels
// station by station, arrival logs the station.
// ------------------------------------------------------------------
function JourneyMap({ lang, visited, onArrive }: {
  lang: Lang;
  visited: string[];
  onArrive: (stationId: string) => void;
}) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [trainKm, setTrainKm] = useState(0);
  const [traveling, setTraveling] = useState(false);
  const targetRef = useRef(0);

  const current = STATIONS[currentIdx] as Station;
  const selected = STATIONS[selectedIdx] as Station;

  const travelTo = (idx: number) => {
    if (traveling || idx === currentIdx || idx < 0 || idx >= STATIONS.length) return;
    targetRef.current = idx;
    onArrive(current.id); // the station you depart from counts as visited
    setSelectedIdx(idx);
    setTraveling(true);
  };

  useEffect(() => {
    if (!traveling) return;
    const target = STATIONS[targetRef.current] as Station;
    const timer = setInterval(() => {
      setTrainKm((prev) => {
        const step = Math.max(2.2, Math.abs(target.km - prev) / 26);
        const next = target.km > prev ? Math.min(target.km, prev + step) : Math.max(target.km, prev - step);
        if (next === target.km) {
          clearInterval(timer);
          setTraveling(false);
          setCurrentIdx(targetRef.current);
          onArrive(target.id);
        }
        return next;
      });
    }, 40);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [traveling]);

  // Map geometry: vertical route, y by real kilometre proportion.
  const W = 360;
  const H = 540;
  const top = 34;
  const bottom = H - 34;
  const yOf = (km: number) => top + (km / TOTAL_KM) * (bottom - top);
  const routeX = 150;
  const trainY = yOf(trainKm);

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <TrainFront className="h-5 w-5 text-accent" />
        {L(lang, "الرحلة: القاهرة ← أسوان", "The journey: Cairo to Aswan")}
        <span className="ms-auto text-sm font-bold text-dim">
          {fmtNum(lang, visited.length)}/{fmtNum(lang, STATIONS.length)} {L(lang, "محطة", "stations")}
        </span>
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "القطار ماشي على خط الصعيد الحقيقي بمحاذاة النيل. سافر محطة محطة، وكل محطة توصلها بتتسجل في سجل رحلتك — اضغط أي محطة على الخريطة عشان تقرأ حكايتها.",
          "The train runs the real Upper Egypt line beside the Nile. Travel station by station; every station you reach is logged — tap any station on the map to read its story.")}
      </p>

      <div dir="ltr" className="mt-3 overflow-hidden rounded-2xl border border-line" style={{ background: "var(--bg)" }}>
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img"
          aria-label={L(lang, "خريطة خط قطار القاهرة أسوان", "Map of the Cairo–Aswan train line")}>
          {/* the Nile, flowing beside the line */}
          <path d={`M 268 ${top - 18} C 300 110, 238 190, 282 268 C 322 338, 246 420, 286 ${bottom + 18}`}
            fill="none" stroke="#3d8bc2" strokeWidth="13" strokeLinecap="round" opacity="0.55" />
          <text x="318" y="150" fontSize="12" fontWeight="700" fill="#3d8bc2" textAnchor="middle">
            {L(lang, "النيل", "Nile")}
          </text>
          {/* the track */}
          <line x1={routeX} y1={top} x2={routeX} y2={bottom} stroke="var(--dim)" strokeWidth="3" />
          <line x1={routeX} y1={top} x2={routeX} y2={trainY} stroke="var(--accent)" strokeWidth="4" />
          {STATIONS.map((s, i) => {
            const y = yOf(s.km);
            const isVisited = visited.includes(s.id);
            const isCurrent = i === currentIdx && !traveling;
            const isSelected = i === selectedIdx;
            return (
              <g key={s.id}>
                <line x1={routeX - 9} y1={y} x2={routeX + 9} y2={y} stroke="var(--dim)" strokeWidth="2" />
                <circle cx={routeX} cy={y} r={isCurrent ? 10 : 7.5}
                  fill={isVisited ? "var(--accent)" : "var(--surface)"}
                  stroke={isSelected ? "var(--gold)" : "var(--accent)"} strokeWidth={isSelected ? 3.5 : 2.5} />
                {isVisited && (
                  <path d={`M ${routeX - 3.4} ${y} l 2.4 2.6 l 4.2 -5`} fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
                )}
                <text x={routeX - 18} y={y + 4} fontSize="13.5" fontWeight="800" textAnchor="end"
                  fill="var(--text)">{L(lang, s.nameAr, s.nameEn)}</text>
                <text x={routeX + 18} y={y + 4} fontSize="11.5" fontWeight="700" textAnchor="start"
                  fill="var(--dim)">{fmtNum(lang, s.km)} {L(lang, "كم", "km")}</text>
                <circle cx={routeX} cy={y} r="20" fill="transparent" style={{ cursor: "pointer" }}
                  onClick={() => setSelectedIdx(i)}>
                  <title>{L(lang, s.nameAr, s.nameEn)}</title>
                </circle>
              </g>
            );
          })}
          {/* the train */}
          <g transform={`translate(${routeX} ${trainY})`}>
            <rect x="-13" y="-17" width="26" height="34" rx="7" fill="var(--gold)" stroke="#fff" strokeWidth="2" />
            <rect x="-8.5" y="-12" width="17" height="9" rx="2.5" fill="#17352d" opacity="0.85" />
            <circle cx="-6" cy="10" r="2.6" fill="#fff" />
            <circle cx="6" cy="10" r="2.6" fill="#fff" />
          </g>
        </svg>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button type="button" disabled={traveling || currentIdx === 0}
          onClick={() => travelTo(currentIdx - 1)}
          className="flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl border-2 border-line bg-bg px-3 font-display text-sm font-bold text-ink disabled:opacity-40">
          <ChevronRight className="h-4 w-4 rtl:rotate-180" />
          {L(lang, "المحطة اللي فاتت", "Previous station")}
        </button>
        <div className="shrink-0 text-center">
          <p className="font-display text-sm font-black text-ink">
            {traveling
              ? L(lang, "القطار ماشي…", "Train moving…")
              : L(lang, `إنت في ${current.nameAr}`, `You are in ${current.nameEn}`)}
          </p>
          <p className="text-xs font-bold text-dim">{fmtNum(lang, Math.round(trainKm))} {L(lang, "كم من القاهرة", "km from Cairo")}</p>
        </div>
        <button type="button" disabled={traveling || currentIdx >= STATIONS.length - 1}
          onClick={() => travelTo(currentIdx + 1)}
          className="flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-accent px-3 font-display text-sm font-bold text-white disabled:opacity-40">
          {L(lang, "المحطة الجاية", "Next station")}
          <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
        </button>
      </div>

      <div key={selected.id} className="pop-in mt-3 rounded-2xl border border-line p-3.5" style={{ background: "var(--bg)" }}>
        <p className="flex flex-wrap items-center gap-2 font-display text-base font-black text-ink">
          <MapPin className="h-4.5 w-4.5 shrink-0 text-accent" />
          {L(lang, selected.nameAr, selected.nameEn)}
          <span className="text-sm font-bold text-dim">
            {fmtNum(lang, selected.km)} {L(lang, "كم من القاهرة", "km from Cairo")}
          </span>
          {visited.includes(selected.id) && (
            <span className="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-black"
              style={{ background: "var(--good-soft)", color: "var(--good)" }}>
              <Check className="h-3.5 w-3.5" /> {L(lang, "زرتها", "Visited")}
            </span>
          )}
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-dim">{L(lang, selected.storyAr, selected.storyEn)}</p>
        <p className="mt-2 flex items-start gap-1.5 text-sm font-bold text-ink">
          <Landmark className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--gold)" }} />
          {L(lang, selected.factAr, selected.factEn)}
        </p>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 2 — distance & time: any two stations, a speed, a
// departure hour; distance, duration and arrival computed.
// ------------------------------------------------------------------
function TripCalculator({ lang, onTrip }: {
  lang: Lang;
  onTrip: (km: number, kmh: number) => void;
}) {
  const [fromId, setFromId] = useState("cairo");
  const [toId, setToId] = useState("luxor");
  const [speed, setSpeed] = useState(90);
  const [departHour, setDepartHour] = useState(8);
  const interactedRef = useRef(false);

  const from = stationById(fromId);
  const to = stationById(toId);
  const km = Math.abs(to.km - from.km);
  const minutes = tripMinutes(km, speed);
  const arrival = departHour * 60 + minutes;

  useEffect(() => {
    if (interactedRef.current) onTrip(km, speed);
  }, [km, speed, onTrip]);

  const touch = () => { interactedRef.current = true; };

  const stationSelect = (
    label: string, value: string, onChange: (id: string) => void,
  ) => (
    <label className="flex flex-1 flex-col gap-1">
      <span className="text-xs font-black text-dim">{label}</span>
      <select value={value} aria-label={label}
        onChange={(e) => { touch(); onChange(e.target.value); }}
        className="min-h-12 w-full rounded-2xl border-2 border-line bg-bg px-3 font-display text-sm font-bold text-ink">
        {STATIONS.map((s) => (
          <option key={s.id} value={s.id}>{L(lang, s.nameAr, s.nameEn)} ({fmtNum(lang, s.km)} {L(lang, "كم", "km")})</option>
        ))}
      </select>
    </label>
  );

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Route className="h-5 w-5 text-accent" />
        {L(lang, "محطة المسافة والوقت", "Distance & time station")}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-dim">
        {L(lang, "اختار محطة القيام والوصول وسرعة القطار وساعة التحرك، واحسب المسافة وزمن الرحلة وساعة الوصول بقانون: الزمن = المسافة ÷ السرعة.",
          "Pick the departure and arrival stations, the train's speed and the departure hour, and compute the distance, journey time and arrival by the law: time = distance ÷ speed.")}
      </p>

      <div className="mt-3 flex gap-2">
        {stationSelect(L(lang, "من محطة", "From"), fromId, setFromId)}
        {stationSelect(L(lang, "إلى محطة", "To"), toId, setToId)}
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-sm font-black text-ink">
            <Gauge className="h-4 w-4 text-accent" /> {L(lang, "سرعة القطار", "Train speed")}
          </span>
          <span className="font-display text-sm font-black text-ink">
            {fmtNum(lang, speed)} {L(lang, "كم/ساعة", "km/h")}
          </span>
        </div>
        <input type="range" min={60} max={160} step={10} value={speed}
          aria-label={L(lang, "سرعة القطار بالكيلومتر في الساعة", "Train speed in kilometres per hour")}
          onChange={(e) => { touch(); setSpeed(Number(e.target.value)); }}
          className="mt-1 w-full accent-[var(--accent)]" />
        <div className="flex justify-between text-xs font-bold text-dim">
          <span>{fmtNum(lang, 60)}</span>
          <span>{L(lang, "قطارات الصعيد الحقيقية بتوصل لحوالي ١٢٠ كم/ساعة", "Real Upper Egypt trains reach about 120 km/h")}</span>
          <span>{fmtNum(lang, 160)}</span>
        </div>
      </div>

      <div className="mt-3">
        <span className="flex items-center gap-1.5 text-sm font-black text-ink">
          <Clock className="h-4 w-4 text-accent" /> {L(lang, "ساعة التحرك", "Departure time")}
        </span>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {[6, 8, 10, 14, 18, 22].map((h) => (
            <button key={h} type="button"
              onClick={() => { touch(); setDepartHour(h); }}
              aria-pressed={departHour === h}
              className="min-h-10 rounded-full border-2 px-3.5 font-display text-sm font-bold"
              style={{
                borderColor: departHour === h ? "var(--accent)" : "var(--border)",
                background: departHour === h ? "var(--accent-soft)" : "var(--bg)",
                color: "var(--text)",
              }}>
              {fmtClock(lang, h * 60)}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl border border-line p-3" style={{ background: "var(--bg)" }}>
          <p className="font-display text-lg font-black text-ink">{fmtNum(lang, km)}</p>
          <p className="text-xs font-bold text-dim">{L(lang, "كيلومتر", "kilometres")}</p>
        </div>
        <div className="rounded-2xl border border-line p-3" style={{ background: "var(--bg)" }}>
          <p className="font-display text-lg font-black text-ink">{fmtDuration(lang, minutes)}</p>
          <p className="text-xs font-bold text-dim">{L(lang, "زمن الرحلة", "journey time")}</p>
        </div>
        <div className="rounded-2xl border border-line p-3" style={{ background: "var(--gold-soft)" }}>
          <p className="font-display text-lg font-black text-ink">{fmtClock(lang, arrival)}</p>
          <p className="text-xs font-bold text-dim">
            {L(lang, "ساعة الوصول", "arrival")}{arrival >= 1440 ? L(lang, " (تاني يوم)", " (next day)") : ""}
          </p>
        </div>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(lang, `الحساب: ${fmtNum(lang, km)} كم ÷ ${fmtNum(lang, speed)} كم/ساعة = ${fmtDuration(lang, minutes)} — من غير حساب وقفات المحطات، فالرحلة الحقيقية بتاخد أطول شوية.`,
          `The maths: ${km} km ÷ ${speed} km/h = ${fmtDuration(lang, minutes)} — before station stops, so the real trip takes a little longer.`)}
      </p>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 3 — learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: { ar: string; en: string; bodyAr: string; bodyEn: string }[] = [
  {
    ar: "سكك حديد مصر من ١٨٥٤", en: "Egypt's railways since 1854",
    bodyAr: "مصر من أوائل دول العالم في السكك الحديدية: أول خط اتفتح سنة ١٨٥٤ بين الإسكندرية وكفر الزيات في عهد عباس الأول، ووصل القاهرة ١٨٥٦. خط الصعيد نزل جنوبًا بالتدريج: وصل أسيوط في السبعينيات من القرن التاسع عشر، والأقصر ١٨٩٨، وأسوان ١٩٠٢. النهارده شبكة مصر حوالي ١٠ آلاف كيلومتر من الخطوط.",
    bodyEn: "Egypt was among the world's first railway countries: the first line opened in 1854 between Alexandria and Kafr el-Zayyat under Abbas I and reached Cairo in 1856. The Upper Egypt line pushed south step by step: Asyut in the 1870s, Luxor in 1898, Aswan in 1902. Today Egypt's network runs to about 10,000 km of track.",
  },
  {
    ar: "إزاي القطار بيتحرك؟", en: "How does a train move?",
    bodyAr: "القاطرة هي اللي بتجر العربات. قاطرات الصعيد أغلبها ديزل-كهرباء: محرك ديزل كبير بيشغّل مولد كهرباء، والكهرباء بتدير محركات الجر في العجلات. عجلات القطار حديد على قضبان حديد، والاحتكاك بينهم صغير جدًا — عشان كده القطار بيقدر يجر آلاف الأطنان بطاقة قليلة، لكنه بيحتاج مسافة طويلة عشان يقف.",
    bodyEn: "The locomotive pulls the coaches. Most Upper Egypt locomotives are diesel-electric: a big diesel engine drives a generator, and the electricity powers traction motors in the wheels. Steel wheels on steel rails have very little friction — so a train can haul thousands of tonnes on little energy, but needs a long distance to stop.",
  },
  {
    ar: "الإشارات وسلامة الخط", en: "Signals & line safety",
    bodyAr: "عشان قطارين ما يخبطوش في بعض، الخط متقسم «بلوكات» وإشارات ضوئية: الأخضر امشِ، والأصفر هدّي واستعد تقف، والأحمر قف. كل بلوك ما يدخلوش غير قطار واحد في نفس الوقت. وعند المزلقانات الحواجز بتنزل قبل وصول القطار — عبور المزلقان وهو مقفول خطر قاتل لأن القطار ما بيقدرش يقف فجأة.",
    bodyEn: "So two trains never collide, the line is split into blocks with light signals: green go, yellow slow down and prepare to stop, red stop. Only one train may be in a block at a time. At level crossings the barriers drop before the train arrives — crossing a closed crossing is deadly, because a train cannot stop suddenly.",
  },
  {
    ar: "قانون المسافة والسرعة والزمن", en: "The distance–speed–time law",
    bodyAr: "التلاتة مربوطين بقانون واحد: المسافة = السرعة × الزمن، ومنه الزمن = المسافة ÷ السرعة، والسرعة = المسافة ÷ الزمن. مثال: القاهرة–الأقصر ٦٧١ كم، بمتوسط سرعة ٩٠ كم/ساعة الزمن = ٦٧١ ÷ ٩٠ ≈ ٧ ساعات ونص. لو السرعة بقت الضعف، الزمن بيقل للنص بالظبط.",
    bodyEn: "The three are tied by one law: distance = speed × time, so time = distance ÷ speed and speed = distance ÷ time. Example: Cairo–Luxor is 671 km; at an average 90 km/h the time is 671 ÷ 90 ≈ 7.5 hours. Double the speed and the time exactly halves.",
  },
  {
    ar: "ليه الخط ماشي جنب النيل؟", en: "Why does the line follow the Nile?",
    bodyAr: "لأن الناس والزرع والمدن كلها على ضفاف النيل من آلاف السنين: الوادي الخصب شريط ضيق حوالين النهر وبعده صحراء. فالخط اتبنى على حافة الوادي الغربية غالبًا، بيعدي على المدن الكبيرة كلها من بني سويف لأسوان، والنيل باين من الشباك طول الرحلة تقريبًا.",
    bodyEn: "Because people, farms and cities have lined the Nile's banks for thousands of years: the fertile valley is a narrow strip around the river, then desert. So the line was built mostly along the valley's western edge, passing every big city from Beni Suef to Aswan, with the Nile in view from the window almost the whole way.",
  },
  {
    ar: "القطار السريع الجديد", en: "The new high-speed rail",
    bodyAr: "مصر بتبني شبكة قطارات كهربائية سريعة جديدة: أول خط من العين السخنة للعلمين ومرسى مطروح بطول حوالي ٦٦٠ كم وسرعة بتوصل ٢٥٠ كم/ساعة، وخط تاني مخطط من القاهرة لأسوان على الصحراء الغربية. القطار السريع بيشتغل بالكهرباء من أسلاك علوية وبيقلل زمن الرحلة للنص تقريبًا.",
    bodyEn: "Egypt is building a new electric high-speed network: the first line runs from Ain Sokhna to Alamein and Marsa Matrouh, about 660 km at speeds up to 250 km/h, with another planned from Cairo to Aswan through the western desert. High-speed trains draw electricity from overhead wires and roughly halve journey times.",
  },
];

function LearnCards({ lang, read, onRead }: {
  lang: Lang;
  read: number[];
  onRead: (i: number) => void;
}) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <BookOpen className="h-5 w-5 text-accent" />
        {L(lang, "بطاقات التعلّم", "Learn cards")}
        <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, read.length)}/{fmtNum(lang, 6)}</span>
      </h2>
      <div className="mt-3 flex flex-col gap-2">
        {LEARN_CARDS.map((card, i) => {
          const isOpen = open === i;
          const isRead = read.includes(i);
          return (
            <div key={i} className="rounded-2xl border border-line">
              <button type="button"
                onClick={() => { setOpen(isOpen ? null : i); if (!isOpen) onRead(i); }}
                className="flex min-h-12 w-full items-center gap-2 px-3.5 font-display text-sm font-bold text-ink"
                aria-expanded={isOpen}>
                <span className="flex-1 text-start">{L(lang, card.ar, card.en)}</span>
                {isRead && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
                {isOpen ? <ChevronLeft className="h-4 w-4 shrink-0 rotate-90 text-dim" /> : <ChevronLeft className="h-4 w-4 shrink-0 -rotate-90 text-dim" />}
              </button>
              {isOpen && (
                <p className="pop-in px-3.5 pb-3 text-sm leading-relaxed text-dim">{L(lang, card.bodyAr, card.bodyEn)}</p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 4 — the final quiz (8 questions, numbers computed).
// ------------------------------------------------------------------
interface QuizOption { ar: string; en: string }
interface QuizQ { textAr: string; textEn: string; options: QuizOption[]; answer: number }

function makeQuiz(): QuizQ[] {
  const qs: QuizQ[] = [];
  const withAnswer = (right: QuizOption, wrongs: QuizOption[]): { options: QuizOption[]; answer: number } => {
    const options = shuffle([right, ...wrongs.slice(0, 3)]);
    return { options, answer: options.indexOf(right) };
  };
  const kmOpt = (n: number): QuizOption => ({ ar: `${fmtNum("ar", n)} كم`, en: `${n} km` });

  // 1) Distance between two stations.
  {
    const pairs: [number, number][] = [[0, 6], [2, 6], [0, 9], [3, 9], [1, 7]];
    const [a, b] = pairs[Math.floor(Math.random() * pairs.length)] as [number, number];
    const sa = STATIONS[a] as Station;
    const sb = STATIONS[b] as Station;
    const d = sb.km - sa.km;
    const { options, answer } = withAnswer(kmOpt(d), [kmOpt(d + 100), kmOpt(Math.max(20, d - 120)), kmOpt(sb.km + sa.km)]);
    qs.push({
      textAr: `المسافة بالقطار من ${sa.nameAr} (${fmtNum("ar", sa.km)} كم من القاهرة) إلى ${sb.nameAr} (${fmtNum("ar", sb.km)} كم) كام كيلومتر؟`,
      textEn: `How far is it by train from ${sa.nameEn} (${sa.km} km from Cairo) to ${sb.nameEn} (${sb.km} km)?`,
      options, answer,
    });
  }
  // 2) Journey time at a speed.
  {
    const cases = [
      { km: 671, speed: 90 }, { km: 879, speed: 100 }, { km: 375, speed: 75 }, { km: 604, speed: 80 },
    ];
    const c = cases[Math.floor(Math.random() * cases.length)] as { km: number; speed: number };
    const mins = tripMinutes(c.km, c.speed);
    const dur = (m: number): QuizOption => ({ ar: fmtDuration("ar", m), en: fmtDuration("en", m) });
    const { options, answer } = withAnswer(dur(mins), [dur(mins * 1.5), dur(mins / 2), dur(mins + 180)]);
    qs.push({
      textAr: `قطار ماشي ${fmtNum("ar", c.km)} كم بمتوسط سرعة ${fmtNum("ar", c.speed)} كم/ساعة. زمن الرحلة (من غير وقفات) حوالي كام؟`,
      textEn: `A train covers ${c.km} km at an average speed of ${c.speed} km/h. About how long is the trip (without stops)?`,
      options, answer,
    });
  }
  // 3) Arrival clock.
  {
    const cases = [
      { depart: 8, km: 375, speed: 75 }, { depart: 6, km: 604, speed: 80 }, { depart: 22, km: 671, speed: 90 },
    ];
    const c = cases[Math.floor(Math.random() * cases.length)] as { depart: number; km: number; speed: number };
    const arr = c.depart * 60 + tripMinutes(c.km, c.speed);
    const clock = (m: number): QuizOption => ({ ar: fmtClock("ar", m), en: fmtClock("en", m) });
    const { options, answer } = withAnswer(clock(arr), [clock(arr + 120), clock(arr - 90), clock(arr + 300)]);
    qs.push({
      textAr: `قطار اتحرك الساعة ${fmtClock("ar", c.depart * 60)} ومشي ${fmtNum("ar", c.km)} كم بسرعة ${fmtNum("ar", c.speed)} كم/ساعة. يوصل الساعة كام تقريبًا؟`,
      textEn: `A train leaves at ${fmtClock("en", c.depart * 60)} and travels ${c.km} km at ${c.speed} km/h. About what time does it arrive?`,
      options, answer,
    });
  }
  // 4) Which station is farther from Cairo?
  {
    const pairs: [number, number][] = [[4, 5], [2, 3], [7, 8], [1, 4]];
    const [a, b] = pairs[Math.floor(Math.random() * pairs.length)] as [number, number];
    const sa = STATIONS[a] as Station;
    const sb = STATIONS[b] as Station;
    const farther = sa.km > sb.km ? sa : sb;
    const nearer = farther === sa ? sb : sa;
    const others = shuffle(STATIONS.filter((s) => s !== sa && s !== sb)).slice(0, 2);
    const { options, answer } = withAnswer(
      { ar: farther.nameAr, en: farther.nameEn },
      [{ ar: nearer.nameAr, en: nearer.nameEn }, ...others.map((s) => ({ ar: s.nameAr, en: s.nameEn }))],
    );
    qs.push({
      textAr: `أي محطة أبعد عن القاهرة على خط الصعيد: ${sa.nameAr} ولا ${sb.nameAr}؟`,
      textEn: `Which station is farther from Cairo on the Upper Egypt line: ${sa.nameEn} or ${sb.nameEn}?`,
      options, answer,
    });
  }
  // 5) The whole line.
  {
    const { options, answer } = withAnswer(kmOpt(879), [kmOpt(671), kmOpt(1200), kmOpt(500)]);
    qs.push({
      textAr: "طول خط القطار من القاهرة لأسوان حوالي كام كيلومتر؟",
      textEn: "About how long is the train line from Cairo to Aswan?",
      options, answer,
    });
  }
  // 6) First railway year.
  {
    const yr = (n: number): QuizOption => ({ ar: fmtNum("ar", n), en: String(n) });
    const { options, answer } = withAnswer(yr(1854), [yr(1902), yr(1952), yr(1805)]);
    qs.push({
      textAr: "أول خط سكة حديد في مصر اتفتح سنة كام؟",
      textEn: "In what year did Egypt's first railway line open?",
      options, answer,
    });
  }
  // 7) Luxor's ancient name.
  {
    const { options, answer } = withAnswer(
      { ar: "طيبة", en: "Thebes" },
      [{ ar: "منف", en: "Memphis" }, { ar: "أون (هليوبوليس)", en: "Heliopolis" }, { ar: "تانيس", en: "Tanis" }],
    );
    qs.push({
      textAr: "الأقصر كانت عاصمة مصر في عصر الإمبراطورية — كان اسمها القديم إيه؟",
      textEn: "Luxor was Egypt's capital in the imperial age — what was its ancient name?",
      options, answer,
    });
  }
  // 8) Kom Ombo double temple.
  {
    const { options, answer } = withAnswer(
      { ar: "سوبك التمساح وحورس الأكبر", en: "Sobek the crocodile and Horus the Elder" },
      [
        { ar: "آمون ورع", en: "Amun and Ra" },
        { ar: "إيزيس وأوزيريس", en: "Isis and Osiris" },
        { ar: "حتحور وبس", en: "Hathor and Bes" },
      ],
    );
    qs.push({
      textAr: "معبد كوم أمبو المزدوج كان مخصص لإلهين — مين هما؟",
      textEn: "Kom Ombo's double temple was dedicated to two gods — which two?",
      options, answer,
    });
  }
  return qs;
}

function FinalQuiz({ lang, token, onScore }: { lang: Lang; token: string | null; onScore: (score: number) => void }) {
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
      await api.recordChallengeResult({ token: token ?? undefined, kind: "egypttrain", correct: args.correct, total: args.total, durationSec: args.durationSec, localDate: localToday() }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
    onError: () => setAwarded(0),
  });

  const start = () => {
    setQuestions(makeQuiz());
    setIdx(0); setPicked(null); setScore(0); setAwarded(null);
    startedRef.current = Date.now();
    setStarted(true);
  };

  const pick = (i: number) => {
    if (picked !== null || !q) return;
    setPicked(i);
    const ok = i === q.answer;
    const nextScore = score + (ok ? 1 : 0);
    if (ok) setScore(nextScore);
    setTimeout(() => {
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
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <GraduationCap className="h-5 w-5 text-accent" />
        {L(lang, "الاختبار الختامي", "Final quiz")}
        {started && !done && <span className="ms-auto text-sm font-bold text-dim">{fmtNum(lang, idx + 1)}/{fmtNum(lang, questions.length)}</span>}
      </h2>

      {!started && (
        <div className="pop-in mt-3 text-center">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang, "٨ أسئلة عن محطات الخط ومسافاته وزمن الرحلة وتاريخ سكك حديد مصر — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on the line's stations, distances, journey times and Egypt's railway history — every correct answer earns 2 real account points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Play className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
          </button>
        </div>
      )}

      {started && !done && q && (
        <div className="pop-in mt-3" key={idx}>
          <p className="font-display text-lg font-bold leading-relaxed text-ink">{L(lang, q.textAr, q.textEn)}</p>
          <div className="mt-3 grid gap-2">
            {q.options.map((opt, i) => {
              const isAnswer = i === q.answer;
              const isPicked = picked === i;
              return (
                <button key={i} type="button" onClick={() => pick(i)} disabled={picked !== null}
                  className="min-h-12 rounded-2xl border-2 px-4 text-start font-display text-base font-bold text-ink"
                  style={{
                    borderColor: picked !== null && isAnswer ? "var(--good)" : isPicked ? "var(--bad)" : "var(--border)",
                    background: picked !== null && isAnswer ? "var(--good-soft)" : isPicked ? "var(--bad-soft)" : "var(--bg)",
                  }}>
                  <span dir="auto" className="inline-block">{L(lang, opt.ar, opt.en)}</span>
                  {picked !== null && isAnswer && <Check className="ms-2 inline h-5 w-5" style={{ color: "var(--good)" }} />}
                  {isPicked && !isAnswer && <X className="ms-2 inline h-5 w-5" style={{ color: "var(--bad)" }} />}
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
            {L(lang, `جبت ${fmtNum(lang, score)} من ${fmtNum(lang, questions.length)}`, `You scored ${score} of ${questions.length}`)}
          </p>
          <p className="mt-1 text-sm text-dim" role="status">
            {token
              ? awarded !== null
                ? awarded > 0
                  ? L(lang, `كسبت ${fmtNum(lang, awarded)} نقطة انضافت لنقاطك.`, `You earned ${awarded} points, added to your total.`)
                  : L(lang, "مفيش نقاط المرة دي — جرّب تاني.", "No points this time — try again.")
                : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
              : L(lang, "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.", "Sign in so correct answers turn into points.")}
          </p>
          <button type="button" onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <RotateCcw className="h-5 w-5" /> {L(lang, "اختبار جديد", "New quiz")}
          </button>
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Screen shell — stations + challenges + badge.
// ------------------------------------------------------------------
export function EgyptTrainScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<TrainStore>(() => loadStore());

  const update = (fn: (s: TrainStore) => TrainStore) => {
    setStore((prev) => {
      const next = fn(prev);
      saveStore(next);
      return next;
    });
  };

  const doneCount = useMemo(() => CHALLENGES.filter((c) => c.done(store)).length, [store]);
  const allDone = doneCount === CHALLENGES.length;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <TrainFront className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "رحلة قطار مصر التاريخي", "Historic Egypt Train Journey")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="flex flex-col gap-4">
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-sm leading-relaxed text-dim">
            {L(lang, "اركب قطار الصعيد من محطة رمسيس في القاهرة لحد أسوان: ٨٧٩ كيلومتر على ضفة النيل و١٠ محطات، كل محطة ليها حكايتها من هرم ميدوم لمعبد الكرنك لمعبد فيلة. سافر محطة محطة، واحسب المسافات وأزمنة الرحلات بقانون الزمن = المسافة ÷ السرعة. ٦ تحديات ووراهم شارة «رحّالة الصعيد».",
              "Ride the Upper Egypt train from Ramses Station in Cairo to Aswan: 879 kilometres along the Nile and 10 stations, each with its story from the Meidum pyramid to Karnak to Philae. Travel station by station, and compute distances and journey times by time = distance ÷ speed. Six challenges guard the “Upper Egypt Traveller” badge.")}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Flag className="h-4 w-4 shrink-0 text-accent" />
            <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div className="h-2.5 rounded-full transition-all duration-500" style={{ width: `${(doneCount / CHALLENGES.length) * 100}%`, background: "var(--accent)" }} />
            </div>
            <span className="text-sm font-bold text-dim">{fmtNum(lang, doneCount)}/{fmtNum(lang, CHALLENGES.length)}</span>
          </div>
          {store.visited.length > 0 && (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-dim">
              <MapPin className="h-3.5 w-3.5 text-accent" />
              {L(lang, `سجل رحلتك: زرت ${fmtNum(lang, store.visited.length)} من ${fmtNum(lang, STATIONS.length)} محطات`,
                `Your travel log: ${store.visited.length} of ${STATIONS.length} stations visited`)}
            </p>
          )}
          {allDone && (
            <p className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-ink" style={{ background: "var(--gold-soft)" }} role="status">
              <Award className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
              {L(lang, "شارة «رحّالة الصعيد» — خلّصت التحديات الستة كلها!", "The “Upper Egypt Traveller” badge — you finished all six challenges!")}
            </p>
          )}
        </section>

        <JourneyMap lang={lang} visited={store.visited}
          onArrive={(id) => update((s) => (s.visited.includes(id) ? s : { ...s, visited: [...s.visited, id] }))} />
        <TripCalculator lang={lang}
          onTrip={(km, kmh) => update((s) => ({
            ...s,
            maxTripKm: Math.max(s.maxTripKm, km),
            fastTrip: s.fastTrip || (km >= 300 && kmh >= 120),
          }))} />
        <LearnCards lang={lang} read={store.cardsRead} onRead={(i) => update((s) => (s.cardsRead.includes(i) ? s : { ...s, cardsRead: [...s.cardsRead, i] }))} />
        <FinalQuiz lang={lang} token={token} onScore={(sc) => update((s) => ({ ...s, quizBest: Math.max(s.quizBest, sc) }))} />

        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Trophy className="h-5 w-5 text-accent" />
            {L(lang, "التحديات", "Challenges")}
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {CHALLENGES.map((c) => {
              const done = c.done(store);
              return (
                <li key={c.id} className="flex items-center gap-2.5 rounded-2xl border border-line px-3.5 py-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    style={{ background: done ? "var(--good-soft)" : "var(--surface-2)", color: done ? "var(--good)" : "var(--dim)" }}>
                    {done ? <Check className="h-4 w-4" /> : <Flag className="h-4 w-4" />}
                  </span>
                  <span className="flex-1 text-sm font-bold text-ink">{L(lang, c.ar, c.en)}</span>
                  <span className="shrink-0 font-display text-sm font-black text-dim" dir="ltr">{fmtStr(lang, c.progress(store))}</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex items-center gap-1.5 text-xs leading-relaxed text-dim">
            <Lightbulb className="h-4 w-4 shrink-0 text-accent" />
            {L(lang, "مصر بنت سكة حديد قبل أغلب دول العالم — رحلة القطار للصعيد مش بس وسيلة مواصلات، دي رحلة في تاريخ مصر كله من الفراعنة لحد النهارده.",
              "Egypt built a railway before most of the world — the train ride to Upper Egypt is not just transport, it is a journey through all of Egypt's history from the pharaohs to today.")}
          </p>
        </section>
      </div>
    </main>
  );
}
