// إدارة محمية طبيعية — nature reserve management.
// (Wow queue #7 of 14, 2026-12-11.) Run a living reserve: six
// species (gazelles, zebras, giraffes, elephants, hippos, lions)
// grow by logistic population dynamics with real predator–prey
// pressure, while you split a seasonal budget over food, water,
// rangers and vets. Droughts, poaching raids and disease outbreaks
// arrive as decisions, the habitat map shows every herd, and a
// biodiversity balance score judges your stewardship season by
// season. Six learn cards, six challenges, 8-question final quiz
// (kind "reserve"), badge «حارس المحمية».
import { useMemo, useState } from "react";
import {
  Droplet, Leaf, PawPrint, Play, RotateCcw, Shield, Stethoscope, Wheat,
} from "lucide-react";
import {
  L, Meter, SliderRow, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

interface Species {
  id: string; ar: string; en: string; glyph: string; color: string;
  growth: number; capacity: number; zoneAr: string; zoneEn: string;
  x: number; y: number;
}
const SPECIES: Species[] = [
  { id: "gazelle", ar: "غزلان", en: "Gazelles", glyph: "🦌", color: "#c97b12", growth: 0.34, capacity: 420, zoneAr: "السافانا", zoneEn: "Savanna", x: 22, y: 62 },
  { id: "zebra", ar: "حمير وحشية", en: "Zebras", glyph: "🦓", color: "#5d7169", growth: 0.24, capacity: 300, zoneAr: "السافانا", zoneEn: "Savanna", x: 40, y: 74 },
  { id: "giraffe", ar: "زرافات", en: "Giraffes", glyph: "🦒", color: "#b97e10", growth: 0.16, capacity: 140, zoneAr: "الغابة المفتوحة", zoneEn: "Open woodland", x: 68, y: 34 },
  { id: "elephant", ar: "أفيال", en: "Elephants", glyph: "🐘", color: "#7c8da6", growth: 0.09, capacity: 110, zoneAr: "الغابة المفتوحة", zoneEn: "Open woodland", x: 82, y: 52 },
  { id: "hippo", ar: "أفراس نهر", en: "Hippos", glyph: "🦛", color: "#8a6bb5", growth: 0.13, capacity: 90, zoneAr: "البحيرة", zoneEn: "The lake", x: 24, y: 26 },
  { id: "lion", ar: "أسود", en: "Lions", glyph: "🦁", color: "#c93a3a", growth: 0.2, capacity: 46, zoneAr: "الصخور", zoneEn: "The rocks", x: 56, y: 52 },
];
type Pops = Record<string, number>;
const START_POPS: Pops = { gazelle: 180, zebra: 130, giraffe: 62, elephant: 48, hippo: 40, lion: 18 };
interface ReserveState {
  season: number; pops: Pops; history: number[]; log: string;
  startTotal: number;
}
const freshState = (): ReserveState => ({
  season: 1, pops: { ...START_POPS },
  history: [Object.values(START_POPS).reduce((a, b) => a + b, 0)],
  log: "", startTotal: Object.values(START_POPS).reduce((a, b) => a + b, 0),
});
const STATE_KEY = "emtehanak-reserve-v1";
function loadState(): ReserveState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return freshState();
    const p = JSON.parse(raw) as ReserveState;
    if (!p.pops || typeof p.season !== "number") return freshState();
    return { ...freshState(), ...p };
  } catch { return freshState(); }
}
type EventKind = "drought" | "poachers" | "disease" | null;

