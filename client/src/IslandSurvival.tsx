// النجاة على جزيرة مهجورة — desert-island survival.
// (Wow queue #10 of 14, 2026-12-11.) Shipwrecked alone: every day
// you pick 3 actions (collect rainwater, fish, gather fruit, chop
// wood, build shelter, light a fire, build a rescue signal, rest)
// while thirst, hunger, health and energy tick down, weather turns
// (sun, rain, storm), and a passing ship may spot your signal.
// Survive, stay healthy, and get rescued. Six learn cards, six
// challenges, 8-question final quiz (kind "island"),
// badge «الناجي الأسطوري».
import { useState } from "react";
import {
  Apple, Droplet, Fish, Flag, Flame, HeartPulse, Moon, Play,
  RotateCcw, Tent, TreePalm,
} from "lucide-react";
import {
  L, Meter, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

type Weather = "sun" | "rain" | "storm";
interface Run {
  day: number; thirst: number; hunger: number; health: number; energy: number;
  water: number; food: number; wood: number;
  shelter: number; // 0..3
  signal: number; // 0..3
  fire: boolean; log: string; rescued: boolean; dead: boolean;
  weather: Weather;
}
const freshRun = (): Run => ({
  day: 1, thirst: 70, hunger: 70, health: 90, energy: 85,
  water: 1, food: 1, wood: 0, shelter: 0, signal: 0,
  fire: false, log: "", rescued: false, dead: false, weather: "sun",
});
const STATE_KEY = "emtehanak-island-v1";
function loadRun(): Run {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return freshRun();
    const p = JSON.parse(raw) as Run;
    if (typeof p.day !== "number") return freshRun();
    return { ...freshRun(), ...p };
  } catch { return freshRun(); }
}
type ActionId = "water" | "fish" | "fruit" | "wood" | "shelter" | "fire" | "signal" | "rest";
const ACTIONS: { id: ActionId; ar: string; en: string; descAr: string; descEn: string; icon: string }[] = [
  { id: "water", ar: "اجمع ماء عذب", en: "Collect fresh water", icon: "💧",
    descAr: "+٢ ماء (أكتر في المطر)", descEn: "+2 water (more in rain)" },
  { id: "fish", ar: "اصطاد سمك", en: "Fish", icon: "🎣",
    descAr: "+٢ غذاء (محتاج طاقة)", descEn: "+2 food (needs energy)" },
  { id: "fruit", ar: "اجمع فاكهة", en: "Gather fruit", icon: "🥭",
    descAr: "+١ غذاء و+١ ماء", descEn: "+1 food and +1 water" },
  { id: "wood", ar: "اقطع خشب", en: "Chop wood", icon: "🪵",
    descAr: "+٣ خشب للبناء والنار", descEn: "+3 wood for building & fire" },
  { id: "shelter", ar: "ابنِ مأوى", en: "Build shelter", icon: "⛺",
    descAr: "محتاج ٣ خشب — بيحميك بالليل", descEn: "Needs 3 wood — protects at night" },
  { id: "fire", ar: "ولّع نار", en: "Light a fire", icon: "🔥",
    descAr: "محتاج ٢ خشب — دفا وطبخ وإشارة", descEn: "Needs 2 wood — warmth, cooking, signal" },
  { id: "signal", ar: "ابنِ إشارة إنقاذ", en: "Build rescue signal", icon: "🚩",
    descAr: "محتاج ٢ خشب — سفينة ممكن تشوفك", descEn: "Needs 2 wood — a ship may spot you" },
  { id: "rest", ar: "ارتاح واشرب وكل", en: "Rest, drink & eat", icon: "😴",
    descAr: "بيستهلك ماء وغذاء ويرجع طاقة وصحة", descEn: "Uses water & food, restores energy & health" },
];

