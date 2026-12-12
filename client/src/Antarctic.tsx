// بعثة قطبية جنوبية — Antarctic expedition.
// (Wow queue wave 2, #7 of 14, 2026-12-12.) Lead a sled expedition
// from the coast to a research point 300 km inland and back: manage
// food, stove fuel, tent warmth and team health day by day through
// blizzards and lethal cold, choosing each day to march fast, march
// steady, rest, or ration. Six learn cards, six challenges,
// 8-question final quiz (kind "antarctic"), badge «مستكشف القطب».
import { useState } from "react";
import {
  Flag, Footprints, Moon, RotateCcw, Snowflake, Tent, UtensilsCrossed,
} from "lucide-react";
import {
  L, Meter, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

const TARGET_KM = 300;
type Weather = "clear" | "wind" | "blizzard";
interface Exp {
  day: number; km: number; returning: boolean; reached: boolean;
  food: number; fuel: number; health: number; weather: Weather;
  temp: number; log: string; finished: boolean; failed: boolean;
  storms: number;
}
const fresh = (): Exp => ({
  day: 1, km: 0, returning: false, reached: false,
  food: 100, fuel: 100, health: 100, weather: "clear",
  temp: -28, log: "", finished: false, failed: false, storms: 0,
});

const LEARN: LearnCard[] = [
  { ar: "أبرد مكان على الأرض", en: "The coldest place on Earth",
    bAr: "أدنى حرارة اتسجلت على الأرض كانت −٨٩٫٢ درجة مئوية في محطة فوستوك الروسية في أنتاركتيكا. حتى في الصيف القطبي الحرارة حوالين −٢٥، فأي جلد مكشوف ممكن يتجمد في دقايق.",
    bEn: "Earth's lowest recorded temperature was −89.2 °C at Russia's Vostok Station in Antarctica. Even in polar summer it is around −25 °C, so exposed skin can freeze in minutes." },
  { ar: "قارة بلا سكان أصليين", en: "A continent with no native people",
    bAr: "أنتاركتيكا القارة الوحيدة من غير سكان أصليين ولا حكومة: معاهدة أنتاركتيكا (١٩٥٩) خصصتها للعلم والسلام، وفيها حوالي ٧٠ محطة أبحاث من دول مختلفة.",
    bEn: "Antarctica is the only continent with no native population or government: the Antarctic Treaty (1959) reserved it for science and peace, with about 70 research stations from many countries." },
  { ar: "أكبر مخزن ماء عذب", en: "The biggest freshwater store",
    bAr: "جليد أنتاركتيكا فيه حوالي ٧٠٪ من الماء العذب في العالم. لو داب كله مستوى البحر هيرتفع حوالي ٥٨ متر — عشان كده العلماء بيراقبوا ذوبانه بقلق مع تغير المناخ.",
    bEn: "Antarctic ice holds about 70% of the world's fresh water. If it all melted, sea level would rise about 58 metres — why scientists watch its melt anxiously as climate changes." },
  { ar: "أكل المستكشفين", en: "Explorer food",
    bAr: "المستكشف القطبي بيحرق حوالي ٥٠٠٠ سعر حراري في اليوم من المشي والبرد، فأكله لازم يبقى غني بالدهون وخفيف الوزن: شوكولاتة ومكسرات وأكل مجفف بيتدوب بماء الثلج على موقد صغير.",
    bEn: "A polar explorer burns about 5,000 calories a day walking in the cold, so food must be fatty and light: chocolate, nuts and freeze-dried meals rehydrated with melted snow on a small stove." },
  { ar: "الرياح الكاتاباتية والعواصف", en: "Katabatic winds & blizzards",
    bAr: "أنتاركتيكا أشد قارة رياحًا: هواء بارد تقيل بينزل من الهضبة الداخلية بسرعات ممكن تعدي ٢٠٠ كم/ساعة. في العاصفة الثلجية الرؤية بتبقى صفر — المستكشف الحكيم بيخيّم ويستنى.",
    bEn: "Antarctica is the windiest continent: heavy cold air pours off the interior plateau at over 200 km/h. In a blizzard visibility is zero — the wise explorer camps and waits." },
  { ar: "سباق القطب ١٩١١", en: "The 1911 race to the Pole",
    bAr: "روالد أموندسن النرويجي وصل القطب الجنوبي أولًا في ديسمبر ١٩١١ بزلاجات كلاب وملابس فراء، وبعده بأسابيع وصل روبرت سكوت البريطاني لكن فريقه مات في طريق العودة من البرد والجوع — درس قاسٍ في التخطيط للإمدادات.",
    bEn: "Norway's Roald Amundsen reached the South Pole first in December 1911 with dog sleds and fur clothing; weeks later Britain's Robert Scott arrived but his team died on the return from cold and hunger — a harsh lesson in supply planning." },
];
const QUIZ: QuizQ[] = [
  { qAr: "أدنى حرارة اتسجلت على الأرض؟", qEn: "Earth's lowest recorded temperature?",
    optsAr: ["−٣٠", "−٨٩٫٢ درجة في أنتاركتيكا", "صفر", "−١٥٠"], optsEn: ["−30 °C", "−89.2 °C in Antarctica", "0 °C", "−150 °C"],
    answer: 1, whyAr: "في محطة فوستوك الروسية.", whyEn: "At Russia's Vostok Station." },
  { qAr: "معاهدة أنتاركتيكا خصصت القارة لـ…", qEn: "The Antarctic Treaty reserved the continent for…",
    optsAr: ["التعدين", "العلم والسلام", "السياحة بس", "القواعد العسكرية"], optsEn: ["Mining", "Science and peace", "Tourism only", "Military bases"],
    answer: 1, whyAr: "من سنة ١٩٥٩ ومفيش حكومة ولا سكان أصليين.", whyEn: "Since 1959, with no government or native people." },
  { qAr: "جليد أنتاركتيكا فيه قد إيه من ماء العالم العذب؟", qEn: "Antarctic ice holds how much of Earth's fresh water?",
    optsAr: ["٥٪", "حوالي ٧٠٪", "١٠٪", "١٠٠٪"], optsEn: ["5%", "About 70%", "10%", "100%"],
    answer: 1, whyAr: "ذوبانه الكامل يرفع البحر حوالي ٥٨ متر.", whyEn: "Full melt would raise seas about 58 m." },
  { qAr: "المستكشف القطبي بيحتاج أكل غني بالدهون لأنه…", qEn: "Polar explorers need fatty food because…",
    optsAr: ["بيحب الطعم", "بيحرق حوالي ٥٠٠٠ سعر في اليوم", "الدهون أرخص", "مفيش خضار"], optsEn: ["Taste", "They burn about 5,000 calories a day", "Fat is cheaper", "No vegetables"],
    answer: 1, whyAr: "المشي والبرد بيستهلكوا طاقة ضخمة.", whyEn: "Walking and cold consume huge energy." },
  { qAr: "في عاصفة ثلجية قطبية التصرف الصح؟", qEn: "In a polar blizzard the right move is…",
    optsAr: ["المشي أسرع", "التخييم والانتظار لحد ما تهدى", "خلع الملابس التقيلة", "المشي بالليل"], optsEn: ["Walk faster", "Camp and wait it out", "Remove heavy clothes", "Walk at night"],
    answer: 1, whyAr: "الرؤية صفر والمشي يعني الضياع والتجمد.", whyEn: "Zero visibility; walking means getting lost and freezing." },
  { qAr: "أول من وصل القطب الجنوبي؟", qEn: "First to reach the South Pole?",
    optsAr: ["روبرت سكوت", "روالد أموندسن ١٩١١", "إدموند هيلاري", "جاك كوستو"], optsEn: ["Robert Scott", "Roald Amundsen, 1911", "Edmund Hillary", "Jacques Cousteau"],
    answer: 1, whyAr: "بزلاجات كلاب وتخطيط إمدادات محكم.", whyEn: "With dog sleds and meticulous supply planning." },
  { qAr: "الرياح الكاتاباتية سببها…", qEn: "Katabatic winds are caused by…",
    optsAr: ["البحر", "هواء بارد تقيل بينزل من الهضبة الداخلية", "الشمس", "الجبال البركانية"], optsEn: ["The sea", "Heavy cold air pouring off the interior plateau", "The sun", "Volcanoes"],
    answer: 1, whyAr: "ممكن تعدي ٢٠٠ كم/ساعة.", whyEn: "They can exceed 200 km/h." },
  { qAr: "وقود الموقد مهم في البعثة لأنه…", qEn: "Stove fuel matters because it…",
    optsAr: ["للإضاءة بس", "بيدوّب الثلج لماء شرب وبيطبخ الأكل ويدفي الخيمة", "للزينة", "بيشغل الراديو"], optsEn: ["Only for light", "Melts snow for drinking water, cooks food and warms the tent", "Decoration", "Powers the radio"],
    answer: 1, whyAr: "من غير ماء سائل المستكشف يموت عطشًا وسط الثلج.", whyEn: "Without liquid water an explorer dies of thirst amid snow." },
];

export function AntarcticScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-antarctic-v1");
  const [e, setE] = useState<Exp>(fresh);

  const act = (kind: "fast" | "steady" | "rest" | "ration") => {
    if (e.finished || e.failed) return;
    const notes: string[] = [];
    let { km, food, fuel, health, returning, reached, storms } = e;
    const storm = e.weather === "blizzard";
    const wind = e.weather === "wind";
    let march = 0;
    let foodUse = 2.3, fuelUse = 2, healthDelta = 0;
    if (kind === "fast") { march = storm ? 5 : wind ? 16 : 24; foodUse = 3.4; fuelUse = 2.6; healthDelta = storm ? -14 : -4; }
    if (kind === "steady") { march = storm ? 2 : wind ? 11 : 16; foodUse = 2.3; fuelUse = 2; healthDelta = storm ? -9 : 1; }
    if (kind === "rest") { march = 0; foodUse = 1.6; fuelUse = 2.8; healthDelta = 12; }
    if (kind === "ration") { march = storm ? 1 : 10; foodUse = 1.2; fuelUse = 1.4; healthDelta = -6; }
    if (storm && kind !== "rest") {
      notes.push(L(lang, "مشيت في العاصفة! الرؤية صفر والبرد بيعضّ في الفريق.",
        "You marched into the blizzard! Zero visibility and biting cold."));
    }
    if (storm && kind === "rest") {
      storms += 1;
      mark("storm");
      notes.push(L(lang, "خيّمت وعدّت العاصفة بسلام جوه الخيمة الدافية.",
        "You camped and rode out the blizzard in the warm tent."));
    }
    km = returning ? Math.max(0, km - march) : Math.min(TARGET_KM, km + march);
    food = Math.max(0, food - foodUse);
    fuel = Math.max(0, fuel - fuelUse);
    health = Math.max(0, Math.min(100, health + healthDelta));
    if (food <= 0) { health = Math.max(0, health - 12); notes.push(L(lang, "الأكل خلص! الفريق بيضعف بسرعة.", "Food is gone! The team weakens fast.")); }
    if (fuel <= 0) { health = Math.max(0, health - 12); notes.push(L(lang, "الوقود خلص! مفيش ماء سائل ولا تدفئة.", "Fuel is gone! No liquid water or heating.")); }
    if (!reached && km >= TARGET_KM) {
      reached = true; returning = true;
      mark("reach");
      notes.push(L(lang, "وصلت نقطة البحث! زرعت العلم وجمعت عينات الجليد — دلوقتي ارجع للساحل.",
        "You reached the research point! Planted the flag and collected ice samples — now head back to the coast."));
    }
    // Next day weather
    const r = Math.random();
    const weather: Weather = r < 0.24 ? "blizzard" : r < 0.52 ? "wind" : "clear";
    const temp = weather === "blizzard" ? -46 - Math.round(Math.random() * 8)
      : weather === "wind" ? -36 - Math.round(Math.random() * 6)
        : -24 - Math.round(Math.random() * 8);
    if (weather === "blizzard") notes.push(L(lang, "تحذير: عاصفة ثلجية بكرة! فكّر تخيّم.", "Warning: blizzard tomorrow! Consider camping."));
    const finished = returning && km <= 0 && reached;
    const failed = health <= 0;
    if (finished) {
      mark("return");
      if (food > 0 && health >= 45) mark("efficient");
      notes.push(L(lang, `رجعت للساحل بسلام في ${fmtNum(lang, e.day)} يوم! البعثة نجحت.`,
        `Back at the coast safely in ${e.day} days! Expedition successful.`));
    }
    if (failed) {
      notes.push(L(lang, "الفريق انهار من البرد والجوع وتم إنقاذه بطائرة. خطط للإمدادات أحسن وجرّب تاني.",
        "The team collapsed from cold and hunger and was rescued by plane. Plan supplies better and retry."));
    }
    setE({
      day: e.day + 1, km, returning, reached, food, fuel, health,
      weather, temp, log: notes.join(" ") || L(lang,
        `يوم هادئ نسبيًا. ${returning ? "في طريق العودة" : "متقدمين للداخل"} — ${fmtNum(lang, km)} كم من الساحل.`,
        `A fairly quiet day. ${returning ? "Heading back" : "Pushing inland"} — ${km} km from the coast.`),
      finished, failed, storms,
    });
  };

  const challenges = [
    flagChallenge("reach", "اوصل نقطة البحث على بعد ٣٠٠ كم", "Reach the research point 300 km inland"),
    flagChallenge("return", "ارجع للساحل بسلام بعد الوصول", "Return safely to the coast after reaching it"),
    flagChallenge("storm", "عدّي عاصفة ثلجية بالتخييم", "Ride out a blizzard by camping"),
    flagChallenge("efficient", "ارجع وأكلك لسه موجود وصحة الفريق ٤٥٪ أو أكثر", "Return with food left and team health 45%+"),
    learnChallenge, quizChallenge,
  ];

  const teamX = 36 + (e.km / TARGET_KM) * 320;
  const weatherLabel = e.weather === "blizzard"
    ? L(lang, "عاصفة ثلجية", "Blizzard")
    : e.weather === "wind" ? L(lang, "رياح قوية", "Strong wind")
      : L(lang, "جو صافٍ", "Clear");

  return (
    <WowScreenShell {...props}
      titleAr="بعثة قطبية جنوبية" titleEn="Antarctic Expedition"
      icon={<Snowflake className="h-5 w-5" />}
      introAr="قود بعثة زلاجات من ساحل أنتاركتيكا لنقطة بحث على بعد ٣٠٠ كم في الداخل وارجع بسلام: دبّر الأكل ووقود الموقد ودفء الخيمة وصحة الفريق يوم بيوم قدام عواصف ثلجية وبرد قاتل، واختار كل يوم: مشي سريع، مشي ثابت، راحة، أو تقنين. خلّص التحديات الستة واكسب شارة «مستكشف القطب»."
      introEn="Lead a sled expedition from the Antarctic coast to a research point 300 km inland and back: manage food, stove fuel, tent warmth and team health day by day through blizzards and lethal cold, choosing daily to march fast, march steady, rest or ration. Finish all six challenges and earn the “Polar Explorer” badge."
      badgeAr="مستكشف القطب" badgeEn="Polar Explorer"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="antarctic"
      quizIntroAr="٨ أسئلة عن برد أنتاركتيكا ومعاهدتها وجليدها وسباق القطب ١٩١١ — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on Antarctic cold, its treaty, ice and the 1911 Pole race — every correct answer earns 2 real account points."
      footnoteAr="حقائق أنتاركتيكا موثقة؛ أرقام الأكل والوقود والصحة نموذج تعليمي مبسط لتخطيط البعثات الحقيقي."
      footnoteEn="Antarctic facts are documented; food, fuel and health figures simplify real expedition planning.">
      <StationShell icon={<Snowflake className="h-5 w-5" />}
        title={L(lang, `البعثة — يوم ${fmtNum(lang, e.day)}`, `Expedition — Day ${e.day}`)}>
        <svg viewBox="0 0 400 200" className="mt-3 block w-full rounded-2xl" role="img"
          aria-label={L(lang, "بعثة في الثلج", "Expedition in the snow")}>
          <rect x="0" y="0" width="400" height="200" fill={e.weather === "blizzard" ? "#c8d6e2" : "#dcecf7"} />
          <circle cx="348" cy="34" r="16" fill="#fff3d6" opacity={e.weather === "blizzard" ? 0.3 : 0.95} />
          <polygon points="0,150 90,96 170,150" fill="#f4f9fc" />
          <polygon points="220,150 310,88 400,150" fill="#eaf3fa" />
          <rect x="0" y="148" width="400" height="52" fill="#ffffff" />
          <line x1="36" y1="164" x2="356" y2="164" stroke="#b9d2e4" strokeWidth="3" strokeDasharray="7 6" />
          <text x="36" y="188" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#3c5a72">
            {L(lang, "الساحل", "Coast")}
          </text>
          <g transform="translate(356 164)">
            <line x1="0" y1="0" x2="0" y2="-34" stroke="#3c4a42" strokeWidth="3" />
            <polygon points="0,-34 20,-28 0,-21" fill="#c93a3a" />
            <text x="0" y="24" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#3c5a72">
              {L(lang, "نقطة البحث", "Research point")}
            </text>
          </g>
          {e.weather !== "clear" && (
            <g stroke="#ffffff" strokeWidth="2.5" opacity="0.85" strokeLinecap="round">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <line key={i} x1={10 + i * 68} y1={44 + (i % 3) * 26}
                  x2={52 + i * 68} y2={38 + (i % 3) * 26} />
              ))}
            </g>
          )}
          <g transform={`translate(${teamX} 164)`}>
            <polygon points="-16,0 0,-24 16,0" fill="#e07b2a" />
            <polygon points="-5,0 0,-13 5,0" fill="#8a4a12" />
            <rect x="20" y="-8" width="30" height="7" rx="3" fill="#7a4a12" />
            <circle cx="28" cy="-13" r="5" fill="#c93a3a" />
            <circle cx="40" cy="-13" r="5" fill="#2471a3" />
          </g>
          <text x="200" y="26" textAnchor="middle" fontSize="13.5" fontWeight="900" fill="#24435c">
            {e.finished
              ? L(lang, "البعثة نجحت ورجعت بسلام!", "Expedition succeeded — home safe!")
              : e.failed
                ? L(lang, "تم إنقاذ الفريق", "Team rescued")
                : L(lang, `${weatherLabel} · ${fmtNum(lang, e.temp)}° · ${fmtNum(lang, e.km)} كم ${e.returning ? "(عودة)" : ""}`,
                    `${weatherLabel} · ${e.temp}°C · ${e.km} km ${e.returning ? "(returning)" : ""}`)}
          </text>
        </svg>

        <div className="mt-3 grid grid-cols-4 gap-2">
          <StatCard label={L(lang, "المسافة كم", "Distance km")} value={`${fmtNum(lang, e.km)}/${fmtNum(lang, TARGET_KM)}`} />
          <StatCard label={L(lang, "الأكل", "Food")} value={`${fmtNum(lang, Math.round(e.food))}٪`}
            color={e.food < 25 ? "var(--bad)" : undefined} />
          <StatCard label={L(lang, "الوقود", "Fuel")} value={`${fmtNum(lang, Math.round(e.fuel))}٪`}
            color={e.fuel < 25 ? "var(--bad)" : undefined} />
          <StatCard label={L(lang, "صحة الفريق", "Team health")} value={`${fmtNum(lang, Math.round(e.health))}٪`}
            color={e.health < 35 ? "var(--bad)" : "var(--good)"} />
        </div>
        <div className="mt-3 grid gap-2.5">
          <Meter label={L(lang, "التقدم لنقطة البحث", "Progress to research point")}
            pct={(e.km / TARGET_KM) * 100} color="#2471a3"
            right={`${fmtNum(lang, Math.round((e.km / TARGET_KM) * 100))}٪`} />
          <Meter label={L(lang, "صحة الفريق", "Team health")} pct={e.health}
            color={e.health < 35 ? "#d64545" : "var(--good)"} right={`${fmtNum(lang, Math.round(e.health))}٪`} />
        </div>
        {e.log && (
          <p className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
            {e.log}
          </p>
        )}

        {!e.finished && !e.failed && (
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => act("fast")}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-accent px-3 font-display font-bold text-white">
              <Footprints className="h-5 w-5" /> {L(lang, "مشي سريع (٢٤ كم)", "March fast (24 km)")}
            </button>
            <button type="button" onClick={() => act("steady")}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-3 font-display font-bold text-ink">
              <Footprints className="h-5 w-5 text-accent" /> {L(lang, "مشي ثابت (١٦ كم)", "March steady (16 km)")}
            </button>
            <button type="button" onClick={() => act("rest")}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-3 font-display font-bold text-ink">
              <Tent className="h-5 w-5 text-accent" /> {L(lang, "خيّم وارتاح", "Camp & rest")}
            </button>
            <button type="button" onClick={() => act("ration")}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-3 font-display font-bold text-ink">
              <UtensilsCrossed className="h-5 w-5 text-accent" /> {L(lang, "مشي مع تقنين الأكل", "March on rations")}
            </button>
          </div>
        )}
        <button type="button" onClick={() => setE(fresh())}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {L(lang, "بعثة جديدة", "New expedition")}
        </button>
        <p className="mt-2.5 flex items-center gap-1.5 text-xs font-bold text-dim">
          <Flag className="h-3.5 w-3.5 text-accent" />
          {L(lang, "المسافة رايح جاي ٦٠٠ كم والإمدادات محدودة: المشي السريع بياكل أكل وصحة، والتخييم في العاصفة بينقذ الفريق.",
            "The round trip is 600 km on limited supplies: fast marching eats food and health, camping through blizzards saves the team.")}
          <Moon className="hidden h-3 w-3" />
        </p>
      </StationShell>
    </WowScreenShell>
  );
}
