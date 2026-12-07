// ورشة الخرائط وخطوط الطول والعرض — the maps & coordinates workshop.
// (Feature #6 of the newly chosen features, 2026-12-07.)
//
// A hands-on geography workshop built on real coordinates:
//
//   • The coordinate map: a schematic world map on a true
//     equirectangular graticule (every pin sits at its real
//     latitude/longitude) with 16 real cities — Cairo, Alexandria,
//     Jerusalem in Palestine (labelled «فلسطين» on the map, the
//     platform standard), Riyadh, Dubai, London, Paris, Moscow,
//     Delhi, Beijing, Tokyo, Sydney, Cape Town, Rio de Janeiro,
//     New York and Los Angeles. Tap a city for its coordinates,
//     hemispheres and standard UTC offset; drag the latitude /
//     longitude sliders to move a crosshair anywhere on Earth and
//     read the nearest city and its real great-circle distance.
//   • Find the city: given only coordinates, pick which city they
//     belong to — reading latitude first, then longitude.
//   • Time zones: pick two cities and a Cairo clock time and see
//     both local times and the day shift; the longitude rule
//     (15° = 1 hour, 1° = 4 minutes of solar time) is computed
//     from the cities' own longitudes beside their official
//     offsets. Offsets are standard time; daylight saving is
//     named honestly in the UI.
//   • Scale & distance: the real haversine distance between any
//     two cities, how many centimetres that is on a map at four
//     real scales, and a ruler exercise (centimetres × scale =
//     kilometres) with worked answers.
//   • Six learn cards (latitude & longitude, the equator and
//     hemispheres, Greenwich, why time zones exist, map scale,
//     projections & GPS) and a final quiz of 8 questions whose
//     numbers are computed from the same city data.
//
// The quiz pays real account points server-side through
// recordChallengeResult (kind "mapscoords", 2 points per correct
// answer, the platform's usual rule). Progress — cities visited,
// hemisphere combinations, find-the-city correct answers, widest
// time difference explored, scale problems solved, read cards,
// quiz best — persists on the device; finishing all six
// challenges earns the «رسّام الخرائط» (Cartographer) badge.

import { useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Award, BookOpen, Check, ChevronLeft, ChevronRight, Clock, Compass,
  Crosshair, Flag, Globe, GraduationCap, Lightbulb, MapPin, Moon,
  Play, RotateCcw, Ruler, Sun, Trophy, X,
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
const fmtDec = (lang: Lang, n: number, digits = 2) => {
  const s = n.toFixed(digits);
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

// ------------------------------------------------------------------
// Real cities: coordinates and standard-time UTC offsets.
// ------------------------------------------------------------------
interface City {
  id: string;
  nameAr: string; nameEn: string;
  countryAr: string; countryEn: string;
  lat: number; lng: number;
  utc: number; // standard-time offset in hours
  color: string;
}

const CITIES: City[] = [
  { id: "cairo", nameAr: "القاهرة", nameEn: "Cairo", countryAr: "مصر", countryEn: "Egypt", lat: 30.04, lng: 31.24, utc: 2, color: "#0e6b5c" },
  { id: "alex", nameAr: "الإسكندرية", nameEn: "Alexandria", countryAr: "مصر", countryEn: "Egypt", lat: 31.20, lng: 29.92, utc: 2, color: "#178a50" },
  { id: "jerusalem", nameAr: "القدس", nameEn: "Jerusalem", countryAr: "فلسطين", countryEn: "Palestine", lat: 31.78, lng: 35.22, utc: 2, color: "#b97e10" },
  { id: "riyadh", nameAr: "الرياض", nameEn: "Riyadh", countryAr: "السعودية", countryEn: "Saudi Arabia", lat: 24.71, lng: 46.68, utc: 3, color: "#7a5c2e" },
  { id: "dubai", nameAr: "دبي", nameEn: "Dubai", countryAr: "الإمارات", countryEn: "UAE", lat: 25.20, lng: 55.27, utc: 4, color: "#c1663e" },
  { id: "london", nameAr: "لندن", nameEn: "London", countryAr: "بريطانيا", countryEn: "Britain", lat: 51.51, lng: -0.13, utc: 0, color: "#3e6fb8" },
  { id: "paris", nameAr: "باريس", nameEn: "Paris", countryAr: "فرنسا", countryEn: "France", lat: 48.85, lng: 2.35, utc: 1, color: "#5b7fb8" },
  { id: "moscow", nameAr: "موسكو", nameEn: "Moscow", countryAr: "روسيا", countryEn: "Russia", lat: 55.76, lng: 37.62, utc: 3, color: "#8d4a6b" },
  { id: "delhi", nameAr: "نيودلهي", nameEn: "New Delhi", countryAr: "الهند", countryEn: "India", lat: 28.61, lng: 77.21, utc: 5.5, color: "#d97b29" },
  { id: "beijing", nameAr: "بكين", nameEn: "Beijing", countryAr: "الصين", countryEn: "China", lat: 39.90, lng: 116.40, utc: 8, color: "#c93a3a" },
  { id: "tokyo", nameAr: "طوكيو", nameEn: "Tokyo", countryAr: "اليابان", countryEn: "Japan", lat: 35.68, lng: 139.69, utc: 9, color: "#a83a5e" },
  { id: "sydney", nameAr: "سيدني", nameEn: "Sydney", countryAr: "أستراليا", countryEn: "Australia", lat: -33.87, lng: 151.21, utc: 10, color: "#2e8fb8" },
  { id: "capetown", nameAr: "كيب تاون", nameEn: "Cape Town", countryAr: "جنوب أفريقيا", countryEn: "South Africa", lat: -33.92, lng: 18.42, utc: 2, color: "#4a7a3a" },
  { id: "rio", nameAr: "ريو دي جانيرو", nameEn: "Rio de Janeiro", countryAr: "البرازيل", countryEn: "Brazil", lat: -22.91, lng: -43.17, utc: -3, color: "#1a9e6b" },
  { id: "newyork", nameAr: "نيويورك", nameEn: "New York", countryAr: "أمريكا", countryEn: "USA", lat: 40.71, lng: -74.01, utc: -5, color: "#4455aa" },
  { id: "la", nameAr: "لوس أنجلوس", nameEn: "Los Angeles", countryAr: "أمريكا", countryEn: "USA", lat: 34.05, lng: -118.24, utc: -8, color: "#7a4a9e" },
];

const cityById = (id: string): City => CITIES.find((c) => c.id === id) ?? (CITIES[0] as City);

// Great-circle distance on a spherical Earth (R = 6,371 km).
function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLng = (bLng - aLng) * rad;
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

const hemisphereOf = (lat: number, lng: number) => `${lat >= 0 ? "N" : "S"}${lng >= 0 ? "E" : "W"}`;

function latLabel(lang: Lang, lat: number): string {
  const dir = lat >= 0 ? L(lang, "شمالًا", "N") : L(lang, "جنوبًا", "S");
  return `${fmtDec(lang, Math.abs(lat))}° ${dir}`;
}
function lngLabel(lang: Lang, lng: number): string {
  const dir = lng >= 0 ? L(lang, "شرقًا", "E") : L(lang, "غربًا", "W");
  return `${fmtDec(lang, Math.abs(lng))}° ${dir}`;
}
function utcLabel(lang: Lang, utc: number): string {
  const sign = utc >= 0 ? "+" : "−";
  const abs = Math.abs(utc);
  const h = Math.floor(abs);
  const m = Math.round((abs - h) * 60);
  const body = m === 0 ? `${h}` : `${h}:${String(m).padStart(2, "0")}`;
  return lang === "ar" ? `UTC${sign}${arDigits(body)}` : `UTC${sign}${body}`;
}
// Clock time (hours, may wrap) as HH:MM plus the day shift.
function clockLabel(lang: Lang, hours: number): { time: string; dayShift: number } {
  const dayShift = Math.floor(hours / 24);
  const wrapped = ((hours % 24) + 24) % 24;
  const h = Math.floor(wrapped);
  const m = Math.round((wrapped - h) * 60) % 60;
  const s = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  return { time: lang === "ar" ? arDigits(s) : s, dayShift };
}

// ------------------------------------------------------------------
// Persistent device store.
// ------------------------------------------------------------------
interface MapsStore {
  citiesVisited: string[];
  findCorrect: number;
  maxTimeDiff: number;
  scaleSolved: number[];
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-mapscoords-v1";
const EMPTY_STORE: MapsStore = {
  citiesVisited: [], findCorrect: 0, maxTimeDiff: 0, scaleSolved: [], cardsRead: [], quizBest: 0,
};

function loadStore(): MapsStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const parsed = JSON.parse(raw) as Partial<MapsStore>;
    const strArr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
    const numArr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is number => typeof x === "number") : []);
    return {
      citiesVisited: strArr(parsed.citiesVisited),
      findCorrect: typeof parsed.findCorrect === "number" ? parsed.findCorrect : 0,
      maxTimeDiff: typeof parsed.maxTimeDiff === "number" ? parsed.maxTimeDiff : 0,
      scaleSolved: numArr(parsed.scaleSolved),
      cardsRead: numArr(parsed.cardsRead),
      quizBest: typeof parsed.quizBest === "number" ? parsed.quizBest : 0,
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: MapsStore) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
}

