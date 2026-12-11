// محاكاة غرفة طوارئ وإسعافات أولية — emergency room & first aid.
// (Wow queue #4 of 14, 2026-12-11.) A shift in the ER: patients
// arrive with real vital signs (pulse, SpO2, blood pressure,
// temperature, consciousness); you triage each one red/yellow/green,
// then perform the correct first-aid steps IN ORDER while the
// monitor beeps and stability falls with every mistake. Eight
// cases: choking, bleeding, burn, asthma, fainting, fracture,
// heatstroke, allergy. Six learn cards, six challenges, 8-question
// final quiz (kind "emergency"), badge «بطل الطوارئ». Educational
// simulation only — real emergencies need professionals immediately.
import { useEffect, useRef, useState } from "react";
import {
  Activity, Ambulance, Bandage, HeartPulse, Play, RotateCcw, Siren,
} from "lucide-react";
import {
  L, Meter, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

type Priority = "red" | "yellow" | "green";
interface CaseDef {
  id: string; ar: string; en: string; storyAr: string; storyEn: string;
  pulse: number; spo2: number; bp: string; temp: string;
  consciousAr: string; consciousEn: string;
  priority: Priority;
  steps: { ar: string; en: string }[]; // correct order
  wrong: { ar: string; en: string };
  whyAr: string; whyEn: string;
}
const CASES: CaseDef[] = [
  { id: "choke", ar: "اختناق بقطعة أكل", en: "Choking on food",
    storyAr: "طفل ٨ سنين بيكح بصعوبة ومش قادر يتكلم ووشه بيحمر وهو بياكل مكسرات.",
    storyEn: "An 8-year-old is coughing weakly, cannot speak, face turning red while eating nuts.",
    pulse: 128, spo2: 89, bp: "100/65", temp: "36.8",
    consciousAr: "واعي ومرعوب", consciousEn: "Awake, terrified", priority: "red",
    steps: [
      { ar: "شجّعه يكح بقوة لو لسه بيكح", en: "Encourage strong coughing while he still can" },
      { ar: "٥ ضربات بين لوحي الكتف وهو مايل لقدام", en: "5 back blows leaning him forward" },
      { ar: "٥ ضغطات على البطن (مناورة هايمليش) وكرّر", en: "5 abdominal thrusts (Heimlich) and repeat" },
    ],
    wrong: { ar: "اديله مية يشربها بسرعة", en: "Give him water to drink quickly" },
    whyAr: "اللي مش قادر يتكلم ولا يكح بقوة مجرى الهوا عنده مسدود جزئيًا على الأقل — دي حالة حمراء فورية، والمية ممكن تزود الانسداد.",
    whyEn: "Someone who cannot speak or cough strongly has a blocked airway — an immediate red case, and water can worsen the blockage." },
  { id: "bleed", ar: "نزيف من جرح عميق", en: "Bleeding from a deep cut",
    storyAr: "شاب اتعور في دراعه بسكينة مطبخ، والدم بيندفع مع كل نبضة وملّى فوطة في دقايق.",
    storyEn: "A young man cut his arm with a kitchen knife; blood pulses out and soaked a towel in minutes.",
    pulse: 118, spo2: 97, bp: "95/60", temp: "36.5",
    consciousAr: "واعي ودايخ", consciousEn: "Awake, dizzy", priority: "red",
    steps: [
      { ar: "اضغط بقوة مباشرة على الجرح بقماش نضيف", en: "Press firmly directly on the wound with clean cloth" },
      { ar: "ارفع الدراع فوق مستوى القلب وانت ضاغط", en: "Raise the arm above heart level while pressing" },
      { ar: "اتصل بالإسعاف ومتشيلش القماش لو اتبل — زوّد فوقه", en: "Call an ambulance; if cloth soaks, add more on top" },
    ],
    wrong: { ar: "اغسل الجرح بمية كتير الأول", en: "Wash the wound with lots of water first" },
    whyAr: "النزيف النابض نزيف شرياني خطير: الضغط المباشر هو اللي بيوقف الدم، والغسيل بيأخره وبيفك الجلطات اللي بتتكون.",
    whyEn: "Pulsing bleeding is dangerous arterial bleeding: direct pressure stops it, while washing delays pressure and breaks forming clots." },
  { id: "burn", ar: "حرق بمية مغلية", en: "Scald from boiling water",
    storyAr: "بنت ١٢ سنة دلقت مية مغلية على دراعها، الجلد أحمر وفيه فقاعات والألم شديد.",
    storyEn: "A 12-year-old spilled boiling water on her arm; skin is red with blisters and severe pain.",
    pulse: 104, spo2: 99, bp: "110/70", temp: "37.0",
    consciousAr: "واعية وبتبكي", consciousEn: "Awake, crying", priority: "yellow",
    steps: [
      { ar: "برّد الحرق بمية جارية فاترة ٢٠ دقيقة", en: "Cool the burn under lukewarm running water for 20 minutes" },
      { ar: "شيل الخواتم والساعة قبل ما الدراع يورم", en: "Remove rings and watch before the arm swells" },
      { ar: "غطّي الحرق بضمادة نضيفة غير لاصقة وروح الطوارئ", en: "Cover with a clean non-stick dressing and go to ER" },
    ],
    wrong: { ar: "حط معجون أسنان أو زبدة على الحرق", en: "Put toothpaste or butter on the burn" },
    whyAr: "التبريد بالماء الفاتر بيوقف تلف الجلد وبيخفف الألم؛ المعجون والزبدة بيلوثوا الحرق وبيحبسوا الحرارة.",
    whyEn: "Lukewarm water stops skin damage and eases pain; toothpaste and butter contaminate the burn and trap heat." },
  { id: "asthma", ar: "نوبة ربو", en: "Asthma attack",
    storyAr: "ولد عنده ربو بيتنفس بصعوبة وصفير، ومش قادر يكمّل جملة، وشفايفه مزرقة شوية.",
    storyEn: "A boy with asthma is wheezing, cannot finish a sentence, and his lips look slightly blue.",
    pulse: 122, spo2: 90, bp: "105/68", temp: "36.9",
    consciousAr: "واعي وقلقان", consciousEn: "Awake, anxious", priority: "red",
    steps: [
      { ar: "قعّده مايل لقدام وفك أي هدوم ضيقة", en: "Sit him leaning forward, loosen tight clothes" },
      { ar: "اديله بخاخة الإسعاف (الموسّعة) فورًا", en: "Give his reliever inhaler immediately" },
      { ar: "اتصل بالإسعاف لو مفيش تحسن سريع", en: "Call an ambulance if no quick improvement" },
    ],
    wrong: { ar: "نيّمه على ضهره وغطيه ببطانية تقيلة", en: "Lay him flat and cover with a heavy blanket" },
    whyAr: "أكسجين ٩٠٪ وشفايف مزرقة يعني نقص أكسجين خطير: الجلوس مايل لقدام بيساعد التنفس، والبخاخة الموسّعة هي العلاج الفوري.",
    whyEn: "SpO2 of 90% and blue lips mean dangerous oxygen shortage: leaning forward helps breathing, and the reliever inhaler is the immediate treatment." },
  { id: "faint", ar: "إغماء في الطابور", en: "Fainting in the queue",
    storyAr: "طالبة وقعت فجأة في طابور الصبح، شاحبة وعرقانة، وبدأت تفوق بعد ثواني.",
    storyEn: "A student suddenly fell in the morning queue, pale and sweaty, and started waking after seconds.",
    pulse: 58, spo2: 98, bp: "90/55", temp: "36.4",
    consciousAr: "بتفوق تدريجيًا", consciousEn: "Waking gradually", priority: "yellow",
    steps: [
      { ar: "نيّمها على ضهرها وارفع رجليها على كرسي", en: "Lay her on her back and raise her legs on a chair" },
      { ar: "فك الياقة ووفّر هوا نضيف ومتزحمش حواليها", en: "Loosen her collar, give fresh air, avoid crowding" },
      { ar: "لما تفوق قعّدها بالتدريج واديها مية لو قادرة تبلع", en: "When awake, sit her up gradually and offer water if she can swallow" },
    ],
    wrong: { ar: "رش مية ساقعة على وشها وشدّها تقف فورًا", en: "Splash cold water and pull her to stand immediately" },
    whyAr: "الإغماء غالبًا نقص مؤقت في وصول الدم للمخ: رفع الرجلين بيرجع الدم، والوقوف المفاجئ ممكن يوقعها تاني.",
    whyEn: "Fainting is usually a temporary drop in blood to the brain: raising the legs returns blood, and sudden standing can drop her again." },
  { id: "fracture", ar: "كسر في الدراع", en: "Broken arm",
    storyAr: "لاعب وقع على دراعه في الماتش، الدراع وارم ومش قادر يحرّكه والألم متوسط لشديد.",
    storyEn: "A player fell on his arm in a match; the arm is swollen, he cannot move it, pain moderate to severe.",
    pulse: 92, spo2: 99, bp: "118/75", temp: "36.7",
    consciousAr: "واعي تمامًا", consciousEn: "Fully awake", priority: "yellow",
    steps: [
      { ar: "ثبّت الدراع في وضعه من غير ما تعدّله", en: "Immobilise the arm as it is, without straightening it" },
      { ar: "اعمل جبيرة مؤقتة وحمّالة قماش حوالين الرقبة", en: "Make a temporary splint and a cloth sling around the neck" },
      { ar: "كمادات ساقعة حوالين الورم وروح المستشفى للأشعة", en: "Cold pack around swelling and go for an X-ray" },
    ],
    wrong: { ar: "شد الدراع عشان ترجّع العظمة مكانها", en: "Pull the arm to put the bone back" },
    whyAr: "تعديل الكسر بإيدك ممكن يقطع أوعية وأعصاب؛ التثبيت في الوضع الحالي بيمنع الضرر لحد الأشعة والطبيب.",
    whyEn: "Straightening a fracture yourself can tear vessels and nerves; immobilising as-is prevents damage until X-ray and a doctor." },
  { id: "heat", ar: "ضربة شمس", en: "Heatstroke",
    storyAr: "عامل في الشمس بقى سخن جدًا وجلده ناشف ومش بيعرق، وكلامه ملخبط وبيترنح.",
    storyEn: "A worker in the sun is very hot with dry skin, not sweating, speech confused and staggering.",
    pulse: 134, spo2: 96, bp: "100/62", temp: "40.1",
    consciousAr: "ملخبط ومش مركز", consciousEn: "Confused, unfocused", priority: "red",
    steps: [
      { ar: "انقله للضل واتصل بالإسعاف فورًا", en: "Move him to shade and call an ambulance immediately" },
      { ar: "برّد جسمه بمية وكمادات على الرقبة والإبط والفخذ", en: "Cool his body with water and packs on neck, armpits, groin" },
      { ar: "هوّيه بمروحة ومتديلوش مية لو ملخبط", en: "Fan him; do not give water while confused" },
    ],
    wrong: { ar: "غطيه ببطانية عشان يعرق أكتر", en: "Cover him with a blanket to sweat more" },
    whyAr: "حرارة ٤٠ وجلد ناشف ولخبطة = ضربة شمس تهدد المخ: التبريد السريع هو العلاج، والبطانية قاتلة هنا.",
    whyEn: "40°C, dry skin and confusion mean heatstroke threatening the brain: rapid cooling is the treatment; a blanket is deadly here." },
  { id: "allergy", ar: "حساسية شديدة", en: "Severe allergy",
    storyAr: "بنت أكلت سوداني ووشها ورم وبتتنفس بصعوبة وصوتها مبحوح، ومعاها قلم أدرينالين.",
    storyEn: "A girl ate peanuts; her face swelled, breathing is hard, voice hoarse, and she carries an adrenaline pen.",
    pulse: 126, spo2: 92, bp: "88/54", temp: "36.6",
    consciousAr: "واعية ومرعوبة", consciousEn: "Awake, terrified", priority: "red",
    steps: [
      { ar: "احقن قلم الأدرينالين في الفخذ الخارجي فورًا", en: "Inject the adrenaline pen into the outer thigh immediately" },
      { ar: "اتصل بالإسعاف وقول «حساسية مفرطة»", en: "Call an ambulance and say “anaphylaxis”" },
      { ar: "نيّمها وارفع رجليها وراقب تنفسها لحد الإسعاف", en: "Lay her down, raise legs, watch breathing until help arrives" },
    ],
    wrong: { ar: "استنى تشوف هتتحسن لوحدها ولا لأ", en: "Wait to see if she improves on her own" },
    whyAr: "تورم الوجه وصعوبة التنفس بعد أكل = حساسية مفرطة: الأدرينالين فورًا هو اللي بينقذ الحياة، والانتظار خطر.",
    whyEn: "Face swelling and hard breathing after food mean anaphylaxis: immediate adrenaline saves life; waiting is dangerous." },
];
const PRIORITIES: { id: Priority; ar: string; en: string; descAr: string; descEn: string; color: string }[] = [
  { id: "red", ar: "أحمر — فوري", en: "Red — immediate", descAr: "خطر على الحياة دلوقتي", descEn: "Life threat right now", color: "#c93a3a" },
  { id: "yellow", ar: "أصفر — عاجل", en: "Yellow — urgent", descAr: "مهم بس يقدر يستنى شوية", descEn: "Serious but can wait a little", color: "#b97e10" },
  { id: "green", ar: "أخضر — بسيط", en: "Green — minor", descAr: "إصابة خفيفة", descEn: "Minor injury", color: "#178a50" },
];

const LEARN: LearnCard[] = [
  { ar: "الفرز (Triage)", en: "Triage",
    bAr: "لما الحالات كتير، الفرز بيقرر مين يتعالج الأول حسب خطورة حالته مش حسب وصوله: أحمر خطر حياة فوري، أصفر عاجل يقدر يستنى، أخضر بسيط. كده أكبر عدد بينجو.",
    bEn: "When cases are many, triage decides who is treated first by severity, not arrival: red is an immediate life threat, yellow urgent but can wait, green minor. That saves the most lives." },
  { ar: "العلامات الحيوية", en: "Vital signs",
    bAr: "النبض الطبيعي للبالغ ٦٠–١٠٠، والأكسجين في الدم ٩٥٪ فأكثر، والحرارة حوالي ٣٦٫٥–٣٧٫٥. أرقام برّه النطاق ده — خصوصًا أكسجين تحت ٩٤ — إنذار مبكر قبل ما الحالة تسوء.",
    bEn: "Normal adult pulse is 60–100, blood oxygen 95% or more, temperature about 36.5–37.5°C. Numbers outside that range — especially oxygen under 94% — are an early warning before things worsen." },
  { ar: "قاعدة الاتصال بالإسعاف", en: "Calling for help",
    bAr: "في أي حالة خطيرة اتصل بالإسعاف بدري وانت بتساعد، وقول مكانك والحالة بوضوح. في مصر رقم الإسعاف ١٢٣. ما تقفلش الخط لحد ما يقولولك.",
    bEn: "In any serious case, call an ambulance early while you help, and state your location and the condition clearly. In Egypt the ambulance number is 123. Do not hang up until they tell you." },
  { ar: "النزيف: الضغط أولًا", en: "Bleeding: pressure first",
    bAr: "أهم خطوة في النزيف هي الضغط المباشر القوي بقماش نضيف ورفع العضو فوق القلب. لو القماش اتبل، حط فوقه ومتشيلوش — شيله بيفك الجلطة اللي بتتكون.",
    bEn: "The key step in bleeding is firm direct pressure with clean cloth and raising the limb above the heart. If the cloth soaks, add on top — removing it breaks the forming clot." },
  { ar: "الحروق: مية فاترة", en: "Burns: lukewarm water",
    bAr: "الحرق يتبرد بمية جارية فاترة ٢٠ دقيقة، وبعدين يتغطى بضمادة نضيفة. ممنوع التلج والمعجون والزبدة والزيوت — كلها بتزود الضرر أو بتلوث الجرح.",
    bEn: "Cool a burn under lukewarm running water for 20 minutes, then cover with a clean dressing. No ice, toothpaste, butter or oils — they worsen damage or contaminate the wound." },
  { ar: "ما تعملش اللي مش متدرب عليه", en: "Do not exceed your training",
    bAr: "المسعف الشاطر يعرف حدوده: ما تعدّلش كسر، ما تدّيش دوا مش موصوف، ما تحرّكش مصاب رقبة. دورك تحافظ على الحياة وتمنع التدهور لحد ما توصل المساعدة المتخصصة.",
    bEn: "A good first-aider knows their limits: do not straighten fractures, give unprescribed medicine, or move a neck injury. Your job is to preserve life and prevent worsening until professionals arrive." },
];
const QUIZ: QuizQ[] = [
  { qAr: "الفرز في الطوارئ بيعالج مين الأول؟", qEn: "In ER triage, who is treated first?",
    optsAr: ["اللي وصل الأول", "الأخطر على حياته", "الأعلى صوتًا", "الأكبر سنًا دايمًا"], optsEn: ["Whoever arrived first", "The most life-threatened", "The loudest", "Always the oldest"],
    answer: 1, whyAr: "الأولوية للخطورة: أحمر قبل أصفر قبل أخضر.", whyEn: "Priority goes by severity: red before yellow before green." },
  { qAr: "أكسجين الدم الطبيعي كام؟", qEn: "What is normal blood oxygen?",
    optsAr: ["٧٠٪", "٨٥٪", "٩٥٪ فأكثر", "٥٠٪"], optsEn: ["70%", "85%", "95% or more", "50%"],
    answer: 2, whyAr: "تحت ٩٤٪ علامة خطر محتاجة تقييم سريع.", whyEn: "Below 94% is a danger sign needing quick assessment." },
  { qAr: "أول خطوة مع نزيف شديد؟", qEn: "First step with severe bleeding?",
    optsAr: ["غسيل الجرح", "ضغط مباشر قوي بقماش نضيف", "رباط خفيف وانتظار", "مية بسكر"], optsEn: ["Wash the wound", "Firm direct pressure with clean cloth", "A light bandage and wait", "Sugar water"],
    answer: 1, whyAr: "الضغط المباشر هو اللي بيوقف النزيف فعليًا.", whyEn: "Direct pressure is what actually stops bleeding." },
  { qAr: "الحرق يتبرد إزاي؟", qEn: "How should a burn be cooled?",
    optsAr: ["تلج مباشر", "مية جارية فاترة ٢٠ دقيقة", "معجون أسنان", "زبدة"], optsEn: ["Direct ice", "Lukewarm running water for 20 minutes", "Toothpaste", "Butter"],
    answer: 1, whyAr: "المية الفاترة بتوقف تلف الجلد وبتخفف الألم بأمان.", whyEn: "Lukewarm water stops skin damage and safely eases pain." },
  { qAr: "رقم الإسعاف في مصر؟", qEn: "Egypt's ambulance number?",
    optsAr: ["١٢٢", "١٢٣", "١٨٠", "٩١١"], optsEn: ["122", "123", "180", "911"],
    answer: 1, whyAr: "الإسعاف في مصر ١٢٣، والشرطة ١٢٢.", whyEn: "Ambulance in Egypt is 123; police is 122." },
  { qAr: "شخص بيختنق ومش قادر يتكلم. تعمل إيه؟", qEn: "A choking person cannot speak. What do you do?",
    optsAr: ["تديله مية", "ضربات ظهر وضغطات بطن", "تستنى", "تنيّمه على ضهره"], optsEn: ["Give water", "Back blows and abdominal thrusts", "Wait", "Lay them flat"],
    answer: 1, whyAr: "مجرى الهوا مسدود: ضربات الظهر وضغطات البطن بيحرروا الجسم الغريب.", whyEn: "The airway is blocked: back blows and thrusts free the object." },
  { qAr: "حساسية مفرطة ومعاك قلم أدرينالين. الخطوة الأولى؟", qEn: "Anaphylaxis and you have an adrenaline pen. First step?",
    optsAr: ["الانتظار", "الحقن في الفخذ الخارجي فورًا", "مضاد حساسية بالفم بس", "مية كتير"], optsEn: ["Wait", "Inject into the outer thigh immediately", "Only an oral antihistamine", "Lots of water"],
    answer: 1, whyAr: "الأدرينالين الفوري هو العلاج المنقذ للحياة في الحساسية المفرطة.", whyEn: "Immediate adrenaline is the life-saving treatment in anaphylaxis." },
  { qAr: "كسر دراع واضح. الصح إيه؟", qEn: "An obvious arm fracture. What is correct?",
    optsAr: ["تعديل العظمة بإيدك", "تثبيت الدراع في وضعه وجبيرة وحمّالة", "تحريكه كتير", "ربطه جامد جدًا بلا تثبيت"], optsEn: ["Straighten the bone yourself", "Immobilise as-is with splint and sling", "Move it a lot", "Tie it very tight without support"],
    answer: 1, whyAr: "التثبيت في الوضع الحالي بيحمي الأوعية والأعصاب لحد الطبيب.", whyEn: "Immobilising as-is protects vessels and nerves until a doctor." },
];

export function EmergencyRoomScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-emergency-v1");
  const [order, setOrder] = useState<number[]>(() =>
    CASES.map((_, i) => i).sort(() => Math.random() - 0.5));
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<"idle" | "triage" | "treat" | "done" | "shiftDone">("idle");
  const [stability, setStability] = useState(100);
  const [stepIdx, setStepIdx] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [triageRight, setTriageRight] = useState(0);
  const [saved, setSaved] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(75);
  const timerRef = useRef<number | null>(null);

  const current = CASES[order[idx] ?? 0] ?? CASES[0]!;
  const options = [...current.steps, current.wrong]
    .map((s, i) => ({ ...s, correctOrder: i < 3 ? i : -1 }))
    .sort((a, b) => (a.ar.length + a.correctOrder * 7) % 5 - (b.ar.length + b.correctOrder * 7) % 5);

  useEffect(() => () => { if (timerRef.current) window.clearInterval(timerRef.current); }, []);

  const startCase = (caseIdx: number) => {
    setIdx(caseIdx);
    setPhase("triage");
    setStability(100);
    setStepIdx(0);
    setMistakes(0);
    setFeedback("");
    setSecondsLeft(75);
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          if (timerRef.current) window.clearInterval(timerRef.current);
          setStability((st) => Math.max(10, st - 25));
          setFeedback(L(lang, "الوقت بيعدّي والحالة بتسوء! قرّر بسرعة.",
            "Time is passing and the patient is worsening! Decide fast."));
          return 30;
        }
        return s - 1;
      });
    }, 1000);
  };
  const startShift = () => {
    setOrder(CASES.map((_, i) => i).sort(() => Math.random() - 0.5));
    setTriageRight(0); setSaved(0);
    startCase(0);
  };

  const choosePriority = (p: Priority) => {
    if (p === current.priority) {
      const next = triageRight + 1;
      setTriageRight(next);
      if (next >= 5) mark("triage5");
      setFeedback(L(lang, "فرز صح! دلوقتي نفّذ خطوات الإسعاف بالترتيب.",
        "Correct triage! Now perform the first-aid steps in order."));
    } else {
      setMistakes((m) => m + 1);
      setStability((s) => Math.max(10, s - 18));
      setFeedback(L(lang,
        `فرز غلط — الحالة دي ${PRIORITIES.find((x) => x.id === current.priority)?.ar}. كمّل الإسعاف بسرعة.`,
        `Wrong triage — this case is ${PRIORITIES.find((x) => x.id === current.priority)?.en}. Continue first aid fast.`));
    }
    setPhase("treat");
  };

  const chooseStep = (correctOrder: number) => {
    if (correctOrder === stepIdx) {
      const next = stepIdx + 1;
      setStepIdx(next);
      setStability((s) => Math.min(100, s + 6));
      if (next >= 3) {
        if (timerRef.current) window.clearInterval(timerRef.current);
        const newSaved = saved + 1;
        setSaved(newSaved);
        if (newSaved >= 4) mark("saved4");
        if (mistakes === 0) mark("perfect");
        setPhase("done");
        setFeedback(current.whyAr && lang === "ar" ? current.whyAr : current.whyEn);
      } else {
        setFeedback(L(lang, "خطوة صح — اللي بعدها؟", "Correct step — what is next?"));
      }
    } else {
      setMistakes((m) => m + 1);
      setStability((s) => Math.max(10, s - 16));
      setFeedback(correctOrder === -1
        ? L(lang, "دي خطوة خطيرة على الحالة! فكّر في الصح الأول.",
            "That step is dangerous for this patient! Think of the right first move.")
        : L(lang, "الخطوة دي صح بس مش دلوقتي — الترتيب مهم.",
            "That step is right but not yet — order matters."));
    }
  };

  const nextCase = () => {
    if (idx + 1 >= CASES.length) {
      setPhase("shiftDone");
      mark("shift");
    } else startCase(idx + 1);
  };

  const challenges = [
    flagChallenge("triage5", "افرز ٥ حالات فرزًا صحيحًا في وردية واحدة", "Triage 5 cases correctly in one shift"),
    flagChallenge("saved4", "أنقذ ٤ مرضى بخطوات إسعاف كاملة", "Save 4 patients with complete first-aid steps"),
    flagChallenge("perfect", "خلّص حالة كاملة من غير ولا غلطة", "Finish a whole case with zero mistakes"),
    flagChallenge("shift", "كمّل وردية الطوارئ كلها (٨ حالات)", "Complete the whole ER shift (8 cases)"),
    learnChallenge, quizChallenge,
  ];

  return (
    <WowScreenShell {...props}
      titleAr="محاكاة غرفة طوارئ وإسعافات أولية" titleEn="Emergency Room & First Aid"
      icon={<Ambulance className="h-5 w-5" />}
      introAr="وردية في غرفة الطوارئ: ٨ حالات بتوصل بعلامات حيوية حقيقية — نبض وأكسجين وضغط وحرارة ووعي. افرز كل حالة أحمر أو أصفر أو أخضر، وبعدين نفّذ خطوات الإسعاف الصح بالترتيب قبل ما الاستقرار يقع. خلّص التحديات الستة واكسب شارة «بطل الطوارئ»."
      introEn="A shift in the ER: 8 cases arrive with real vital signs — pulse, oxygen, blood pressure, temperature, consciousness. Triage each red, yellow or green, then perform the correct first-aid steps in order before stability falls. Finish all six challenges and earn the “ER Hero” badge."
      badgeAr="بطل الطوارئ" badgeEn="ER Hero"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="emergency"
      quizIntroAr="٨ أسئلة عن الفرز والعلامات الحيوية والنزيف والحروق والاختناق — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on triage, vital signs, bleeding, burns and choking — every correct answer earns 2 real account points."
      footnoteAr="دي محاكاة تعليمية بس ومش بديل عن تدريب إسعافات معتمد. في أي طارئ حقيقي اتصل بالإسعاف فورًا (مصر: ١٢٣) واتبع تعليماتهم."
      footnoteEn="This is an educational simulation, not a substitute for certified first-aid training. In any real emergency call an ambulance immediately (Egypt: 123) and follow their instructions.">
      <StationShell icon={<Siren className="h-5 w-5" />}
        title={L(lang, "وردية الطوارئ", "The ER Shift")}>
        {phase === "idle" && (
          <div className="pop-in mt-3 text-center">
            <p className="text-sm leading-relaxed text-dim">
              {L(lang,
                "٨ حالات في انتظارك: اختناق ونزيف وحرق وربو وإغماء وكسر وضربة شمس وحساسية. كل حالة فرز ثم ٣ خطوات إسعاف بالترتيب، والوقت والغلطات بيوقعوا استقرار المريض.",
                "8 cases await: choking, bleeding, burn, asthma, fainting, fracture, heatstroke and allergy. Each case: triage, then 3 first-aid steps in order — time and mistakes drop the patient's stability.")}
            </p>
            <button type="button" onClick={startShift}
              className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
              <Play className="h-5 w-5" /> {L(lang, "ابدأ الوردية", "Start the shift")}
            </button>
          </div>
        )}

        {(phase === "triage" || phase === "treat" || phase === "done") && (
          <div className="pop-in mt-3" key={current.id}>
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-base font-black text-ink">
                {L(lang, `الحالة ${fmtNum(lang, idx + 1)}/${fmtNum(lang, CASES.length)}: ${current.ar}`,
                  `Case ${idx + 1}/${CASES.length}: ${current.en}`)}
              </p>
              <span className="shrink-0 rounded-full bg-badsoft px-2.5 py-1 text-xs font-black text-bad">
                ⏱ {fmtNum(lang, secondsLeft)}
              </span>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-dim">
              {L(lang, current.storyAr, current.storyEn)}
            </p>

            <div className="mt-3 rounded-2xl bg-[#10231d] p-3" dir="ltr">
              <svg viewBox="0 0 300 44" className="block w-full" role="img"
                aria-label={L(lang, "شاشة مراقبة نبض القلب", "Heart monitor")}>
                <polyline fill="none" stroke="#3fce8b" strokeWidth="2.4"
                  points="0,24 30,24 40,24 48,10 56,36 64,24 95,24 105,24 113,10 121,36 129,24 160,24 170,24 178,10 186,36 194,24 225,24 235,24 243,10 251,36 259,24 300,24">
                  <animate attributeName="opacity" values="1;0.55;1" dur="1.1s" repeatCount="indefinite" />
                </polyline>
              </svg>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs font-black text-[#bff0d4]">
                <span>♥ {current.pulse} bpm</span>
                <span style={{ color: current.spo2 < 94 ? "#ff9d8a" : "#bff0d4" }}>
                  SpO2 {current.spo2}%
                </span>
                <span>BP {current.bp}</span>
                <span style={{ color: Number(current.temp) >= 39 ? "#ff9d8a" : "#bff0d4" }}>
                  {current.temp}°C
                </span>
              </div>
            </div>
            <p className="mt-2 text-xs font-bold text-dim">
              {L(lang, `الوعي: ${current.consciousAr}`, `Consciousness: ${current.consciousEn}`)}
            </p>
            <div className="mt-2.5">
              <Meter label={L(lang, "استقرار المريض", "Patient stability")}
                pct={stability}
                color={stability > 65 ? "var(--good)" : stability > 40 ? "var(--gold)" : "var(--bad)"}
                right={`${fmtNum(lang, stability)}${lang === "ar" ? "٪" : "%"}`} />
            </div>

            {feedback && (
              <p className="pop-in mt-3 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
                {feedback}
              </p>
            )}

            {phase === "triage" && (
              <>
                <p className="mt-3.5 flex items-center gap-1.5 font-display text-sm font-bold text-ink">
                  <Activity className="h-4 w-4 text-accent" />
                  {L(lang, "افرز الحالة: أولويتها إيه؟", "Triage: what is this case's priority?")}
                </p>
                <div className="mt-2 grid gap-2">
                  {PRIORITIES.map((p) => (
                    <button key={p.id} type="button" onClick={() => choosePriority(p.id)}
                      className="flex min-h-12 items-center gap-2.5 rounded-2xl border-2 px-4 text-start"
                      style={{ borderColor: p.color, background: "var(--bg)" }}>
                      <span className="h-4 w-4 shrink-0 rounded-full" style={{ background: p.color }} />
                      <span className="font-display font-bold text-ink">{L(lang, p.ar, p.en)}</span>
                      <span className="text-xs font-bold text-dim">{L(lang, p.descAr, p.descEn)}</span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {phase === "treat" && (
              <>
                <p className="mt-3.5 flex items-center gap-1.5 font-display text-sm font-bold text-ink">
                  <Bandage className="h-4 w-4 text-accent" />
                  {L(lang, `خطوة الإسعاف ${fmtNum(lang, stepIdx + 1)} من ${fmtNum(lang, 3)} — اختار الصح دلوقتي`,
                    `First-aid step ${stepIdx + 1} of 3 — pick the right move now`)}
                </p>
                <div className="mt-2 grid gap-2">
                  {options.map((o) => (
                    <button key={o.en} type="button" onClick={() => chooseStep(o.correctOrder)}
                      className="min-h-12 rounded-2xl border-2 border-line bg-bg px-4 py-2 text-start font-display text-sm font-bold text-ink">
                      {L(lang, o.ar, o.en)}
                    </button>
                  ))}
                </div>
              </>
            )}

            {phase === "done" && (
              <button type="button" onClick={nextCase}
                className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
                <HeartPulse className="h-5 w-5" />
                {idx + 1 >= CASES.length
                  ? L(lang, "خلّص الوردية", "Finish the shift")
                  : L(lang, "الحالة اللي بعدها", "Next case")}
              </button>
            )}
          </div>
        )}

        {phase === "shiftDone" && (
          <div className="pop-in mt-3 text-center">
            <HeartPulse className="mx-auto h-10 w-10 text-accent" />
            <p className="mt-2 font-display text-lg font-black text-ink">
              {L(lang, "خلصت الوردية يا بطل!", "Shift complete, hero!")}
            </p>
            <div className="mx-auto mt-3 grid max-w-sm grid-cols-2 gap-2">
              <StatCard label={L(lang, "فرز صحيح", "Correct triage")}
                value={`${fmtNum(lang, triageRight)}/${fmtNum(lang, CASES.length)}`} />
              <StatCard label={L(lang, "مرضى أنقذتهم", "Patients saved")}
                value={`${fmtNum(lang, saved)}/${fmtNum(lang, CASES.length)}`} />
            </div>
            <button type="button" onClick={startShift}
              className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
              <RotateCcw className="h-5 w-5" /> {L(lang, "وردية جديدة", "New shift")}
            </button>
          </div>
        )}
      </StationShell>
    </WowScreenShell>
  );
}
