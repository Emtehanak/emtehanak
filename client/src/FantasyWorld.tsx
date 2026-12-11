// بناء عالم خيالي وخرائطه — fantasy world & map builder.
// (Wow queue #14 of 14, 2026-12-11.) Paint your own fantasy world
// on an 18×12 map: oceans, plains, forests, mountains, rivers,
// deserts, cities, castles, ports and a volcano — or generate a
// continent with one dice roll. Name your places, read the auto
// legend, meet the world's legend and characters woven from YOUR
// map, and save worlds to a device library. Six learn cards, six
// challenges, 8-question final quiz (kind "fantasyworld"),
// badge «رسّام العوالم».
import { useRef, useState } from "react";
import {
  Castle, Compass, Dices, Eraser, Map as MapIcon, Mountain,
  Save, Sparkles, Trash2, Trees, Waves,
} from "lucide-react";
import {
  L, StationShell, WowScreenShell,
  flagChallenge, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

const COLS = 18;
const ROWS = 12;
type Tile = "~" | "." | "f" | "m" | "r" | "d" | "c" | "k" | "p" | "v";
const TOOLS: { id: Tile; ar: string; en: string; glyph: string; bg: string }[] = [
  { id: "~", ar: "بحر", en: "Sea", glyph: "≈", bg: "#4aa3c7" },
  { id: ".", ar: "سهول", en: "Plains", glyph: "·", bg: "#a8d08d" },
  { id: "f", ar: "غابة", en: "Forest", glyph: "♣", bg: "#2e7d46" },
  { id: "m", ar: "جبال", en: "Mountains", glyph: "▲", bg: "#8d99ae" },
  { id: "r", ar: "نهر", en: "River", glyph: "≋", bg: "#7ec8e3" },
  { id: "d", ar: "صحراء", en: "Desert", glyph: "∴", bg: "#ecd9a0" },
  { id: "c", ar: "مدينة", en: "City", glyph: "⌂", bg: "#c97b12" },
  { id: "k", ar: "قلعة", en: "Castle", glyph: "♜", bg: "#5d4a7a" },
  { id: "p", ar: "ميناء", en: "Port", glyph: "⚓", bg: "#2471a3" },
  { id: "v", ar: "بركان", en: "Volcano", glyph: "🌋", bg: "#c93a3a" },
];
const tileDef = (t: Tile) => TOOLS.find((x) => x.id === t) ?? TOOLS[1]!;
interface Place { x: number; y: number; name: string }
interface World { name: string; grid: string[]; places: Place[] }
const WORLDS_KEY = "emtehanak-fantasy-worlds-v1";
function loadWorlds(): World[] {
  try {
    const raw = localStorage.getItem(WORLDS_KEY);
    if (!raw) return [];
    const p = JSON.parse(raw) as World[];
    return Array.isArray(p) ? p.filter((w) => w && Array.isArray(w.grid)) : [];
  } catch { return []; }
}
function generateContinent(): string[] {
  // Value-noise-ish continent: random height field smoothed by
  // neighbour averaging, then thresholds to biomes.
  let h = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => Math.random()));
  for (let pass = 0; pass < 3; pass++) {
    h = h.map((row, y) => row.map((v, x) => {
      const n = [v,
        h[y]?.[x - 1] ?? v, h[y]?.[x + 1] ?? v,
        h[y - 1]?.[x] ?? v, h[y + 1]?.[x] ?? v];
      return n.reduce((a, b) => a + b, 0) / n.length;
    }));
  }
  const grid: string[][] = h.map((row, y) => row.map((v, x) => {
    const edge = Math.min(x, COLS - 1 - x, y, ROWS - 1 - y) / 4;
    const height = v + edge * 0.34 - 0.12;
    if (height < 0.42) return "~";
    if (height > 0.86) return "m";
    if (height > 0.74) return Math.random() < 0.6 ? "f" : "m";
    if (y > ROWS * 0.72 && Math.random() < 0.45) return "d";
    return Math.random() < 0.34 ? "f" : ".";
  }));
  // A river from a mountain to the sea (greedy downhill walk).
  const mountains: [number, number][] = [];
  grid.forEach((row, y) => row.forEach((c, x) => { if (c === "m") mountains.push([x, y]); }));
  if (mountains.length) {
    let [x, y] = mountains[Math.floor(Math.random() * mountains.length)] ?? [9, 6];
    for (let step = 0; step < 26; step++) {
      if (grid[y]?.[x] !== "m") grid[y]![x] = "r";
      const dirs: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const next = dirs
        .map(([dx, dy]) => [x + dx, y + dy] as [number, number])
        .filter(([nx, ny]) => nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS)
        .sort((a, b) => (h[a[1]]?.[a[0]] ?? 0) - (h[b[1]]?.[b[0]] ?? 0))[0];
      if (!next) break;
      [x, y] = next;
      if (grid[y]?.[x] === "~") break;
    }
  }
  // Scatter a city, castle and port on land/coast.
  const land: [number, number][] = [];
  grid.forEach((row, y) => row.forEach((c, x) => {
    if (c === "." || c === "f") land.push([x, y]);
  }));
  const place = (tile: string) => {
    if (!land.length) return;
    const idx = Math.floor(Math.random() * land.length);
    const [x, y] = land.splice(idx, 1)[0] ?? [0, 0];
    grid[y]![x] = tile;
  };
  place("c"); place("c"); place("k"); place("p");
  return grid.map((row) => row.join(""));
}