const LEARN: LearnCard[] = [
  { ar: "التوازن البيئي", en: "Ecological balance",
    bAr: "المحمية نظام مترابط: العشب بيغذي الغزلان، والغزلان بتغذي الأسود، وروث الحيوانات بيسمّد الأرض. شيل عنصر واحد والباقي بيتلخبط — دي فكرة الشبكة الغذائية.",
    bEn: "A reserve is a connected system: grass feeds gazelles, gazelles feed lions, animal dung fertilises the land. Remove one element and the rest wobbles — that is the food web." },
  { ar: "المفترس والفريسة", en: "Predator and prey",
    bAr: "أعداد المفترس والفريسة بتتأرجح مع بعض: فرائس كتير يعني أسود شبعانة بتتكاثر، فتقل الفرائس، فتجوع الأسود وتقل، فترجع الفرائس تزيد. التأرجح ده طبيعي وصحي.",
    bEn: "Predator and prey numbers swing together: many prey means well-fed lions breeding, so prey fall, lions go hungry and fall, and prey rise again. That oscillation is natural and healthy." },
  { ar: "القدرة الاستيعابية", en: "Carrying capacity",
    bAr: "كل بيئة ليها حد أقصى من الحيوانات تقدر تطعمه وتسقيه. فوق الحد ده الأكل بيقل والأمراض بتنتشر والأعداد بتقع. إدارة المحمية يعني ما تعدّيش الحد ده.",
    bEn: "Every habitat has a maximum number of animals it can feed and water. Above it, food shrinks, disease spreads and numbers crash. Managing a reserve means not crossing that limit." },
  { ar: "الصيد الجائر", en: "Poaching",
    bAr: "الصيد غير القانوني بيستهدف العاج والجلود والقرون وبيهدد الأفيال ووحيد القرن بالانقراض. الحراس والدوريات والمجتمعات المحلية المستفيدة من السياحة هم خط الدفاع الأول.",
    bEn: "Illegal hunting targets ivory, skins and horns and threatens elephants and rhinos with extinction. Rangers, patrols and local communities benefiting from tourism are the first line of defence." },
  { ar: "الجفاف والماء", en: "Drought and water",
    bAr: "في موسم الجفاف، حفر الماء الصناعية ممكن تنقذ قطعان كاملة — بس تجميع الحيوانات حوالين نقطة واحدة بيعرّضها للافتراس والأمراض. التوازن في التوزيع مهم زي الكمية.",
    bEn: "In drought, artificial waterholes can save whole herds — but crowding animals around one point exposes them to predation and disease. Distribution matters as much as quantity." },
  { ar: "التنوع البيولوجي", en: "Biodiversity",
    bAr: "كل ما زادت أنواع الكائنات في مكان، كان النظام أقوى قدام الصدمات: لو نوع وقع، غيره بيكمل دوره. المحمية الناجحة مش أكتر حيوانات، لكن أنواع متوازنة ومستمرة.",
    bEn: "The more species a place holds, the stronger the system against shocks: if one falls, another fills its role. A successful reserve is not the most animals, but balanced, lasting species." },
];
const QUIZ: QuizQ[] = [
  { qAr: "الشبكة الغذائية معناها إيه؟", qEn: "What does a food web mean?",
    optsAr: ["شبكة صيد", "ترابط الكائنات في الأكل والاعتماد", "نوع عنكبوت", "خريطة المحمية"], optsEn: ["A fishing net", "Species connected by eating and dependence", "A spider type", "The reserve map"],
    answer: 1, whyAr: "كل كائن مرتبط بغيره أكلًا واعتمادًا، وشيل واحد بيأثر على الكل.", whyEn: "Every species is linked by food and dependence; removing one affects all." },
  { qAr: "لو الفرائس زادت جدًا، الأسود غالبًا…", qEn: "If prey increase a lot, lions will likely…",
    optsAr: ["تختفي", "تتكاثر لأن الأكل وفير", "تبقى نباتية", "تهاجر فورًا"], optsEn: ["Disappear", "Breed more because food is plentiful", "Become herbivores", "Migrate at once"],
    answer: 1, whyAr: "وفرة الفريسة بترفع بقاء وتكاثر المفترس.", whyEn: "Prey abundance raises predator survival and breeding." },
  { qAr: "القدرة الاستيعابية هي…", qEn: "Carrying capacity is…",
    optsAr: ["سعة عربية الحراس", "أقصى عدد تقدر البيئة تطعمه وتسقيه", "عدد الزوار", "حجم البحيرة"], optsEn: ["Ranger vehicle capacity", "The maximum a habitat can feed and water", "Visitor numbers", "Lake size"],
    answer: 1, whyAr: "فوق الحد ده بيحصل جوع ومرض وانهيار أعداد.", whyEn: "Above that limit come hunger, disease and population crash." },
  { qAr: "الصيد الجائر بيهدد الأفيال ليه؟", qEn: "Why does poaching threaten elephants?",
    optsAr: ["عشان لحمها بس", "عشان العاج في أنيابها", "عشان سرعتها", "مش بيهددها"], optsEn: ["Only for meat", "For the ivory in their tusks", "For their speed", "It does not threaten them"],
    answer: 1, whyAr: "تجارة العاج غير القانونية قتلت أفيالًا بالملايين تاريخيًا.", whyEn: "The illegal ivory trade has killed elephants in huge numbers historically." },
  { qAr: "في الجفاف، حفر الماء الصناعية…", qEn: "In drought, artificial waterholes…",
    optsAr: ["ممنوعة دايمًا", "ممكن تنقذ قطعان مع توزيع متوازن", "بتقتل الحيوانات", "ملهاش فايدة"], optsEn: ["Are always banned", "Can save herds with balanced distribution", "Kill animals", "Are useless"],
    answer: 1, whyAr: "الماء بينقذ، بس التجميع في نقطة واحدة خطر افتراس ومرض.", whyEn: "Water saves, but crowding at one point risks predation and disease." },
  { qAr: "التنوع البيولوجي العالي بيخلي النظام…", qEn: "High biodiversity makes an ecosystem…",
    optsAr: ["أضعف", "أقوى قدام الصدمات", "أبطأ", "أصغر"], optsEn: ["Weaker", "Stronger against shocks", "Slower", "Smaller"],
    answer: 1, whyAr: "لو نوع وقع، غيره بيكمل دوره فالنظام بيصمد.", whyEn: "If one species falls, another fills its role and the system endures." },
  { qAr: "شيل الأسود كلها من المحمية ممكن يعمل إيه؟", qEn: "Removing all lions from a reserve could…",
    optsAr: ["يزود الغزلان لحد ما تاكل العشب كله وتنهار", "يخلي كل حاجة أحسن دايمًا", "يوقف المطر", "يزود الأفيال فورًا"], optsEn: ["Let gazelles multiply until they eat all grass and crash", "Make everything always better", "Stop the rain", "Instantly increase elephants"],
    answer: 0, whyAr: "من غير مفترس، الفرائس بتتكاثر فوق قدرة البيئة وبتنهار.", whyEn: "Without predators, prey breed past carrying capacity and crash." },
  { qAr: "دور الحراس في المحمية إيه؟", qEn: "What is the rangers' role in a reserve?",
    optsAr: ["إطعام الأسود بإيديهم", "حماية الحيوانات من الصيد الجائر ومراقبتها", "بيع الحيوانات", "قطع الأشجار"], optsEn: ["Hand-feeding lions", "Protecting animals from poaching and monitoring them", "Selling animals", "Cutting trees"],
    answer: 1, whyAr: "الحراس خط الدفاع الأول ضد الصيد الجائر وعيون المحمية.", whyEn: "Rangers are the first defence against poaching and the reserve's eyes." },
];