const LEARN: LearnCard[] = [
  { ar: "قاعدة الثلاثات", en: "The rule of threes",
    bAr: "الإنسان يقدر يعيش حوالي ٣ دقائق من غير هوا، و٣ ساعات في برد قارس من غير مأوى، و٣ أيام من غير ماء، و٣ أسابيع من غير أكل. عشان كده ترتيب الأولويات: مأوى وماء قبل الأكل.",
    bEn: "A human survives about 3 minutes without air, 3 hours in harsh cold without shelter, 3 days without water, and 3 weeks without food. Hence the priority order: shelter and water before food." },
  { ar: "الماء أولًا", en: "Water first",
    bAr: "ماء البحر بيقتل بالعطش مش بيروي. مصادر الماء العذب: المطر، والندى، وجوز الهند الأخضر، وحفر حفرة في الرمل قرب الشاطئ ممكن توصل لماء جوفي. اغلي الماء المشكوك فيه دايمًا.",
    bEn: "Seawater kills by thirst instead of quenching it. Fresh sources: rain, dew, green coconuts, and digging in sand near shore can reach groundwater. Always boil doubtful water." },
  { ar: "النار صديق الناجي", en: "Fire, the survivor's friend",
    bAr: "النار بتدفي وبتطبخ وبتعقم الماء وبتبعد الحشرات والحيوانات، ودخانها إشارة إنقاذ بالنهار ولهبها بالليل. خشب ناشف وحطب صغير للبداية، واحمِ النار من المطر والريح.",
    bEn: "Fire warms, cooks, purifies water, repels insects and animals, and its smoke signals by day while flames signal by night. Dry wood and small kindling to start; shield it from rain and wind." },
  { ar: "المأوى قبل الليل", en: "Shelter before night",
    bAr: "أول ليلة هي الأخطر: برد وندى وحشرات ومطر مفاجئ. مأوى بسيط من أغصان وأوراق نخيل على أرض مرتفعة بعيد عن المد بيفرق بين نوم يعافيك وليل يكسّرك.",
    bEn: "The first night is the most dangerous: cold, dew, insects, sudden rain. A simple shelter of branches and palm leaves on raised ground away from the tide is the difference between healing sleep and a breaking night." },
  { ar: "إشارات الإنقاذ", en: "Rescue signals",
    bAr: "اكتب SOS بحجارة أو أغصان كبيرة على الشاطئ، واعمل ٣ نيران في مثلث (إشارة دولية للاستغاثة)، واستخدم مراية أو أي سطح لامع لعكس الشمس. الإشارة لازم تتشاف من البحر والجو.",
    bEn: "Write SOS in big stones or branches on the beach, light three fires in a triangle (the international distress signal), and use a mirror or shiny surface to flash sunlight. Signals must be visible from sea and air." },
  { ar: "العقل قبل العضلات", en: "Mind before muscle",
    bAr: "أكبر عدو للناجي هو الذعر والإحباط. روتين يومي ومهام صغيرة وهدف واضح (إشارة إنقاذ) بيحافظوا على المعنويات. قصص ناجين حقيقيين بتقول: اللي عنده سبب يعيش عشانه بيصمد أكتر.",
    bEn: "A survivor's biggest enemy is panic and despair. A daily routine, small tasks and a clear goal (a rescue signal) protect morale. Real survivor stories agree: those with a reason to live endure longer." },
];
const QUIZ: QuizQ[] = [
  { qAr: "الإنسان يعيش من غير ماء حوالي؟", qEn: "A human survives without water about…",
    optsAr: ["٣ ساعات", "٣ أيام", "٣ أسابيع", "٣ شهور"], optsEn: ["3 hours", "3 days", "3 weeks", "3 months"],
    answer: 1, whyAr: "قاعدة الثلاثات: ٣ أيام ماء، و٣ أسابيع أكل.", whyEn: "Rule of threes: 3 days water, 3 weeks food." },
  { qAr: "أول أولوية بعد النجاة من الغرق؟", qEn: "First priority after surviving a wreck?",
    optsAr: ["الأكل", "المأوى والماء العذب", "السباحة", "النوم الطويل"], optsEn: ["Food", "Shelter and fresh water", "Swimming", "Long sleep"],
    answer: 1, whyAr: "البرد والعطش بيقتلوا قبل الجوع بكتير.", whyEn: "Cold and thirst kill long before hunger." },
  { qAr: "شرب ماء البحر…", qEn: "Drinking seawater…",
    optsAr: ["بيروي العطش", "بيزود الجفاف وبيخطر", "مفيد للكلى", "زي الماء العذب"], optsEn: ["Quenches thirst", "Worsens dehydration and is dangerous", "Good for kidneys", "Same as fresh water"],
    answer: 1, whyAr: "ملحه أعلى من قدرة الجسم، فبيسحب ماء أكتر ما بيدي.", whyEn: "Its salt exceeds what the body can handle, pulling out more water than it gives." },
  { qAr: "إشارة الاستغاثة الدولية بالنار؟", qEn: "The international fire distress signal?",
    optsAr: ["نار واحدة كبيرة", "٣ نيران في مثلث", "نارين جنب بعض", "دخان ملون بس"], optsEn: ["One big fire", "Three fires in a triangle", "Two fires side by side", "Only coloured smoke"],
    answer: 1, whyAr: "الثلاثات في الإشارات معناها استغاثة عالميًا.", whyEn: "Threes in signals mean distress worldwide." },
  { qAr: "الماء المشكوك فيه يتشرب إزاي؟", qEn: "How should doubtful water be drunk?",
    optsAr: ["زي ما هو", "بعد الغليان", "مع ملح", "بعد التجميد بس"], optsEn: ["As is", "After boiling", "With salt", "Only after freezing"],
    answer: 1, whyAr: "الغليان بيقتل أغلب الميكروبات والطفيليات.", whyEn: "Boiling kills most microbes and parasites." },
  { qAr: "أحسن مكان للمأوى؟", qEn: "The best shelter spot?",
    optsAr: ["على خط المد بالظبط", "أرض مرتفعة بعيد عن المد", "جوه الماء", "قمة جبل مكشوفة للريح"], optsEn: ["Exactly on the tide line", "Raised ground away from the tide", "In the water", "A windy exposed peak"],
    answer: 1, whyAr: "المد والمطر بيغرقوا المأوى المنخفض، والريح بتكسر المكشوف.", whyEn: "Tide and rain flood low shelters; wind breaks exposed ones." },
  { qAr: "SOS على الشاطئ بتتكتب ليه كبيرة؟", qEn: "Why write SOS huge on the beach?",
    optsAr: ["للتباهي", "عشان تتشاف من الطيارات والسفن", "عشان الحيوانات", "تقليد"], optsEn: ["To show off", "To be seen from planes and ships", "For the animals", "Tradition"],
    answer: 1, whyAr: "الإنقاذ بييجي من البحر والجو، فالإشارة لازم تبان من بعيد.", whyEn: "Rescue comes from sea and air, so signals must show from afar." },
  { qAr: "أكبر عدو نفسي للناجي؟", qEn: "A survivor's biggest mental enemy?",
    optsAr: ["الملل بس", "الذعر والإحباط وفقدان الهدف", "الجوع الخفيف", "الشمس"], optsEn: ["Only boredom", "Panic, despair and losing purpose", "Light hunger", "The sun"],
    answer: 1, whyAr: "روتين ومهام وهدف بيحافظوا على إرادة النجاة.", whyEn: "Routine, tasks and a goal protect the will to survive." },
];