// ------------------------------------------------------------------
// Challenges — derived from the store, never checked off by hand.
// ------------------------------------------------------------------
interface ChallengeDef { id: string; ar: string; en: string; done: (s: MapsStore) => boolean; progress: (s: MapsStore) => string }

const hemisphereCount = (s: MapsStore) =>
  new Set(s.citiesVisited.map((id) => { const c = cityById(id); return hemisphereOf(c.lat, c.lng); })).size;

const CHALLENGES: ChallengeDef[] = [
  {
    id: "explore", ar: "زور ٦ مدن على الخريطة في أنصاف الكرة الأربعة كلها", en: "Visit 6 cities on the map across all four hemisphere combinations",
    done: (s) => s.citiesVisited.length >= 6 && hemisphereCount(s) >= 4,
    progress: (s) => `${Math.min(s.citiesVisited.length, 6)}/6 · ${Math.min(hemisphereCount(s), 4)}/4`,
  },
  {
    id: "find", ar: "اعرف ٥ مدن من إحداثياتها في لعبة «أي مدينة؟»", en: "Identify 5 cities from their coordinates in the Find the City game",
    done: (s) => s.findCorrect >= 5, progress: (s) => `${Math.min(s.findCorrect, 5)}/5`,
  },
  {
    id: "timediff", ar: "قارن مدينتين فرق التوقيت بينهما ١٠ ساعات أو أكثر", en: "Compare two cities whose time difference is 10 hours or more",
    done: (s) => s.maxTimeDiff >= 10, progress: (s) => `${Math.min(s.maxTimeDiff, 10)}/10`,
  },
  {
    id: "scale", ar: "حل ٣ مسائل مقياس رسم بالمسطرة", en: "Solve 3 map-scale ruler problems",
    done: (s) => s.scaleSolved.length >= 3, progress: (s) => `${Math.min(s.scaleSolved.length, 3)}/3`,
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
// The schematic world map: equirectangular graticule, coarse
// continent silhouettes, city pins at their real coordinates.
// ------------------------------------------------------------------
const LAND: string[] = [
  // North America
  "M18,38 L38,26 L62,20 L88,24 L104,34 L98,46 L86,50 L80,60 L70,66 L64,76 L58,84 L50,80 L44,68 L34,62 L24,54 Z",
  // South America
  "M104,96 L122,90 L138,100 L140,118 L130,140 L118,158 L110,146 L104,124 L100,108 Z",
  // Africa
  "M168,66 L196,60 L216,70 L220,92 L210,120 L196,142 L186,128 L176,104 L166,84 Z",
  // Europe
  "M166,44 L182,32 L204,30 L214,40 L206,52 L192,56 L178,58 L168,54 Z",
  // Asia
  "M206,34 L248,22 L292,26 L312,40 L300,58 L282,62 L276,78 L262,88 L252,76 L238,80 L228,66 L214,56 Z",
  // Australia
  "M292,116 L316,110 L328,122 L320,138 L300,140 L290,130 Z",
];

function WorldMap({ lang, selectedId, crossLat, crossLng, onCity }: {
  lang: Lang;
  selectedId: string;
  crossLat: number;
  crossLng: number;
  onCity: (id: string) => void;
}) {
  const x = (lng: number) => lng + 180;
  const y = (lat: number) => 90 - lat;
  const graticule: number[] = [];
  for (let v = -150; v <= 150; v += 30) graticule.push(v);
  const parallels: number[] = [];
  for (let v = -60; v <= 60; v += 30) parallels.push(v);
  const jerusalem = cityById("jerusalem");
  return (
    <svg viewBox="0 0 360 180" className="w-full" role="img"
      aria-label={L(lang, "خريطة عالم تخطيطية بخطوط الطول والعرض ومدن حقيقية", "Schematic world map with latitude and longitude lines and real cities")}>
      <rect x="0" y="0" width="360" height="180" fill="#bfe0ea" />
      {LAND.map((d, i) => (
        <path key={i} d={d} fill="#cfe3c0" stroke="#9db98a" strokeWidth="1" />
      ))}
      {graticule.map((lng) => (
        <line key={`m${lng}`} x1={x(lng)} y1="0" x2={x(lng)} y2="180"
          stroke={lng === 0 ? "#c93a3a" : "rgba(23,53,45,0.25)"} strokeWidth={lng === 0 ? 1.6 : 0.7} />
      ))}
      {parallels.map((lat) => (
        <line key={`p${lat}`} x1="0" y1={y(lat)} x2="360" y2={y(lat)}
          stroke={lat === 0 ? "#c93a3a" : "rgba(23,53,45,0.25)"} strokeWidth={lat === 0 ? 1.6 : 0.7} />
      ))}
      {/* tropics */}
      <line x1="0" y1={y(23.5)} x2="360" y2={y(23.5)} stroke="rgba(185,126,16,0.7)" strokeWidth="0.8" strokeDasharray="4 3" />
      <line x1="0" y1={y(-23.5)} x2="360" y2={y(-23.5)} stroke="rgba(185,126,16,0.7)" strokeWidth="0.8" strokeDasharray="4 3" />
      <text x="4" y={y(0) - 3} fontSize="7.5" fontWeight="bold" fill="#c93a3a">
        {L(lang, "خط الاستواء ٠°", "Equator 0°")}
      </text>
      <text x={x(0) + 3} y="10" fontSize="7.5" fontWeight="bold" fill="#c93a3a">
        {L(lang, "جرينتش ٠°", "Greenwich 0°")}
      </text>
      {/* Palestine label — the platform standard on every map. */}
      <text x={x(jerusalem.lng) + 5} y={y(jerusalem.lat) - 5} fontSize="8" fontWeight="bold" fill="#17352d">
        {L(lang, "فلسطين", "Palestine")}
      </text>
      {/* crosshair */}
      <line x1={x(crossLng)} y1="0" x2={x(crossLng)} y2="180" stroke="#b97e10" strokeWidth="1" strokeDasharray="3 3" />
      <line x1="0" y1={y(crossLat)} x2="360" y2={y(crossLat)} stroke="#b97e10" strokeWidth="1" strokeDasharray="3 3" />
      <circle cx={x(crossLng)} cy={y(crossLat)} r="4" fill="none" stroke="#b97e10" strokeWidth="1.8" />
      {CITIES.map((c) => {
        const selected = c.id === selectedId;
        return (
          <g key={c.id} onClick={() => onCity(c.id)} style={{ cursor: "pointer" }}>
            <circle cx={x(c.lng)} cy={y(c.lat)} r={selected ? 5 : 3.4} fill={c.color}
              stroke="#fff" strokeWidth={selected ? 2 : 1.2} />
            {selected && (
              <text x={x(c.lng)} y={y(c.lat) - 8} fontSize="8.5" fontWeight="bold" fill="#17352d" textAnchor="middle">
                {L(lang, c.nameAr, c.nameEn)}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

// ------------------------------------------------------------------
// Station 1 — the coordinate map: tap cities, move the crosshair.
// ------------------------------------------------------------------
function CoordinateMap({ lang, visited, onVisit }: {
  lang: Lang;
  visited: string[];
  onVisit: (id: string) => void;
}) {
  const [selectedId, setSelectedId] = useState("cairo");
  const [crossLat, setCrossLat] = useState(30);
  const [crossLng, setCrossLng] = useState(31);
  const city = cityById(selectedId);

  const pick = (id: string) => {
    setSelectedId(id);
    onVisit(id);
    const c = cityById(id);
    setCrossLat(Math.round(c.lat));
    setCrossLng(Math.round(c.lng));
  };

  const nearest = useMemo(() => {
    let best = CITIES[0] as City;
    let bestKm = Infinity;
    for (const c of CITIES) {
      const km = distanceKm(crossLat, crossLng, c.lat, c.lng);
      if (km < bestKm) { bestKm = km; best = c; }
    }
    return { city: best, km: bestKm };
  }, [crossLat, crossLng]);

  const hemiText = (lat: number, lng: number) =>
    L(lang,
      `${lat >= 0 ? "النصف الشمالي" : "النصف الجنوبي"} و${lng >= 0 ? "النصف الشرقي" : "النصف الغربي"}`,
      `${lat >= 0 ? "Northern" : "Southern"} and ${lng >= 0 ? "Eastern" : "Western"} hemispheres`);

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Globe className="h-5 w-5 text-accent" />
        {L(lang, "خريطة الإحداثيات", "The coordinate map")}
        <span className="ms-auto text-sm font-bold text-dim">
          {fmtNum(lang, visited.length)}/{fmtNum(lang, CITIES.length)}
        </span>
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "كل نقطة على الأرض ليها عنوان من رقمين: خط العرض (شمال أو جنوب خط الاستواء، من ٠° ل٩٠°) وخط الطول (شرق أو غرب خط جرينتش، من ٠° ل١٨٠°). الخريطة تخطيطية، لكن كل مدينة قاعدة في مكانها الحقيقي بالظبط — اضغط أي نقطة:",
          "Every point on Earth has an address of two numbers: latitude (north or south of the equator, 0° to 90°) and longitude (east or west of Greenwich, 0° to 180°). The map is schematic, but every city sits at its exact real place — tap a pin:")}
      </p>

      <div className="mt-3 overflow-hidden rounded-2xl border border-line" dir="ltr">
        <WorldMap lang={lang} selectedId={selectedId} crossLat={crossLat} crossLng={crossLng} onCity={pick} />
      </div>

      <div className="pop-in mt-3 rounded-2xl border border-line bg-bg p-3" key={city.id}>
        <p className="flex items-center gap-1.5 font-display text-base font-black text-ink">
          <MapPin className="h-5 w-5" style={{ color: city.color }} />
          {L(lang, `${city.nameAr} — ${city.countryAr}`, `${city.nameEn}, ${city.countryEn}`)}
          <span className="ms-auto text-sm font-bold text-dim">{utcLabel(lang, city.utc)}</span>
        </p>
        <p className="mt-1 text-sm leading-relaxed text-dim">
          {L(lang,
            `خط العرض ${latLabel(lang, city.lat)} · خط الطول ${lngLabel(lang, city.lng)} — يعني في ${hemiText(city.lat, city.lng)}.`,
            `Latitude ${latLabel(lang, city.lat)} · longitude ${lngLabel(lang, city.lng)} — in the ${hemiText(city.lat, city.lng)}.`)}
        </p>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {CITIES.map((c) => {
          const selected = c.id === selectedId;
          const seen = visited.includes(c.id);
          return (
            <button key={c.id} type="button" aria-pressed={selected} onClick={() => pick(c.id)}
              className="flex min-h-10 items-center gap-1 rounded-full px-3 font-display text-sm font-bold"
              style={{
                background: selected ? c.color : "var(--surface-2)",
                color: selected ? "#fff" : "var(--dim)",
              }}>
              {seen && !selected && <Check className="h-3.5 w-3.5" style={{ color: "var(--good)" }} />}
              {L(lang, c.nameAr, c.nameEn)}
            </button>
          );
        })}
      </div>

      <div className="mt-4 rounded-2xl border border-line bg-bg p-3">
        <p className="flex items-center gap-1.5 font-display text-sm font-black text-ink">
          <Crosshair className="h-4 w-4 text-accent" />
          {L(lang, "حرّك علامة التصويب لأي مكان على الأرض", "Move the crosshair anywhere on Earth")}
        </p>
        <label className="mt-2 block">
          <span className="flex justify-between text-sm font-bold text-ink">
            <span>{L(lang, "خط العرض", "Latitude")}</span>
            <span>{latLabel(lang, crossLat)}</span>
          </span>
          <input type="range" min={-85} max={85} step={1} value={crossLat}
            aria-label={L(lang, "خط عرض علامة التصويب", "Crosshair latitude")}
            onChange={(e) => setCrossLat(Number(e.target.value))}
            className="mt-1 w-full" />
        </label>
        <label className="mt-1 block">
          <span className="flex justify-between text-sm font-bold text-ink">
            <span>{L(lang, "خط الطول", "Longitude")}</span>
            <span>{lngLabel(lang, crossLng)}</span>
          </span>
          <input type="range" min={-180} max={180} step={1} value={crossLng}
            aria-label={L(lang, "خط طول علامة التصويب", "Crosshair longitude")}
            onChange={(e) => setCrossLng(Number(e.target.value))}
            className="mt-1 w-full" />
        </label>
        <p className="mt-1 text-sm leading-relaxed text-dim" role="status">
          {L(lang,
            `إنت دلوقتي عند ${latLabel(lang, crossLat)} و${lngLabel(lang, crossLng)} (${hemiText(crossLat, crossLng)}). أقرب مدينة من مدننا: ${nearest.city.nameAr} على بعد ${fmtNum(lang, Math.round(nearest.km))} كم.`,
            `You are at ${latLabel(lang, crossLat)}, ${lngLabel(lang, crossLng)} (${hemiText(crossLat, crossLng)}). The nearest of our cities: ${nearest.city.nameEn}, ${Math.round(nearest.km).toLocaleString("en-US")} km away.`)}
        </p>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 2 — find the city from its coordinates alone.
// ------------------------------------------------------------------
function FindCity({ lang, onCorrect }: { lang: Lang; onCorrect: () => void }) {
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);

  const { target, options } = useMemo(() => {
    void round;
    const t = CITIES[Math.floor(Math.random() * CITIES.length)] as City;
    const others = shuffle(CITIES.filter((c) => c.id !== t.id)).slice(0, 3);
    return { target: t, options: shuffle([t, ...others]) };
  }, [round]);

  const pick = (id: string) => {
    if (picked !== null) return;
    setPicked(id);
    if (id === target.id) {
      setStreak((s) => s + 1);
      onCorrect();
    } else {
      setStreak(0);
    }
  };

  const hint = L(lang,
    `تلميح: العرض ${target.lat >= 0 ? "شمالي" : "جنوبي"} والطول ${target.lng >= 0 ? "شرقي" : "غربي"} — استبعد أي مدينة مش في نفس الأنصاف.`,
    `Hint: the latitude is ${target.lat >= 0 ? "north" : "south"} and the longitude ${target.lng >= 0 ? "east" : "west"} — rule out any city in different hemispheres.`);

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Compass className="h-5 w-5 text-accent" />
        {L(lang, "أي مدينة دي؟", "Which city is this?")}
        {streak > 0 && (
          <span className="ms-auto text-sm font-bold" style={{ color: "var(--gold)" }}>
            {L(lang, `سلسلة: ${fmtNum(lang, streak)}`, `Streak: ${streak}`)}
          </span>
        )}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "الإحداثيات دي عنوان مدينة واحدة من مدن الخريطة. اقرأ خط العرض الأول وبعدين خط الطول، واختار:",
          "These coordinates are the address of one city on the map. Read the latitude first, then the longitude, and choose:")}
      </p>
      <p className="mt-3 text-center font-display text-xl font-black text-ink" dir="ltr">
        {fmtDec(lang, Math.abs(target.lat))}° {target.lat >= 0 ? "N" : "S"} , {fmtDec(lang, Math.abs(target.lng))}° {target.lng >= 0 ? "E" : "W"}
      </p>
      <p className="mt-1 text-center text-xs font-bold text-dim">{hint}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {options.map((c) => {
          const isAnswer = c.id === target.id;
          const isPicked = picked === c.id;
          return (
            <button key={c.id} type="button" onClick={() => pick(c.id)} disabled={picked !== null}
              className="min-h-12 rounded-2xl border-2 px-3 font-display text-base font-bold text-ink"
              style={{
                borderColor: picked !== null && isAnswer ? "var(--good)" : isPicked ? "var(--bad)" : "var(--border)",
                background: picked !== null && isAnswer ? "var(--good-soft)" : isPicked ? "var(--bad-soft)" : "var(--bg)",
              }}>
              {L(lang, c.nameAr, c.nameEn)}
              {picked !== null && isAnswer && <Check className="ms-1.5 inline h-5 w-5" style={{ color: "var(--good)" }} />}
              {isPicked && !isAnswer && <X className="ms-1.5 inline h-5 w-5" style={{ color: "var(--bad)" }} />}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <div className="pop-in mt-3" role="status">
          <p className="text-sm leading-relaxed text-dim">
            {picked === target.id
              ? L(lang, `صح! دي ${target.nameAr} (${target.countryAr}) عند ${latLabel(lang, target.lat)} و${lngLabel(lang, target.lng)}.`,
                  `Correct! That is ${target.nameEn}, ${target.countryEn}, at ${latLabel(lang, target.lat)}, ${lngLabel(lang, target.lng)}.`)
              : L(lang, `مش دي — الإحداثيات دي بتاعة ${target.nameAr} (${target.countryAr}). قارن أنصاف الكرة والرقمين قبل ما تختار المرة الجاية.`,
                  `Not that one — these coordinates belong to ${target.nameEn}, ${target.countryEn}. Compare the hemispheres and both numbers before choosing next time.`)}
          </p>
          <button type="button" onClick={() => { setPicked(null); setRound((r) => r + 1); }}
            className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Play className="h-5 w-5" /> {L(lang, "مدينة جديدة", "New city")}
          </button>
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Station 3 — time zones: two cities, one Cairo clock.
// ------------------------------------------------------------------
function CityPicker({ lang, label, value, onChange }: {
  lang: Lang;
  label: string;
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <label className="block flex-1">
      <span className="text-sm font-bold text-ink">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-bg px-3 font-display font-bold text-ink">
        {CITIES.map((c) => (
          <option key={c.id} value={c.id}>{L(lang, c.nameAr, c.nameEn)}</option>
        ))}
      </select>
    </label>
  );
}

function TimeZones({ lang, onDiff }: { lang: Lang; onDiff: (diff: number) => void }) {
  const [aId, setAId] = useState("cairo");
  const [bId, setBId] = useState("tokyo");
  const [cairoHour, setCairoHour] = useState(12);
  const a = cityById(aId);
  const b = cityById(bId);
  const cairo = cityById("cairo");
  const diff = Math.abs(a.utc - b.utc);
  const solarDiffHours = Math.abs(a.lng - b.lng) / 15;

  const choose = (which: "a" | "b", id: string) => {
    const nextA = which === "a" ? cityById(id) : a;
    const nextB = which === "b" ? cityById(id) : b;
    if (which === "a") setAId(id); else setBId(id);
    onDiff(Math.abs(nextA.utc - nextB.utc));
  };

  const localOf = (c: City) => clockLabel(lang, cairoHour + (c.utc - cairo.utc));
  const dayNote = (shift: number) =>
    shift === 0 ? "" : shift > 0
      ? L(lang, " (اليوم اللي بعده)", " (next day)")
      : L(lang, " (اليوم اللي قبله)", " (previous day)");

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Clock className="h-5 w-5 text-accent" />
        {L(lang, "فروق التوقيت حول العالم", "Time differences around the world")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "الأرض بتلف ٣٦٠° في ٢٤ ساعة، يعني كل ١٥° خط طول بساعة واحدة، وكل درجة واحدة بأربع دقائق من وقت الشمس. عشان كده العالم متقسم مناطق زمنية: كل ما تروح شرقًا الساعة تتقدم، وكل ما تروح غربًا تتأخر. اختر مدينتين وحرّك ساعة القاهرة:",
          "Earth turns 360° in 24 hours, so every 15° of longitude is one hour, and every single degree is four minutes of solar time. That is why the world is split into time zones: go east and the clock moves forward, go west and it falls back. Pick two cities and move the Cairo clock:")}
      </p>

      <div className="mt-3 flex gap-2">
        <CityPicker lang={lang} label={L(lang, "المدينة الأولى", "First city")} value={aId} onChange={(id) => choose("a", id)} />
        <CityPicker lang={lang} label={L(lang, "المدينة التانية", "Second city")} value={bId} onChange={(id) => choose("b", id)} />
      </div>

      <label className="mt-3 block">
        <span className="flex justify-between text-sm font-bold text-ink">
          <span>{L(lang, "الساعة في القاهرة دلوقتي", "The time in Cairo now")}</span>
          <span dir="ltr">{clockLabel(lang, cairoHour).time}</span>
        </span>
        <input type="range" min={0} max={23} step={1} value={cairoHour}
          aria-label={L(lang, "الساعة في القاهرة", "The hour in Cairo")}
          onChange={(e) => setCairoHour(Number(e.target.value))}
          className="mt-1 w-full" />
      </label>

      <div className="mt-2 grid grid-cols-2 gap-2 text-center">
        {[a, b].map((c, i) => {
          const local = localOf(c);
          return (
            <div key={`${c.id}-${i}`} className="rounded-2xl border border-line bg-bg px-2 py-3">
              <p className="font-display text-sm font-black text-ink">{L(lang, c.nameAr, c.nameEn)}</p>
              <p className="text-[11px] font-bold text-dim">{utcLabel(lang, c.utc)} · {lngLabel(lang, c.lng)}</p>
              <p className="mt-1 font-display text-2xl font-black" dir="ltr" style={{ color: c.color }}>{local.time}</p>
              <p className="text-xs font-bold text-dim">{dayNote(local.dayShift) || L(lang, "نفس اليوم", "same day")}</p>
            </div>
          );
        })}
      </div>

      <p className="mt-3 text-sm leading-relaxed text-dim" role="status">
        {L(lang,
          `فرق التوقيت الرسمي بين ${a.nameAr} و${b.nameAr}: ${fmtDec(lang, diff, diff % 1 === 0 ? 0 : 1)} ساعة. وفرق خطي الطول ${fmtDec(lang, Math.abs(a.lng - b.lng), 0)}° يعني فرق وقت شمسي ${fmtDec(lang, solarDiffHours, 1)} ساعة — قريب من الرسمي، لأن حدود المناطق الزمنية بتترسم على حدود الدول مش على خطوط مستقيمة.`,
          `The official time difference between ${a.nameEn} and ${b.nameEn} is ${diff} hours. Their longitudes differ by ${Math.abs(a.lng - b.lng).toFixed(0)}°, a solar-time difference of ${solarDiffHours.toFixed(1)} hours — close to the official one, because time-zone borders follow country borders, not straight lines.`)}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-dim">
        {L(lang, "الأرقام دي بالتوقيت القياسي؛ دول كتير بتقدّم الساعة ساعة في الصيف (التوقيت الصيفي) فالفرق ممكن يزيد أو يقل ساعة حسب الموسم.",
          "These figures use standard time; many countries move the clock one hour forward in summer (daylight saving), so the difference can shift by an hour with the season.")}
      </p>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 4 — scale & distance: real kilometres, map centimetres.
// ------------------------------------------------------------------
const SCALES = [5_000_000, 10_000_000, 25_000_000, 50_000_000];

interface ScaleProblem { cm: number; denom: number }
const SCALE_PROBLEMS: ScaleProblem[] = [
  { cm: 4, denom: 10_000_000 },
  { cm: 6, denom: 5_000_000 },
  { cm: 3, denom: 25_000_000 },
  { cm: 8, denom: 50_000_000 },
  { cm: 5, denom: 20_000_000 },
  { cm: 7, denom: 10_000_000 },
];
const problemKm = (p: ScaleProblem) => (p.cm * p.denom) / 100_000;

function ScaleDistance({ lang, solved, onSolved }: {
  lang: Lang;
  solved: number[];
  onSolved: (i: number) => void;
}) {
  const [aId, setAId] = useState("cairo");
  const [bId, setBId] = useState("london");
  const [scale, setScale] = useState(25_000_000);
  const [problemIdx, setProblemIdx] = useState(0);
  const [pickedKm, setPickedKm] = useState<number | null>(null);
  const a = cityById(aId);
  const b = cityById(bId);
  const km = distanceKm(a.lat, a.lng, b.lat, b.lng);
  const mapCm = (km * 100_000) / scale;

  const problem = SCALE_PROBLEMS[problemIdx % SCALE_PROBLEMS.length] as ScaleProblem;
  const answerKm = problemKm(problem);
  const options = useMemo(
    () => shuffle([answerKm, answerKm * 10, answerKm / 10, answerKm * 2]),
    [answerKm],
  );

  const pickOption = (value: number) => {
    if (pickedKm !== null) return;
    setPickedKm(value);
    if (value === answerKm) onSolved(problemIdx % SCALE_PROBLEMS.length);
  };

  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <Ruler className="h-5 w-5 text-accent" />
        {L(lang, "مقياس الرسم والمسافات", "Map scale & distances")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(lang, "مقياس الرسم بيقول كل سنتيمتر على الخريطة يساوي قد إيه على الأرض: مقياس ١ : ١٠٬٠٠٠٬٠٠٠ يعني السنتيمتر الواحد يساوي ١٠٠ كم حقيقية. اختر مدينتين وشوف المسافة الحقيقية بينهما وطولها على الخريطة:",
          "A map scale says what each centimetre on the map equals on the ground: 1 : 10,000,000 means one centimetre equals 100 real kilometres. Pick two cities and see the real distance between them and its length on the map:")}
      </p>

      <div className="mt-3 flex gap-2">
        <CityPicker lang={lang} label={L(lang, "من", "From")} value={aId} onChange={setAId} />
        <CityPicker lang={lang} label={L(lang, "إلى", "To")} value={bId} onChange={setBId} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "المسافة الحقيقية (خط مستقيم)", "Real distance (straight line)")}</p>
          <p className="font-display text-lg font-black" style={{ color: "var(--accent)" }}>
            {fmtNum(lang, Math.round(km))} {L(lang, "كم", "km")}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-bg px-2 py-2">
          <p className="text-[11px] font-black text-dim">{L(lang, "طولها على الخريطة", "Its length on the map")}</p>
          <p className="font-display text-lg font-black text-ink">
            {fmtDec(lang, mapCm, 1)} {L(lang, "سم", "cm")}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {SCALES.map((s) => (
          <button key={s} type="button" aria-pressed={scale === s} onClick={() => setScale(s)}
            className="min-h-11 rounded-full px-4 font-display text-sm font-black"
            style={{
              background: scale === s ? "var(--accent)" : "var(--surface-2)",
              color: scale === s ? "#fff" : "var(--dim)",
            }}>
            <span dir="ltr">1 : {fmtNum(lang, s)}</span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-dim">
        {L(lang,
          `عند مقياس ١ : ${fmtNum(lang, scale)} كل سنتيمتر يساوي ${fmtNum(lang, scale / 100_000)} كم، فمسافة ${fmtNum(lang, Math.round(km))} كم بتترسم ${fmtDec(lang, mapCm, 1)} سم. كل ما الرقم التاني كبر، الخريطة صغّرت مساحة أكبر في ورقة أصغر وتفاصيل أقل.`,
          `At 1 : ${scale.toLocaleString("en-US")} each centimetre equals ${scale / 100_000} km, so ${Math.round(km).toLocaleString("en-US")} km is drawn as ${mapCm.toFixed(1)} cm. The bigger the second number, the more land fits on a smaller page with fewer details.`)}
      </p>

      <div className="mt-4 rounded-2xl border border-line bg-bg p-3">
        <p className="flex items-center gap-1.5 font-display text-sm font-black text-ink">
          <Ruler className="h-4 w-4 text-accent" />
          {L(lang, "مسألة المسطرة", "The ruler problem")}
          <span className="ms-auto text-xs font-bold text-dim">
            {fmtNum(lang, solved.length)}/{fmtNum(lang, SCALE_PROBLEMS.length)}
          </span>
        </p>
        <p className="mt-1 text-sm leading-relaxed text-dim">
          {L(lang,
            `قست بالمسطرة على خريطة مقياسها ١ : ${fmtNum(lang, problem.denom)} فطلعت المسافة بين مدينتين ${fmtNum(lang, problem.cm)} سم. المسافة الحقيقية كام كيلومتر؟`,
            `You measure with a ruler on a 1 : ${problem.denom.toLocaleString("en-US")} map and the distance between two cities is ${problem.cm} cm. What is the real distance in kilometres?`)}
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {options.map((value) => {
            const isAnswer = value === answerKm;
            const isPicked = pickedKm === value;
            return (
              <button key={value} type="button" onClick={() => pickOption(value)} disabled={pickedKm !== null}
                className="min-h-11 rounded-2xl border-2 px-3 font-display text-sm font-bold text-ink"
                style={{
                  borderColor: pickedKm !== null && isAnswer ? "var(--good)" : isPicked ? "var(--bad)" : "var(--border)",
                  background: pickedKm !== null && isAnswer ? "var(--good-soft)" : isPicked ? "var(--bad-soft)" : "var(--surface)",
                }}>
                {fmtNum(lang, value)} {L(lang, "كم", "km")}
                {pickedKm !== null && isAnswer && <Check className="ms-1 inline h-4 w-4" style={{ color: "var(--good)" }} />}
                {isPicked && !isAnswer && <X className="ms-1 inline h-4 w-4" style={{ color: "var(--bad)" }} />}
              </button>
            );
          })}
        </div>
        {pickedKm !== null && (
          <div className="pop-in mt-2" role="status">
            <p className="text-sm leading-relaxed text-dim">
              {L(lang,
                `${pickedKm === answerKm ? "صح! " : ""}الحل: كل سنتيمتر يساوي ${fmtNum(lang, problem.denom / 100_000)} كم، فالمسافة = ${fmtNum(lang, problem.cm)} × ${fmtNum(lang, problem.denom / 100_000)} = ${fmtNum(lang, answerKm)} كم.`,
                `${pickedKm === answerKm ? "Correct! " : ""}Working: each centimetre equals ${problem.denom / 100_000} km, so the distance = ${problem.cm} × ${problem.denom / 100_000} = ${answerKm.toLocaleString("en-US")} km.`)}
            </p>
            <button type="button" onClick={() => { setPickedKm(null); setProblemIdx((i) => i + 1); }}
              className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
              <Play className="h-5 w-5" /> {L(lang, "مسألة جديدة", "New problem")}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------
// Station 5 — learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: Array<{ ar: string; en: string; bodyAr: string; bodyEn: string }> = [
  {
    ar: "خطوط العرض والطول — عنوان كل مكان", en: "Latitude & longitude — every place's address",
    bodyAr: "دوائر العرض خطوط وهمية حوالين الأرض موازية لخط الاستواء، بتقيس البعد عنه شمالًا أو جنوبًا من ٠° عند الاستواء ل٩٠° عند القطبين. وخطوط الطول أنصاف دوائر من قطب لقطب، بتقيس البعد عن خط جرينتش شرقًا أو غربًا لحد ١٨٠°. برقمين بس — زي ٣٠٫٠٤° شمالًا و٣١٫٢٤° شرقًا للقاهرة — أي مكان على الكوكب بيبقى عنوانه معروف بالظبط، وده أساس كل خريطة وكل نظام ملاحة.",
    bodyEn: "Parallels of latitude are imaginary circles around Earth parallel to the equator, measuring distance from it north or south, from 0° at the equator to 90° at the poles. Meridians of longitude are half-circles from pole to pole, measuring distance from Greenwich east or west up to 180°. With just two numbers — like Cairo's 30.04° N, 31.24° E — any place on the planet has an exact address, and that is the basis of every map and navigation system.",
  },
  {
    ar: "خط الاستواء وأنصاف الكرة", en: "The equator and the hemispheres",
    bodyAr: "خط الاستواء أطول دائرة عرض (حوالي ٤٠٬٠٠٠ كم) وبيقسم الأرض نصفين شمالي وجنوبي. وخط جرينتش مع خط ١٨٠° بيقسموها نصفين شرقي وغربي. كده أي مدينة ليها ربع كرة: القاهرة شمالية شرقية، وسيدني جنوبية شرقية، وريو جنوبية غربية. وكل ما بعدت عن الاستواء الجو بيبرد عمومًا، لأن أشعة الشمس بتوصل مائلة وبتتوزع على مساحة أكبر.",
    bodyEn: "The equator is the longest parallel (about 40,000 km) and splits Earth into northern and southern halves. Greenwich together with the 180° line splits it into eastern and western halves. So every city has a quarter: Cairo is north-east, Sydney south-east, Rio south-west. And the farther from the equator, the cooler it generally gets, because sunlight arrives at a slant and spreads over a larger area.",
  },
  {
    ar: "ليه خط جرينتش هو الصفر؟", en: "Why is Greenwich zero?",
    bodyAr: "خط الطول صفر بيعدي على مرصد جرينتش في لندن. سنة ١٨٨٤ اجتمع مندوبون من ٢٥ دولة في واشنطن واختاروه خطًا رئيسيًا عالميًا، لأن أغلب خرائط الملاحة البحرية وقتها كانت أصلًا محسوبة منه. الخط اختيار بشري متفق عليه — الطبيعة ما رسمتش خط صفر — لكن الاتفاق عليه خلّى كل الخرائط والساعات تتكلم لغة واحدة. ومنه بيتحسب التوقيت العالمي UTC.",
    bodyEn: "Longitude zero passes through the Royal Observatory at Greenwich in London. In 1884 delegates from 25 countries met in Washington and chose it as the world's prime meridian, because most sea charts of the time were already reckoned from it. The line is a human agreement — nature drew no zero line — but agreeing on it made every map and clock speak one language. World time, UTC, is counted from it.",
  },
  {
    ar: "ليه المناطق الزمنية؟", en: "Why time zones?",
    bodyAr: "قبل السكك الحديدية كل مدينة كانت بتظبط ساعتها على شمسها هي: الظهر لما الشمس في أعلى نقطة. لما القطارات وصلت المدن ببعض، الفروق الصغيرة بقت فوضى في المواعيد. فاتقسم العالم ٢٤ منطقة زمنية تقريبًا، كل واحدة ١٥° خط طول بساعة واحدة. الحدود بتتلوى مع حدود الدول — والصين كلها على توقيت واحد رغم اتساعها، والهند على نصف ساعة زيادة (UTC+٥:٣٠) زي ما شفت في نيودلهي.",
    bodyEn: "Before railways, every town set its clock by its own sun: noon when the sun stood highest. When trains linked towns together, the small differences became timetable chaos. So the world was divided into about 24 time zones, each 15° of longitude wide, one hour each. The borders bend along country borders — all of China keeps one time despite its width, and India sits on a half-hour offset (UTC+5:30), as you saw with New Delhi.",
  },
  {
    ar: "مقياس الرسم — الخريطة المصغرة بأمانة", en: "Map scale — shrinking honestly",
    bodyAr: "مقياس الرسم نسبة بين المسافة على الخريطة والمسافة الحقيقية بنفس الوحدة: ١ : ١٠٠٬٠٠٠ يعني كل سنتيمتر على الورق يساوي ١٠٠٬٠٠٠ سم = كيلومتر واحد على الأرض. الخرائط كبيرة المقياس (رقم تاني صغير) بتورّي حيًّا واحدًا بتفاصيله، وصغيرة المقياس بتورّي قارة كاملة في صفحة. وكل خريطة فيها مقياس خطي مرسوم يقدر يقيس حتى لو الصورة اتكبرت أو اتصغرت في الطباعة.",
    bodyEn: "A map scale is the ratio between distance on the map and real distance in the same unit: 1 : 100,000 means each centimetre on paper equals 100,000 cm = one kilometre on the ground. Large-scale maps (small second number) show one neighbourhood in detail; small-scale maps show a whole continent on a page. And every map carries a drawn bar scale that still measures correctly even if the image is enlarged or shrunk in printing.",
  },
  {
    ar: "إسقاطات الخرائط ونظام GPS", en: "Map projections & GPS",
    bodyAr: "الأرض كرة، والورقة مسطحة — فمفيش خريطة مسطحة تقدر تحافظ على المساحات والأشكال والمسافات كلها صح في نفس الوقت، وكل إسقاط بيختار يضحي بإيه: إسقاط مركاتور بيحافظ على الاتجاهات للملاحة لكنه بيكبّر جرينلاند لحد ما تبان بحجم أفريقيا وهي أصغر منها ١٤ مرة. أما GPS فبيحسب إحداثياتك من إشارات أقمار صناعية: بيقيس زمن وصول إشارة كل قمر، ومن أربع أقمار على الأقل بيحدد مكانك بالمتر.",
    bodyEn: "Earth is a sphere and paper is flat — so no flat map can keep areas, shapes and distances all true at once, and every projection chooses what to sacrifice: Mercator keeps directions true for navigation but inflates Greenland until it looks Africa's size, though it is 14 times smaller. GPS instead computes your coordinates from satellite signals: it times each satellite's signal, and from at least four satellites fixes your position to within metres.",
  },
];

function LearnCards({ lang, read, onRead }: { lang: Lang; read: number[]; onRead: (i: number) => void }) {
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
// Station 6 — the final quiz (8 questions, numbers computed).
// ------------------------------------------------------------------
interface QuizOption { ar: string; en: string }
interface QuizQ { textAr: string; textEn: string; options: QuizOption[]; answer: number }

function makeQuiz(): QuizQ[] {
  const qs: QuizQ[] = [];
  const withAnswer = (right: QuizOption, wrongs: QuizOption[]): { options: QuizOption[]; answer: number } => {
    const options = shuffle([right, ...wrongs.slice(0, 3)]);
    return { options, answer: options.indexOf(right) };
  };
  const pickCity = (pool: City[]) => pool[Math.floor(Math.random() * pool.length)] as City;

  // 1) Hemisphere combination of a random city.
  {
    const c = pickCity(CITIES);
    const combo = (lat: number, lng: number): QuizOption => ({
      ar: `${lat >= 0 ? "شمالي" : "جنوبي"} ${lng >= 0 ? "شرقي" : "غربي"}`,
      en: `${lat >= 0 ? "Northern" : "Southern"} ${lng >= 0 ? "Eastern" : "Western"}`,
    });
    const { options, answer } = withAnswer(combo(c.lat, c.lng), [
      combo(-c.lat, c.lng), combo(c.lat, -c.lng), combo(-c.lat, -c.lng),
    ]);
    qs.push({
      textAr: `${c.nameAr} عند ${latLabel("ar", c.lat)} و${lngLabel("ar", c.lng)}. هي في أي ربع من الكرة الأرضية؟`,
      textEn: `${c.nameEn} is at ${latLabel("en", c.lat)}, ${lngLabel("en", c.lng)}. Which quarter of the globe is it in?`,
      options, answer,
    });
  }
  // 2) Time difference between two random cities.
  {
    const a = pickCity(CITIES);
    let b = pickCity(CITIES);
    while (b.id === a.id) b = pickCity(CITIES);
    const diff = Math.abs(a.utc - b.utc);
    const hrs = (n: number): QuizOption => ({
      ar: `${fmtDec("ar", n, n % 1 === 0 ? 0 : 1)} ساعة`,
      en: `${n} hours`,
    });
    const { options, answer } = withAnswer(hrs(diff), [hrs(diff + 2), hrs(Math.max(1, diff - 2)), hrs(diff + 5)]);
    qs.push({
      textAr: `${a.nameAr} توقيتها ${utcLabel("ar", a.utc)} و${b.nameAr} توقيتها ${utcLabel("ar", b.utc)}. فرق التوقيت بينهما كام ساعة؟`,
      textEn: `${a.nameEn} keeps ${utcLabel("en", a.utc)} and ${b.nameEn} keeps ${utcLabel("en", b.utc)}. What is the time difference between them?`,
      options, answer,
    });
  }
  // 3) Solar time per degree of longitude.
  {
    const { options, answer } = withAnswer(
      { ar: "٤ دقائق", en: "4 minutes" },
      [
        { ar: "دقيقة واحدة", en: "1 minute" },
        { ar: "١٥ دقيقة", en: "15 minutes" },
        { ar: "ساعة كاملة", en: "A whole hour" },
      ],
    );
    qs.push({
      textAr: "الأرض بتلف ٣٦٠° في ٢٤ ساعة. كل درجة خط طول واحدة تساوي كام من وقت الشمس؟",
      textEn: "Earth turns 360° in 24 hours. How much solar time is one degree of longitude worth?",
      options, answer,
    });
  }
  // 4) Scale conversion, computed.
  {
    const p = SCALE_PROBLEMS[Math.floor(Math.random() * SCALE_PROBLEMS.length)] as ScaleProblem;
    const km = problemKm(p);
    const opt = (n: number): QuizOption => ({ ar: `${fmtNum("ar", n)} كم`, en: `${n.toLocaleString("en-US")} km` });
    const { options, answer } = withAnswer(opt(km), [opt(km * 10), opt(km / 10), opt(km * 2)]);
    qs.push({
      textAr: `على خريطة مقياسها ١ : ${fmtNum("ar", p.denom)} قست ${fmtNum("ar", p.cm)} سم بين مدينتين. المسافة الحقيقية؟`,
      textEn: `On a 1 : ${p.denom.toLocaleString("en-US")} map you measure ${p.cm} cm between two cities. The real distance?`,
      options, answer,
    });
  }
  // 5) The equator's latitude.
  {
    const { options, answer } = withAnswer(
      { ar: "٠°", en: "0°" },
      [{ ar: "٩٠°", en: "90°" }, { ar: "١٨٠°", en: "180°" }, { ar: "٢٣٫٥°", en: "23.5°" }],
    );
    qs.push({
      textAr: "خط عرض خط الاستواء كام؟",
      textEn: "What is the latitude of the equator?",
      options, answer,
    });
  }
  // 6) East or west of Cairo?
  {
    const cairo = cityById("cairo");
    const east = CITIES.filter((c) => c.lng > cairo.lng + 10);
    const west = CITIES.filter((c) => c.lng < cairo.lng - 10);
    const c = pickCity([...east, ...west]);
    const isEast = c.lng > cairo.lng;
    const { options, answer } = withAnswer(
      isEast ? { ar: "شرق القاهرة", en: "East of Cairo" } : { ar: "غرب القاهرة", en: "West of Cairo" },
      [
        isEast ? { ar: "غرب القاهرة", en: "West of Cairo" } : { ar: "شرق القاهرة", en: "East of Cairo" },
        { ar: "على نفس خط طول القاهرة بالظبط", en: "Exactly on Cairo's longitude" },
        { ar: "ماينفعش نعرف من خط الطول", en: "Longitude cannot tell us" },
      ],
    );
    qs.push({
      textAr: `${c.nameAr} خط طولها ${lngLabel("ar", c.lng)}، والقاهرة خط طولها ${lngLabel("ar", cairo.lng)}. ${c.nameAr} فين بالنسبة للقاهرة؟`,
      textEn: `${c.nameEn}'s longitude is ${lngLabel("en", c.lng)} and Cairo's is ${lngLabel("en", cairo.lng)}. Where is ${c.nameEn} relative to Cairo?`,
      options, answer,
    });
  }
  // 7) Clock in another city when it is noon in Cairo.
  {
    const cairo = cityById("cairo");
    const c = pickCity(CITIES.filter((x) => x.id !== "cairo" && x.utc % 1 === 0));
    const local = clockLabel("en", 12 + (c.utc - cairo.utc));
    const opt = (hours: number): QuizOption => {
      const s = clockLabel("en", hours).time;
      return { ar: arDigits(s), en: s };
    };
    const base = 12 + (c.utc - cairo.utc);
    const { options, answer } = withAnswer(opt(base), [opt(base + 2), opt(base - 2), opt(12 - (c.utc - cairo.utc))]);
    void local;
    qs.push({
      textAr: `الساعة ١٢ الظهر في القاهرة (${utcLabel("ar", cairo.utc)}). الساعة كام في ${c.nameAr} (${utcLabel("ar", c.utc)})؟`,
      textEn: `It is 12:00 noon in Cairo (${utcLabel("en", cairo.utc)}). What time is it in ${c.nameEn} (${utcLabel("en", c.utc)})?`,
      options, answer,
    });
  }
  // 8) Longitude range / the 180 line.
  {
    const { options, answer } = withAnswer(
      { ar: "١٨٠° شرقًا أو غربًا", en: "180° east or west" },
      [
        { ar: "٩٠° شرقًا أو غربًا", en: "90° east or west" },
        { ar: "٣٦٠° شرقًا", en: "360° east" },
        { ar: "٢٣٫٥° شرقًا أو غربًا", en: "23.5° east or west" },
      ],
    );
    qs.push({
      textAr: "أبعد خط طول عن خط جرينتش بيبقى كام، وهو خط تغيير التاريخ الدولي؟",
      textEn: "What is the farthest longitude from Greenwich, the International Date Line?",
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
      await api.recordChallengeResult({ token: token ?? undefined, kind: "mapscoords", correct: args.correct, total: args.total, durationSec: args.durationSec, localDate: localToday() }),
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
            {L(lang, "٨ أسئلة عن الإحداثيات وأنصاف الكرة وفروق التوقيت ومقياس الرسم — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on coordinates, hemispheres, time differences and map scale — every correct answer earns 2 real account points.")}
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
export function MapsWorkshopScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<MapsStore>(() => loadStore());

  const update = (fn: (s: MapsStore) => MapsStore) => {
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
          <Compass className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "ورشة الخرائط وخطوط الطول والعرض", "Maps & Coordinates Workshop")}</span>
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
            {L(lang, "كل مكان على الأرض ليه عنوان من رقمين، وكل ساعة على الكوكب مربوطة بخط طول. حدّد مدن العالم بإحداثياتها الحقيقية، واعرف المدينة من عنوانها بس، وقارن الساعات بين القاهرة وطوكيو ولوس أنجلوس، وقِس المسافات بالمسطرة ومقياس الرسم. ٦ تحديات ووراهم شارة «رسّام الخرائط».",
              "Every place on Earth has an address of two numbers, and every clock on the planet hangs on a line of longitude. Locate the world's cities by their real coordinates, name a city from its address alone, compare the clocks of Cairo, Tokyo and Los Angeles, and measure distances with a ruler and a map scale. Six challenges guard the “Cartographer” badge.")}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Flag className="h-4 w-4 shrink-0 text-accent" />
            <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div className="h-2.5 rounded-full transition-all duration-500" style={{ width: `${(doneCount / CHALLENGES.length) * 100}%`, background: "var(--accent)" }} />
            </div>
            <span className="text-sm font-bold text-dim">{fmtNum(lang, doneCount)}/{fmtNum(lang, CHALLENGES.length)}</span>
          </div>
          {allDone && (
            <p className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-ink" style={{ background: "var(--gold-soft)" }} role="status">
              <Award className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
              {L(lang, "شارة «رسّام الخرائط» — خلّصت التحديات الستة كلها!", "The “Cartographer” badge — you finished all six challenges!")}
            </p>
          )}
        </section>

        <CoordinateMap lang={lang} visited={store.citiesVisited}
          onVisit={(id) => update((s) => (s.citiesVisited.includes(id) ? s : { ...s, citiesVisited: [...s.citiesVisited, id] }))} />
        <FindCity lang={lang}
          onCorrect={() => update((s) => ({ ...s, findCorrect: s.findCorrect + 1 }))} />
        <TimeZones lang={lang}
          onDiff={(diff) => update((s) => (diff > s.maxTimeDiff ? { ...s, maxTimeDiff: diff } : s))} />
        <ScaleDistance lang={lang} solved={store.scaleSolved}
          onSolved={(i) => update((s) => (s.scaleSolved.includes(i) ? s : { ...s, scaleSolved: [...s.scaleSolved, i] }))} />
        <LearnCards lang={lang} read={store.cardsRead}
          onRead={(i) => update((s) => (s.cardsRead.includes(i) ? s : { ...s, cardsRead: [...s.cardsRead, i] }))} />
        <FinalQuiz lang={lang} token={token}
          onScore={(sc) => update((s) => ({ ...s, quizBest: Math.max(s.quizBest, sc) }))} />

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
            {L(lang, "درجة خط عرض واحدة تساوي حوالي ١١١ كم على الأرض في أي مكان — عشان كده الإحداثيات بتقيس المسافات كمان.", "One degree of latitude is about 111 km on the ground anywhere — which is why coordinates can measure distances too.")}
          </p>
        </section>
      </div>
    </main>
  );
}