const LEARN: LearnCard[] = [
  { ar: "عناصر الخريطة", en: "Map elements",
    bAr: "أي خريطة محترمة فيها عنوان وبوصلة (اتجاه الشمال) ومقياس رسم ومفتاح رموز بيشرح العلامات. من غيرهم الخريطة صورة حلوة بس مش أداة تنقّل.",
    bEn: "Every proper map has a title, a compass (north), a scale, and a legend explaining symbols. Without them a map is a pretty picture, not a navigation tool." },
  { ar: "مقياس الرسم", en: "Map scale",
    bAr: "مقياس الرسم بيقول كل سنتيمتر على الخريطة يساوي كام في الحقيقة. خريطة عالم خيالي بمقياس ١:١٠٠٠٠٠٠ يعني السنتيمتر الواحد ١٠ كيلومتر في عالمك — رحلة يوم كامل مشيًا.",
    bEn: "Scale says what each centimetre on the map equals in reality. A fantasy map at 1:1,000,000 means one centimetre is 10 km in your world — a full day's walk." },
  { ar: "ليه الأنهار بتنزل من الجبال؟", en: "Why rivers flow from mountains",
    bAr: "الماء بيجري من العالي للواطي بفعل الجاذبية، فالأنهار بتتولد في الجبال والأمطار وتصب في البحار والبحيرات. عشان كده خريطتك الواقعية ترسم النهر من الجبل للبحر مش العكس.",
    bEn: "Water flows downhill by gravity, so rivers are born in mountains and rain and end in seas and lakes. A realistic map draws the river from mountain to sea, never the reverse." },
  { ar: "المدن على الماء", en: "Cities on water",
    bAr: "أغلب مدن العالم الكبيرة على نهر أو بحر: الماء شرب وزراعة ونقل وتجارة. في عالمك، حط المدن والمواني على الأنهار والسواحل وهتبقى قصتك مقنعة جغرافيًا.",
    bEn: "Most great world cities sit on a river or sea: water means drink, farming, transport and trade. In your world, place cities and ports on rivers and coasts and your story becomes geographically convincing." },
  { ar: "بناء العالم في القصص", en: "World-building in stories",
    bAr: "كتّاب الفانتازيا بيبنوا الجغرافيا قبل الحكاية: الجبال بتعزل الممالك، والصحرا بتخلي قوافل، والبحر بيصنع قراصنة وتجار. الخريطة مش زينة — هي محرك أحداث.",
    bEn: "Fantasy writers build geography before story: mountains isolate kingdoms, deserts create caravans, seas create pirates and merchants. The map is not decoration — it is an event engine." },
  { ar: "أسماء الأماكن", en: "Place names",
    bAr: "اسم المكان بيحكي قصته: «ميناء النور» غير «وادي الظلال». اختار أسماء من طبيعة المكان أو حدث تاريخي أو بطل أسطوري، وخلي لغة الأسماء متناسقة في كل مملكة.",
    bEn: "A place name tells its story: “Port of Light” is not “Valley of Shadows”. Choose names from the land, a historical event or a legendary hero, and keep each kingdom's naming language consistent." },
];
const QUIZ: QuizQ[] = [
  { qAr: "عناصر الخريطة الأساسية؟", qEn: "A map's essential elements?",
    optsAr: ["عنوان وبوصلة ومقياس ومفتاح رموز", "ألوان بس", "صور أشخاص", "إطار دهبي"], optsEn: ["Title, compass, scale and legend", "Only colours", "People's photos", "A golden frame"],
    answer: 0, whyAr: "من غيرهم الخريطة مش أداة تنقّل.", whyEn: "Without them, a map is not a navigation tool." },
  { qAr: "مقياس ١:١٠٠٠٠٠٠ يعني السنتيمتر يساوي؟", qEn: "Scale 1:1,000,000 means one centimetre equals…",
    optsAr: ["متر", "١٠٠ متر", "١٠ كيلومتر", "١٠٠٠ كيلومتر"], optsEn: ["1 metre", "100 metres", "10 kilometres", "1,000 kilometres"],
    answer: 2, whyAr: "مليون سنتيمتر = ١٠ كيلومتر.", whyEn: "A million centimetres = 10 kilometres." },
  { qAr: "الأنهار بتجري من…", qEn: "Rivers flow from…",
    optsAr: ["البحر للجبل", "الجبال والأمطار للبحار والبحيرات", "الصحرا للصحرا", "تحت الأرض بس"], optsEn: ["Sea to mountain", "Mountains and rain to seas and lakes", "Desert to desert", "Only underground"],
    answer: 1, whyAr: "الجاذبية بتشد الماء من العالي للواطي.", whyEn: "Gravity pulls water from high to low." },
  { qAr: "ليه المدن الكبيرة على الماء غالبًا؟", qEn: "Why are big cities usually on water?",
    optsAr: ["منظر حلو بس", "شرب وزراعة ونقل وتجارة", "صدفة", "عشان الصيد بس"], optsEn: ["Only the view", "Drink, farming, transport and trade", "Coincidence", "Only fishing"],
    answer: 1, whyAr: "الماء شريان الحياة والاقتصاد معًا.", whyEn: "Water is the artery of life and economy together." },
  { qAr: "الجبال في قصص الفانتازيا بتعمل إيه؟", qEn: "What do mountains do in fantasy stories?",
    optsAr: ["زينة بس", "بتعزل الممالك وتصنع حدودًا وصراعات", "بتلغي البحار", "بتخلي السفر أسهل"], optsEn: ["Only decoration", "Isolate kingdoms and create borders and conflicts", "Cancel the seas", "Make travel easier"],
    answer: 1, whyAr: "الجغرافيا محرك أحداث مش خلفية.", whyEn: "Geography is an event engine, not a backdrop." },
  { qAr: "اسم مكان كويس بيكون…", qEn: "A good place name…",
    optsAr: ["عشوائي تمامًا", "بيحكي طبيعة المكان أو قصته", "أرقام بس", "نفس اسم كل الأماكن"], optsEn: ["Completely random", "Tells the place's nature or story", "Only numbers", "The same for every place"],
    answer: 1, whyAr: "الاسم أول حكاية بيقراها الزائر عن المكان.", whyEn: "The name is the first story a visitor reads about a place." },
  { qAr: "البوصلة على الخريطة بتوريك…", qEn: "A map compass shows you…",
    optsAr: ["المسافة", "اتجاه الشمال", "الارتفاع", "عدد السكان"], optsEn: ["Distance", "Which way is north", "Height", "Population"],
    answer: 1, whyAr: "من غير شمال، الاتجاهات كلها تايهة.", whyEn: "Without north, all directions are lost." },
  { qAr: "ميناء يتحط فين في عالمك؟", qEn: "Where should a port go in your world?",
    optsAr: ["قمة جبل", "على ساحل أو مصب نهر", "وسط الصحرا", "جوه غابة مقفولة"], optsEn: ["A mountain top", "On a coast or river mouth", "Mid-desert", "Inside a closed forest"],
    answer: 1, whyAr: "السفن محتاجة ماء عميق وطريق تجارة.", whyEn: "Ships need deep water and a trade route." },
];