export function NatureReserveScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-reserve-v1");
  const [state, setState] = useState<ReserveState>(() => loadState());
  const [food, setFood] = useState(30);
  const [water, setWater] = useState(25);
  const [rangers, setRangers] = useState(25);
  const [vet, setVet] = useState(20);
  const [event, setEvent] = useState<EventKind>(null);
  const [eventDone, setEventDone] = useState(false);

  const total = Object.values(state.pops).reduce((a, b) => a + b, 0);
  const budgetSum = food + water + rangers + vet;
  // Balance: every species alive and reasonably near a healthy share.
  const balance = useMemo(() => {
    const shares = SPECIES.map((s) => {
      const pop = state.pops[s.id] ?? 0;
      const ideal = s.capacity * 0.55;
      return Math.max(0, 1 - Math.abs(pop - ideal) / Math.max(ideal, 1));
    });
    return Math.round((shares.reduce((a, b) => a + b, 0) / shares.length) * 100);
  }, [state.pops]);

  const save = (s: ReserveState) => {
    setState(s);
    try { localStorage.setItem(STATE_KEY, JSON.stringify(s)); } catch { /* private mode */ }
  };

  const advanceSeason = (eventChoice: "strong" | "weak" | null) => {
    const pops: Pops = { ...state.pops };
    const foodBoost = 0.75 + food / 100; // 0.75..1.75 capacity factor-ish
    const waterBoost = 0.8 + water / 125;
    const capacityFactor = Math.min(1.35, (foodBoost + waterBoost) / 2);
    const notes: string[] = [];
    // Prey & herbivores: logistic growth toward boosted capacity.
    for (const s of SPECIES) {
      if (s.id === "lion") continue;
      const pop = pops[s.id] ?? 0;
      const cap = s.capacity * capacityFactor;
      let next = pop + s.growth * pop * (1 - pop / cap);
      // Disease pressure when vet budget is thin.
      if (vet < 15 && Math.random() < 0.5) next *= 0.94;
      pops[s.id] = Math.max(4, next);
    }
    // Lions: grow with prey abundance, eat prey.
    const prey = (pops.gazelle ?? 0) + (pops.zebra ?? 0);
    const lions = pops.lion ?? 0;
    const eaten = Math.min(prey * 0.22, lions * 2.6);
    const gazShare = prey > 0 ? (pops.gazelle ?? 0) / prey : 0.5;
    pops.gazelle = Math.max(4, (pops.gazelle ?? 0) - eaten * gazShare);
    pops.zebra = Math.max(4, (pops.zebra ?? 0) - eaten * (1 - gazShare));
    const lionCap = Math.min(46, prey / 14);
    pops.lion = Math.max(2, lions + 0.22 * lions * (1 - lions / Math.max(6, lionCap)));
    // Poaching: rangers suppress it.
    const poachRisk = Math.max(0, 0.55 - rangers / 90);
    if (Math.random() < poachRisk) {
      const loss = Math.round((pops.elephant ?? 0) * 0.09 + 2);
      pops.elephant = Math.max(4, (pops.elephant ?? 0) - loss);
      notes.push(L(lang, `صيادون جائرون قتلوا ${fmtNum(lang, loss)} فيلًا — زوّد الحراس!`,
        `Poachers killed ${loss} elephants — fund more rangers!`));
    }
    // Event effects
    if (event === "drought") {
      if (eventChoice === "strong") {
        notes.push(L(lang, "حفر الماء أنقذت القطعان من الجفاف.", "Waterholes saved the herds from drought."));
        mark("event");
      } else {
        for (const id of ["gazelle", "zebra", "hippo"])
          pops[id] = Math.max(4, (pops[id] ?? 0) * 0.86);
        notes.push(L(lang, "الجفاف ضرب القطعان العطشانة بقسوة.", "Drought hit the thirsty herds hard."));
      }
    } else if (event === "poachers") {
      if (eventChoice === "strong") {
        notes.push(L(lang, "دوريات الحراس صدّت الصيادين!", "Ranger patrols repelled the poachers!"));
        mark("event");
      } else {
        pops.elephant = Math.max(4, (pops.elephant ?? 0) * 0.88);
        pops.gazelle = Math.max(4, (pops.gazelle ?? 0) * 0.93);
        notes.push(L(lang, "الصيادون هربوا بعاج وغنائم.", "Poachers escaped with ivory and game."));
      }
    } else if (event === "disease") {
      if (eventChoice === "strong") {
        notes.push(L(lang, "حملة التطعيم وقّفت انتشار المرض.", "The vaccination campaign stopped the outbreak."));
        mark("event");
      } else {
        for (const id of ["zebra", "giraffe"])
          pops[id] = Math.max(4, (pops[id] ?? 0) * 0.88);
        notes.push(L(lang, "المرض انتشر في القطعان.", "Disease spread through the herds."));
      }
    }
    for (const id of Object.keys(pops)) pops[id] = Math.round(pops[id] ?? 0);
    const newTotal = Object.values(pops).reduce((a, b) => a + b, 0);
    const next: ReserveState = {
      ...state, season: state.season + 1, pops,
      history: [...state.history, newTotal].slice(-14),
      log: notes.join(" ") || L(lang,
        `موسم هادئ: إجمالي الحيوانات ${fmtNum(lang, newTotal)}.`,
        `A calm season: ${newTotal} animals in total.`),
    };
    save(next);
    setEvent(null);
    setEventDone(false);
    if (newTotal >= state.startTotal * 1.25) mark("growth");
    if ((pops.elephant ?? 0) >= 70) mark("elephants");
    // Balance flag checked against the new populations.
    const shares = SPECIES.map((s) => {
      const ideal = s.capacity * 0.55;
      return Math.max(0, 1 - Math.abs((pops[s.id] ?? 0) - ideal) / Math.max(ideal, 1));
    });
    if (Math.round((shares.reduce((a, b) => a + b, 0) / shares.length) * 100) >= 78)
      mark("balance");
    // Roll the next event.
    const roll = Math.random();
    if (roll < 0.24) setEvent("drought");
    else if (roll < 0.46) setEvent("poachers");
    else if (roll < 0.64) setEvent("disease");
  };

  const eventInfo = event === "drought"
    ? { ar: "جفاف شديد! البحيرة بتنشف والقطعان عطشانة.", en: "Severe drought! The lake is drying and herds are thirsty.",
        strongAr: "احفر حفر ماء طارئة (محتاج ميزانية ماء ٢٠٪+)", strongEn: "Dig emergency waterholes (needs water budget 20%+)",
        ok: water >= 20 }
    : event === "poachers"
      ? { ar: "بلاغ: صيادون جائرون دخلوا المحمية بالليل!", en: "Alert: poachers entered the reserve at night!",
          strongAr: "دوريات حراس مكثفة (محتاج ميزانية حراس ٢٥٪+)", strongEn: "Intensive ranger patrols (needs rangers budget 25%+)",
          ok: rangers >= 25 }
      : event === "disease"
        ? { ar: "مرض بينتشر بين الحمير الوحشية والزرافات!", en: "Disease is spreading among zebras and giraffes!",
            strongAr: "حملة تطعيم وعلاج (محتاج ميزانية بيطرية ٢٠٪+)", strongEn: "Vaccination & treatment campaign (needs vet budget 20%+)",
            ok: vet >= 20 }
        : null;

  const challenges = [
    flagChallenge("balance", "اوصل بدرجة التوازن البيئي لـ٧٨ أو أكثر", "Reach an ecological balance score of 78 or more"),
    flagChallenge("growth", "كبّر إجمالي حيوانات المحمية ٢٥٪ عن البداية", "Grow total reserve animals 25% above the start"),
    flagChallenge("event", "واجه حدثًا (جفاف/صيادون/مرض) بالقرار القوي الصح", "Face an event (drought/poachers/disease) with the strong right decision"),
    flagChallenge("elephants", "وصّل الأفيال لـ٧٠ فيلًا أو أكثر", "Grow elephants to 70 or more"),
    learnChallenge, quizChallenge,
  ];

  const hist = state.history;
  const histMax = Math.max(...hist, 1);
  const histMin = Math.min(...hist, 0);

  return (
    <WowScreenShell {...props}
      titleAr="إدارة محمية طبيعية" titleEn="Nature Reserve Management"
      icon={<PawPrint className="h-5 w-5" />}
      introAr="إنت مدير محمية حية: ٦ أنواع من الغزلان للأسود بتتكاثر وتصطاد بتوازن مفترس وفريسة حقيقي، وميزانية كل موسم بتتوزع على الأكل والماء والحراس والبيطري — وجفاف وصيادون وأمراض بيوصلوا كقرارات لازم تحسمها. خلّص التحديات الستة واكسب شارة «حارس المحمية»."
      introEn="You manage a living reserve: six species from gazelles to lions breed and hunt in a real predator–prey balance, each season's budget splits over food, water, rangers and vets — and droughts, poachers and disease arrive as decisions you must make. Finish all six challenges and earn the “Reserve Guardian” badge."
      badgeAr="حارس المحمية" badgeEn="Reserve Guardian"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="reserve"
      quizIntroAr="٨ أسئلة عن التوازن البيئي والمفترس والفريسة والقدرة الاستيعابية والصيد الجائر — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on ecological balance, predator and prey, carrying capacity and poaching — every correct answer earns 2 real account points."
      footnoteAr="أعداد النمو والقدرات تقريبية تعليمية مستوحاة من ديناميكيات حقيقية (نمو لوجستي وافتراس)؛ إدارة المحميات الحقيقية علم فرق كاملة من علماء وحراس ومجتمعات محلية."
      footnoteEn="Growth and capacity figures are teaching approximations inspired by real dynamics (logistic growth and predation); real reserve management is the work of whole teams of scientists, rangers and local communities.">
      <StationShell icon={<Leaf className="h-5 w-5" />}
        title={L(lang, `خريطة المحمية — الموسم ${fmtNum(lang, state.season)}`,
          `Reserve Map — Season ${state.season}`)}>
        <svg viewBox="0 0 400 250" className="mt-3 block w-full rounded-2xl" role="img"
          aria-label={L(lang, "خريطة المحمية بمناطقها وقطعانها", "Reserve map with zones and herds")}>
          <rect x="0" y="0" width="400" height="250" fill="#e9dfae" />
          <ellipse cx="95" cy="62" rx="88" ry="48" fill="#7ec8e3" />
          <ellipse cx="300" cy="70" rx="105" ry="58" fill="#9ccb86" />
          <ellipse cx="120" cy="185" rx="130" ry="58" fill="#d9c47a" />
          <ellipse cx="300" cy="190" rx="95" ry="52" fill="#c9b18a" />
          <text x="95" y="34" textAnchor="middle" fontSize="13" fontWeight="800" fill="#2471a3">
            {L(lang, "البحيرة", "Lake")}
          </text>
          <text x="305" y="30" textAnchor="middle" fontSize="13" fontWeight="800" fill="#2e7d46">
            {L(lang, "الغابة المفتوحة", "Woodland")}
          </text>
          <text x="110" y="228" textAnchor="middle" fontSize="13" fontWeight="800" fill="#8a6d1f">
            {L(lang, "السافانا", "Savanna")}
          </text>
          <text x="308" y="228" textAnchor="middle" fontSize="13" fontWeight="800" fill="#7a5c2e">
            {L(lang, "الصخور", "Rocks")}
          </text>
          {SPECIES.map((s) => {
            const pop = state.pops[s.id] ?? 0;
            const r = 13 + Math.min(17, pop / 14);
            return (
              <g key={s.id}>
                <circle cx={s.x * 4} cy={s.y * 2.5} r={r} fill={s.color} opacity="0.28" />
                <text x={s.x * 4} y={s.y * 2.5 + 7} textAnchor="middle" fontSize="21">{s.glyph}</text>
                <text x={s.x * 4} y={s.y * 2.5 + r + 13} textAnchor="middle"
                  fontSize="12.5" fontWeight="900" fill="#17352d">
                  {L(lang, s.ar, s.en)} {fmtNum(lang, pop)}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <StatCard label={L(lang, "إجمالي الحيوانات", "Total animals")} value={fmtNum(lang, total)} />
          <StatCard label={L(lang, "درجة التوازن", "Balance score")}
            value={`${fmtNum(lang, balance)}/١٠٠`.replace("١٠٠", fmtNum(lang, 100))}
            color={balance >= 70 ? "var(--good)" : balance >= 50 ? "var(--gold)" : "var(--bad)"} />
          <StatCard label={L(lang, "الموسم", "Season")} value={fmtNum(lang, state.season)} />
        </div>
        {state.log && (
          <p className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
            {state.log}
          </p>
        )}
        {hist.length > 1 && (
          <svg viewBox="0 0 400 90" className="mt-3 block w-full" role="img"
            aria-label={L(lang, "منحنى إجمالي الحيوانات عبر المواسم", "Total animals over seasons")}>
            <polyline fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinejoin="round"
              points={hist.map((v, i) =>
                `${20 + (i / Math.max(1, hist.length - 1)) * 360},${78 - ((v - histMin) / Math.max(1, histMax - histMin)) * 62}`).join(" ")} />
            {hist.map((v, i) => (
              <circle key={i} r="3.6" fill="var(--accent)"
                cx={20 + (i / Math.max(1, hist.length - 1)) * 360}
                cy={78 - ((v - histMin) / Math.max(1, histMax - histMin)) * 62} />
            ))}
          </svg>
        )}
      </StationShell>

      <StationShell icon={<Wheat className="h-5 w-5" />}
        title={L(lang, "ميزانية الموسم", "Season Budget")}>
        <p className="mt-2 text-sm font-bold"
          style={{ color: budgetSum === 100 ? "var(--good)" : "var(--bad)" }}>
          {L(lang, `الموزع: ${fmtNum(lang, budgetSum)}٪ من ١٠٠٪${budgetSum === 100 ? " ✓" : " — ظبطها على ١٠٠ بالظبط"}`,
            `Allocated: ${budgetSum}% of 100%${budgetSum === 100 ? " ✓" : " — make it exactly 100"}`)}
        </p>
        <div className="mt-3 grid gap-4">
          <SliderRow label={L(lang, "غذاء ومراعي", "Food & grazing")}
            value={`${fmtNum(lang, food)}${lang === "ar" ? "٪" : "%"}`}
            min={0} max={70} step={5} val={food} set={setFood}
            ariaLabel={L(lang, "ميزانية الغذاء", "Food budget")} />
          <SliderRow label={L(lang, "ماء وحفر شرب", "Water & waterholes")}
            value={`${fmtNum(lang, water)}${lang === "ar" ? "٪" : "%"}`}
            min={0} max={70} step={5} val={water} set={setWater}
            ariaLabel={L(lang, "ميزانية الماء", "Water budget")} />
          <SliderRow label={L(lang, "حراس ضد الصيد الجائر", "Anti-poaching rangers")}
            value={`${fmtNum(lang, rangers)}${lang === "ar" ? "٪" : "%"}`}
            min={0} max={70} step={5} val={rangers} set={setRangers}
            ariaLabel={L(lang, "ميزانية الحراس", "Rangers budget")} />
          <SliderRow label={L(lang, "بيطري وتطعيم", "Vets & vaccination")}
            value={`${fmtNum(lang, vet)}${lang === "ar" ? "٪" : "%"}`}
            min={0} max={70} step={5} val={vet} set={setVet}
            ariaLabel={L(lang, "الميزانية البيطرية", "Vet budget")} />
        </div>
        <div className="mt-3 grid gap-2">
          <Meter label={L(lang, "أمان من الصيادين", "Safety from poachers")}
            pct={Math.min(100, rangers * 2.4)} color="var(--accent)"
            right={rangers >= 35 ? L(lang, "عالي", "High") : rangers >= 20 ? L(lang, "متوسط", "Medium") : L(lang, "خطر", "Risky")} />
          <Meter label={L(lang, "صحة القطعان", "Herd health")}
            pct={Math.min(100, vet * 3.2 + food)} color="var(--good)"
            right={vet >= 20 ? L(lang, "جيدة", "Good") : L(lang, "ضعيفة", "Weak")} />
        </div>

        {eventInfo && !eventDone && (
          <div className="pop-in mt-4 rounded-2xl border-2 p-3.5"
            style={{ borderColor: "var(--bad)", background: "var(--bad-soft)" }} role="alert">
            <p className="font-display text-sm font-black text-bad">
              ⚠ {L(lang, eventInfo.ar, eventInfo.en)}
            </p>
            <div className="mt-2.5 grid gap-2">
              <button type="button" disabled={!eventInfo.ok}
                onClick={() => advanceSeason("strong")}
                className="min-h-12 rounded-2xl bg-accent px-4 font-display text-sm font-bold text-white disabled:opacity-40">
                {L(lang, eventInfo.strongAr, eventInfo.strongEn)}
                {!eventInfo.ok && L(lang, " (ميزانيتك مش كفاية — زوّدها الأول)",
                  " (budget too low — raise it first)")}
              </button>
              <button type="button" onClick={() => advanceSeason("weak")}
                className="min-h-12 rounded-2xl border border-line bg-surface px-4 font-display text-sm font-bold text-ink">
                {L(lang, "سيب الطبيعة تتصرف (مخاطرة)", "Let nature take its course (risky)")}
              </button>
            </div>
          </div>
        )}

        {!eventInfo && (
          <button type="button" disabled={budgetSum !== 100}
            onClick={() => advanceSeason(null)}
            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-40">
            <Play className="h-5 w-5" />
            {L(lang, "عدّي الموسم وشوف النتيجة", "Advance the season")}
          </button>
        )}
        <button type="button" onClick={() => { save(freshState()); setEvent(null); }}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink">
          <RotateCcw className="h-4 w-4" /> {L(lang, "محمية جديدة من الصفر", "New reserve from scratch")}
        </button>
        <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-dim">
          <span className="flex items-center gap-1"><Droplet className="h-3.5 w-3.5 text-accent" /> {L(lang, "الماء بيوسع قدرة البيئة", "Water expands carrying capacity")}</span>
          <span className="flex items-center gap-1"><Shield className="h-3.5 w-3.5 text-accent" /> {L(lang, "الحراس بيحموا الأفيال", "Rangers protect elephants")}</span>
          <span className="flex items-center gap-1"><Stethoscope className="h-3.5 w-3.5 text-accent" /> {L(lang, "البيطري بيمنع الأوبئة", "Vets prevent outbreaks")}</span>
        </p>
      </StationShell>
    </WowScreenShell>
  );
}
