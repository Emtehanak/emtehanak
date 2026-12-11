// محاكاة إدارة فريق كرة قدم — football team manager simulation.
// (Wow queue #1 of 14, 2026-12-11.) You are the manager: pick a
// formation drawn live on the pitch, set tactics (attacking intent,
// pressing, tempo), choose the week's training (fitness vs morale vs
// injury risk), spend a transfer budget on real squad upgrades, then
// play the match minute by minute with live commentary against a
// league opponent while the other fixtures resolve into a league
// table. Season state persists on the device. Six learn cards, six
// challenges, 8-question final quiz (kind "football", 2 real points
// per correct answer), badge «مدير الفريق الأسطوري».
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight, CalendarDays, Dumbbell, Play, RotateCcw,
  Shield, Trophy, Users, Volleyball, Zap,
} from "lucide-react";
import {
  ChipRow, L, Meter, SliderRow, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

type Formation = "442" | "433" | "352" | "532";
const FORMATIONS: Record<Formation, { ar: string; en: string; att: number; def: number; pts: [number, number][] }> = {
  "442": { ar: "٤-٤-٢ متوازنة", en: "4-4-2 balanced", att: 0, def: 0,
    pts: [[50,92],[18,74],[40,78],[60,78],[82,74],[18,50],[40,54],[60,54],[82,50],[38,24],[62,24]] },
  "433": { ar: "٤-٣-٣ هجومية", en: "4-3-3 attacking", att: 6, def: -4,
    pts: [[50,92],[18,74],[40,78],[60,78],[82,74],[30,52],[50,56],[70,52],[18,26],[50,20],[82,26]] },
  "352": { ar: "٣-٥-٢ سيطرة وسط", en: "3-5-2 midfield control", att: 3, def: 2,
    pts: [[50,92],[28,76],[50,79],[72,76],[12,50],[34,54],[50,58],[66,54],[88,50],[38,24],[62,24]] },
  "532": { ar: "٥-٣-٢ دفاعية", en: "5-3-2 defensive", att: -5, def: 7,
    pts: [[50,92],[12,70],[32,77],[50,79],[68,77],[88,70],[32,50],[50,54],[68,50],[38,24],[62,24]] },
};
type Training = "fitness" | "tactics" | "recovery" | "intense";
const TRAINING: Record<Training, { ar: string; en: string; fit: number; morale: number; risk: number }> = {
  fitness: { ar: "لياقة بدنية", en: "Fitness", fit: 8, morale: 0, risk: 6 },
  tactics: { ar: "تكتيك وخطط", en: "Tactics", fit: 2, morale: 4, risk: 2 },
  recovery: { ar: "استشفاء وراحة", en: "Recovery", fit: 5, morale: 6, risk: -8 },
  intense: { ar: "تدريب ناري", en: "Intense camp", fit: 12, morale: -4, risk: 18 },
};
interface MarketPlayer { id: string; ar: string; en: string; posAr: string; posEn: string; rating: number; price: number }
const MARKET: MarketPlayer[] = [
  { id: "striker", ar: "مهاجم قنّاص", en: "Clinical striker", posAr: "هجوم", posEn: "Attack", rating: 88, price: 18 },
  { id: "winger", ar: "جناح صاروخي", en: "Rocket winger", posAr: "هجوم", posEn: "Attack", rating: 84, price: 12 },
  { id: "playmaker", ar: "صانع ألعاب", en: "Playmaker", posAr: "وسط", posEn: "Midfield", rating: 86, price: 15 },
  { id: "wall", ar: "مدافع صخرة", en: "Rock defender", posAr: "دفاع", posEn: "Defence", rating: 87, price: 14 },
  { id: "keeper", ar: "حارس عملاق", en: "Giant goalkeeper", posAr: "حراسة", posEn: "Goalkeeper", rating: 85, price: 10 },
  { id: "young", ar: "موهبة شابة", en: "Young talent", posAr: "وسط", posEn: "Midfield", rating: 78, price: 5 },
];
interface TeamRow { ar: string; en: string; strength: number; pts: number; gf: number; ga: number; played: number }
const RIVALS: Omit<TeamRow, "pts" | "gf" | "ga" | "played">[] = [
  { ar: "نسور العاصمة", en: "Capital Eagles", strength: 84 },
  { ar: "أمواج الساحل", en: "Coast Waves", strength: 80 },
  { ar: "أسود الجنوب", en: "Southern Lions", strength: 82 },
  { ar: "صقور الصحراء", en: "Desert Falcons", strength: 76 },
  { ar: "نجوم النيل", en: "Nile Stars", strength: 79 },
  { ar: "عمالقة الشمال", en: "Northern Giants", strength: 83 },
  { ar: "فرسان الوادي", en: "Valley Knights", strength: 74 },
];
interface Season {
  round: number; budget: number; fitness: number; morale: number;
  signed: string[]; table: TeamRow[]; lastResult: string;
}
const freshSeason = (): Season => ({
  round: 1, budget: 30, fitness: 72, morale: 70, signed: [], lastResult: "",
  table: [
    { ar: "فريقك", en: "Your Team", strength: 78, pts: 0, gf: 0, ga: 0, played: 0 },
    ...RIVALS.map((r) => ({ ...r, pts: 0, gf: 0, ga: 0, played: 0 })),
  ],
});
const SEASON_KEY = "emtehanak-football-season-v1";
function loadSeason(): Season {
  try {
    const raw = localStorage.getItem(SEASON_KEY);
    if (!raw) return freshSeason();
    const p = JSON.parse(raw) as Season;
    if (!Array.isArray(p.table) || p.table.length !== 8) return freshSeason();
    return { ...freshSeason(), ...p };
  } catch { return freshSeason(); }
}
const poisson = (lambda: number) => {
  let goals = 0; let p = Math.exp(-lambda); let cum = p; const r = Math.random();
  while (r > cum && goals < 8) { goals++; p *= lambda / goals; cum += p; }
  return goals;
};

const LEARN: LearnCard[] = [
  { ar: "التشكيلة مش أرقام بس", en: "A formation is more than numbers",
    bAr: "٤-٤-٢ تعني ٤ مدافعين و٤ وسط و٢ هجوم. التشكيلة بتوزّع اللاعبين على الملعب: كل ما زاد الهجوم زادت الفرص وقلّت الحماية ورا، والعكس صحيح. المدرب الشاطر يختار حسب الخصم مش حسب الموضة.",
    bEn: "4-4-2 means 4 defenders, 4 midfielders, 2 forwards. A formation spreads players over the pitch: more attackers means more chances and less cover behind, and vice versa. A smart manager picks by opponent, not by fashion." },
  { ar: "الضغط العالي", en: "The high press",
    bAr: "الضغط يعني مهاجمة حامل الكرة بسرعة لاسترجاعها قريب من مرمى الخصم. بيصنع فرص خطيرة، بس بيستهلك لياقة كبيرة وبيسيب مساحات ورا الدفاع لو الخصم عدّى أول موجة ضغط.",
    bEn: "Pressing means attacking the ball carrier quickly to win it back near the opponent's goal. It creates dangerous chances but burns fitness and leaves space behind the defence if the opponent beats the first wave." },
  { ar: "إدارة اللياقة والإصابات", en: "Fitness and injury management",
    bAr: "التدريب القوي بيرفع اللياقة والأداء، بس من غير راحة واستشفاء بتزيد الإصابات وبيقع المستوى. فرق القمة بتوازن بين الحمل والراحة وبتتابع نوم اللاعبين وأكلهم زي ما بتتابع خططها.",
    bEn: "Hard training raises fitness and performance, but without rest and recovery injuries rise and form collapses. Top teams balance load and rest, and track players' sleep and food as closely as tactics." },
  { ar: "سوق الانتقالات", en: "The transfer market",
    bAr: "شراء لاعب مش بس تقييمه: سعره وراتبه وسنّه وملاءمته لطريقة لعبك كلها مهمة. صفقة غالية واحدة ممكن تفرغ الميزانية، بينما موهبة شابة رخيصة ممكن تبقى نجمة المستقبل.",
    bEn: "Signing a player is not just his rating: price, wages, age and fit with your style all matter. One expensive deal can empty the budget, while a cheap young talent can become tomorrow's star." },
  { ar: "نقاط الدوري", en: "League points",
    bAr: "الفوز بـ٣ نقاط والتعادل بنقطة والخسارة بصفر. عشان كده الفوزين أغلى من ٣ تعادلات (٦ مقابل ٣)، والمدربين بيخاطروا في آخر المباراة المتعادلة بدل ما يرضوا بالنقطة.",
    bEn: "A win is 3 points, a draw 1, a loss 0. That is why two wins beat three draws (6 vs 3), and why managers gamble late in a drawn match instead of settling for the point." },
  { ar: "المعنويات والروح", en: "Morale and team spirit",
    bAr: "فريق معنوياته عالية بيجري أكتر وبيصدّق إنه يقدر يكسب حتى لو متأخر. الفوز بيبني ثقة، والخسائر المتتالية بتكسرها — شغل المدرب النفسي نص شغله التكتيكي.",
    bEn: "A high-morale team runs more and believes it can win even when behind. Wins build confidence, losing streaks break it — the manager's psychological work is half the tactical work." },
];
const QUIZ: QuizQ[] = [
  { qAr: "تشكيلة ٤-٣-٣ معناها إيه؟", qEn: "What does a 4-3-3 formation mean?",
    optsAr: ["٤ هجوم و٣ وسط و٣ دفاع", "٤ دفاع و٣ وسط و٣ هجوم", "٤ حراس و٣ دفاع و٣ وسط", "١٠ لاعبين بس"], optsEn: ["4 forwards, 3 midfielders, 3 defenders", "4 defenders, 3 midfielders, 3 forwards", "4 goalkeepers, 3 defenders, 3 midfielders", "Only 10 players"],
    answer: 1, whyAr: "الأرقام من الدفاع للهجوم: ٤ مدافعين ثم ٣ وسط ثم ٣ مهاجمين.", whyEn: "The numbers run defence to attack: 4 defenders, then 3 midfielders, then 3 forwards." },
  { qAr: "الفوز في الدوري بكام نقطة؟", qEn: "How many league points is a win worth?",
    optsAr: ["نقطة", "نقطتين", "٣ نقاط", "٥ نقاط"], optsEn: ["1 point", "2 points", "3 points", "5 points"],
    answer: 2, whyAr: "الفوز ٣ والتعادل ١ والخسارة صفر.", whyEn: "Win 3, draw 1, loss 0." },
  { qAr: "إيه أكبر خطر للضغط العالي طول المباراة؟", qEn: "What is the biggest risk of pressing high all match?",
    optsAr: ["الكرة بتتقطع", "إجهاد اللاعبين ومساحات ورا الدفاع", "الحكم بيوقف اللعب", "الجمهور بيزهق"], optsEn: ["The ball gets punctured", "Player fatigue and space behind the defence", "The referee stops play", "The crowd gets bored"],
    answer: 1, whyAr: "الضغط بيستهلك طاقة كبيرة، ولو الخصم عدّاه بيلاقي مساحات فاضية.", whyEn: "Pressing burns huge energy, and if beaten it leaves open space behind." },
  { qAr: "لاعب مصاب خفيف والمباراة الجاية مهمة. أحسن قرار؟", qEn: "A player has a slight injury before a big match. Best call?",
    optsAr: ["يلعب ٩٠ دقيقة غصب", "يستشفى ويجهز للمباريات اللي بعدها", "يعتزل", "يتدرب ضعف الحمل"], optsEn: ["Force him to play 90 minutes", "Recover him for the matches after", "Retire him", "Double his training load"],
    answer: 1, whyAr: "المخاطرة بلاعب مصاب ممكن تحوّل إصابة خفيفة لغياب شهور.", whyEn: "Risking an injured player can turn a slight injury into months out." },
  { qAr: "فريقك كسب مباراتين وتعادل ٣. نقاطه كام؟", qEn: "Your team won 2 and drew 3. How many points?",
    optsAr: ["٥", "٧", "٩", "١١"], optsEn: ["5", "7", "9", "11"],
    answer: 2, whyAr: "فوزين ×٣ = ٦ + ٣ تعادلات ×١ = ٩ نقاط.", whyEn: "2 wins ×3 = 6, plus 3 draws ×1 = 9 points." },
  { qAr: "عندك ميزانية محدودة. أنهي صفقة أذكى غالبًا؟", qEn: "With a limited budget, which signing is usually smarter?",
    optsAr: ["أغلى نجم وخلاص", "لاعب يناسب طريقة لعبك وسعره معقول", "٣ حراس مرمى", "ولا لاعب أبدًا"], optsEn: ["The most expensive star, period", "A player who fits your style at a fair price", "Three goalkeepers", "Never sign anyone"],
    answer: 1, whyAr: "الملاءمة التكتيكية والسعر أهم من الاسم اللامع.", whyEn: "Tactical fit and price matter more than a shiny name." },
  { qAr: "خصمك هجومه ناري ودفاعك أضعف. أنهي تشكيلة أنسب؟", qEn: "Your opponent attacks fiercely and your defence is weaker. Best formation?",
    optsAr: ["٤-٣-٣ هجومية", "٥-٣-٢ دفاعية", "من غير حارس", "٢-٢-٦"], optsEn: ["Attacking 4-3-3", "Defensive 5-3-2", "No goalkeeper", "2-2-6"],
    answer: 1, whyAr: "خمسة في الدفاع بيقفلوا المساحات قدام هجوم قوي.", whyEn: "Five at the back closes space against a strong attack." },
  { qAr: "إيه اللي بيرفع معنويات الفريق أكتر؟", qEn: "What lifts team morale most?",
    optsAr: ["الصراخ المستمر", "الفوز والثقة والدعم", "إلغاء التدريب", "تغيير التشكيلة كل دقيقة"], optsEn: ["Constant shouting", "Wins, confidence and support", "Cancelling training", "Changing formation every minute"],
    answer: 1, whyAr: "الثقة بتتبني بالنتائج والدعم، مش بالصراخ.", whyEn: "Confidence is built by results and support, not shouting." },
];

export function FootballManagerScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-football-v1");
  const [season, setSeason] = useState<Season>(() => loadSeason());
  const [formation, setFormation] = useState<Formation>("442");
  const [attack, setAttack] = useState(55);
  const [press, setPress] = useState(50);
  const [tempo, setTempo] = useState(50);
  const [training, setTraining] = useState<Training>("tactics");
  const [live, setLive] = useState<{ minute: number; gf: number; ga: number; log: string[] } | null>(null);
  const timerRef = useRef<number | null>(null);

  const saveSeason = (s: Season) => {
    setSeason(s);
    try { localStorage.setItem(SEASON_KEY, JSON.stringify(s)); } catch { /* private mode */ }
  };
  useEffect(() => () => { if (timerRef.current) window.clearInterval(timerRef.current); }, []);

  const squadBoost = season.signed.reduce((sum, id) => {
    const p = MARKET.find((m) => m.id === id);
    return sum + (p ? (p.rating - 76) / 4 : 0);
  }, 0);
  const myStrength = 78 + squadBoost + (season.fitness - 70) / 6 + (season.morale - 70) / 8;
  const opponent = RIVALS[(season.round - 1) % RIVALS.length] ?? RIVALS[0]!;
  const sorted = useMemo(() => [...season.table].sort((a, b) =>
    b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf), [season.table]);
  const myRank = sorted.findIndex((r) => r.en === "Your Team") + 1;

  const sign = (p: MarketPlayer) => {
    if (season.signed.includes(p.id) || season.budget < p.price) return;
    saveSeason({ ...season, budget: season.budget - p.price, signed: [...season.signed, p.id] });
    mark("signed");
  };

  const playMatch = () => {
    if (live) return;
    const f = FORMATIONS[formation];
    const tr = TRAINING[training];
    const fitness = Math.max(35, Math.min(100, season.fitness + tr.fit - press / 12));
    const morale = Math.max(20, Math.min(100, season.morale + tr.morale));
    const injured = Math.random() * 100 < tr.risk + Math.max(0, press - 70) / 3;
    const attPower = myStrength + f.att + (attack - 50) / 4 + (tempo - 50) / 8 + (press - 50) / 10 - (injured ? 4 : 0);
    const defPower = myStrength + f.def - (attack - 50) / 6 + (fitness - 70) / 8;
    const myGoals = poisson(Math.max(0.25, 1.35 + (attPower - opponent.strength) / 9));
    const oppGoals = poisson(Math.max(0.2, 1.25 + (opponent.strength - defPower) / 9));
    const myMinutes = Array.from({ length: myGoals }, () => 3 + Math.floor(Math.random() * 87)).sort((a, b) => a - b);
    const oppMinutes = Array.from({ length: oppGoals }, () => 3 + Math.floor(Math.random() * 87)).sort((a, b) => a - b);
    setLive({ minute: 0, gf: 0, ga: 0, log: [L(lang,
      `انطلقت المباراة ضد ${opponent.ar} بتشكيلة ${FORMATIONS[formation].ar}!`,
      `Kick-off against ${opponent.en} in a ${FORMATIONS[formation].en}!`)] });
    let minute = 0;
    timerRef.current = window.setInterval(() => {
      minute += 3;
      const gf = myMinutes.filter((m) => m <= minute).length;
      const ga = oppMinutes.filter((m) => m <= minute).length;
      const events: string[] = [];
      for (const m of myMinutes) if (m > minute - 3 && m <= minute)
        events.push(L(lang, `⚽ د${fmtNum(lang, m)}: جووول لفريقك!`, `⚽ ${m}': GOAL for your team!`));
      for (const m of oppMinutes) if (m > minute - 3 && m <= minute)
        events.push(L(lang, `د${fmtNum(lang, m)}: هدف للخصم…`, `${m}': goal for the opponent…`));
      if (minute >= 90) {
        if (timerRef.current) window.clearInterval(timerRef.current);
        timerRef.current = null;
        // Resolve the rest of the round and update the table.
        const table = season.table.map((r) => ({ ...r }));
        const me = table[0]!;
        const oppRow = table.find((r) => r.en === opponent.en)!;
        const apply = (a: TeamRow, b: TeamRow, ga2: number, gb: number) => {
          a.played++; b.played++; a.gf += ga2; a.ga += gb; b.gf += gb; b.ga += ga2;
          if (ga2 > gb) a.pts += 3; else if (gb > ga2) b.pts += 3; else { a.pts++; b.pts++; }
        };
        apply(me, oppRow, myGoals, oppGoals);
        const others = table.slice(1).filter((r) => r.en !== opponent.en);
        for (let i = 0; i + 1 < others.length; i += 2) {
          const a = others[i]!; const b = others[i + 1]!;
          apply(a, b, poisson(1.3 + (a.strength - b.strength) / 10),
            poisson(1.3 + (b.strength - a.strength) / 10));
        }
        const won = myGoals > oppGoals;
        const nextMorale = Math.max(15, Math.min(100, morale + (won ? 8 : myGoals === oppGoals ? 1 : -7)));
        const nextFitness = Math.max(30, fitness - 6 - press / 15);
        saveSeason({
          ...season, table, round: season.round + 1,
          fitness: Math.round(nextFitness), morale: Math.round(nextMorale),
          budget: season.budget + (won ? 4 : myGoals === oppGoals ? 2 : 1),
          lastResult: L(lang,
            `الجولة ${fmtNum(lang, season.round)}: فريقك ${fmtNum(lang, myGoals)}–${fmtNum(lang, oppGoals)} ${opponent.ar}${injured ? " · إصابة في الفريق أثّرت على الأداء" : ""}`,
            `Round ${season.round}: Your Team ${myGoals}–${oppGoals} ${opponent.en}${injured ? " · an injury hurt the performance" : ""}`),
        });
        if (won) mark("won");
        if (myGoals >= 3) mark("scored3");
        const rankAfter = [...table].sort((a, b) => b.pts - a.pts)
          .findIndex((r) => r.en === "Your Team") + 1;
        if (season.round >= 3 && rankAfter <= 3) mark("top3");
        setLive((cur) => cur ? { minute: 90, gf: myGoals, ga: oppGoals,
          log: [...cur.log, ...events, L(lang, "صافرة النهاية!", "Full time!")] } : cur);
        window.setTimeout(() => setLive(null), 2600);
      } else {
        setLive((cur) => cur ? { minute, gf, ga, log: [...cur.log, ...events] } : cur);
      }
    }, 260);
  };

  const challenges = [
    flagChallenge("won", "اكسب مباراة في الدوري", "Win a league match"),
    flagChallenge("scored3", "سجّل ٣ أهداف أو أكثر في مباراة واحدة", "Score 3 or more goals in one match"),
    flagChallenge("signed", "وقّع مع لاعب من سوق الانتقالات", "Sign a player from the transfer market"),
    flagChallenge("top3", "اوصل للمركز الثالث أو أعلى بعد ٣ جولات على الأقل", "Reach 3rd place or higher after at least 3 rounds"),
    learnChallenge, quizChallenge,
  ];

  return (
    <WowScreenShell {...props}
      titleAr="محاكاة إدارة فريق كرة قدم" titleEn="Football Team Manager"
      icon={<Volleyball className="h-5 w-5" />}
      introAr="إنت المدير الفني: اختار التشكيلة على الملعب، اضبط التكتيك والضغط والإيقاع، درّب فريقك من غير ما تكسّره بالإصابات، واصرف ميزانية الانتقالات بحكمة — وبعدين العب المباراة دقيقة بدقيقة قدام خصم حقيقي في جدول دوري بيتحرك مع كل جولة. خلّص التحديات الستة واكسب شارة «مدير الفريق الأسطوري»."
      introEn="You are the manager: pick the formation on the pitch, set tactics, pressing and tempo, train your squad without breaking it with injuries, spend the transfer budget wisely — then play the match minute by minute against a real league opponent while the table moves every round. Finish all six challenges and earn the “Legendary Manager” badge."
      badgeAr="مدير الفريق الأسطوري" badgeEn="Legendary Manager"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="football"
      quizIntroAr="٨ أسئلة عن التشكيلات والضغط والانتقالات ونقاط الدوري — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on formations, pressing, transfers and league points — every correct answer earns 2 real account points."
      footnoteAr="كل الفرق واللاعبين والفلوس هنا افتراضية تعليمية، وقوة الفرق أرقام تقريبية للمحاكاة مش تقييمات رسمية لأي نادٍ حقيقي."
      footnoteEn="All teams, players and money here are virtual and educational; team strengths are simulation numbers, not official ratings of any real club.">
      <StationShell icon={<Users className="h-5 w-5" />}
        title={L(lang, "التشكيلة والتكتيك", "Formation & Tactics")}>
        <div className="mt-3">
          <ChipRow lang={lang} value={formation} set={setFormation}
            ariaLabel={L(lang, "التشكيلة", "Formation")}
            options={(Object.keys(FORMATIONS) as Formation[]).map((id) => ({
              id, ar: FORMATIONS[id].ar, en: FORMATIONS[id].en }))} />
        </div>
        <svg viewBox="0 0 100 100" className="mt-3 block w-full rounded-2xl" role="img"
          aria-label={L(lang, `ملعب بتشكيلة ${FORMATIONS[formation].ar}`, `Pitch in a ${FORMATIONS[formation].en}`)}>
          <rect x="0" y="0" width="100" height="100" fill="#1e7d46" />
          <rect x="3" y="3" width="94" height="94" fill="none" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="0.7" />
          <line x1="3" y1="50" x2="97" y2="50" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="0.7" />
          <circle cx="50" cy="50" r="10" fill="none" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="0.7" />
          <rect x="28" y="3" width="44" height="13" fill="none" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="0.7" />
          <rect x="28" y="84" width="44" height="13" fill="none" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="0.7" />
          {FORMATIONS[formation].pts.map(([x, y], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r="3.4" fill={i === 0 ? "#f5c542" : "#ffffff"} stroke="#0e6b5c" strokeWidth="0.8" />
              <text x={x} y={y + 1.4} textAnchor="middle" fontSize="3.6" fontWeight="800" fill="#17352d">{i + 1}</text>
            </g>
          ))}
        </svg>
        <div className="mt-4 grid gap-4">
          <SliderRow label={L(lang, "النزعة الهجومية", "Attacking intent")}
            value={`${fmtNum(lang, attack)}`} min={10} max={95} step={5}
            val={attack} set={setAttack} ariaLabel={L(lang, "النزعة الهجومية", "Attacking intent")} />
          <SliderRow label={L(lang, "الضغط على حامل الكرة", "Pressing intensity")}
            value={`${fmtNum(lang, press)}`} min={10} max={95} step={5}
            val={press} set={setPress} ariaLabel={L(lang, "الضغط", "Pressing")} />
          <SliderRow label={L(lang, "إيقاع اللعب", "Tempo")}
            value={`${fmtNum(lang, tempo)}`} min={10} max={95} step={5}
            val={tempo} set={setTempo} ariaLabel={L(lang, "إيقاع اللعب", "Tempo")} />
        </div>
        <p className="mt-3 text-xs leading-relaxed text-dim">
          {L(lang,
            "هجوم وضغط وإيقاع عالي = فرص أكتر، بس لياقة بتخلص وإصابات ومساحات ورا. وازن حسب قوة الخصم ولياقة فريقك.",
            "High attack, pressing and tempo = more chances, but drained fitness, injuries and space behind. Balance by opponent strength and your squad's fitness.")}
        </p>
      </StationShell>

      <StationShell icon={<Dumbbell className="h-5 w-5" />}
        title={L(lang, "تدريب الأسبوع وحالة الفريق", "Weekly Training & Squad State")}>
        <div className="mt-3 grid gap-2.5">
          <Meter label={L(lang, "اللياقة", "Fitness")} pct={season.fitness}
            color="var(--good)" right={`${fmtNum(lang, season.fitness)}/١٠٠`.replace("١٠٠", fmtNum(lang, 100))} />
          <Meter label={L(lang, "المعنويات", "Morale")} pct={season.morale}
            color="var(--gold)" right={`${fmtNum(lang, season.morale)}/${fmtNum(lang, 100)}`} />
        </div>
        <div className="mt-3">
          <ChipRow lang={lang} value={training} set={setTraining}
            ariaLabel={L(lang, "نوع التدريب", "Training type")}
            options={(Object.keys(TRAINING) as Training[]).map((id) => ({
              id, ar: TRAINING[id].ar, en: TRAINING[id].en }))} />
        </div>
        <p className="mt-2.5 text-xs leading-relaxed text-dim">
          {L(lang,
            `تدريب «${TRAINING[training].ar}»: لياقة ${TRAINING[training].fit >= 0 ? "+" : ""}${fmtNum(lang, TRAINING[training].fit)}، معنويات ${TRAINING[training].morale >= 0 ? "+" : ""}${fmtNum(lang, TRAINING[training].morale)}، وخطر إصابة ${fmtNum(lang, Math.max(0, TRAINING[training].risk))}٪ تقريبًا.`,
            `“${TRAINING[training].en}” training: fitness ${TRAINING[training].fit >= 0 ? "+" : ""}${TRAINING[training].fit}, morale ${TRAINING[training].morale >= 0 ? "+" : ""}${TRAINING[training].morale}, injury risk about ${Math.max(0, TRAINING[training].risk)}%.`)}
        </p>
      </StationShell>

      <StationShell icon={<ArrowLeftRight className="h-5 w-5" />}
        title={L(lang, "سوق الانتقالات", "Transfer Market")}>
        <p className="mt-2 text-sm font-bold text-ink">
          {L(lang, `ميزانيتك: ${fmtNum(lang, season.budget)} مليون جنيه افتراضي`,
            `Your budget: ${season.budget}M virtual EGP`)}
        </p>
        <div className="mt-3 grid gap-2">
          {MARKET.map((p) => {
            const signed = season.signed.includes(p.id);
            const afford = season.budget >= p.price;
            return (
              <div key={p.id} className="flex items-center gap-2.5 rounded-2xl border border-line bg-bg px-3.5 py-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accentsoft font-display text-sm font-black text-accent">
                  {fmtNum(lang, p.rating)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-sm font-bold text-ink">{L(lang, p.ar, p.en)}</span>
                  <span className="block text-xs text-dim">
                    {L(lang, p.posAr, p.posEn)} · {fmtNum(lang, p.price)} {L(lang, "مليون", "M")}
                  </span>
                </span>
                <button type="button" disabled={signed || !afford} onClick={() => sign(p)}
                  className="min-h-10 shrink-0 rounded-full bg-accent px-4 text-xs font-bold text-white disabled:opacity-40">
                  {signed ? L(lang, "في فريقك ✓", "Signed ✓")
                    : afford ? L(lang, "وقّع معاه", "Sign him")
                    : L(lang, "غالي عليك", "Too pricey")}
                </button>
              </div>
            );
          })}
        </div>
      </StationShell>

      <StationShell icon={<CalendarDays className="h-5 w-5" />}
        title={L(lang, `المباراة الجاية — الجولة ${fmtNum(lang, season.round)}`, `Next Match — Round ${season.round}`)}>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <StatCard label={L(lang, "قوة فريقك", "Your strength")} value={fmtNum(lang, myStrength)} />
          <StatCard label={L(lang, "الخصم", "Opponent")} value={L(lang, opponent.ar, opponent.en)} />
          <StatCard label={L(lang, "قوة الخصم", "Their strength")} value={fmtNum(lang, opponent.strength)} />
        </div>
        {season.lastResult && !live && (
          <p className="mt-3 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold text-accent" role="status">
            {season.lastResult}
          </p>
        )}
        {live && (
          <div className="pop-in mt-3 rounded-2xl border border-line bg-bg p-3.5" role="status">
            <p className="text-center font-display text-2xl font-black text-ink" dir="ltr">
              {fmtNum(lang, live.gf)} – {fmtNum(lang, live.ga)}
            </p>
            <p className="text-center text-xs font-bold text-dim">
              {L(lang, `الدقيقة ${fmtNum(lang, live.minute)}`, `Minute ${live.minute}`)} · {L(lang, opponent.ar, opponent.en)}
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full" style={{ background: "var(--surface-2)" }}>
              <div className="h-full transition-all duration-300"
                style={{ width: `${(live.minute / 90) * 100}%`, background: "var(--accent)" }} />
            </div>
            <ul className="mt-2.5 grid gap-1 text-sm font-bold text-ink">
              {live.log.slice(-5).map((line, i) => <li key={i}>{line}</li>)}
            </ul>
          </div>
        )}
        <button type="button" onClick={playMatch} disabled={live !== null}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-50">
          <Play className="h-5 w-5" />
          {live ? L(lang, "المباراة شغالة…", "Match in play…")
            : L(lang, "العب المباراة", "Play the match")}
        </button>
        <button type="button" disabled={live !== null}
          onClick={() => saveSeason(freshSeason())}
          className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-bold text-ink disabled:opacity-50">
          <RotateCcw className="h-4 w-4" /> {L(lang, "موسم جديد من الصفر", "New season from scratch")}
        </button>
      </StationShell>

      <StationShell icon={<Trophy className="h-5 w-5" />}
        title={L(lang, "جدول الدوري", "League Table")}>
        <p className="mt-1.5 text-xs font-bold text-dim">
          {L(lang, `مركزك الحالي: ${fmtNum(lang, myRank)} من ${fmtNum(lang, 8)}`,
            `Your current position: ${myRank} of 8`)}
        </p>
        <div className="mt-2.5 overflow-hidden rounded-2xl border border-line">
          {sorted.map((r, i) => {
            const mine = r.en === "Your Team";
            return (
              <div key={r.en}
                className="flex items-center gap-2 px-3 py-2 text-sm"
                style={{
                  background: mine ? "var(--accent-soft)" : i % 2 ? "var(--bg)" : "var(--surface)",
                  fontWeight: mine ? 800 : 600,
                }}>
                <span className="w-6 shrink-0 text-center font-display font-black"
                  style={{ color: i === 0 ? "var(--gold)" : "var(--dim)" }}>{fmtNum(lang, i + 1)}</span>
                <span className="min-w-0 flex-1 truncate text-ink">{L(lang, r.ar, r.en)}</span>
                <span className="shrink-0 text-xs text-dim" dir="ltr">
                  {fmtNum(lang, r.played)} · {fmtNum(lang, r.gf)}:{fmtNum(lang, r.ga)}
                </span>
                <span className="w-10 shrink-0 text-end font-display font-black text-ink">
                  {fmtNum(lang, r.pts)} {L(lang, "ن", "pts")}
                </span>
              </div>
            );
          })}
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-dim">
          <Shield className="h-3.5 w-3.5 text-accent" />
          {L(lang, "الفوز بيجيب ٤ ملايين مكافأة للميزانية، والتعادل مليونين، والخسارة مليون.",
            "A win adds 4M to your budget, a draw 2M, a loss 1M.")}
          <Zap className="h-3.5 w-3.5 text-accent" />
        </p>
      </StationShell>
    </WowScreenShell>
  );
}