export function FantasyWorldScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-fantasy-v1");
  const [grid, setGrid] = useState<string[]>(() => generateContinent());
  const [tool, setTool] = useState<Tile>("f");
  const [places, setPlaces] = useState<Place[]>([]);
  const [selected, setSelected] = useState<{ x: number; y: number } | null>(null);
  const [placeName, setPlaceName] = useState("");
  const [worlds, setWorlds] = useState<World[]>(() => loadWorlds());
  const [worldName, setWorldName] = useState("");
  const paintRef = useRef(false);

  const counts = TOOLS.map((t) => ({
    ...t,
    count: grid.join("").split("").filter((c) => c === t.id).length,
  })).filter((t) => t.count > 0);
  const landCells = grid.join("").split("").filter((c) => c !== "~").length;
  const cityCount = counts.find((c) => c.id === "c")?.count ?? 0;
  const hasCastle = (counts.find((c) => c.id === "k")?.count ?? 0) > 0;
  const hasVolcano = (counts.find((c) => c.id === "v")?.count ?? 0) > 0;
  const hasRiver = (counts.find((c) => c.id === "r")?.count ?? 0) > 0;

  const paint = (x: number, y: number) => {
    setGrid((prev) => {
      const next = prev.map((row) => row.split(""));
      const row = next[y];
      if (row) row[x] = tool;
      const joined = next.map((r) => r.join(""));
      const types = new Set(joined.join("").split(""));
      if (types.size >= 7) mark("biomes");
      return joined;
    });
  };

  const namePlace = () => {
    if (!selected || !placeName.trim()) return;
    const next = [...places.filter((p) => !(p.x === selected.x && p.y === selected.y)),
      { ...selected, name: placeName.trim() }];
    setPlaces(next);
    setPlaceName("");
    if (next.length >= 5) mark("named5");
  };

  const saveWorld = () => {
    const name = worldName.trim()
      || L(lang, `عالمي ${fmtNum(lang, worlds.length + 1)}`, `My world ${worlds.length + 1}`);
    const next = [...worlds, { name, grid, places }];
    setWorlds(next); setWorldName("");
    try { localStorage.setItem(WORLDS_KEY, JSON.stringify(next)); } catch { /* quota */ }
    mark("saved");
    if (next.length >= 2) mark("worlds2");
  };
  const deleteWorld = (i: number) => {
    const next = worlds.filter((_, j) => j !== i);
    setWorlds(next);
    try { localStorage.setItem(WORLDS_KEY, JSON.stringify(next)); } catch { /* quota */ }
  };

  const legendText = L(lang,
    `في عالمك ${fmtNum(lang, cityCount)} مدينة${hasCastle ? " وقلعة ملكية" : ""}${hasRiver ? " ونهر بيروي الأرض" : ""}${hasVolcano ? " وبركان نايم بيخوف الجميع" : ""}. ${
      places.length
        ? `أشهر أماكنه: ${places.map((p) => p.name).join("، ")}.`
        : "لسه من غير أسماء — سمّي أماكنه عشان الأسطورة تبدأ."} أبطال الحكاية: رسّامة خرائط شابة، وفارس من ${hasCastle ? "القلعة" : "المدينة"}، وبحّار عجوز يعرف سر ${hasVolcano ? "البركان" : "البحر"}.`,
    `Your world holds ${cityCount} cities${hasCastle ? ", a royal castle" : ""}${hasRiver ? ", a river watering the land" : ""}${hasVolcano ? ", and a sleeping volcano everyone fears" : ""}. ${
      places.length
        ? `Its famous places: ${places.map((p) => p.name).join(", ")}.`
        : "Still unnamed — name its places so the legend can begin."} The tale's heroes: a young mapmaker, a knight from ${hasCastle ? "the castle" : "the city"}, and an old sailor who knows the secret of ${hasVolcano ? "the volcano" : "the sea"}.`);

  const challenges = [
    flagChallenge("biomes", "ارسم عالمًا فيه ٧ أنواع تضاريس أو أكثر", "Paint a world with 7 or more terrain types"),
    flagChallenge("named5", "سمِّ ٥ أماكن على خريطتك", "Name 5 places on your map"),
    flagChallenge("saved", "احفظ عالمك في المكتبة", "Save your world to the library"),
    flagChallenge("worlds2", "ابنِ واحفظ عالمين مختلفين", "Build and save two different worlds"),
    learnChallenge, quizChallenge,
  ];

  return (
    <WowScreenShell {...props}
      titleAr="بناء عالم خيالي وخرائطه" titleEn="Fantasy World Builder"
      icon={<MapIcon className="h-5 w-5" />}
      introAr="ارسم عالمك الخيالي بإيدك: بحار وسهول وغابات وجبال وأنهار وصحاري ومدن وقلاع ومواني وبركان على خريطة ١٨×١٢، أو ولّد قارة كاملة بنرد واحد. سمِّ أماكنك، واقرأ مفتاح الخريطة وأسطورة عالمك وأبطاله، واحفظ عوالمك في مكتبة. خلّص التحديات الستة واكسب شارة «رسّام العوالم»."
      introEn="Paint your fantasy world by hand: seas, plains, forests, mountains, rivers, deserts, cities, castles, ports and a volcano on an 18×12 map, or generate a whole continent with one dice roll. Name your places, read the map legend and your world's legend and heroes, and save worlds to a library. Finish all six challenges and earn the “World Painter” badge."
      badgeAr="رسّام العوالم" badgeEn="World Painter"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="fantasyworld"
      quizIntroAr="٨ أسئلة عن عناصر الخريطة والمقياس والأنهار والمدن وبناء العوالم — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on map elements, scale, rivers, cities and world-building — every correct answer earns 2 real account points."
      footnoteAr="عوالمك بتتحفظ على جهازك بس. الجغرافيا هنا لعبة إبداعية مستوحاة من علم خرائط حقيقي: أنهار من الجبال للبحار ومدن على الماء."
      footnoteEn="Your worlds are saved only on your device. The geography is a creative game inspired by real cartography: rivers from mountains to seas, cities on water.">
      <StationShell icon={<Compass className="h-5 w-5" />}
        title={L(lang, "خريطة عالمك — ارسم باللمس", "Your World Map — paint by touch")}>
        <div className="mt-3 flex flex-wrap gap-1.5" role="group"
          aria-label={L(lang, "أدوات الرسم", "Paint tools")}>
          {TOOLS.map((t) => (
            <button key={t.id} type="button" aria-pressed={tool === t.id}
              onClick={() => setTool(t.id)}
              className="flex min-h-10 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold"
              style={tool === t.id
                ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "var(--accent)" }
                : { background: "var(--surface)", color: "var(--text)", borderColor: "var(--border)" }}>
              <span aria-hidden="true">{t.glyph}</span> {L(lang, t.ar, t.en)}
            </button>
          ))}
        </div>
        <div className="relative mt-3 w-full touch-none overflow-hidden rounded-2xl border-2"
          style={{ aspectRatio: `${COLS}/${ROWS}`, borderColor: "#b98d45" }}
          role="img" aria-label={L(lang, "خريطة العالم الخيالي", "Fantasy world map")}
          onPointerUp={() => { paintRef.current = false; }}
          onPointerLeave={() => { paintRef.current = false; }}>
          {grid.map((row, y) => row.split("").map((ch, x) => {
            const def = tileDef(ch as Tile);
            const place = places.find((p) => p.x === x && p.y === y);
            const isSel = selected?.x === x && selected?.y === y;
            return (
              <button key={`${x}-${y}`} type="button" tabIndex={-1}
                aria-label={`${L(lang, def.ar, def.en)} ${x + 1},${y + 1}${place ? ` ${place.name}` : ""}`}
                className="absolute flex min-h-0 items-center justify-center p-0"
                style={{
                  left: `${(x / COLS) * 100}%`, top: `${(y / ROWS) * 100}%`,
                  width: `${100 / COLS}%`, height: `${100 / ROWS}%`,
                  background: def.bg,
                  color: ch === "d" || ch === "." ? "#5d4a1f" : "#ffffff",
                  fontSize: "clamp(9px,2.8vw,17px)", fontWeight: 900,
                  outline: isSel ? "3px solid var(--gold)" : undefined,
                  outlineOffset: -3, zIndex: isSel ? 2 : 1,
                }}
                onPointerDown={() => {
                  paintRef.current = true;
                  paint(x, y);
                  setSelected({ x, y });
                }}
                onPointerEnter={() => { if (paintRef.current) paint(x, y); }}>
                {place ? "★" : def.glyph}
              </button>
            );
          }))}
          <span className="pointer-events-none absolute end-2 top-2 flex h-10 w-10 items-center justify-center rounded-full bg-white/85 font-display text-sm font-black text-[#17352d]"
            aria-hidden="true">N↑</span>
        </div>
        <p className="mt-2 text-xs font-bold text-dim">
          {L(lang,
            `يابسة: ${fmtNum(lang, Math.round((landCells / (COLS * ROWS)) * 100))}٪ من الخريطة · مقياس رسم عالمك ١:١٠٠٠٠٠٠ (كل خلية ≈ ١٠ كم)`,
            `Land: ${Math.round((landCells / (COLS * ROWS)) * 100)}% of the map · your world scale 1:1,000,000 (each cell ≈ 10 km)`)}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => { setGrid(generateContinent()); setPlaces([]); mark("generated"); }}
            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <Dices className="h-5 w-5" /> {L(lang, "ولّد قارة جديدة", "Generate a continent")}
          </button>
          <button type="button" onClick={() => {
            setGrid(Array.from({ length: ROWS }, () => "~".repeat(COLS)));
            setPlaces([]);
          }}
            className="flex min-h-12 items-center gap-1.5 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink">
            <Eraser className="h-4 w-4" /> {L(lang, "محيط فاضي", "Empty ocean")}
          </button>
        </div>
      </StationShell>

      <StationShell icon={<Sparkles className="h-5 w-5" />}
        title={L(lang, "أسماء الأماكن وأسطورة العالم", "Place Names & World Legend")}>
        <p className="mt-2 text-sm text-dim">
          {selected
            ? L(lang, `اخترت خلية (${fmtNum(lang, selected.x + 1)}، ${fmtNum(lang, selected.y + 1)}) — سمّي المكان ده:`,
                `You selected cell (${selected.x + 1}, ${selected.y + 1}) — name this place:`)
            : L(lang, "اضغط على أي خلية في الخريطة عشان تسمّي مكانها.",
                "Tap any map cell to name its place.")}
        </p>
        <div className="mt-2.5 flex gap-2">
          <input value={placeName} onChange={(e) => setPlaceName(e.target.value)}
            placeholder={L(lang, "اسم المكان… (ميناء النور)", "Place name… (Port of Light)")}
            aria-label={L(lang, "اسم المكان", "Place name")} maxLength={36}
            className="min-h-12 min-w-0 flex-1 rounded-2xl border border-line bg-bg px-3.5 text-sm font-bold text-ink" />
          <button type="button" disabled={!selected || !placeName.trim()} onClick={namePlace}
            className="min-h-12 shrink-0 rounded-2xl bg-accent px-4 font-display text-sm font-bold text-white disabled:opacity-40">
            {L(lang, "سمِّ المكان ★", "Name it ★")}
          </button>
        </div>
        {places.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {places.map((p) => (
              <li key={`${p.x}-${p.y}`}
                className="rounded-full bg-accentsoft px-3 py-1.5 text-xs font-black text-accent">
                ★ {p.name}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3.5 rounded-2xl border border-line bg-bg p-3.5">
          <p className="flex items-center gap-1.5 font-display text-sm font-black text-ink">
            <Castle className="h-4 w-4 text-accent" />
            {L(lang, "مفتاح الخريطة", "Map legend")}
          </p>
          <div className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1.5">
            {counts.map((c) => (
              <span key={c.id} className="flex items-center gap-1.5 text-xs font-bold text-dim">
                <span className="flex h-5 w-5 items-center justify-center rounded text-[11px] font-black text-white"
                  style={{ background: c.bg }}>{c.glyph}</span>
                {L(lang, c.ar, c.en)} ×{fmtNum(lang, c.count)}
              </span>
            ))}
          </div>
          <p className="mt-3 text-sm leading-relaxed text-ink">{legendText}</p>
        </div>
      </StationShell>

      <StationShell icon={<Save className="h-5 w-5" />}
        title={L(lang, "مكتبة عوالمك", "Your World Library")}>
        <div className="mt-3 flex gap-2">
          <input value={worldName} onChange={(e) => setWorldName(e.target.value)}
            placeholder={L(lang, "اسم العالم… (أرض النجوم)", "World name… (Land of Stars)")}
            aria-label={L(lang, "اسم العالم", "World name")} maxLength={40}
            className="min-h-12 min-w-0 flex-1 rounded-2xl border border-line bg-bg px-3.5 text-sm font-bold text-ink" />
          <button type="button" onClick={saveWorld}
            className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-2xl bg-accent px-4 font-display text-sm font-bold text-white">
            <Save className="h-4 w-4" /> {L(lang, "احفظ العالم", "Save world")}
          </button>
        </div>
        {worlds.length === 0 ? (
          <p className="mt-3 flex items-center gap-1.5 text-sm text-dim">
            <Mountain className="h-4 w-4 text-accent" />
            {L(lang, "لسه مفيش عوالم محفوظة — ارسم عالمك الأول واحفظه.",
              "No saved worlds yet — paint your first world and save it.")}
            <Trees className="h-4 w-4 text-accent" />
            <Waves className="h-4 w-4 text-accent" />
          </p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {worlds.map((w, i) => (
              <li key={`${w.name}-${i}`}
                className="flex items-center gap-2 rounded-2xl border border-line bg-bg px-3.5 py-2.5">
                <MapIcon className="h-4 w-4 shrink-0 text-accent" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-sm font-bold text-ink">{w.name}</span>
                  <span className="block text-xs text-dim">
                    {fmtNum(lang, w.places.length)} {L(lang, "مكان مسمى", "named places")}
                  </span>
                </span>
                <button type="button" onClick={() => { setGrid(w.grid); setPlaces(w.places); }}
                  className="min-h-10 shrink-0 rounded-full border border-line bg-surface px-3.5 text-xs font-bold text-ink">
                  {L(lang, "افتح", "Open")}
                </button>
                <button type="button" onClick={() => deleteWorld(i)}
                  aria-label={L(lang, `امسح ${w.name}`, `Delete ${w.name}`)}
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