export function IslandSurvivalScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-island-v1");
  const [run, setRun] = useState<Run>(() => loadRun());
  const [picked, setPicked] = useState<ActionId[]>([]);

  const save = (r: Run) => {
    setRun(r);
    try { localStorage.setItem(STATE_KEY, JSON.stringify(r)); } catch { /* private mode */ }
  };
  const togglePick = (id: ActionId) => {
    setPicked((prev) => prev.includes(id)
      ? prev.filter((x) => x !== id)
      : prev.length >= 3 ? prev : [...prev, id]);
  };

  const endDay = () => {
    if (picked.length !== 3 || run.dead || run.rescued) return;
    const r: Run = { ...run };
    const notes: string[] = [];
    for (const id of picked) {
      if (id === "water") {
        const gain = r.weather === "rain" ? 4 : r.weather === "storm" ? 3 : 2;
        r.water += gain;
        notes.push(L(lang, `جمعت ${fmtNum(lang, gain)} ماء عذب.`, `Collected ${gain} fresh water.`));
      } else if (id === "fish") {
        const gain = r.energy > 35 ? 2 : 1;
        r.food += gain; r.energy -= 12;
        notes.push(L(lang, `اصطدت سمك (+${fmtNum(lang, gain)} غذاء).`, `Caught fish (+${gain} food).`));
      } else if (id === "fruit") {
        r.food += 1; r.water += 1;
        notes.push(L(lang, "فاكهة استوائية: غذاء وماء.", "Tropical fruit: food and water."));
      } else if (id === "wood") {
        r.wood += 3; r.energy -= 10;
        notes.push(L(lang, "قطعت ٣ خشب.", "Chopped 3 wood."));
      } else if (id === "shelter") {
        if (r.wood >= 3 && r.shelter < 3) {
          r.wood -= 3; r.shelter += 1; r.energy -= 12;
          notes.push(L(lang, `المأوى بقى مستوى ${fmtNum(lang, r.shelter)}.`,
            `Shelter is now level ${r.shelter}.`));
          if (r.shelter >= 2) mark("shelter");
        } else notes.push(L(lang, "محتاج ٣ خشب للمأوى!", "You need 3 wood for shelter!"));
      } else if (id === "fire") {
        if (r.wood >= 2) {
          r.wood -= 2; r.fire = true;
          notes.push(L(lang, "النار ولعت: دفا وطبخ وإشارة.", "Fire lit: warmth, cooking, signal."));
          mark("fire");
        } else notes.push(L(lang, "محتاج ٢ خشب للنار!", "You need 2 wood for fire!"));
      } else if (id === "signal") {
        if (r.wood >= 2 && r.signal < 3) {
          r.wood -= 2; r.signal += 1; r.energy -= 8;
          notes.push(L(lang, `إشارة الإنقاذ بقت مستوى ${fmtNum(lang, r.signal)}.`,
            `Rescue signal is now level ${r.signal}.`));
        } else notes.push(L(lang, "محتاج ٢ خشب للإشارة!", "You need 2 wood for the signal!"));
      } else if (id === "rest") {
        if (r.water > 0) { r.water -= 1; r.thirst = Math.min(100, r.thirst + 34); }
        if (r.food > 0) { r.food -= 1; r.hunger = Math.min(100, r.hunger + 34); }
        r.energy = Math.min(100, r.energy + 38);
        r.health = Math.min(100, r.health + (r.shelter > 0 ? 9 : 4));
        notes.push(L(lang, "ارتحت وأكلت وشربت.", "You rested, ate and drank."));
      }
    }
    // Night: consumption and exposure
    r.thirst -= 26; r.hunger -= 22; r.energy -= 14;
    if (r.weather === "storm") {
      if (r.shelter === 0) { r.health -= 20; notes.push(L(lang, "العاصفة ضربتك من غير مأوى!", "The storm battered you with no shelter!")); }
      else if (r.shelter === 1) { r.health -= 8; notes.push(L(lang, "مأواك البسيط صمد بصعوبة.", "Your simple shelter barely held.")); }
      else notes.push(L(lang, "مأواك القوي حماك من العاصفة.", "Your strong shelter protected you from the storm."));
      if (r.fire && Math.random() < 0.5) { r.fire = false; notes.push(L(lang, "المطر طفى النار.", "Rain put the fire out.")); }
    } else if (r.shelter === 0) {
      r.health -= 7;
      notes.push(L(lang, "نومة مكشوفة: برد وحشرات.", "Exposed sleep: cold and insects."));
    }
    if (r.fire) r.health = Math.min(100, r.health + 4);
    if (r.thirst <= 0) { r.thirst = 0; r.health -= 18; notes.push(L(lang, "جفاف شديد! اشرب ماء فورًا.", "Severe dehydration! Drink water now.")); }
    if (r.hunger <= 0) { r.hunger = 0; r.health -= 10; notes.push(L(lang, "جوع قاتل بيضعفك.", "Starvation is weakening you.")); }
    if (r.energy <= 0) { r.energy = 0; r.health -= 8; notes.push(L(lang, "إنهاك كامل — لازم ترتاح.", "Total exhaustion — you must rest.")); }
    r.thirst = Math.max(0, Math.min(100, r.thirst));
    r.hunger = Math.max(0, Math.min(100, r.hunger));
    r.energy = Math.max(0, Math.min(100, r.energy));
    r.health = Math.max(0, Math.min(100, r.health));
    // Rescue chance
    const rescueChance = r.signal * 0.11 + (r.fire ? 0.09 : 0) + (r.day > 9 ? 0.05 : 0);
    if (Math.random() < rescueChance) {
      r.rescued = true;
      mark("rescued");
      notes.push(L(lang, "سفينة شافت إشارتك! اتنقذت يا بطل!", "A ship spotted your signal! You are rescued!"));
    }
    if (r.health <= 0) {
      r.dead = true;
      notes.push(L(lang, "صحتك انهارت… الجزيرة كسبت المرة دي. حاول بخطة أذكى.",
        "Your health collapsed… the island won this time. Try a smarter plan."));
    }
    if (!r.rescued && !r.dead) {
      r.day += 1;
      const roll = Math.random();
      r.weather = roll < 0.55 ? "sun" : roll < 0.82 ? "rain" : "storm";
      if (r.day >= 8) mark("survive7");
      if (r.day >= 8 && r.health >= 70) mark("healthy");
    }
    r.log = notes.join(" ");
    save(r);
    setPicked([]);
  };

  const weatherLabel = run.weather === "sun"
    ? L(lang, "☀ مشمس", "☀ Sunny")
    : run.weather === "rain" ? L(lang, "🌧 ممطر", "🌧 Rainy")
    : L(lang, "⛈ عاصفة!", "⛈ Storm!");

  const challenges = [
    flagChallenge("survive7", "اصمد ٧ أيام كاملة على الجزيرة", "Survive 7 full days on the island"),
    flagChallenge("shelter", "ابنِ مأوى مستوى ٢ أو أقوى", "Build a level-2 or stronger shelter"),
    flagChallenge("rescued", "اتنقذ: خلي سفينة تشوف إشارتك", "Get rescued: have a ship spot your signal"),
    flagChallenge("healthy", "اوصل لليوم الثامن وصحتك ٧٠ أو أكثر", "Reach day 8 with health 70 or more"),
    learnChallenge, quizChallenge,
  ];

  const vital = (label: string, value: number, color: string) => (
    <Meter label={label} pct={value} color={color}
      right={`${fmtNum(lang, value)}${lang === "ar" ? "٪" : "%"}`} />
  );

  return (
    <WowScreenShell {...props}
      titleAr="النجاة على جزيرة مهجورة" titleEn="Desert-Island Survival"
      icon={<TreePalm className="h-5 w-5" />}
      introAr="غرقت سفينتك وصحيت لوحدك على جزيرة مهجورة. كل يوم اختار ٣ أفعال بس: ماء وصيد وفاكهة وخشب ومأوى ونار وإشارة إنقاذ وراحة — والعطش والجوع والطقس والعواصف بيضغطوا عليك كل ليلة. اصمد وابنِ إشارتك لحد ما سفينة تشوفك. خلّص التحديات الستة واكسب شارة «الناجي الأسطوري»."
      introEn="Your ship sank and you woke alone on a desert island. Each day pick only 3 actions: water, fishing, fruit, wood, shelter, fire, rescue signal, rest — while thirst, hunger, weather and storms press you every night. Endure and build your signal until a ship spots you. Finish all six challenges and earn the “Legendary Survivor” badge."
      badgeAr="الناجي الأسطوري" badgeEn="Legendary Survivor"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="island"
      quizIntroAr="٨ أسئلة عن قاعدة الثلاثات والماء والنار والمأوى وإشارات الإنقاذ — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on the rule of threes, water, fire, shelter and rescue signals — every correct answer earns 2 real account points."
      footnoteAr="محاكاة تعليمية لأولويات النجاة الحقيقية؛ في أي طارئ حقيقي اتصل بخدمات الطوارئ فورًا وما تعتمدش على لعبة."
      footnoteEn="An educational simulation of real survival priorities; in any real emergency call emergency services immediately and never rely on a game.">
      <StationShell icon={<TreePalm className="h-5 w-5" />}
        title={L(lang, `الجزيرة — اليوم ${fmtNum(lang, run.day)} · ${weatherLabel}`,
          `The Island — Day ${run.day} · ${weatherLabel}`)}>
        <svg viewBox="0 0 400 215" className="mt-3 block w-full rounded-2xl" role="img"
          aria-label={L(lang, "جزيرة بمأوى ونار وإشارة إنقاذ", "Island with shelter, fire and rescue signal")}>
          <rect x="0" y="0" width="400" height="215" fill={
            run.weather === "storm" ? "#5d7a8c" : run.weather === "rain" ? "#8fb8c9" : "#aee2f5"} />
          <circle cx="345" cy="36" r="18" fill="#ffd94d" opacity={run.weather === "sun" ? 1 : 0.3} />
          <rect x="0" y="158" width="400" height="57" fill="#2e8fb5" />
          <ellipse cx="200" cy="168" rx="165" ry="34" fill="#ecd9a0" />
          <ellipse cx="200" cy="158" rx="130" ry="26" fill="#7fbf6a" />
          {/* palm */}
          <path d="M92 158 Q88 112 104 88" stroke="#8a5a2b" strokeWidth="8" fill="none" strokeLinecap="round" />
          <path d="M104 88 Q76 68 54 80 M104 88 Q104 60 128 54 M104 88 Q134 72 152 88 M104 88 Q82 62 66 62"
            stroke="#2e7d46" strokeWidth="7" fill="none" strokeLinecap="round" />
          {/* shelter */}
          {run.shelter > 0 && (
            <g>
              <polygon points={`150,162 196,${162 - 26 - run.shelter * 12} 242,162`}
                fill={run.shelter >= 2 ? "#8a5a2b" : "#b98d45"} />
              <polygon points="182,162 196,132 210,162" fill="#4a3419" />
            </g>
          )}
          {/* fire */}
          {run.fire && (
            <g>
              <path d="M282 168 Q270 146 282 128 Q294 146 282 168Z" fill="#f28c28" />
              <path d="M282 168 Q275 154 282 142 Q289 154 282 168Z" fill="#ffd94d" />
              <line x1="264" y1="170" x2="300" y2="170" stroke="#8a5a2b" strokeWidth="6" strokeLinecap="round" />
            </g>
          )}
          {/* signal */}
          {run.signal > 0 && (
            <g>
              <line x1="322" y1="164" x2="322" y2={164 - 34 - run.signal * 14}
                stroke="#8a5a2b" strokeWidth="5" strokeLinecap="round" />
              <polygon points={`322,${164 - 34 - run.signal * 14} ${352 + run.signal * 6},${172 - 34 - run.signal * 14} 322,${182 - 34 - run.signal * 14}`}
                fill="#c93a3a" />
              <text x="120" y="196" fontSize="17" fontWeight="900" fill="#8a6d1f">SOS</text>
            </g>
          )}
          {run.weather !== "sun" && (
            <g stroke="#ffffff" strokeWidth="2.4" opacity="0.75" strokeLinecap="round">
              {[40, 90, 150, 210, 270, 330].map((x) => (
                <line key={x} x1={x} y1="18" x2={x - 9} y2="48" />
              ))}
              {[65, 125, 185, 245, 305, 365].map((x) => (
                <line key={x} x1={x} y1="52" x2={x - 9} y2="82" />
              ))}
            </g>
          )}
          {(run.rescued || run.dead) && (
            <text x="200" y="42" textAnchor="middle" fontSize="19" fontWeight="900"
              fill={run.rescued ? "#0e6b5c" : "#c93a3a"}>
              {run.rescued
                ? L(lang, "🚢 اتنقذت!", "🚢 Rescued!")
                : L(lang, "الجزيرة كسبت…", "The island won…")}
            </text>
          )}
        </svg>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <StatCard label={L(lang, "ماء مخزن", "Stored water")} value={fmtNum(lang, run.water)} />
          <StatCard label={L(lang, "غذاء مخزن", "Stored food")} value={fmtNum(lang, run.food)} />
          <StatCard label={L(lang, "خشب", "Wood")} value={fmtNum(lang, run.wood)} />
        </div>
        <div className="mt-3 grid gap-2.5">
          {vital(L(lang, "الصحة", "Health"), run.health, "var(--bad)")}
          {vital(L(lang, "الارتواء (عكس العطش)", "Hydration"), run.thirst, "#2471a3")}
          {vital(L(lang, "الشبع", "Fullness"), run.hunger, "#c97b12")}
          {vital(L(lang, "الطاقة", "Energy"), run.energy, "var(--gold)")}
        </div>
        <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
          <span className="flex items-center gap-1"><Tent className="h-3.5 w-3.5 text-accent" />
            {L(lang, `مأوى مستوى ${fmtNum(lang, run.shelter)}/٣`, `Shelter level ${run.shelter}/3`)}</span>
          <span className="flex items-center gap-1"><Flame className="h-3.5 w-3.5 text-accent" />
            {run.fire ? L(lang, "النار مولعة", "Fire burning") : L(lang, "مفيش نار", "No fire")}</span>
          <span className="flex items-center gap-1"><Flag className="h-3.5 w-3.5 text-accent" />
            {L(lang, `إشارة مستوى ${fmtNum(lang, run.signal)}/٣`, `Signal level ${run.signal}/3`)}</span>
        </p>
        {run.log && (
          <p className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
            {run.log}
          </p>
        )}
      </StationShell>

      <StationShell icon={<Moon className="h-5 w-5" />}
        title={run.rescued || run.dead
          ? L(lang, "انتهت المغامرة", "Adventure over")
          : L(lang, `اختار ٣ أفعال لليوم ${fmtNum(lang, run.day)} (${fmtNum(lang, picked.length)}/٣)`,
              `Pick 3 actions for day ${run.day} (${picked.length}/3)` )}>
        {!run.rescued && !run.dead && (
          <>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {ACTIONS.map((a) => {
                const on = picked.includes(a.id);
                return (
                  <button key={a.id} type="button" aria-pressed={on}
                    onClick={() => togglePick(a.id)}
                    className="min-h-16 rounded-2xl border-2 px-3 py-2 text-start transition"
                    style={{
                      borderColor: on ? "var(--accent)" : "var(--border)",
                      background: on ? "var(--accent-soft)" : "var(--bg)",
                    }}>
                    <span className="block font-display text-sm font-bold text-ink">
                      {a.icon} {L(lang, a.ar, a.en)}
                    </span>
                    <span className="block text-[11px] font-bold text-dim">
                      {L(lang, a.descAr, a.descEn)}
                    </span>
                  </button>
                );
              })}
            </div>
            <button type="button" disabled={picked.length !== 3} onClick={endDay}
              className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-40">
              <Play className="h-5 w-5" />
              {L(lang, "نفّذ اليوم وعدّي الليل", "Live the day, face the night")}
            </button>
            <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
              <span className="flex items-center gap-1"><Droplet className="h-3.5 w-3.5 text-accent" /> {L(lang, "الماء قبل الأكل", "Water before food")}</span>
              <span className="flex items-center gap-1"><Fish className="h-3.5 w-3.5 text-accent" /> {L(lang, "الصيد محتاج طاقة", "Fishing needs energy")}</span>
              <span className="flex items-center gap-1"><Apple className="h-3.5 w-3.5 text-accent" /> {L(lang, "الفاكهة ماء وغذاء", "Fruit is water + food")}</span>
              <span className="flex items-center gap-1"><HeartPulse className="h-3.5 w-3.5 text-accent" /> {L(lang, "الراحة بتستهلك مخزونك", "Rest consumes your stores")}</span>
            </p>
          </>
        )}
        {(run.rescued || run.dead) && (
          <button type="button" onClick={() => { save(freshRun()); setPicked([]); }}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
            <RotateCcw className="h-5 w-5" /> {L(lang, "مغامرة نجاة جديدة", "New survival adventure")}
          </button>
        )}
      </StationShell>
    </WowScreenShell>
  );
}
