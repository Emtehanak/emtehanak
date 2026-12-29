// ميزات متقدمة — الموجة الثالثة (2026-12-29، صاحب المنصة: «كله والمزيد»):
// ١ طبيب افتراضي تعليمي ٢ مهندس مدن مستقبلية ٢٠٥٠
// ٣ محقق جرائم علمية ٤ قائد أوركسترا بالكاميرا ٥ مزارع ذكي
// ٦ طيار مقاتل تعليمي ٧ عالم آثار ٨ مخرج مسرحي
// ٩ رائد أعمال ١٠ حارس الطبيعة
// Same contract as waves 1–2: bilingual, six learn cards, six
// challenges, 8-question final quiz paying real points (own kind,
// both editions), no key required, real models throughout.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, Award, Bird, Briefcase, Bug, Building2, Camera, Check, CloudRain,
  Coins, Drama, Droplets, Factory, Fingerprint, Flame, Gauge, HeartPulse,
  Leaf, Loader2, Microscope, Music, Pause, Pickaxe, Pill, Plane, Play,
  Plus, RotateCcw, Search, ShieldCheck, Sparkles, Sprout, Stethoscope,
  Thermometer, Timer, TreePine, Trophy, Volume2, Wheat, Wind, X, Zap,
} from "lucide-react";
import { AnswerText } from "./AnswerText";
import {
  ChipRow, L, Meter, SliderRow, StationShell, StatCard, WowScreenShell,
  fmtNum, useWowStore,
} from "./WowKit";
import {
  BigBtn, askAI, cards, challengesOf, loadJson, makeQuiz, saveJson,
  shellProps, useSpeaker, type LegendaryProps,
} from "./legendaryShared";
import {
  businessMonth, cropYield, futureCity, liftNewtons, speciesNext, stallSpeedMs,
} from "./legendary2Model";

// ============================================================
// ١) طبيب افتراضي تعليمي — Virtual Doctor (educational)
// ============================================================
interface CaseDef {
  id: string; ar: string; en: string; symptomsAr: string; symptomsEn: string;
  tests: { ar: string; en: string; resultAr: string; resultEn: string; useful: boolean }[];
  optionsAr: string[]; optionsEn: string[]; answer: number; explainAr: string; explainEn: string;
}
const CASES: CaseDef[] = [
  { id: "flu", ar: "حالة: أحمد، ١٢ سنة", en: "Case: Ahmed, 12",
    symptomsAr: "حرارة ٣٩°، كحة ناشفة، وجع عضلات، وإرهاق من يومين.",
    symptomsEn: "39°C fever, dry cough, muscle aches and exhaustion for two days.",
    tests: [
      { ar: "قياس الحرارة والنبض", en: "Temperature & pulse", resultAr: "حرارة ٣٩° ونبض سريع — الجسم بيحارب عدوى.", resultEn: "39°C and fast pulse — the body is fighting an infection.", useful: true },
      { ar: "سماع الصدر", en: "Listen to chest", resultAr: "صدر نظيف تقريبًا، كحة من الحلق.", resultEn: "Chest mostly clear; cough from the throat.", useful: true },
      { ar: "أشعة على الرجل", en: "Leg X-ray", resultAr: "لا علاقة لها بالأعراض.", resultEn: "Unrelated to the symptoms.", useful: false },
    ],
    optionsAr: ["إنفلونزا موسمية", "كسر في العظام", "حساسية جلد", "أنيميا"],
    optionsEn: ["Seasonal influenza", "Bone fracture", "Skin allergy", "Anaemia"], answer: 0,
    explainAr: "الإنفلونزا فيروس: راحة وسوائل وخافض حرارة، والمضاد الحيوي لا يفيد ضد الفيروسات.",
    explainEn: "Flu is a virus: rest, fluids and fever reducer; antibiotics do not work on viruses." },
  { id: "anemia", ar: "حالة: سارة، ١٥ سنة", en: "Case: Sara, 15",
    symptomsAr: "شحوب، دوخة عند الوقوف، تعب سريع، وتساقط شعر من شهور.",
    symptomsEn: "Pallor, dizziness on standing, quick tiredness and hair loss for months.",
    tests: [
      { ar: "تحليل دم (هيموجلوبين)", en: "Blood test (haemoglobin)", resultAr: "الهيموجلوبين ٩ — أقل من الطبيعي (١٢+).", resultEn: "Haemoglobin 9 — below normal (12+).", useful: true },
      { ar: "قياس ضغط الدم", en: "Blood pressure", resultAr: "ضغط منخفض شوية عند الوقوف.", resultEn: "Slightly low pressure on standing.", useful: true },
      { ar: "فحص نظر", en: "Eye test", resultAr: "النظر سليم، مش سبب الدوخة هنا.", resultEn: "Vision is fine; not the cause here.", useful: false },
    ],
    optionsAr: ["أنيميا نقص الحديد", "إنفلونزا", "التهاب أذن", "كسر"],
    optionsEn: ["Iron-deficiency anaemia", "Influenza", "Ear infection", "Fracture"], answer: 0,
    explainAr: "نقص الحديد يقلل الهيموجلوبين ناقل الأكسجين؛ العلاج غذاء غني بالحديد ومتابعة طبية.",
    explainEn: "Iron deficiency lowers haemoglobin, the oxygen carrier; treatment is iron-rich food and medical follow-up." },
  { id: "dehydration", ar: "حالة: عمر، ٩ سنوات", en: "Case: Omar, 9",
    symptomsAr: "إسهال وقيء من يوم، عطش شديد، وبول قليل، بعد أكل من الشارع.",
    symptomsEn: "Diarrhoea and vomiting for a day, strong thirst, little urine, after street food.",
    tests: [
      { ar: "فحص علامات الجفاف", en: "Dehydration signs", resultAr: "جلد جاف وعيون غائرة — جفاف واضح.", resultEn: "Dry skin and sunken eyes — clear dehydration.", useful: true },
      { ar: "قياس الحرارة", en: "Temperature", resultAr: "حرارة ٣٨° — عدوى معوية محتملة.", resultEn: "38°C — likely gut infection.", useful: true },
      { ar: "قياس الطول", en: "Height measurement", resultAr: "لا يفيد في الحالة الحادة.", resultEn: "Not useful in this acute case.", useful: false },
    ],
    optionsAr: ["جفاف بسبب نزلة معوية", "أنيميا", "ربو", "حساسية"],
    optionsEn: ["Dehydration from gastroenteritis", "Anaemia", "Asthma", "Allergy"], answer: 0,
    explainAr: "أخطر ما في النزلة المعوية هو الجفاف؛ محلول معالجة الجفاف ينقذ الحياة ويبدأ فورًا.",
    explainEn: "The danger in gastroenteritis is dehydration; oral rehydration salts save lives and start at once." },
  { id: "asthma", ar: "حالة: ليلى، ١١ سنة", en: "Case: Layla, 11",
    symptomsAr: "صفير في الصدر وضيق نفس بالليل، بيزيد مع التراب والجري.",
    symptomsEn: "Chest wheezing and night breathlessness, worse with dust and running.",
    tests: [
      { ar: "سماع الصدر", en: "Listen to chest", resultAr: "صفير واضح عند الزفير — الشعب الهوائية ضيقة.", resultEn: "Clear wheeze on exhaling — airways are narrowed.", useful: true },
      { ar: "قياس ذروة تدفق الهواء", en: "Peak flow meter", resultAr: "التدفق أقل من المتوقع لعمرها.", resultEn: "Flow below expected for her age.", useful: true },
      { ar: "تحليل بول", en: "Urine test", resultAr: "طبيعي ولا علاقة له بالصدر.", resultEn: "Normal and unrelated to the chest.", useful: false },
    ],
    optionsAr: ["ربو شعبي", "إنفلونزا", "أنيميا", "جفاف"],
    optionsEn: ["Bronchial asthma", "Influenza", "Anaemia", "Dehydration"], answer: 0,
    explainAr: "الربو التهاب مزمن يضيّق الشعب؛ البخاخ الموسّع يفتحها بسرعة والمتابعة تمنع النوبات.",
    explainEn: "Asthma is chronic airway narrowing; a reliever inhaler opens them fast and follow-up prevents attacks." },
];

export function VirtualDoctorScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-virtualdoctor-v1");
  const [caseId, setCaseId] = useState("flu");
  const [testsDone, setTestsDone] = useState<number[]>([]);
  const [diagnosis, setDiagnosis] = useState<number | null>(null);
  const [solved, setSolved] = useState<string[]>(() => loadJson("emtehanak-doctor-solved-v1", []));
  const [hr, setHr] = useState(72);
  const [temp, setTemp] = useState(36.8);
  const [spo2, setSpo2] = useState(98);
  const c = CASES.find((x) => x.id === caseId) ?? CASES[0]!;
  const reset = (id: string) => { setCaseId(id); setTestsDone([]); setDiagnosis(null); };
  const runTest = (i: number) => {
    if (testsDone.includes(i)) return;
    setTestsDone((t) => [...t, i]);
    if (c.tests[i]?.useful) mark("tested");
  };
  const diagnose = (i: number) => {
    setDiagnosis(i);
    if (i === c.answer) {
      mark("diagnosed");
      if (!solved.includes(c.id)) {
        const next = [...solved, c.id];
        setSolved(next); saveJson("emtehanak-doctor-solved-v1", next);
        if (next.length >= CASES.length) mark("all-cases");
      }
    }
  };
  const vitalMsg = hr > 120 || temp > 39.5 || spo2 < 92
    ? L(lang, "علامات خطر — دي حالة طوارئ في الحقيقة، اطلب مساعدة فورًا.", "Danger signs — in real life this is an emergency; get help at once.")
    : hr > 100 || temp > 38 || spo2 < 95
      ? L(lang, "علامات مش طبيعية — الجسم بيحارب حاجة، محتاج متابعة.", "Abnormal signs — the body is fighting something; needs follow-up.")
      : L(lang, "علامات حيوية طبيعية لطفل/مراهق في الراحة.", "Normal vital signs for a resting child/teen.");

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="طبيب افتراضي تعليمي" titleEn="Virtual Doctor (Educational)"
      icon={<Stethoscope className="h-5 w-5" />}
      introAr="اتعلم إزاي الدكتور بيفكر: اقرأ الأعراض، اطلب الفحوصات المفيدة، وشخّص الحالة — مع محاكاة علامات حيوية. تعليمي فقط، مش بديل عن دكتور حقيقي."
      introEn="Learn how a doctor thinks: read symptoms, order the useful tests, and diagnose the case — with a vital-signs simulator. Educational only, never a substitute for a real doctor."
      badgeAr="طبيب المستقبل" badgeEn="Future Doctor"
      challenges={challengesOf([
        ["tested", "اطلب فحصًا مفيدًا للحالة", "Order a useful test for the case"],
        ["diagnosed", "شخّص حالة صح", "Diagnose a case correctly"],
        ["vitals", "جرّب محاكاة العلامات الحيوية", "Try the vital-signs simulator"],
        ["all-cases", "حل الحالات الأربع كلها", "Solve all four cases"],
      ])}
      learnCards={cards([
        ["الأعراض والعلامات", "Symptoms and signs", "العرض اللي المريض بيحسه (وجع)، والعلامة اللي الدكتور بيقيسها (حرارة ٣٩).", "A symptom is felt by the patient (pain); a sign is measured by the doctor (39°C)."],
        ["الفيروس والبكتيريا", "Virus vs bacteria", "المضاد الحيوي بيقتل البكتيريا بس؛ الإنفلونزا فيروس وعلاجها راحة وسوائل.", "Antibiotics kill bacteria only; flu is a virus treated with rest and fluids."],
        ["الهيموجلوبين", "Haemoglobin", "بروتين في كرات الدم الحمراء بيحمل الأكسجين، وبيحتاج حديد عشان يتكوّن.", "The red-cell protein carrying oxygen; it needs iron to form."],
        ["الجفاف أخطر عدو", "Dehydration, the real enemy", "في النزلات المعوية الخطر فقدان الماء والأملاح، ومحلول الجفاف أبسط منقذ.", "In gut infections the danger is losing water and salts; rehydration solution is the simplest saviour."],
        ["العلامات الحيوية", "Vital signs", "نبض وحرارة وضغط وأكسجين الدم — أربع أرقام بتحكي قصة الجسم كله.", "Pulse, temperature, pressure and blood oxygen — four numbers telling the body's story."],
        ["إمتى تروح الطوارئ؟", "When is it an emergency?", "ضيق نفس شديد، حرارة فوق ٣٩٫٥ لا تنزل، أو أكسجين أقل من ٩٢٪ — مساعدة فورية.", "Severe breathlessness, fever above 39.5 that won't fall, or oxygen under 92% — help at once."],
      ])}
      quiz={makeQuiz([
        ["المضاد الحيوي بيعالج؟", "Antibiotics treat…", "البكتيريا فقط", "Bacteria only", "الفيروسات", "Viruses", "الكسور", "Fractures", "الحساسية", "Allergy", "الإنفلونزا فيروس.", "Flu is a virus."],
        ["الهيموجلوبين وظيفته؟", "Haemoglobin's job?", "حمل الأكسجين في الدم", "Carrying oxygen in blood", "هضم الأكل", "Digesting food", "تقوية العظام", "Strengthening bones", "إنتاج الحرارة", "Making heat", "في كرات الدم الحمراء.", "In red blood cells."],
        ["أخطر مضاعفة للنزلة المعوية؟", "Gastroenteritis' worst danger?", "الجفاف", "Dehydration", "تساقط الشعر", "Hair loss", "ضعف النظر", "Weak sight", "الكسر", "Fracture", "محلول الجفاف ينقذ.", "Rehydration saves."],
        ["نبض الراحة الطبيعي للمراهق حوالي؟", "A teen's resting pulse is about…", "٦٠–١٠٠ نبضة/دقيقة", "60–100 bpm", "٢٠ نبضة", "20 bpm", "٢٠٠ نبضة", "200 bpm", "٥ نبضات", "5 bpm", "أسرع عند الأطفال الصغار.", "Faster in small children."],
        ["صفير الصدر عند الزفير علامة؟", "Wheeze on exhaling suggests…", "ربو شعبي", "Asthma", "أنيميا", "Anaemia", "جفاف", "Dehydration", "كسر", "Fracture", "شعب هوائية ضيقة.", "Narrowed airways."],
        ["أكسجين الدم الطبيعي؟", "Normal blood oxygen?", "٩٥٪ فأكثر", "95% or more", "٥٠٪", "50%", "٧٠٪", "70%", "١٠٪", "10%", "أقل من ٩٢ طوارئ.", "Under 92 is an emergency."],
        ["أنيميا نقص الحديد علاجها يبدأ بـ؟", "Iron-deficiency anaemia treatment starts with…", "غذاء غني بالحديد ومتابعة", "Iron-rich food and follow-up", "مضاد حيوي", "Antibiotics", "جبيرة", "A cast", "بخاخ صدر", "An inhaler", "كبدة وفول وسبانخ.", "Liver, beans, spinach."],
        ["الطبيب الافتراضي هنا؟", "This virtual doctor is…", "تعليمي فقط مش بديل حقيقي", "Educational only, not a real substitute", "بديل كامل عن الدكتور", "A full doctor replacement", "صيدلية", "A pharmacy", "مستشفى", "A hospital", "المرض الحقيقي لدكتور حقيقي.", "Real illness needs a real doctor."],
      ])}
      kind="virtualdoctor"
      quizIntroAr="٨ أسئلة طبية تعليمية — كل إجابة صح بنقطتين."
      quizIntroEn="8 educational medical questions — 2 points per correct answer."
      footnoteAr="محتوى تعليمي مبسط من منهج العلوم؛ أي مرض حقيقي يحتاج طبيبًا حقيقيًا فورًا."
      footnoteEn="Simplified educational content from the science curriculum; any real illness needs a real doctor at once.">
      <StationShell icon={<Stethoscope className="h-5 w-5" />} title={L(lang, "عيادة الحالات", "Case clinic")}>
        <div className="mt-3 grid gap-3">
          <ChipRow lang={lang} ariaLabel={L(lang, "اختر الحالة", "Choose the case")} value={caseId} set={reset}
            options={CASES.map((x) => ({ id: x.id, ar: x.ar, en: x.en }))} />
          <div className="rounded-3xl border border-line bg-bg p-4">
            <p className="flex items-center gap-2 font-display font-black text-ink">
              <HeartPulse className="h-5 w-5 text-accent" />{L(lang, c.ar, c.en)}
              {solved.includes(c.id) && <Check className="h-5 w-5" style={{ color: "var(--good)" }} />}
            </p>
            <p className="mt-1.5 leading-relaxed text-ink">{L(lang, c.symptomsAr, c.symptomsEn)}</p>
          </div>
          <p className="font-display font-bold text-ink">{L(lang, "اطلب الفحوصات:", "Order tests:")}</p>
          <div className="grid gap-2">
            {c.tests.map((t, i) => (
              <div key={i} className="grid gap-1.5">
                <button type="button" disabled={testsDone.includes(i)} onClick={() => runTest(i)}
                  className="min-h-12 rounded-2xl border-2 px-4 text-start font-display font-bold text-ink transition active:scale-[0.99] disabled:opacity-70"
                  style={{
                    borderColor: testsDone.includes(i) ? (t.useful ? "var(--good)" : "var(--border)") : "var(--border)",
                    background: testsDone.includes(i) ? (t.useful ? "var(--good-soft)" : "var(--surface-2)") : "var(--bg)",
                  }}>
                  <Microscope className="me-2 inline h-5 w-5 text-accent" />{L(lang, t.ar, t.en)}
                </button>
                {testsDone.includes(i) && (
                  <p className="pop-in px-3 text-sm leading-relaxed text-dim" role="status">{L(lang, t.resultAr, t.resultEn)}</p>
                )}
              </div>
            ))}
          </div>
          <p className="font-display font-bold text-ink">{L(lang, "تشخيصك:", "Your diagnosis:")}</p>
          <div className="grid grid-cols-2 gap-2">
            {(lang === "ar" ? c.optionsAr : c.optionsEn).map((opt, i) => {
              const isA = i === c.answer; const isP = diagnosis === i;
              return (
                <button key={i} type="button" disabled={diagnosis !== null} onClick={() => diagnose(i)}
                  className="min-h-12 rounded-2xl border-2 px-3 font-display font-bold text-ink transition active:scale-[0.99]"
                  style={{
                    borderColor: diagnosis !== null && isA ? "var(--good)" : isP ? "var(--bad)" : "var(--border)",
                    background: diagnosis !== null && isA ? "var(--good-soft)" : isP ? "var(--bad-soft)" : "var(--bg)",
                  }}>
                  {opt}
                </button>
              );
            })}
          </div>
          {diagnosis !== null && (
            <div className="pop-in grid gap-2">
              <p className="rounded-2xl bg-accentsoft px-3 py-2.5 text-sm leading-relaxed text-accent" role="status">
                {diagnosis === c.answer
                  ? L(lang, "تشخيص صح يا دكتور المستقبل! ", "Correct diagnosis, future doctor! ")
                  : L(lang, "مش بالظبط — راجع الفحوصات. ", "Not quite — review the tests. ")}
                {L(lang, c.explainAr, c.explainEn)}
              </p>
              <BigBtn tone="plain" onClick={() => reset(c.id)}><RotateCcw className="h-5 w-5" />{L(lang, "أعد الحالة", "Replay the case")}</BigBtn>
            </div>
          )}
          <div className="grid gap-3 rounded-3xl border border-line bg-bg p-3">
            <p className="flex items-center gap-2 font-display font-bold text-ink">
              <Activity className="h-5 w-5 text-accent" />{L(lang, "محاكاة العلامات الحيوية", "Vital-signs simulator")}
            </p>
            <SliderRow label={L(lang, "النبض", "Pulse")} value={`${fmtNum(lang, hr)} ${L(lang, "نبضة/دقيقة", "bpm")}`}
              min={40} max={160} step={1} val={hr} set={(v) => { setHr(v); mark("vitals"); }}
              ariaLabel={L(lang, "النبض", "Pulse")} />
            <SliderRow label={L(lang, "الحرارة", "Temperature")} value={`${temp.toFixed(1)}°`}
              min={35} max={41} step={0.1} val={temp} set={(v) => { setTemp(v); mark("vitals"); }}
              ariaLabel={L(lang, "الحرارة", "Temperature")} />
            <SliderRow label={L(lang, "أكسجين الدم", "Blood oxygen")} value={`${fmtNum(lang, spo2)}%`}
              min={80} max={100} step={1} val={spo2} set={(v) => { setSpo2(v); mark("vitals"); }}
              ariaLabel={L(lang, "أكسجين الدم", "Blood oxygen")} />
            <p className="rounded-2xl px-3 py-2.5 text-sm font-bold leading-relaxed"
              style={hr > 120 || temp > 39.5 || spo2 < 92
                ? { background: "var(--bad-soft)", color: "var(--bad)" }
                : hr > 100 || temp > 38 || spo2 < 95
                  ? { background: "var(--gold-soft)", color: "var(--text)" }
                  : { background: "var(--good-soft)", color: "var(--good)" }} role="status">
              {vitalMsg}
            </p>
          </div>
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٢) مهندس مدن مستقبلية ٢٠٥٠ — Future City Engineer 2050
// ============================================================
export function FutureCityScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-futurecity-v1");
  const [energy, setEnergy] = useState(40);
  const [transport, setTransport] = useState(40);
  const [green, setGreen] = useState(30);
  const [water, setWater] = useState(40);
  const [housing, setHousing] = useState(40);
  const [year, setYear] = useState(2025);
  const budget = 300;
  const spent = energy + transport + green + water + housing;
  const over = spent > budget;
  const result = futureCity(energy, transport, green, water, housing);
  const shown = year === 2050 ? result : futureCity(
    energy * (year - 2025) / 25, transport * (year - 2025) / 25,
    green * (year - 2025) / 25, water * (year - 2025) / 25, housing * (year - 2025) / 25);
  const slider = (labelAr: string, labelEn: string, val: number, set: (n: number) => void) => (
    <SliderRow label={L(lang, labelAr, labelEn)} value={`${fmtNum(lang, val)}%`}
      min={0} max={100} step={5} val={val}
      set={(v) => { set(v); mark("designed"); }} ariaLabel={L(lang, labelAr, labelEn)} />
  );
  const runTo2050 = () => {
    if (over) return;
    setYear(2050); mark("simulated");
    if (result.score >= 70) mark("green-city");
    if (result.co2 <= 25) mark("clean-air");
  };

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="مهندس مدن مستقبلية ٢٠٥٠" titleEn="Future City Engineer 2050"
      icon={<Building2 className="h-5 w-5" />}
      introAr="صمّم مدينة مصرية لسنة ٢٠٥٠ بميزانية محدودة: وزّع استثمارك بين الطاقة النظيفة والمواصلات والمساحات الخضراء والماء والسكن، وشغّل الزمن لتشوف انبعاثاتك وحرارتك وزحامك وسعادة سكانك."
      introEn="Design an Egyptian city for 2050 on a limited budget: split investment across clean energy, transport, green space, water and housing, then run time forward to see emissions, heat, traffic and happiness."
      badgeAr="مهندس مدينة المستقبل" badgeEn="Future City Engineer"
      challenges={challengesOf([
        ["designed", "صمّم توزيع ميزانية مدينتك", "Design your city's budget split"],
        ["simulated", "شغّل مدينتك لحد ٢٠٥٠", "Run your city to 2050"],
        ["green-city", "اعمل مدينة بنتيجة ٧٠+", "Build a city scoring 70+"],
        ["clean-air", "قلل الانبعاثات لـ٢٥ أو أقل", "Cut emissions to 25 or less"],
      ])}
      learnCards={cards([
        ["المدينة الذكية", "The smart city", "حساسات وبيانات بتدير المرور والطاقة والماء لحظة بلحظة بدل التخمين.", "Sensors and data manage traffic, energy and water live instead of guessing."],
        ["الطاقة الشمسية في مصر", "Solar power in Egypt", "مصر من أغنى دول العالم شمسًا؛ محطة بنبان من أكبر محطات الطاقة الشمسية عالميًا.", "Egypt is among the sunniest countries; Benban is one of the world's largest solar plants."],
        ["الجزيرة الحرارية", "Urban heat island", "الخرسانة بتمتص الحرارة وتخلي المدينة أسخن من الريف؛ الشجر والحدائق بيبردوها.", "Concrete absorbs heat making cities hotter than countryside; trees and parks cool them."],
        ["المواصلات العامة", "Public transport", "مترو واحد بينقل ركاب آلاف العربيات — أرخص وأنظف وأسرع في الزحام.", "One metro carries the passengers of thousands of cars — cheaper, cleaner, faster in traffic."],
        ["إعادة استخدام الماء", "Water reuse", "معالجة مياه الصرف للري بتوفر ماء النيل للشرب — ضرورة في بلد صحراوي.", "Treating wastewater for irrigation saves Nile water for drinking — vital in a desert country."],
        ["العاصمة الإدارية", "The New Administrative Capital", "مصر بتبني عاصمة جديدة شرق القاهرة لتخفيف الزحام — تجربة حقيقية في مدن المستقبل.", "Egypt is building a new capital east of Cairo to relieve crowding — a real future-city experiment."],
      ])}
      quiz={makeQuiz([
        ["أكبر محطة شمسية في مصر؟", "Egypt's largest solar plant?", "بنبان في أسوان", "Benban in Aswan", "السد العالي", "The High Dam", "الزعفرانة", "Zafarana", "برج القاهرة", "Cairo Tower", "من الأكبر عالميًا.", "Among the world's largest."],
        ["الجزيرة الحرارية سببها؟", "Urban heat island is caused by…", "الخرسانة تمتص الحرارة", "Concrete absorbing heat", "الشجر الكثير", "Too many trees", "المطر", "Rain", "البحر", "The sea", "الحدائق تبرد المدينة.", "Parks cool the city."],
        ["المترو أحسن من العربيات لأنه؟", "Metro beats cars because it…", "ينقل آلافًا بانبعاثات أقل", "Carries thousands with fewer emissions", "أبطأ", "Is slower", "أغلى دائمًا", "Is always pricier", "لا يحتاج كهرباء", "Needs no electricity", "كفاءة نقل جماعي.", "Mass-transit efficiency."],
        ["إعادة استخدام مياه الصرف المعالجة تنفع في؟", "Treated wastewater reuse is good for…", "ري الحدائق والمحاصيل", "Irrigating parks and crops", "الشرب مباشرة", "Direct drinking", "السباحة", "Swimming", "لا شيء", "Nothing", "توفير ماء النيل.", "Saving Nile water."],
        ["ميزانية المدينة محدودة لأن؟", "The city budget is limited because…", "الموارد دائمًا محدودة والاختيار له تكلفة", "Resources are finite and choices cost", "اللعبة صعبة", "The game is hard", "المهندس بخيل", "The engineer is stingy", "لا سبب", "No reason", "كل جنيه هنا يعني جنيهًا ناقصًا هناك.", "Every pound here is a pound missing there."],
        ["المدينة الذكية بتعتمد على؟", "A smart city relies on…", "حساسات وبيانات حية", "Sensors and live data", "الحظ", "Luck", "الخرسانة فقط", "Concrete only", "العربيات الكثيرة", "Many cars", "إدارة بالمعلومات.", "Management by information."],
        ["انبعاثات الكربون بتقل بـ؟", "Carbon emissions fall with…", "طاقة نظيفة ومواصلات عامة", "Clean energy and public transport", "عربيات أكثر", "More cars", "خرسانة أكثر", "More concrete", "إضاءة أكثر", "More lighting", "شمس ومترو وشجر.", "Sun, metro and trees."],
        ["سعادة السكان بتزيد بـ؟", "Residents' happiness rises with…", "خضرة وسكن ومواصلات وماء نظيف", "Greenery, housing, transport, clean water", "زحام أكثر", "More traffic", "تلوث أكثر", "More pollution", "حرارة أعلى", "Higher heat", "مدينة للناس.", "A city for people."],
      ])}
      kind="futurecity"
      quizIntroAr="٨ أسئلة عن مدن المستقبل — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on future cities — 2 points per correct answer."
      footnoteAr="نموذج محاكاة تعليمي مبسط لعلاقات حقيقية: الطاقة والانبعاثات، الخضرة والحرارة، المواصلات والزحام."
      footnoteEn="A simplified teaching model of real relationships: energy–emissions, greenery–heat, transport–traffic.">
      <StationShell icon={<Building2 className="h-5 w-5" />} title={L(lang, "مكتب تخطيط المدينة", "City planning office")}>
        <div className="mt-3 grid gap-3">
          <svg viewBox="0 0 320 130" className="w-full rounded-3xl" style={{ background: "linear-gradient(180deg,#bae6fd,#e0f2fe)" }} role="img"
            aria-label={L(lang, "مدينتك المستقبلية", "Your future city")}>
            <circle cx="282" cy="26" r="15" fill="#f5b301" />
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const h = 34 + ((i * 29) % 46) + housing / 4;
              return <rect key={i} x={18 + i * 34} y={118 - h} width="26" height={h} rx="3" fill={i % 2 ? "#0e6b5c" : "#155e75"} opacity="0.88" />;
            })}
            {Array.from({ length: Math.round(green / 12) }).map((_, i) => (
              <g key={i}>
                <rect x={30 + i * 42} y="104" width="4" height="14" fill="#92400e" />
                <circle cx={32 + i * 42} cy="98" r="10" fill="#178a50" />
              </g>
            ))}
            {energy > 30 && <rect x="238" y="86" width="52" height="30" rx="3" fill="#1d4ed8" transform="skewX(-12)" opacity="0.9" />}
            <rect x="0" y="118" width="320" height="12" fill="#475569" />
            {transport > 30 && <rect x="120" y="104" width="74" height="14" rx="7" fill="#e0a83a" />}
          </svg>
          <Meter label={L(lang, "ميزانية الاستثمار", "Investment budget")} pct={Math.min(100, spent / budget * 100)}
            color={over ? "var(--bad)" : "var(--accent)"}
            right={`${fmtNum(lang, spent)}/${fmtNum(lang, budget)}`} />
          {over && (
            <p className="rounded-2xl px-3 py-2 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
              {L(lang, "عدّيت الميزانية! قلّل بندًا عشان تزود بندًا تاني — دي حياة المهندس الحقيقية.", "Over budget! Cut one item to fund another — that is a real engineer's life.")}
            </p>
          )}
          {slider("طاقة نظيفة (شمس ورياح)", "Clean energy (solar & wind)", energy, setEnergy)}
          {slider("مواصلات عامة ومترو", "Public transport & metro", transport, setTransport)}
          {slider("مساحات خضراء وشجر", "Green space & trees", green, setGreen)}
          {slider("ماء نظيف وإعادة استخدام", "Clean water & reuse", water, setWater)}
          {slider("سكن وخدمات", "Housing & services", housing, setHousing)}
          <div className="flex items-center gap-2">
            <span className="font-display font-bold text-ink">{L(lang, "السنة:", "Year:")}</span>
            {[2025, 2035, 2050].map((y) => (
              <button key={y} type="button" aria-pressed={year === y} onClick={() => setYear(y)}
                className="min-h-10 flex-1 rounded-full border px-3 font-display font-bold transition active:scale-[0.98]"
                style={year === y
                  ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "var(--accent)" }
                  : { background: "var(--surface)", color: "var(--text)", borderColor: "var(--border)" }}>
                {fmtNum(lang, y)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <StatCard label={L(lang, "انبعاثات الكربون", "Carbon emissions")} value={fmtNum(lang, shown.co2)}
              color={shown.co2 <= 40 ? "var(--good)" : "var(--bad)"} />
            <StatCard label={L(lang, "حرارة إضافية", "Extra heat")} value={`+${shown.temp.toFixed(1)}°`}
              color={shown.temp <= 1 ? "var(--good)" : "var(--bad)"} />
            <StatCard label={L(lang, "زحام المرور", "Traffic congestion")} value={fmtNum(lang, shown.traffic)}
              color={shown.traffic <= 45 ? "var(--good)" : "var(--bad)"} />
            <StatCard label={L(lang, "سعادة السكان", "Resident happiness")} value={`${fmtNum(lang, shown.happiness)}%`}
              color={shown.happiness >= 65 ? "var(--good)" : "var(--bad)"} />
          </div>
          <BigBtn onClick={runTo2050} disabled={over}>
            <Zap className="h-5 w-5" />{L(lang, "شغّل المدينة لحد ٢٠٥٠", "Run the city to 2050")}
          </BigBtn>
          {year === 2050 && (
            <p className="pop-in rounded-2xl px-4 py-3 text-center font-display font-bold leading-relaxed"
              style={{ background: result.score >= 70 ? "var(--good-soft)" : "var(--gold-soft)", color: "var(--text)" }} role="status">
              {L(lang, `نتيجة مدينتك ٢٠٥٠: ${fmtNum(lang, result.score)}/١٠٠ — `, `Your 2050 city score: ${result.score}/100 — `)}
              {result.score >= 80
                ? L(lang, "مدينة خضراء عالمية! سكانها هيشكروك.", "A world-class green city! Its residents thank you.")
                : result.score >= 55
                  ? L(lang, "مدينة كويسة، ولسه فيها مجال للتحسين.", "A good city with room to improve.")
                  : L(lang, "المدينة بتعاني — أعد توزيع الميزانية وجرّب تاني.", "The city is struggling — rebalance the budget and retry.")}
            </p>
          )}
        </div>
      </StationShell>
    </WowScreenShell>
  );
}
// ============================================================
// ٣) محقق جرائم علمية — Science Detective
// ============================================================
interface Suspect { id: string; ar: string; en: string; descAr: string; descEn: string }
interface Clue { id: string; ar: string; en: string; resultAr: string; resultEn: string; pointsTo: string }
const SUSPECTS: Suspect[] = [
  { id: "gardener", ar: "عم حسن البستاني", en: "Hassan the gardener", descAr: "بيشتغل في حديقة المدرسة من ٢٠ سنة، حذاؤه طيني دائمًا.", descEn: "Works in the school garden for 20 years; his shoes are always muddy." },
  { id: "student", ar: "كريم الطالب", en: "Karim the student", descAr: "طالب متفوق في الكيمياء، بيحب التجارب وبيقضي وقته في المعمل.", descEn: "Top chemistry student who loves experiments and lives in the lab." },
  { id: "guard", ar: "الحارس سيد", en: "Sayed the guard", descAr: "حارس الليل، معاه مفاتيح كل الأبواب.", descEn: "Night guard holding keys to every door." },
  { id: "visitor", ar: "الزائرة منى", en: "Mona the visitor", descAr: "مصورة صحفية زارت المدرسة يوم الحادثة لتصوير المعمل.", descEn: "Photojournalist who visited the school that day to shoot the lab." },
];
const CLUES: Clue[] = [
  { id: "footprint", ar: "أثر حذاء طيني عند باب المعمل", en: "Muddy shoe print at the lab door",
    resultAr: "الطين من حديقة المدرسة، ومقاس الحذاء ٤٤ — زي حذاء عم حسن بالظبط… لكن أي حد ممكن يمشي في الحديقة.",
    resultEn: "Mud from the school garden, size 44 — exactly Hassan's shoes… but anyone can walk through a garden.", pointsTo: "gardener" },
  { id: "fingerprint", ar: "بصمة على كوب التجارب", en: "Fingerprint on the experiment beaker",
    resultAr: "البصمة مطابقة لبصمة كريم الطالب — وهو بيستخدم الكوب ده كل يوم في حصص الكيمياء.",
    resultEn: "The print matches Karim — who uses this beaker daily in chemistry class.", pointsTo: "student" },
  { id: "camera", ar: "تسجيل كاميرا الممر", en: "Corridor camera recording",
    resultAr: "الكاميرا صورت شخصًا بيفتح باب المعمل بمفتاح الساعة ٩ مساءً — والحارس سيد وحده معاه المفاتيح ليلًا.",
    resultEn: "The camera caught someone unlocking the lab at 9 pm — only guard Sayed holds keys at night.", pointsTo: "guard" },
  { id: "fiber", ar: "ألياف قماش على النافذة المكسورة", en: "Cloth fibres on the broken window",
    resultAr: "ألياف زرقاء من جاكيت — منى المصورة كانت لابسة جاكيت أزرق، لكنها غادرت المدرسة الساعة ٣ عصرًا بشهادة البوابة.",
    resultEn: "Blue jacket fibres — Mona wore a blue jacket, but gate records show she left at 3 pm.", pointsTo: "visitor" },
  { id: "chemical", ar: "تحليل المادة المسكوبة", en: "Spilled substance analysis",
    resultAr: "المادة محلول ملحي عادي من تجربة الصباح — مش المادة الغالية المسروقة أصلًا.",
    resultEn: "The spill is plain salt solution from the morning experiment — not the stolen valuable chemical.", pointsTo: "student" },
  { id: "log", ar: "سجل دخول المعمل", en: "Lab entry log",
    resultAr: "آخر توقيع دخول: الحارس سيد الساعة ٨:٥٠ مساءً «للتفتيش» — قبل السرقة بعشر دقائق.",
    resultEn: "Last entry signature: guard Sayed at 8:50 pm 'for inspection' — ten minutes before the theft.", pointsTo: "guard" },
];

export function ScienceDetectiveScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-sciencedetective-v1");
  const [examined, setExamined] = useState<string[]>([]);
  const [accused, setAccused] = useState<string | null>(null);
  const examine = (id: string) => {
    if (examined.includes(id)) return;
    const next = [...examined, id];
    setExamined(next); mark("clue");
    if (next.length >= 4) mark("thorough");
  };
  const accuse = (id: string) => {
    setAccused(id); mark("accused");
    if (id === "guard" && examined.length >= 4) mark("solved");
  };

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="محقق جرائم علمية" titleEn="Science Detective"
      icon={<Search className="h-5 w-5" />}
      introAr="اتسرقت مادة كيميائية غالية من معمل المدرسة بالليل. افحص الأدلة الستة بعين المحقق العلمي — بعضها مضلل! — واتهم المشتبه الصحيح بالأدلة لا بالتخمين."
      introEn="A valuable chemical was stolen from the school lab at night. Examine six clues with a scientific detective's eye — some mislead! — and accuse the right suspect with evidence, not guessing."
      badgeAr="محقق الأدلة" badgeEn="Evidence Detective"
      challenges={challengesOf([
        ["clue", "افحص أول دليل في القضية", "Examine your first clue"],
        ["thorough", "افحص ٤ أدلة قبل الاتهام", "Examine 4 clues before accusing"],
        ["accused", "وجّه اتهامًا رسميًا", "Make a formal accusation"],
        ["solved", "حل القضية بالأدلة الكافية", "Solve the case with enough evidence"],
      ])}
      learnCards={cards([
        ["البصمات فريدة", "Fingerprints are unique", "لا يوجد شخصان بنفس البصمة — لكن وجود بصمة على أداة يستخدمها صاحبها يوميًا دليل ضعيف.", "No two people share a fingerprint — but a print on a daily-used tool is weak evidence."],
        ["الأدلة المضللة", "Misleading evidence", "أثر الطين يتهم البستاني، لكن أي حد يمشي في الحديقة — الدليل يحتاج سياقًا.", "Mud accuses the gardener, but anyone walks in a garden — evidence needs context."],
        ["الخط الزمني", "The timeline", "مين كان فين وإمتى؟ تسجيل الكاميرا وسجل الدخول بيبنوا خطًا زمنيًا لا يكذب.", "Who was where, when? Camera and entry logs build a timeline that does not lie."],
        ["تحليل المواد", "Substance analysis", "المعمل الجنائي بيحلل المادة المسكوبة كيميائيًا بدل التخمين من لونها.", "Forensic labs analyse spilled substances chemically instead of guessing by colour."],
        ["الفرضية والاختبار", "Hypothesis and test", "المحقق العلمي بيفرض تفسيرًا ثم يدور على دليل ينفيه — مش بس يؤكده.", "The scientific detective forms a hypothesis then seeks evidence to disprove it — not only confirm."],
        ["البراءة أولًا", "Innocent until proven", "الاتهام بلا أدلة كافية ظلم؛ العلم والقانون بيطلبوا دليلًا فوق الشك المعقول.", "Accusing without enough evidence is injustice; science and law demand proof beyond reasonable doubt."],
      ])}
      quiz={makeQuiz([
        ["البصمات مميزة لأن؟", "Fingerprints identify people because…", "لا تتكرر بين شخصين", "They never repeat between two people", "ملونة", "They are coloured", "كبيرة", "They are big", "تتغير كل يوم", "They change daily", "نمط فريد لكل إنسان.", "A unique pattern per person."],
        ["بصمة الطالب على كوب المعمل دليل؟", "The student's print on the lab beaker is…", "ضعيف لأنه يستخدمه يوميًا", "Weak — he uses it daily", "قاطع بالإدانة", "Conclusive guilt", "لا معنى له", "Meaningless", "دليل براءة كامل", "Full proof of innocence", "السياق يحدد قوة الدليل.", "Context sets evidence strength."],
        ["أقوى أدلة القضية كانت؟", "The case's strongest evidence was…", "الكاميرا وسجل الدخول معًا", "Camera plus entry log together", "أثر الطين", "The mud print", "ألياف الجاكيت", "Jacket fibres", "المادة المسكوبة", "The spill", "خط زمني متكامل.", "A complete timeline."],
        ["المحقق العلمي بعد الفرضية؟", "After a hypothesis, the scientific detective…", "يختبرها ويدور على ما ينفيها", "Tests it and seeks disproof", "يؤكدها فورًا", "Confirms it at once", "ينساها", "Forgets it", "يتهم أول مشتبه", "Accuses the first suspect", "العلم يختبر لا يخمن.", "Science tests, not guesses."],
        ["تحليل المادة المسكوبة أظهر؟", "Spill analysis showed…", "محلولًا ملحيًا عاديًا", "Plain salt solution", "المادة المسروقة", "The stolen chemical", "سمًا", "Poison", "ذهبًا", "Gold", "مش كل مسكوب دليل.", "Not every spill is evidence."],
        ["منى المصورة بريئة لأن؟", "Mona the photographer is innocent because…", "غادرت قبل السرقة بساعات", "She left hours before the theft", "معها كاميرا", "She has a camera", "جاكيتها أزرق", "Her jacket is blue", "لا سبب", "No reason", "الخط الزمني يبرئها.", "The timeline clears her."],
        ["الاتهام العادل يحتاج؟", "A fair accusation needs…", "أدلة كافية فوق الشك", "Enough evidence beyond doubt", "حدسًا قويًا", "Strong intuition", "أول انطباع", "First impression", "ضغط الجمهور", "Crowd pressure", "براءة حتى تثبت الإدانة.", "Innocent until proven guilty."],
        ["أثر الحذاء الطيني يثبت؟", "A muddy shoe print proves…", "مرور شخص بالحديقة فقط", "Only that someone crossed the garden", "السرقة قطعًا", "The theft for certain", "هوية السارق", "The thief's identity", "وقت السرقة", "The theft time", "دليل ناقص بلا سياق.", "Incomplete without context."],
      ])}
      kind="sciencedetective"
      quizIntroAr="٨ أسئلة عن التحقيق العلمي — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on scientific investigation — 2 points per correct answer."
      footnoteAr="قضية تعليمية خيالية بأدلة مصممة لتعليم التفكير النقدي: الدليل المضلل والسياق والخط الزمني."
      footnoteEn="A fictional teaching case with clues designed to teach critical thinking: misleading evidence, context and timelines.">
      <StationShell icon={<Fingerprint className="h-5 w-5" />} title={L(lang, "ملف القضية: سرقة المعمل", "Case file: the lab theft")}>
        <div className="mt-3 grid gap-3">
          <div className="grid grid-cols-2 gap-2">
            {SUSPECTS.map((s) => (
              <div key={s.id} className="rounded-3xl border border-line bg-bg p-3">
                <p className="font-display font-black text-ink">{L(lang, s.ar, s.en)}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-dim">{L(lang, s.descAr, s.descEn)}</p>
              </div>
            ))}
          </div>
          <p className="font-display font-bold text-ink">
            {L(lang, `الأدلة (فحصت ${fmtNum(lang, examined.length)} من ${fmtNum(lang, CLUES.length)}):`, `Evidence (examined ${examined.length} of ${CLUES.length}):`)}
          </p>
          <div className="grid gap-2">
            {CLUES.map((clue) => {
              const done = examined.includes(clue.id);
              return (
                <div key={clue.id} className="grid gap-1.5">
                  <button type="button" disabled={done} onClick={() => examine(clue.id)}
                    className="min-h-12 rounded-2xl border-2 px-4 text-start font-display font-bold text-ink transition active:scale-[0.99] disabled:opacity-80"
                    style={{
                      borderColor: done ? "var(--accent)" : "var(--border)",
                      background: done ? "var(--accent-soft)" : "var(--bg)",
                    }}>
                    <Search className="me-2 inline h-5 w-5 text-accent" />{L(lang, clue.ar, clue.en)}
                  </button>
                  {done && (
                    <p className="pop-in px-3 text-sm leading-relaxed text-dim" role="status">{L(lang, clue.resultAr, clue.resultEn)}</p>
                  )}
                </div>
              );
            })}
          </div>
          {!accused ? (
            <>
              <p className="font-display font-bold text-ink">{L(lang, "اتهم المشتبه فيه:", "Accuse the suspect:")}</p>
              <div className="grid grid-cols-2 gap-2">
                {SUSPECTS.map((s) => (
                  <button key={s.id} type="button" onClick={() => accuse(s.id)}
                    className="min-h-12 rounded-2xl border-2 border-line bg-bg px-3 font-display font-bold text-ink transition active:scale-[0.99]">
                    {L(lang, s.ar, s.en)}
                  </button>
                ))}
              </div>
              {examined.length < 4 && (
                <p className="text-center text-xs font-bold text-dim">
                  {L(lang, "نصيحة المحقق: افحص ٤ أدلة على الأقل قبل الاتهام.", "Detective's advice: examine at least 4 clues before accusing.")}
                </p>
              )}
            </>
          ) : (
            <div className="pop-in grid gap-2">
              <p className="rounded-2xl px-4 py-3 font-display font-bold leading-relaxed"
                style={accused === "guard"
                  ? { background: "var(--good-soft)", color: "var(--good)" }
                  : { background: "var(--bad-soft)", color: "var(--bad)" }} role="status">
                {accused === "guard"
                  ? examined.length >= 4
                    ? L(lang, "قضية محلولة يا محقق! الكاميرا وسجل الدخول أثبتا أن الحارس سيد فتح المعمل بمفتاحه قبل السرقة بعشر دقائق، وباقي الأدلة كانت مضللة.", "Case solved, detective! Camera and entry log proved guard Sayed unlocked the lab ten minutes before the theft; the other clues were red herrings.")
                    : L(lang, "اتهمت الشخص الصحيح لكن بأدلة قليلة — المحكمة تحتاج أدلة أكثر. افحص باقي الأدلة وأعد المحاولة.", "Right person, too little evidence — court needs more. Examine the rest and retry.")
                  : L(lang, "اتهمت بريئًا! الأدلة المضللة خدعتك — راجع الخط الزمني: مين كان معاه مفتاح الساعة ٩ مساءً؟", "You accused an innocent person! Red herrings fooled you — review the timeline: who held a key at 9 pm?")}
              </p>
              <BigBtn tone="plain" onClick={() => { setAccused(null); setExamined([]); }}>
                <RotateCcw className="h-5 w-5" />{L(lang, "أعد التحقيق", "Re-investigate")}
              </BigBtn>
            </div>
          )}
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٤) قائد أوركسترا بالكاميرا — Camera Orchestra Conductor
// ============================================================
const INSTRUMENTS = [
  { id: "strings", ar: "الكمانات", en: "Violins", freq: [392, 494, 587, 784], type: "sawtooth" as OscillatorType },
  { id: "brass", ar: "النحاسيات", en: "Brass", freq: [262, 330, 392, 523], type: "square" as OscillatorType },
  { id: "flutes", ar: "الفلوتات", en: "Flutes", freq: [784, 880, 988, 1175], type: "sine" as OscillatorType },
  { id: "drums", ar: "الطبول", en: "Drums", freq: [98, 98, 131, 98], type: "triangle" as OscillatorType },
];

export function OrchestraCamScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-orchestracam-v1");
  const [playing, setPlaying] = useState(false);
  const [tempo, setTempo] = useState(90);
  const [active, setActive] = useState<string[]>(["strings", "flutes"]);
  const [beat, setBeat] = useState(0);
  const [camOn, setCamOn] = useState(false);
  const [err, setErr] = useState("");
  const audioRef = useRef<AudioContext | null>(null);
  const timerRef = useRef(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const motionRef = useRef<{ last: number; peaks: number[] }>({ last: 0, peaks: [] });
  const tempoRef = useRef(tempo);
  tempoRef.current = tempo;
  const activeRef = useRef(active);
  activeRef.current = active;

  const playBeat = useCallback((b: number) => {
    const ctx = audioRef.current;
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const inst of INSTRUMENTS) {
      if (!activeRef.current.includes(inst.id)) continue;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = inst.type;
      osc.frequency.value = inst.freq[b % 4] ?? 440;
      const vol = inst.id === "drums" ? 0.22 : 0.055;
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (inst.id === "drums" ? 0.22 : 0.55));
      osc.connect(gain).connect(ctx.destination);
      osc.start(now); osc.stop(now + 0.6);
    }
  }, []);

  const start = async () => {
    if (!audioRef.current) audioRef.current = new AudioContext();
    await audioRef.current.resume().catch(() => undefined);
    setPlaying(true); mark("conducted");
    let b = 0;
    const tick = () => {
      playBeat(b); setBeat(b); b += 1;
      timerRef.current = window.setTimeout(tick, 60000 / tempoRef.current);
    };
    tick();
  };
  const stop = () => { window.clearTimeout(timerRef.current); setPlaying(false); };
  useEffect(() => () => { window.clearTimeout(timerRef.current); }, []);

  const stopCam = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null; setCamOn(false);
  }, []);
  useEffect(() => () => stopCam(), [stopCam]);

  const startCam = async () => {
    setErr("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("no-camera");
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setCamOn(true); mark("camera");
      // Motion-energy conducting: frame differencing on a tiny canvas;
      // rhythmic hand waves create energy peaks whose spacing sets tempo.
      const canvas = document.createElement("canvas");
      canvas.width = 48; canvas.height = 36;
      const cx = canvas.getContext("2d", { willReadFrequently: true });
      let prev: Uint8ClampedArray | null = null;
      const sample = () => {
        if (!streamRef.current || !videoRef.current || !cx) return;
        const video = videoRef.current;
        if (video.videoWidth) {
          cx.drawImage(video, 0, 0, 48, 36);
          const data = cx.getImageData(0, 0, 48, 36).data;
          if (prev) {
            let energy = 0;
            for (let i = 0; i < data.length; i += 16) {
              energy += Math.abs((data[i] ?? 0) - (prev[i] ?? 0));
            }
            const now = performance.now();
            if (energy > 2600 && now - motionRef.current.last > 320) {
              motionRef.current.last = now;
              const peaks = [...motionRef.current.peaks.filter((t) => now - t < 6000), now];
              motionRef.current.peaks = peaks;
              if (peaks.length >= 3) {
                const gaps = peaks.slice(1).map((t, i) => t - (peaks[i] ?? t));
                const avg = gaps.reduce((s, g) => s + g, 0) / gaps.length;
                const bpm = Math.round(60000 / avg);
                if (bpm >= 50 && bpm <= 170) { setTempo(bpm); mark("tempo-cam"); }
              }
            }
          }
          prev = data;
        }
        window.setTimeout(sample, 110);
      };
      sample();
    } catch {
      stopCam();
      setErr(L(lang,
        "تعذّر فتح الكاميرا — اسمح بها من إعدادات الموقع، أو قُد الأوركسترا بمنزلق السرعة تحت.",
        "Camera could not open — allow it in site settings, or conduct with the tempo slider below."));
    }
  };

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="قائد أوركسترا بالكاميرا" titleEn="Camera Orchestra Conductor"
      icon={<Music className="h-5 w-5" />}
      introAr="حرّك إيدك قدام الكاميرا بإيقاع منتظم والأوركسترا هتمشي على سرعتك: كمانات ونحاسيات وفلوتات وطبول حقيقية الصوت من جهازك — أو قُد بمنزلق السرعة."
      introEn="Wave your hand rhythmically at the camera and the orchestra follows your tempo: violins, brass, flutes and drums synthesized live on your device — or conduct with the tempo slider."
      badgeAr="مايسترو الأوركسترا" badgeEn="Orchestra Maestro"
      challenges={challengesOf([
        ["conducted", "شغّل الأوركسترا وقُدها", "Start and conduct the orchestra"],
        ["camera", "افتح كاميرا القيادة", "Open the conducting camera"],
        ["tempo-cam", "غيّر السرعة بحركة إيدك", "Change tempo with your hand"],
        ["sections", "شغّل أقسام الأوركسترا الأربعة", "Play all four orchestra sections"],
      ])}
      learnCards={cards([
        ["المايسترو", "The conductor", "قائد الأوركسترا لا يعزف آلة؛ عصاه توحّد إيقاع مئات العازفين وتعبيرهم.", "The conductor plays no instrument; the baton unifies hundreds of players' tempo and expression."],
        ["السرعة BPM", "Tempo in BPM", "سرعة الموسيقى بتتقاس بالنبضات في الدقيقة: ٦٠ بطيئة كدقات القلب، ١٢٠ سريعة راقصة.", "Tempo is beats per minute: 60 is heartbeat-slow, 120 is dance-fast."],
        ["أقسام الأوركسترا", "Orchestra sections", "وتريات ونحاسيات وخشبيات وإيقاع — كل قسم له لون صوتي ودور في اللوحة.", "Strings, brass, woodwind and percussion — each with its own colour and role."],
        ["الصوت المُركّب", "Synthesized sound", "جهازك بيصنع النغمات بموجات رياضية: جيبية للفلوت ومنشارية للكمان.", "Your device makes notes from maths waves: sine for flute, sawtooth for violin."],
        ["الإيقاع والحركة", "Rhythm and motion", "الكاميرا بتحسب طاقة الحركة بين الصور المتتالية وتستنتج نبض إيدك.", "The camera measures motion energy between frames and infers your hand's pulse."],
        ["القيادة تعبير", "Conducting is expression", "إيد أعلى يعني صوت أقوى، وحركة أنعم يعني لحن أرق — المايسترو يرسم الموسيقى بجسمه.", "Higher hand, louder sound; smoother motion, gentler line — the maestro paints music with the body."],
      ])}
      quiz={makeQuiz([
        ["سرعة الموسيقى بتتقاس بـ؟", "Tempo is measured in…", "نبضات في الدقيقة BPM", "Beats per minute (BPM)", "كيلومترات", "Kilometres", "درجات حرارة", "Degrees", "كيلوجرامات", "Kilograms", "٦٠ بطيئة و١٢٠ سريعة.", "60 slow, 120 fast."],
        ["المايسترو بيعمل إيه؟", "The conductor…", "يوحّد الإيقاع والتعبير", "Unifies tempo and expression", "يعزف كل الآلات", "Plays every instrument", "يغني", "Sings", "يرقص", "Dances", "عصا القيادة لغة.", "The baton is a language."],
        ["أقسام الأوركسترا الأساسية؟", "Main orchestra sections?", "وتريات ونحاسيات وخشبيات وإيقاع", "Strings, brass, woodwind, percussion", "بيانو فقط", "Piano only", "غناء فقط", "Singing only", "طبول فقط", "Drums only", "أربعة ألوان صوتية.", "Four sound colours."],
        ["الكاميرا بتقيس إيقاع إيدك بـ؟", "The camera measures your hand rhythm by…", "طاقة الحركة بين الصور", "Motion energy between frames", "لون الملابس", "Clothes colour", "الصوت", "Sound", "الحرارة", "Heat", "فرق الصور المتتالية.", "Frame differencing."],
        ["موجة الفلوت الصوتية؟", "A flute's wave is…", "جيبية ناعمة", "A smooth sine", "مربعة حادة", "A harsh square", "ضوضاء", "Noise", "صمت", "Silence", "أنقى الأصوات.", "The purest tone."],
        ["إيد المايسترو الأعلى تعني؟", "A higher conducting hand means…", "صوتًا أقوى", "Louder sound", "نهاية الحفلة", "Concert over", "استراحة", "A break", "تغيير الآلات", "Change instruments", "لغة جسم موسيقية.", "Musical body language."],
        ["الكمان من قسم؟", "The violin belongs to…", "الوتريات", "Strings", "النحاسيات", "Brass", "الإيقاع", "Percussion", "الخشبيات", "Woodwind", "أوتار وقوس.", "Strings and bow."],
        ["نبض ٦٠ BPM يشبه؟", "60 BPM resembles…", "دقات القلب في الراحة", "A resting heartbeat", "سباق سيارات", "A car race", "مطرًا غزيرًا", "Heavy rain", "رعدًا", "Thunder", "نبضة كل ثانية.", "One beat per second."],
      ])}
      kind="orchestracam"
      quizIntroAr="٨ أسئلة عن قيادة الأوركسترا — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on conducting — 2 points per correct answer."
      footnoteAr="الأصوات مركبة رياضيًا على جهازك، وقياس الإيقاع بتحليل حركة الكاميرا محليًا — صورتك لا تغادر الموبايل."
      footnoteEn="Sounds are mathematically synthesized on your device; tempo is measured by local camera-motion analysis — your image never leaves the phone.">
      <StationShell icon={<Music className="h-5 w-5" />} title={L(lang, "منصة القيادة", "Conductor's podium")}>
        <div className="mt-3 grid gap-3">
          <div className="relative overflow-hidden rounded-3xl bg-black" style={{ minHeight: 200 }}>
            <video ref={videoRef} playsInline muted
              aria-label={L(lang, "كاميرا قيادة الأوركسترا", "Conducting camera")}
              className="h-56 w-full object-cover" style={{ transform: "scaleX(-1)" }} />
            {!camOn && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center">
                <Camera className="h-10 w-10 text-white/80" />
                <p className="font-display font-bold text-white">
                  {L(lang, "افتح الكاميرا وحرّك إيدك بإيقاع منتظم", "Open the camera and wave rhythmically")}
                </p>
              </div>
            )}
            <span className="absolute bottom-3 start-3 rounded-full bg-black/65 px-3 py-1 font-display font-black text-white" role="status">
              {fmtNum(lang, tempo)} BPM
            </span>
            <span className="absolute bottom-3 end-3 flex gap-1" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className="block h-3 w-3 rounded-full transition-all"
                  style={{ background: playing && beat % 4 === i ? "var(--gold)" : "rgba(255,255,255,0.35)" }} />
              ))}
            </span>
          </div>
          {err && <p className="rounded-2xl px-3 py-2 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">{err}</p>}
          <div className="grid grid-cols-2 gap-2">
            {INSTRUMENTS.map((inst) => {
              const on = active.includes(inst.id);
              return (
                <button key={inst.id} type="button" aria-pressed={on}
                  onClick={() => {
                    const next = on ? active.filter((x) => x !== inst.id) : [...active, inst.id];
                    setActive(next);
                    if (next.length >= 4) mark("sections");
                  }}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 font-display font-bold text-ink transition active:scale-[0.99]"
                  style={{
                    borderColor: on ? "var(--accent)" : "var(--border)",
                    background: on ? "var(--accent-soft)" : "var(--bg)",
                  }}>
                  <Music className="h-5 w-5 text-accent" />{L(lang, inst.ar, inst.en)}
                  {on && <Check className="h-4 w-4" style={{ color: "var(--good)" }} />}
                </button>
              );
            })}
          </div>
          <SliderRow label={L(lang, "سرعة الإيقاع", "Tempo")} value={`${fmtNum(lang, tempo)} BPM`}
            min={50} max={170} step={1} val={tempo} set={setTempo}
            ariaLabel={L(lang, "سرعة الإيقاع", "Tempo")} />
          <div className="grid grid-cols-2 gap-2">
            {playing ? (
              <BigBtn tone="plain" onClick={stop}><Pause className="h-5 w-5" />{L(lang, "أوقف الأوركسترا", "Stop the orchestra")}</BigBtn>
            ) : (
              <BigBtn onClick={() => void start()}><Play className="h-5 w-5" />{L(lang, "شغّل الأوركسترا", "Start the orchestra")}</BigBtn>
            )}
            {camOn ? (
              <BigBtn tone="plain" onClick={stopCam}><Pause className="h-5 w-5" />{L(lang, "إيقاف الكاميرا", "Stop camera")}</BigBtn>
            ) : (
              <BigBtn tone="gold" onClick={() => void startCam()}><Camera className="h-5 w-5" />{L(lang, "قُد بالكاميرا", "Conduct by camera")}</BigBtn>
            )}
          </div>
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٥) مزارع ذكي — Smart Farmer (seasons & weather)
// ============================================================
const CROPS = [
  { id: "wheat", ar: "القمح", en: "Wheat", seasonAr: "شتوي (نوفمبر–أبريل)", seasonEn: "Winter (Nov–Apr)", base: 2600, waterNeed: 450 },
  { id: "cotton", ar: "القطن طويل التيلة", en: "Long-staple cotton", seasonAr: "صيفي (مارس–سبتمبر)", seasonEn: "Summer (Mar–Sep)", base: 1200, waterNeed: 700 },
  { id: "rice", ar: "الأرز", en: "Rice", seasonAr: "صيفي (مايو–أكتوبر)", seasonEn: "Summer (May–Oct)", base: 4000, waterNeed: 1200 },
  { id: "tomato", ar: "الطماطم", en: "Tomatoes", seasonAr: "طوال السنة تقريبًا", seasonEn: "Almost year-round", base: 20000, waterNeed: 600 },
];

export function SmartFarmerScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-smartfarmer-v1");
  const [cropId, setCropId] = useState("wheat");
  const [month, setMonth] = useState(0);
  const [moisture, setMoisture] = useState(55);
  const [fertilizer, setFertilizer] = useState(60);
  const [pests, setPests] = useState(0);
  const [weather, setWeather] = useState<"sunny" | "cloudy" | "rain" | "heat">("sunny");
  const [harvest, setHarvest] = useState<number | null>(null);
  const crop = CROPS.find((c) => c.id === cropId) ?? CROPS[0]!;
  const stage = month < 2 ? L(lang, "إنبات", "Germination") : month < 4 ? L(lang, "نمو خضري", "Vegetative growth")
    : month < 5 ? L(lang, "إزهار", "Flowering") : L(lang, "نضج وحصاد", "Ripening & harvest");
  const nextMonth = () => {
    if (month >= 6) return;
    const roll = Math.random();
    const w = roll < 0.45 ? "sunny" : roll < 0.7 ? "cloudy" : roll < 0.88 ? "rain" : "heat";
    setWeather(w);
    setMoisture((m) => Math.max(0, Math.min(100, m + (w === "rain" ? 28 : w === "heat" ? -22 : w === "sunny" ? -12 : -5))));
    if (Math.random() < 0.35) setPests((x) => Math.min(60, x + 12));
    setMonth((m) => m + 1);
    mark("season");
  };
  const irrigate = () => { setMoisture((m) => Math.min(100, m + 35)); mark("irrigated"); };
  const spray = () => { setPests(0); mark("protected"); };
  const doHarvest = () => {
    const waterPct = Math.round(moisture * 1.6);
    const y = cropYield(crop.base, waterPct, fertilizer, pests);
    setHarvest(y); mark("harvested");
    if (y >= crop.base * 0.9) mark("bumper");
  };
  const reset = (id: string) => {
    setCropId(id); setMonth(0); setMoisture(55); setPests(0); setHarvest(null); setWeather("sunny");
  };
  const weatherLabel = {
    sunny: L(lang, "مشمس", "Sunny"), cloudy: L(lang, "غائم", "Cloudy"),
    rain: L(lang, "مطر", "Rain"), heat: L(lang, "موجة حر", "Heat wave"),
  }[weather];

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="مزارع ذكي" titleEn="Smart Farmer"
      icon={<Sprout className="h-5 w-5" />}
      introAr="ازرع قمحًا أو قطنًا أو أرزًا أو طماطم في أرض مصرية: تابع طقس كل شهر ورطوبة التربة والآفات، قرر الري والتسميد والمكافحة، واحصد محصولك في النهاية."
      introEn="Grow wheat, cotton, rice or tomatoes on Egyptian land: follow each month's weather, soil moisture and pests, decide irrigation, fertiliser and protection, and harvest at the end."
      badgeAr="المزارع الذكي" badgeEn="Smart Farmer"
      challenges={challengesOf([
        ["season", "عدّي شهرًا من الموسم", "Advance a month of the season"],
        ["irrigated", "اروِ أرضك في الوقت الصح", "Irrigate at the right time"],
        ["protected", "كافح الآفات قبل ما تاكل المحصول", "Control pests before they eat the crop"],
        ["bumper", "احصد محصولًا وفيرًا (٩٠٪+)", "Harvest a bumper crop (90%+)"],
      ])}
      learnCards={cards([
        ["مواسم مصر الزراعية", "Egypt's farming seasons", "شتوي (قمح وفول) وصيفي (قطن وأرز) ونيلي — النيل والشمس بيحددوا التقويم.", "Winter (wheat, beans), summer (cotton, rice) and Nili seasons — Nile and sun set the calendar."],
        ["رطوبة التربة", "Soil moisture", "النبات بيشرب من التربة؛ عطش طويل يذبّل، وماء زائد يخنق الجذور.", "Plants drink from soil; long thirst wilts, excess water suffocates roots."],
        ["الأسمدة والنيتروجين", "Fertiliser & nitrogen", "النيتروجين بيبني الورق الأخضر، لكن زيادته تلوث الماء وتهدر الفلوس.", "Nitrogen builds green leaves, but excess pollutes water and wastes money."],
        ["الآفات والمكافحة", "Pests & control", "دودة ورق القطن عدوة تاريخية؛ المكافحة المبكرة والمتكاملة تحمي المحصول والبيئة.", "Cotton leafworm is a historic enemy; early integrated control protects crop and environment."],
        ["الري بالتنقيط", "Drip irrigation", "نقطة ماء عند كل نبات توفر نص ماء الري بالغمر — مستقبل زراعة مصر.", "A drop at each plant saves half of flood irrigation's water — Egypt's farming future."],
        ["القطن المصري", "Egyptian cotton", "قطننا طويل التيلة الأشهر عالميًا لجودته — «الذهب الأبيض» من أيام محمد علي.", "Our long-staple cotton is world-famous for quality — 'white gold' since Muhammad Ali."],
      ])}
      quiz={makeQuiz([
        ["القمح محصول؟", "Wheat is a…", "شتوي", "Winter crop", "صيفي", "Summer crop", "نيلي فقط", "Nili only", "لا يُزرع في مصر", "Not grown in Egypt", "يُزرع نوفمبر ويُحصد أبريل.", "Sown November, harvested April."],
        ["القطن المصري مشهور بـ؟", "Egyptian cotton is famous for…", "طول التيلة والجودة", "Long staple and quality", "لونه الأحمر", "Red colour", "رخصه الشديد", "Extreme cheapness", "طعمه", "Taste", "الذهب الأبيض.", "White gold."],
        ["رطوبة التربة القليلة جدًا تسبب؟", "Very low soil moisture causes…", "ذبول النبات", "Wilting", "نمو أسرع", "Faster growth", "إزهار مبكر دائمًا", "Always early flowering", "لا شيء", "Nothing", "العطش يقتل المحصول.", "Thirst kills crops."],
        ["النيتروجين في السماد يبني؟", "Fertiliser nitrogen builds…", "الورق الأخضر", "Green leaves", "الجذور فقط", "Roots only", "الثمار فقط", "Fruit only", "البذور فقط", "Seeds only", "عنصر النمو الخضري.", "The vegetative growth element."],
        ["الري بالتنقيط يوفر حوالي؟", "Drip irrigation saves about…", "نصف ماء الغمر", "Half of flood water", "لا يوفر", "Nothing", "كل الماء", "All the water", "١٪ فقط", "Only 1%", "ماء عند كل نبات.", "Water at each plant."],
        ["دودة ورق القطن؟", "Cotton leafworm is…", "آفة خطيرة على القطن", "A serious cotton pest", "نحلة نافعة", "A useful bee", "سماد طبيعي", "Natural fertiliser", "طائر", "A bird", "عدوة تاريخية للمحصول.", "A historic crop enemy."],
        ["المطر في موسم النمو؟", "Rain in the growing season…", "يرفع رطوبة التربة", "Raises soil moisture", "يجفف التربة", "Dries soil", "يقتل كل النبات", "Kills all plants", "لا تأثير", "No effect", "ماء مجاني من السماء.", "Free water from the sky."],
        ["الأرز يحتاج ماء؟", "Rice needs…", "كثيرًا — يُغمر بالماء", "Lots — it is flooded", "قليلًا جدًا", "Very little", "لا ماء", "No water", "ماء مالح", "Salt water", "أكثر المحاصيل عطشًا.", "The thirstiest crop."],
      ])}
      kind="smartfarmer"
      quizIntroAr="٨ أسئلة عن الزراعة الذكية — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on smart farming — 2 points per correct answer."
      footnoteAr="نموذج تعليمي مبسط لعلاقات حقيقية: رطوبة التربة والسماد والآفات والمحصول، بمواسم مصر الزراعية."
      footnoteEn="A simplified teaching model of real relationships: soil moisture, fertiliser, pests and yield, in Egypt's farming seasons.">
      <StationShell icon={<Wheat className="h-5 w-5" />} title={L(lang, "أرضك الزراعية", "Your farmland")}>
        <div className="mt-3 grid gap-3">
          <ChipRow lang={lang} ariaLabel={L(lang, "اختر المحصول", "Choose the crop")} value={cropId} set={reset}
            options={CROPS.map((c) => ({ id: c.id, ar: c.ar, en: c.en }))} />
          <div className="relative overflow-hidden rounded-3xl p-4 text-white"
            style={{ background: weather === "rain" ? "linear-gradient(180deg,#64748b,#334155)" : weather === "heat" ? "linear-gradient(180deg,#f59e0b,#b45309)" : "linear-gradient(180deg,#38bdf8,#15803d)" }}>
            <div className="flex items-start justify-between">
              <div>
                <p className="font-display text-xl font-black">{L(lang, crop.ar, crop.en)}</p>
                <p className="text-sm font-bold opacity-90">{L(lang, crop.seasonAr, crop.seasonEn)}</p>
              </div>
              {weather === "rain" ? <CloudRain className="h-10 w-10" /> : <Sprout className="h-10 w-10" />}
            </div>
            <div className="mt-6 flex items-end justify-center gap-2" aria-hidden="true">
              {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                <span key={i} className="block rounded-t-full bg-green-300 transition-all duration-700"
                  style={{ width: 14, height: 12 + month * 13 + (i % 3) * 6, opacity: pests > 30 ? 0.45 : 0.95 }} />
              ))}
            </div>
            <p className="mt-3 text-center font-display font-bold" role="status">
              {L(lang, `الشهر ${fmtNum(lang, month)} من ٦ — ${stage} — الطقس: ${weatherLabel}`,
                `Month ${month} of 6 — ${stage} — Weather: ${weatherLabel}`)}
            </p>
          </div>
          <Meter label={L(lang, "رطوبة التربة", "Soil moisture")} pct={moisture}
            color={moisture >= 35 && moisture <= 85 ? "var(--good)" : "var(--bad)"}
            right={`${fmtNum(lang, Math.round(moisture))}%`} />
          <Meter label={L(lang, "خطر الآفات", "Pest pressure")} pct={pests}
            color={pests > 25 ? "var(--bad)" : "var(--gold)"}
            right={`${fmtNum(lang, pests)}%`} />
          <SliderRow label={L(lang, "السماد النيتروجيني", "Nitrogen fertiliser")} value={`${fmtNum(lang, fertilizer)} ${L(lang, "كجم/فدان", "kg/feddan")}`}
            min={0} max={200} step={10} val={fertilizer} set={setFertilizer}
            ariaLabel={L(lang, "السماد النيتروجيني", "Nitrogen fertiliser")} />
          {harvest === null ? (
            <>
              <div className="grid grid-cols-3 gap-2">
                <BigBtn tone="plain" onClick={irrigate}><Droplets className="h-5 w-5" />{L(lang, "اروِ", "Irrigate")}</BigBtn>
                <BigBtn tone="plain" onClick={spray} disabled={pests === 0}><Bug className="h-5 w-5" />{L(lang, "كافح الآفات", "Control pests")}</BigBtn>
                <BigBtn onClick={nextMonth} disabled={month >= 6}>{L(lang, "الشهر اللي بعده", "Next month")}</BigBtn>
              </div>
              <BigBtn tone="gold" onClick={doHarvest} disabled={month < 4}>
                <Wheat className="h-5 w-5" />{month < 4 ? L(lang, "الحصاد بعد الشهر الرابع", "Harvest after month 4") : L(lang, "احصد المحصول", "Harvest the crop")}
              </BigBtn>
            </>
          ) : (
            <div className="pop-in grid gap-2">
              <p className="rounded-2xl px-4 py-3 text-center font-display font-bold leading-relaxed"
                style={{ background: harvest >= crop.base * 0.9 ? "var(--good-soft)" : "var(--gold-soft)", color: "var(--text)" }} role="status">
                {L(lang, `حصادك: ${fmtNum(lang, harvest)} كجم/فدان من ${L(lang, crop.ar, crop.en)}`,
                  `Your harvest: ${harvest.toLocaleString()} kg/feddan of ${crop.en}`)}
                <br />
                {harvest >= crop.base * 0.9
                  ? L(lang, "محصول وفير يا مزارع ذكي!", "A bumper crop, smart farmer!")
                  : harvest >= crop.base * 0.55
                    ? L(lang, "محصول متوسط — ظبط الري والآفات الموسم الجاي.", "A middling crop — tune irrigation and pests next season.")
                    : L(lang, "محصول ضعيف — راجع رطوبة التربة والمكافحة.", "A weak crop — review soil moisture and pest control.")}
              </p>
              <BigBtn tone="plain" onClick={() => reset(cropId)}><RotateCcw className="h-5 w-5" />{L(lang, "موسم جديد", "New season")}</BigBtn>
            </div>
          )}
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٦) طيار مقاتل تعليمي — Fighter Pilot (flight physics)
// ============================================================
export function FighterPilotScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-fighterpilot-v1");
  const [speed, setSpeed] = useState(70);
  const [wing, setWing] = useState(30);
  const [cl, setCl] = useState(0.8);
  const [altitude, setAltitude] = useState(0);
  const [mission, setMission] = useState<"ground" | "flying" | "landed" | "stalled">("ground");
  const [log, setLog] = useState<string[]>([]);
  const weightKg = 10000;
  const lift = liftNewtons(speed, wing, cl);
  const weight = weightKg * 9.81;
  const stall = stallSpeedMs(weightKg, wing);
  const gForce = 1 + (speed * speed) / (9.81 * 400);
  const takeoff = () => {
    if (lift < weight) {
      setMission("stalled");
      setLog((l) => [L(lang, `الرفع ${fmtNum(lang, Math.round(lift / 1000))} كيلونيوتن أقل من الوزن ${fmtNum(lang, Math.round(weight / 1000))} — الطيارة مش هتطير. زوّد السرعة أو الجناح أو زاوية الهجوم.`,
        `Lift ${Math.round(lift / 1000)} kN is below weight ${Math.round(weight / 1000)} kN — she will not fly. Add speed, wing or angle of attack.`), ...l]);
      return;
    }
    setMission("flying"); setAltitude(3000); mark("takeoff");
    setLog((l) => [L(lang, `إقلاع ناجح! الرفع غلب الوزن وطلعت لارتفاع ٣٠٠٠ متر بسرعة ${fmtNum(lang, Math.round(speed * 3.6))} كم/ساعة.`,
      `Successful takeoff! Lift beat weight; climbing to 3,000 m at ${Math.round(speed * 3.6)} km/h.`), ...l]);
  };
  const manoeuvre = () => {
    if (mission !== "flying") return;
    if (speed < stall * 1.15) {
      setMission("stalled"); setAltitude(0);
      setLog((l) => [L(lang, "انهيار هوائي! السرعة قريبة من سرعة الانهيار والمناورة أسقطت الطيارة — ادفع المحرك قبل المناورة دائمًا.",
        "Stall! Speed was near stall speed and the manoeuvre dropped the jet — always add power before manoeuvring."), ...l]);
      return;
    }
    mark("manoeuvre");
    setLog((l) => [L(lang, `مناورة ناجحة بقوة ${gForce.toFixed(1)}G — جسمك حس بوزنه مضاعف ${gForce.toFixed(1)} مرات.`,
      `Manoeuvre complete at ${gForce.toFixed(1)}G — your body felt ${gForce.toFixed(1)}× its weight.`), ...l]);
    if (gForce >= 4) mark("highg");
  };
  const land = () => {
    if (mission !== "flying") return;
    if (speed > stall * 1.6) {
      setLog((l) => [L(lang, "سريع جدًا للهبوط! قلّل السرعة لحوالي ١٫٣ ضعف سرعة الانهيار وحاول تاني.",
        "Too fast to land! Slow to about 1.3× stall speed and retry."), ...l]);
      return;
    }
    setMission("landed"); setAltitude(0); mark("landed");
    setLog((l) => [L(lang, "هبوط ناعم وآمن يا كابتن — مهمة كاملة من الإقلاع للهبوط.", "Smooth safe landing, Captain — a complete mission, takeoff to touchdown."), ...l]);
  };

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="طيار مقاتل تعليمي" titleEn="Fighter Pilot (Flight Physics)"
      icon={<Plane className="h-5 w-5" />}
      introAr="اقعد في قمرة طيارة مقاتلة واتعلم فيزياء الطيران الحقيقية: قوة الرفع وسرعة الانهيار وقوى G — أقلع وناور واهبط بقوانين برنولي ونيوتن، مش بالحظ."
      introEn="Sit in a fighter cockpit and learn real flight physics: lift, stall speed and G-forces — take off, manoeuvre and land by Bernoulli and Newton, not luck."
      badgeAr="طيار المقاتلات" badgeEn="Fighter Pilot"
      challenges={challengesOf([
        ["takeoff", "أقلع بنجاح بقوة رفع كافية", "Take off with enough lift"],
        ["manoeuvre", "نفّذ مناورة جوية ناجحة", "Fly a successful manoeuvre"],
        ["highg", "ناور بقوة ٤G أو أكثر", "Manoeuvre at 4G or more"],
        ["landed", "اهبط بسلام في نهاية المهمة", "Land safely to end the mission"],
      ])}
      learnCards={cards([
        ["قوة الرفع", "Lift force", "الرفع = ½ × كثافة الهواء × السرعة² × مساحة الجناح × معامل الرفع — السرعة أهم عامل لأنها مربعة.", "Lift = ½ × air density × speed² × wing area × lift coefficient — speed matters most because it is squared."],
        ["مبدأ برنولي", "Bernoulli's principle", "الهواء فوق الجناح أسرع فضغطه أقل، وتحت الجناح أبطأ فضغطه أعلى — الفرق بيرفع الطيارة.", "Air over the wing is faster, so pressure is lower; below it is slower and pressure higher — the difference lifts the plane."],
        ["الانهيار الهوائي", "The stall", "لو السرعة قلّت أو زاوية الهجوم زادت عن حدها، الرفع بينهار فجأة والطيارة بتقع.", "Too slow, or angle of attack too high, and lift collapses suddenly — the plane drops."],
        ["قوى G", "G-forces", "في المناورة جسم الطيار بيحس بوزنه مضاعفًا؛ ٩G يعني ٩ أضعاف وزنك وبدلة خاصة للتحمل.", "In manoeuvres the pilot feels multiplied weight; 9G means nine times your weight, needing a special suit."],
        ["أربع قوى للطيران", "Four forces of flight", "رفع ضد وزن، ودفع ضد سحب — الطيران المستقيم توازن بين الأربعة.", "Lift vs weight, thrust vs drag — straight flight balances all four."],
        ["سرعة الصوت", "Speed of sound", "ماخ ١ = ١٢٣٥ كم/ساعة عند سطح البحر؛ المقاتلات الحديثة بتعدي ماخ ٢.", "Mach 1 = 1,235 km/h at sea level; modern fighters exceed Mach 2."],
      ])}
      quiz={makeQuiz([
        ["أهم عامل في قوة الرفع؟", "The biggest factor in lift?", "السرعة لأنها مربعة", "Speed, because it is squared", "لون الطيارة", "Plane colour", "عدد الركاب", "Passenger count", "الطقس فقط", "Weather only", "الرفع يتناسب مع مربع السرعة.", "Lift scales with speed squared."],
        ["الانهيار الهوائي بيحصل لما؟", "A stall happens when…", "السرعة تقل أو زاوية الهجوم تزيد عن الحد", "Speed drops or angle of attack exceeds the limit", "الوقود يزيد", "Fuel increases", "الجناح يكبر", "The wing grows", "الطيار ينام", "The pilot sleeps", "الرفع بينهار فجأة.", "Lift collapses suddenly."],
        ["قوى الطيران الأربعة؟", "The four forces of flight?", "رفع ووزن ودفع وسحب", "Lift, weight, thrust, drag", "نار وماء وهواء وتراب", "Fire, water, air, earth", "سرعة ووقت ومسافة وكتلة", "Speed, time, distance, mass", "ضغط وحرارة ورطوبة ورياح", "Pressure, heat, humidity, wind", "توازن الأربعة = طيران مستقيم.", "Balanced four = straight flight."],
        ["ماخ ١ يساوي حوالي؟", "Mach 1 is about…", "١٢٣٥ كم/ساعة", "1,235 km/h", "١٠٠ كم/ساعة", "100 km/h", "٥٠٠٠ كم/ساعة", "5,000 km/h", "٣٠٠ كم/ساعة", "300 km/h", "سرعة الصوت عند سطح البحر.", "Speed of sound at sea level."],
        ["برنولي بيقول الهواء الأسرع ضغطه؟", "Bernoulli: faster air has…", "ضغط أقل", "Lower pressure", "ضغط أعلى", "Higher pressure", "نفس الضغط", "Same pressure", "لا ضغط", "No pressure", "فوق الجناح أسرع فأقل ضغطًا.", "Over the wing: faster, lower pressure."],
        ["قوة ٤G تعني جسمك يحس بـ؟", "4G means your body feels…", "أربعة أضعاف وزنك", "Four times your weight", "ربع وزنك", "A quarter of your weight", "نفس الوزن", "The same weight", "لا وزن", "No weight", "بدلة G بتساعد الطيار.", "The G-suit helps the pilot."],
        ["الهبوط الآمن سرعته حوالي؟", "Safe landing speed is about…", "١٫٣ ضعف سرعة الانهيار", "1.3× stall speed", "ضعف سرعة الانهيار", "2× stall speed", "سرعة الانهيار بالظبط", "Exactly stall speed", "أقصى سرعة", "Maximum speed", "هامش أمان فوق الانهيار.", "A safety margin above stall."],
        ["جناح أكبر يعني؟", "A bigger wing means…", "رفع أكبر وسرعة انهيار أقل", "More lift, lower stall speed", "رفع أقل", "Less lift", "لا تغيير", "No change", "سحب أقل دائمًا", "Always less drag", "مساحة أكبر تحمل أكثر.", "More area carries more."],
      ])}
      kind="fighterpilot"
      quizIntroAr="٨ أسئلة عن فيزياء الطيران — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on flight physics — 2 points per correct answer."
      footnoteAr="معادلات رفع وانهيار حقيقية لطائرة وزنها ١٠ أطنان؛ المناورة وقوى G نموذج تعليمي مبسط."
      footnoteEn="Real lift and stall equations for a 10-tonne jet; manoeuvre G-forces are a simplified teaching model.">
      <StationShell icon={<Plane className="h-5 w-5" />} title={L(lang, "قمرة القيادة", "The cockpit")}>
        <div className="mt-3 grid gap-3">
          <div className="relative overflow-hidden rounded-3xl p-4 text-white"
            style={{ background: altitude > 0 ? "linear-gradient(180deg,#0c4a6e,#38bdf8)" : "linear-gradient(180deg,#38bdf8,#bae6fd)" }}>
            <div className="flex items-center justify-between">
              <Plane className="h-12 w-12 transition-all duration-700"
                style={{ transform: `translateY(${altitude > 0 ? -18 : 14}px) rotate(${mission === "stalled" ? 24 : -6}deg)` }} />
              <div className="text-end">
                <p className="font-display text-2xl font-black" role="status">{fmtNum(lang, Math.round(speed * 3.6))} {L(lang, "كم/ساعة", "km/h")}</p>
                <p className="text-sm font-bold opacity-90">
                  {L(lang, `الارتفاع ${fmtNum(lang, altitude)} متر · ماخ ${(speed / 343).toFixed(2)}`,
                    `Altitude ${altitude.toLocaleString()} m · Mach ${(speed / 343).toFixed(2)}`)}
                </p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-white/20 px-2 py-2">
                <span className="block text-[11px] font-bold">{L(lang, "قوة الرفع", "Lift")}</span>
                <span className="block font-display font-black">{fmtNum(lang, Math.round(lift / 1000))} kN</span>
              </div>
              <div className="rounded-2xl bg-white/20 px-2 py-2">
                <span className="block text-[11px] font-bold">{L(lang, "الوزن", "Weight")}</span>
                <span className="block font-display font-black">{fmtNum(lang, Math.round(weight / 1000))} kN</span>
              </div>
              <div className="rounded-2xl bg-white/20 px-2 py-2">
                <span className="block text-[11px] font-bold">{L(lang, "سرعة الانهيار", "Stall speed")}</span>
                <span className="block font-display font-black">{fmtNum(lang, Math.round(stall * 3.6))} {L(lang, "كم/س", "km/h")}</span>
              </div>
            </div>
          </div>
          <Meter label={L(lang, "الرفع مقابل الوزن", "Lift vs weight")} pct={Math.min(100, lift / weight * 100)}
            color={lift >= weight ? "var(--good)" : "var(--bad)"}
            right={lift >= weight ? L(lang, "يكفي للطيران", "Enough to fly") : L(lang, "لا يكفي", "Not enough")} />
          <SliderRow label={L(lang, "سرعة الطيارة", "Airspeed")} value={`${fmtNum(lang, Math.round(speed * 3.6))} ${L(lang, "كم/ساعة", "km/h")}`}
            min={30} max={340} step={2} val={speed} set={setSpeed} ariaLabel={L(lang, "سرعة الطيارة", "Airspeed")} />
          <SliderRow label={L(lang, "مساحة الجناح", "Wing area")} value={`${fmtNum(lang, wing)} ${L(lang, "م²", "m²")}`}
            min={15} max={60} step={1} val={wing} set={setWing} ariaLabel={L(lang, "مساحة الجناح", "Wing area")} />
          <SliderRow label={L(lang, "معامل الرفع (زاوية الهجوم)", "Lift coefficient (angle of attack)")} value={cl.toFixed(2)}
            min={0.2} max={1.6} step={0.05} val={cl} set={setCl} ariaLabel={L(lang, "معامل الرفع", "Lift coefficient")} />
          <div className="grid grid-cols-3 gap-2">
            <BigBtn onClick={takeoff} disabled={mission === "flying"}>{L(lang, "أقلع", "Take off")}</BigBtn>
            <BigBtn tone="gold" onClick={manoeuvre} disabled={mission !== "flying"}>{L(lang, "ناور", "Manoeuvre")}</BigBtn>
            <BigBtn tone="plain" onClick={land} disabled={mission !== "flying"}>{L(lang, "اهبط", "Land")}</BigBtn>
          </div>
          {log.length > 0 && (
            <ul className="grid gap-1.5">
              {log.slice(0, 3).map((entry, i) => (
                <li key={i} className="rounded-2xl bg-bg px-3 py-2 text-sm leading-relaxed text-dim" role="status">{entry}</li>
              ))}
            </ul>
          )}
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٧) عالم آثار — Archaeologist (pharaonic tomb dig)
// ============================================================
interface DigCell { layer: number; find: { ar: string; en: string; value: number } | null }
const DIG_FINDS = [
  { ar: "جعران ذهبي", en: "Golden scarab", value: 90 },
  { ar: "أوشابتي (تمثال خادم)", en: "Ushabti figure", value: 60 },
  { ar: "إناء كانوبي", en: "Canopic jar", value: 85 },
  { ar: "بردية جنائزية", en: "Funerary papyrus", value: 75 },
  { ar: "قلادة فيروز", en: "Turquoise necklace", value: 70 },
  { ar: "قناع جنائزي صغير", en: "Small funerary mask", value: 95 },
];
function makeDig(): DigCell[] {
  const cells: DigCell[] = Array.from({ length: 24 }, () => ({ layer: 0, find: null }));
  const spots = [2, 5, 9, 13, 17, 21];
  spots.forEach((spot, i) => {
    const cell = cells[spot];
    if (cell) cell.find = DIG_FINDS[i] ?? null;
  });
  return cells;
}

export function ArchaeodigScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-archaeodig-v1");
  const [cells, setCells] = useState<DigCell[]>(() => makeDig());
  const [tool, setTool] = useState<"brush" | "trowel" | "pick">("brush");
  const [found, setFound] = useState<string[]>([]);
  const [damaged, setDamaged] = useState(0);
  const [msg, setMsg] = useState("");
  const dig = (i: number) => {
    const cell = cells[i];
    if (!cell || cell.layer >= 3) return;
    const power = tool === "brush" ? 1 : tool === "trowel" ? 2 : 3;
    const nextLayer = Math.min(3, cell.layer + power);
    const next = cells.map((c, j) => j === i ? { ...c, layer: nextLayer } : c);
    setCells(next);
    mark("dug");
    if (nextLayer >= 3 && cell.find && !found.includes(cell.find.en)) {
      if (tool === "pick") {
        setDamaged((d) => d + 1);
        setMsg(L(lang, `لقيت ${cell.find.ar} لكن الفأس كسر جزءًا منه! الفرشاة أبطأ لكنها تحمي الكنز.`,
          `Found a ${cell.find.en}, but the pickaxe chipped it! The brush is slower but protects treasure.`));
      } else {
        setMsg(L(lang, `اكتشاف! ${cell.find.ar} سليم تمامًا — هيروح المتحف باسم بعثتك.`,
          `Discovery! An intact ${cell.find.en} — it goes to the museum under your expedition's name.`));
        mark("found");
      }
      const merged = [...found, cell.find.en];
      setFound(merged);
      if (merged.length >= DIG_FINDS.length) mark("tomb");
      if (merged.length >= 3 && damaged === 0) mark("careful");
    } else if (nextLayer >= 3) {
      setMsg(L(lang, "رمال وحجارة بس في المربع ده — جرّب مربعًا تاني.", "Only sand and stones in this square — try another."));
    } else {
      setMsg(L(lang, `طبقة ${fmtNum(lang, nextLayer)} من ٣ — كمّل بحذر، الآثار تحت.`, `Layer ${nextLayer} of 3 — continue carefully, antiquities lie below.`));
    }
  };
  const reset = () => { setCells(makeDig()); setFound([]); setDamaged(0); setMsg(""); };

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="عالم آثار" titleEn="Archaeologist"
      icon={<Pickaxe className="h-5 w-5" />}
      introAr="نقّب في مقبرة فرعونية بشبكة حفر علمية: اختار أداتك (فرشاة آمنة، مجرفة أسرع، فأس خطير على الكنوز)، واكتشف ست قطع أثرية وسجّلها للمتحف."
      introEn="Excavate a pharaonic tomb on a scientific dig grid: choose your tool (safe brush, faster trowel, treasure-risking pickaxe), discover six artefacts and register them for the museum."
      badgeAr="مكتشف المقبرة" badgeEn="Tomb Discoverer"
      challenges={challengesOf([
        ["dug", "ابدأ الحفر في أول مربع", "Start digging your first square"],
        ["found", "اكتشف قطعة أثرية سليمة", "Discover an intact artefact"],
        ["careful", "اجمع ٣ قطع بدون أي كسر", "Collect 3 pieces with zero damage"],
        ["tomb", "اكتشف كنوز المقبرة الستة", "Discover all six tomb treasures"],
      ])}
      learnCards={cards([
        ["شبكة الحفر", "The dig grid", "الأثري بيقسم الموقع لمربعات مرقمة عشان يعرف مكان كل قطعة بالظبط — المكان نفسه معلومة.", "Archaeologists grid the site into numbered squares so every object's place is known — location itself is data."],
        ["الطبقات الأرضية", "Stratigraphy", "الأعمق أقدم عادة؛ قراءة الطبقات زي قراءة صفحات كتاب التاريخ من تحت لفوق.", "Deeper is usually older; reading layers is like reading history's pages bottom-up."],
        ["الأدوات الرقيقة", "Delicate tools", "فرشاة ومسطرين صغير بدل الفأس — قطعة عمرها ٣٠٠٠ سنة لا تتحمل العنف.", "Brush and small trowel instead of pickaxe — a 3,000-year-old piece cannot take violence."],
        ["التأريخ بالكربون", "Carbon dating", "قياس الكربون-١٤ المتبقي في المواد العضوية بيحدد عمرها بآلاف السنين.", "Measuring remaining carbon-14 in organic material dates it across millennia."],
        ["الأوشابتي", "Ushabti figures", "تماثيل خادمة صغيرة كانت بتتدفن مع الميت عشان تخدمه في العالم الآخر.", "Small servant figures buried with the dead to serve them in the afterlife."],
        ["المتحف لا السوق", "Museum, not market", "الآثار ملك للبشرية وتاريخ مصر؛ مكانها المتحف لا البيع — والتهريب جريمة.", "Antiquities belong to humanity and Egypt's history; their place is the museum, not sale — smuggling is a crime."],
      ])}
      quiz={makeQuiz([
        ["شبكة الحفر فايدتها؟", "The dig grid's purpose?", "معرفة مكان كل قطعة بالظبط", "Knowing each object's exact place", "تزيين الموقع", "Decorating the site", "تسريع الحفر فقط", "Only faster digging", "منع المطر", "Blocking rain", "المكان معلومة تاريخية.", "Location is historical data."],
        ["الطبقة الأعمق عادة؟", "The deepest layer is usually…", "الأقدم", "The oldest", "الأحدث", "The newest", "الأغلى", "The priciest", "الأخف", "The lightest", "مبدأ التراكب الطبقي.", "The law of superposition."],
        ["أأمن أداة للآثار الهشة؟", "Safest tool for fragile antiquities?", "الفرشاة", "The brush", "الفأس", "The pickaxe", "المطرقة", "The hammer", "الجرافة", "The bulldozer", "بطيئة لكنها تحمي.", "Slow but protective."],
        ["التأريخ بالكربون-١٤ يقيس؟", "Carbon-14 dating measures…", "عمر المواد العضوية", "Age of organic material", "وزن الحجر", "Stone weight", "لون الذهب", "Gold colour", "عمق الحفر", "Dig depth", "نصف عمره ٥٧٣٠ سنة.", "Half-life 5,730 years."],
        ["الأوشابتي كان؟", "An ushabti was…", "تمثال خادم للعالم الآخر", "A servant figure for the afterlife", "عملة", "A coin", "سلاحًا", "A weapon", "إناء ماء", "A water jar", "يخدم الميت في الآخرة.", "Serving the dead beyond."],
        ["مكان القطعة المكتشفة؟", "A discovered artefact belongs in…", "المتحف", "The museum", "السوق", "The market", "بيت المكتشف", "The finder's home", "الخارج", "Abroad", "ملك للبشرية.", "Humanity's property."],
        ["الجعران عند الفراعنة رمز؟", "The scarab symbolised…", "الشمس والبعث", "Sun and rebirth", "الحرب", "War", "الماء", "Water", "النوم", "Sleep", "خنفساء تدفع قرص الشمس.", "The beetle pushing the sun disc."],
        ["الأواني الكانوبية كانت لحفظ؟", "Canopic jars held…", "أحشاء الميت المحنطة", "The mummy's organs", "الذهب", "Gold", "الماء", "Water", "الحبوب", "Grain", "جزء من التحنيط.", "Part of mummification."],
      ])}
      kind="archaeodig"
      quizIntroAr="٨ أسئلة عن علم الآثار — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on archaeology — 2 points per correct answer."
      footnoteAr="حفر تعليمي بشبكة وطبقات حقيقية المبدأ؛ القطع من أشهر أنواع الآثار الفرعونية الجنائزية."
      footnoteEn="A teaching dig on real grid-and-layer principles; finds are classic pharaonic funerary artefact types.">
      <StationShell icon={<Pickaxe className="h-5 w-5" />} title={L(lang, "موقع التنقيب", "Excavation site")}>
        <div className="mt-3 grid gap-3">
          <ChipRow lang={lang} ariaLabel={L(lang, "أداة الحفر", "Digging tool")} value={tool} set={setTool}
            options={[
              { id: "brush", ar: "فرشاة (آمنة، طبقة)", en: "Brush (safe, 1 layer)" },
              { id: "trowel", ar: "مجرفة (طبقتان)", en: "Trowel (2 layers)" },
              { id: "pick", ar: "فأس (سريع، يكسر!)", en: "Pickaxe (fast, breaks!)" },
            ]} />
          <div className="grid grid-cols-6 gap-1.5" role="group" aria-label={L(lang, "شبكة الحفر", "Dig grid")}>
            {cells.map((cell, i) => {
              const done = cell.layer >= 3;
              const hasFind = done && cell.find;
              return (
                <button key={i} type="button" disabled={done} onClick={() => dig(i)}
                  aria-label={L(lang, `مربع حفر ${i + 1}، طبقة ${cell.layer} من ٣`, `Dig square ${i + 1}, layer ${cell.layer} of 3`)}
                  className="flex aspect-square items-center justify-center rounded-xl border text-lg font-black transition active:scale-95 disabled:opacity-100"
                  style={{
                    borderColor: "var(--border)",
                    background: hasFind ? "var(--gold-soft)" : done ? "var(--surface-2)" : ["#fde68a", "#f59e0b", "#b45309"][cell.layer],
                    color: hasFind ? "var(--gold)" : done ? "var(--dim)" : "#78350f",
                  }}>
                  {hasFind ? "✦" : done ? "·" : fmtNum(lang, cell.layer)}
                </button>
              );
            })}
          </div>
          {msg && <p className="pop-in rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">{msg}</p>}
          <div className="grid grid-cols-3 gap-2">
            <StatCard label={L(lang, "قطع مكتشفة", "Artefacts found")} value={`${fmtNum(lang, found.length)}/${fmtNum(lang, DIG_FINDS.length)}`} />
            <StatCard label={L(lang, "قطع مكسورة", "Damaged pieces")} value={fmtNum(lang, damaged)}
              color={damaged === 0 ? "var(--good)" : "var(--bad)"} />
            <StatCard label={L(lang, "قيمة الاكتشاف", "Discovery value")}
              value={fmtNum(lang, DIG_FINDS.filter((f) => found.includes(f.en)).reduce((s, f) => s + f.value, 0))} />
          </div>
          {found.length >= DIG_FINDS.length && (
            <p className="pop-in flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-center font-display font-bold"
              style={{ background: "var(--gold-soft)", color: "var(--text)" }} role="status">
              <Trophy className="h-5 w-5" style={{ color: "var(--gold)" }} />
              {L(lang, "المقبرة كاملة الاكتشاف! كل الكنوز رايحة المتحف باسم بعثتك.", "Tomb fully excavated! All treasures go to the museum under your expedition's name.")}
            </p>
          )}
          <BigBtn tone="plain" onClick={reset}><RotateCcw className="h-5 w-5" />{L(lang, "مقبرة جديدة", "New tomb")}</BigBtn>
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٨) مخرج مسرحي — Theatre Director (curriculum play)
// ============================================================
const PLAYS = [
  { id: "water", ar: "مسرحية: رحلة قطرة ماء", en: "Play: Journey of a Water Drop", subjectAr: "علوم — دورة الماء", subjectEn: "Science — water cycle",
    roles: [
      { ar: "قطرة الماء", en: "Water Drop", lineAr: "أنا قطرة من النيل، الشمس هتبخرني وأطير للسحاب!", lineEn: "I am a Nile drop; the sun will evaporate me up to the clouds!" },
      { ar: "الشمس", en: "The Sun", lineAr: "بحرارتي يتبخر الماء ويصعد بخارًا لا يُرى.", lineEn: "With my heat, water evaporates and rises as invisible vapour." },
      { ar: "السحابة", en: "The Cloud", lineAr: "اتكثف البخار عندي قطرات صغيرة، وهنزل مطرًا على الأرض.", lineEn: "Vapour condensed in me into tiny drops; I will rain on the land." },
      { ar: "النهر", en: "The River", lineAr: "المطر جري فيّ ورجع للبحر — الدورة لا تنتهي أبدًا.", lineEn: "Rain ran into me and back to the sea — the cycle never ends." },
    ] },
  { id: "fraction", ar: "مسرحية: مملكة الكسور", en: "Play: Kingdom of Fractions", subjectAr: "رياضيات — الكسور", subjectEn: "Maths — fractions",
    roles: [
      { ar: "النصف", en: "One Half", lineAr: "أنا نصف البيتزا، أكبر من الربع مرتين!", lineEn: "I am half the pizza, twice as big as a quarter!" },
      { ar: "الربع", en: "One Quarter", lineAr: "وأنا ربعها، ولو اجتمعنا أربعة بقينا واحدًا كاملًا.", lineEn: "I am a quarter; four of us make one whole." },
      { ar: "الواحد الصحيح", en: "The Whole One", lineAr: "اجمعوا نصفين أو أربعة أرباع تجدوني كاملًا.", lineEn: "Add two halves or four quarters and you find me whole." },
      { ar: "خط الأعداد", en: "Number Line", lineAr: "مكان كل كسر عندي محفوظ بين الصفر والواحد.", lineEn: "Every fraction has its place with me between zero and one." },
    ] },
  { id: "nile", ar: "مسرحية: هدية النيل", en: "Play: Gift of the Nile", subjectAr: "دراسات — مصر والنيل", subjectEn: "Social studies — Egypt & the Nile",
    roles: [
      { ar: "النيل", en: "The Nile", lineAr: "أجري من الجنوب للشمال حاملًا الماء والطمي الخصب.", lineEn: "I flow south to north carrying water and fertile silt." },
      { ar: "الفلاح", en: "The Farmer", lineAr: "بعد الفيضان أزرع القمح في الطمي الأسود الغني.", lineEn: "After the flood I sow wheat in the rich black silt." },
      { ar: "الشادوف", en: "The Shaduf", lineAr: "أرفع الماء من النهر للأرض العالية منذ آلاف السنين.", lineEn: "I lift water from river to high land, as for thousands of years." },
      { ar: "الدلتا", en: "The Delta", lineAr: "عندي يتفرع النيل ويصب في البحر المتوسط.", lineEn: "With me the Nile branches and pours into the Mediterranean." },
    ] },
];

export function TheatreDirectorScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-theatredirector-v1");
  const [playId, setPlayId] = useState("water");
  const [positions, setPositions] = useState<number[]>([0, 1, 2, 3]);
  const [rehearsing, setRehearsing] = useState(-1);
  const [audience, setAudience] = useState<number | null>(null);
  const sp = useSpeaker();
  const play = PLAYS.find((x) => x.id === playId) ?? PLAYS[0]!;
  const move = (roleIdx: number, dir: -1 | 1) => {
    setPositions((prev) => {
      const next = [...prev];
      const cur = next[roleIdx] ?? roleIdx;
      const target = Math.max(0, Math.min(3, cur + dir));
      const other = next.findIndex((v) => v === target);
      if (other >= 0) next[other] = cur;
      next[roleIdx] = target;
      return next;
    });
    mark("blocking");
  };
  const rehearse = () => {
    setRehearsing(0); setAudience(null); mark("rehearsed");
    const ordered = play.roles
      .map((r, i) => ({ r, pos: positions[i] ?? i }))
      .sort((a, b) => a.pos - b.pos);
    sp.speak(ordered.map((o) => L(lang, o.r.lineAr, o.r.lineEn)).join("\n"), lang, (i) => setRehearsing(i));
    const total = ordered.reduce((s, o) => s + Math.max(2400, L(lang, o.r.lineAr, o.r.lineEn).length * 90), 0);
    window.setTimeout(() => {
      setRehearsing(-1);
      const spread = new Set(positions).size;
      const score = 55 + spread * 9 + Math.floor(Math.random() * 10);
      setAudience(Math.min(100, score));
      mark("performed");
      if (score >= 85) mark("ovation");
    }, total);
  };
  const orderedRoles = play.roles.map((r, i) => ({ r, i, pos: positions[i] ?? i })).sort((a, b) => a.pos - b.pos);

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="مخرج مسرحي" titleEn="Theatre Director"
      icon={<Drama className="h-5 w-5" />}
      introAr="أخرج مسرحية من منهجك: اختر النص، وزّع الممثلين على خشبة المسرح، واعمل بروفة بصوت طبيعي لحد ما الجمهور يصفق لك واقفًا."
      introEn="Direct a play from your curriculum: pick the script, block the actors on stage, and rehearse in natural voice until the audience gives you a standing ovation."
      badgeAr="مخرج المسرح المدرسي" badgeEn="School Theatre Director"
      challenges={challengesOf([
        ["blocking", "حرّك ممثلًا على خشبة المسرح", "Move an actor on stage"],
        ["rehearsed", "اعمل بروفة كاملة للنص", "Rehearse the full script"],
        ["performed", "اعرض المسرحية أمام الجمهور", "Perform before the audience"],
        ["ovation", "اكسب تصفيقًا حارًا (٨٥+)", "Win a warm ovation (85+)"],
      ])}
      learnCards={cards([
        ["الإخراج", "Directing", "المخرج بيحوّل النص المكتوب لصورة حية: حركة وصوت وإضاءة ومشاعر.", "The director turns written text into living picture: movement, voice, light and feeling."],
        ["حركة الممثلين (البلوكينج)", "Blocking", "مكان كل ممثل على الخشبة له معنى؛ التوزيع المتوازن بيخلي العين مرتاحة والقصة واضحة.", "Each actor's place means something; balanced staging rests the eye and clarifies the story."],
        ["البروفة", "Rehearsal", "لا عرض ناجح بلا بروفات؛ التكرار بيحوّل الحفظ لإحساس طبيعي.", "No good show without rehearsals; repetition turns memorising into natural feeling."],
        ["المسرح المدرسي", "School theatre", "تمثيل الدرس بيخليه يثبت في الذاكرة أضعاف القراءة — الجسم بيفتكر زي العقل.", "Acting a lesson fixes it in memory far beyond reading — the body remembers like the mind."],
        ["الإلقاء", "Delivery", "صوت واضح وبطء محسوب ووقفات عند المعاني — الجمهور لازم يفهم كل كلمة.", "Clear voice, measured pace and pauses at meanings — the audience must catch every word."],
        ["الجمهور", "The audience", "التصفيق مقياس التأثير؛ المخرج الشاطر بيقرأ وجوه جمهوره ويعدّل إيقاعه.", "Applause measures impact; a good director reads the audience's faces and adjusts rhythm."],
      ])}
      quiz={makeQuiz([
        ["المخرج وظيفته؟", "The director's job?", "تحويل النص لعرض حي", "Turning text into a living show", "بيع التذاكر", "Selling tickets", "بناء المسرح", "Building the theatre", "التصفيق", "Applauding", "رؤية فنية كاملة.", "A complete artistic vision."],
        ["البلوكينج يعني؟", "Blocking means…", "توزيع حركة الممثلين على الخشبة", "Arranging actors' stage movement", "حجز التذاكر", "Booking tickets", "إغلاق الستارة", "Closing the curtain", "حفظ النص", "Memorising text", "مكان كل ممثل له معنى.", "Every position means something."],
        ["البروفة فايدتها؟", "Rehearsal's benefit?", "تحويل الحفظ لإحساس طبيعي", "Turning memorising into natural feeling", "إضاعة الوقت", "Wasting time", "تعب الممثلين", "Tiring actors", "لا فائدة", "No benefit", "لا عرض بلا بروفة.", "No show without rehearsal."],
        ["تمثيل الدرس يساعد الذاكرة لأن؟", "Acting a lesson aids memory because…", "الجسم يفتكر زي العقل", "The body remembers like the mind", "المسرح مظلم", "Theatre is dark", "النص قصير", "Text is short", "الجمهور يصفق", "Audience applauds", "تعلم بالحركة والمشاعر.", "Learning by movement and feeling."],
        ["الإلقاء الجيد؟", "Good delivery is…", "صوت واضح ووقفات عند المعاني", "Clear voice, pauses at meanings", "سرعة قصوى", "Maximum speed", "همس دائم", "Constant whisper", "صراخ دائم", "Constant shouting", "الجمهور يفهم كل كلمة.", "Every word understood."],
        ["دورة الماء تبدأ بـ؟", "The water cycle starts with…", "تبخر ماء البحر والنهر بالشمس", "Sun evaporating sea and river water", "المطر أولًا", "Rain first", "الثلج", "Snow", "الرياح فقط", "Wind only", "الشمس محرك الدورة.", "The sun drives the cycle."],
        ["نصف + نصف يساوي؟", "Half + half equals…", "واحد صحيح", "One whole", "ربع", "A quarter", "ثلاثة أرباع", "Three quarters", "صفر", "Zero", "كسور متكاملة.", "Complementary fractions."],
        ["النيل بيجري من؟", "The Nile flows…", "الجنوب للشمال", "South to north", "الشمال للجنوب", "North to south", "الشرق للغرب", "East to west", "في دائرة", "In a circle", "يصب في المتوسط.", "Into the Mediterranean."],
      ])}
      kind="theatredirector"
      quizIntroAr="٨ أسئلة عن المسرح والمنهج — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on theatre and curriculum — 2 points per correct answer."
      footnoteAr="النصوص من دروس المنهج (علوم ورياضيات ودراسات) بصياغة مسرحية تعليمية، والإلقاء بصوت طبيعي."
      footnoteEn="Scripts come from curriculum lessons (science, maths, social studies) in teaching-play form, spoken in natural voice.">
      <StationShell icon={<Drama className="h-5 w-5" />} title={L(lang, "خشبة المسرح", "The stage")}>
        <div className="mt-3 grid gap-3">
          <ChipRow lang={lang} ariaLabel={L(lang, "اختر المسرحية", "Choose the play")} value={playId}
            set={(id) => { setPlayId(id); setPositions([0, 1, 2, 3]); setAudience(null); }}
            options={PLAYS.map((x) => ({ id: x.id, ar: x.ar, en: x.en }))} />
          <p className="text-sm font-bold text-dim">{L(lang, play.subjectAr, play.subjectEn)}</p>
          <div className="relative overflow-hidden rounded-3xl p-4" style={{ background: "linear-gradient(180deg,#3b0764,#701a2e)" }}>
            <div className="flex items-end justify-around gap-2 pt-6">
              {orderedRoles.map(({ r, i }, orderIdx) => (
                <div key={r.en} className="flex flex-col items-center gap-1.5 text-center">
                  <span className={`flex h-14 w-14 items-center justify-center rounded-full font-display text-lg font-black text-white transition-all ${rehearsing === orderIdx ? "anim-bot-bounce" : ""}`}
                    style={{ background: ["#0e6b5c", "#b97e10", "#1d4ed8", "#c93a3a"][i % 4] }}>
                    {L(lang, r.ar, r.en).slice(0, 2)}
                  </span>
                  <span className="max-w-20 text-xs font-bold leading-tight text-white">{L(lang, r.ar, r.en)}</span>
                  <span className="flex gap-1">
                    <button type="button" aria-label={L(lang, `حرّك ${r.ar} لليسار`, `Move ${r.en} left`)}
                      onClick={() => move(i, lang === "ar" ? 1 : -1)}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 font-black text-white transition active:scale-95">‹</button>
                    <button type="button" aria-label={L(lang, `حرّك ${r.ar} لليمين`, `Move ${r.en} right`)}
                      onClick={() => move(i, lang === "ar" ? -1 : 1)}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 font-black text-white transition active:scale-95">›</button>
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-4 h-3 rounded-full" style={{ background: "repeating-linear-gradient(90deg,#92400e 0 26px,#78350f 26px 52px)" }} />
            {rehearsing >= 0 && orderedRoles[rehearsing] && (
              <p className="pop-in mx-auto mt-3 max-w-md rounded-2xl bg-black/55 px-4 py-2.5 text-center font-display font-bold leading-relaxed text-white" role="status">
                {L(lang, orderedRoles[rehearsing]!.r.lineAr, orderedRoles[rehearsing]!.r.lineEn)}
              </p>
            )}
          </div>
          <ul className="grid gap-1.5">
            {play.roles.map((r) => (
              <li key={r.en} className="rounded-2xl border border-line bg-bg px-3 py-2 text-sm leading-relaxed">
                <span className="font-display font-black text-accent">{L(lang, r.ar, r.en)}: </span>
                <span className="text-ink">{L(lang, r.lineAr, r.lineEn)}</span>
              </li>
            ))}
          </ul>
          <BigBtn onClick={rehearse} disabled={rehearsing >= 0}>
            <Play className="h-5 w-5" />{L(lang, "بروفة وعرض أمام الجمهور", "Rehearse & perform")}
          </BigBtn>
          {audience !== null && (
            <p className="pop-in rounded-2xl px-4 py-3 text-center font-display font-bold leading-relaxed"
              style={{ background: audience >= 85 ? "var(--good-soft)" : "var(--gold-soft)", color: "var(--text)" }} role="status">
              {L(lang, `تقييم الجمهور: ${fmtNum(lang, audience)}/١٠٠ — `, `Audience score: ${audience}/100 — `)}
              {audience >= 85
                ? L(lang, "تصفيق حار ووقوف! إخراج عبقري يا مخرج.", "Standing ovation! Brilliant directing.")
                : L(lang, "عرض جميل — وزّع الممثلين بتوازن أكبر وجرّب تاني.", "A lovely show — balance the actors more and retry.")}
            </p>
          )}
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٩) رائد أعمال — Entrepreneur (found a company)
// ============================================================
export function EntrepreneurScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-entrepreneur-v1");
  const [idea, setIdea] = useState("juice");
  const [price, setPrice] = useState(50);
  const [unitCost, setUnitCost] = useState(20);
  const [marketing, setMarketing] = useState(5000);
  const [quality, setQuality] = useState(70);
  const [month, setMonth] = useState(0);
  const [cash, setCash] = useState(50000);
  const [history, setHistory] = useState<{ month: number; units: number; profit: number }[]>([]);
  const [pitch, setPitch] = useState("");
  const [pitchScore, setPitchScore] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const ideas = [
    { id: "juice", ar: "عصير طبيعي للمدرسة", en: "Natural juice for school" },
    { id: "app", ar: "تطبيق مذاكرة للأطفال", en: "Study app for kids" },
    { id: "bags", ar: "شنط مدرسية معاد تدويرها", en: "Recycled school bags" },
    { id: "snacks", ar: "وجبات صحية خفيفة", en: "Healthy snacks" },
  ];
  const runMonth = () => {
    const res = businessMonth(price, unitCost, marketing, quality, month + 1);
    setCash((c) => c + res.profit);
    setHistory((h) => [...h, { month: month + 1, units: res.units, profit: res.profit }]);
    setMonth((m) => m + 1);
    mark("traded");
    if (res.profit > 0) mark("profit");
    if (month + 1 >= 6) mark("half-year");
  };
  const reset = () => { setMonth(0); setCash(50000); setHistory([]); };
  const pitchToInvestor = async () => {
    if (!pitch.trim()) return;
    setBusy(true);
    try {
      const text = await askAI(p, lang === "ar"
        ? `انت مستثمر بيقيّم عرض طالب رائد أعمال لفكرة «${ideas.find((i) => i.id === idea)?.ar}». عرضه: «${pitch}». قيّمه في سطرين: نقطة قوة ونقطة ضعف، واختم برقم من ١٠٠ في آخر سطر بصيغة «التقييم: X/100».`
        : `You are an investor scoring a student entrepreneur's pitch for "${ideas.find((i) => i.id === idea)?.en}". Pitch: "${pitch}". Judge in two lines: one strength, one weakness, ending with "Score: X/100".`);
      const match = /(\d{1,3})\s*\/\s*100/.exec(text);
      setPitchScore(match ? Math.min(100, Number(match[1])) : 60);
      setHistory((h) => h);
      mark("pitched");
      if (match && Number(match[1]) >= 75) mark("funded");
      setPitchFeedback(text);
    } catch {
      setPitchFeedback(L(lang, "المستثمر مشغول دلوقتي — جرّب تعرض تاني بعد شوية.", "The investor is busy now — pitch again shortly."));
    } finally { setBusy(false); }
  };
  const [pitchFeedback, setPitchFeedback] = useState("");

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="رائد أعمال" titleEn="Entrepreneur"
      icon={<Briefcase className="h-5 w-5" />}
      introAr="أسس شركتك من الصفر: اختر الفكرة والسعر والتكلفة والتسويق والجودة، وشغّل الشهور وشوف الربح والخسارة، ثم اعرض فكرتك على مستثمر ذكي."
      introEn="Found your company from scratch: choose the idea, price, cost, marketing and quality, run the months to see profit and loss, then pitch to a smart investor."
      badgeAr="رائد الأعمال الصغير" badgeEn="Young Entrepreneur"
      challenges={challengesOf([
        ["traded", "شغّل أول شهر في شركتك", "Run your company's first month"],
        ["profit", "حقّق ربحًا شهريًا موجبًا", "Earn a positive monthly profit"],
        ["half-year", "كمّل ٦ شهور تشغيل", "Complete 6 months of trading"],
        ["pitched", "اعرض فكرتك على المستثمر", "Pitch your idea to the investor"],
      ])}
      learnCards={cards([
        ["الفكرة والمشكلة", "Idea and problem", "الشركة الناجحة بتحل مشكلة حقيقية لناس حقيقيين، مش مجرد منتج حلو.", "A successful company solves a real problem for real people, not just a nice product."],
        ["السعر والتكلفة", "Price and cost", "ربح الوحدة = السعر − التكلفة؛ سعر عالٍ جدًا يقتل الطلب، وسعر قليل يقتل الربح.", "Unit profit = price − cost; too high kills demand, too low kills profit."],
        ["التسويق", "Marketing", "أحسن منتج في العالم لا يبيع لو محدش عرفه؛ التسويق بيوصّل القيمة للناس.", "The best product won't sell if nobody knows it; marketing carries value to people."],
        ["الجودة والولاء", "Quality and loyalty", "الجودة العالية بتخلي العميل يرجع ويجيب أصحابه — أرخص تسويق في العالم.", "High quality brings customers back with friends — the cheapest marketing there is."],
        ["التدفق النقدي", "Cash flow", "شركات رابحة على الورق بتموت لو الكاش خلص؛ راقب فلوسك كل شهر.", "Profitable-on-paper companies die when cash runs out; watch your money monthly."],
        ["عرض المستثمر", "The investor pitch", "في دقيقة واحدة: المشكلة، الحل، السوق، وليه انت بالذات هتنجح.", "In one minute: the problem, the solution, the market, and why you will win."],
      ])}
      quiz={makeQuiz([
        ["ربح الوحدة يساوي؟", "Unit profit equals…", "السعر − التكلفة", "Price − cost", "السعر + التكلفة", "Price + cost", "السعر × التكلفة", "Price × cost", "التكلفة فقط", "Cost only", "أساس كل حسابات الشركة.", "The base of all company maths."],
        ["سعر عالٍ جدًا يعمل إيه؟", "A very high price…", "يقتل الطلب", "Kills demand", "يزود المبيعات دائمًا", "Always boosts sales", "لا تأثير", "No effect", "يقلل التكلفة", "Cuts cost", "العملاء يهربون.", "Customers flee."],
        ["التسويق وظيفته؟", "Marketing's job?", "توصيل قيمة المنتج للناس", "Carrying the product's value to people", "صناعة المنتج", "Making the product", "دفع الرواتب", "Paying salaries", "حساب الضرائب", "Computing taxes", "منتج مجهول لا يبيع.", "An unknown product won't sell."],
        ["التدفق النقدي يعني؟", "Cash flow means…", "حركة الفلوس دخولًا وخروجًا", "Money moving in and out", "عدد الموظفين", "Staff count", "حجم المكتب", "Office size", "لون الشعار", "Logo colour", "الكاش حياة الشركة.", "Cash is the company's life."],
        ["أحسن بداية لشركة؟", "Best company start?", "حل مشكلة حقيقية", "Solving a real problem", "تقليد أي منتج", "Copying any product", "سعر غالٍ جدًا", "A very high price", "مكتب فخم", "A fancy office", "المشكلة قبل المنتج.", "Problem before product."],
        ["الجودة العالية بتجيب؟", "High quality brings…", "عملاء راجعين وأصحابهم", "Returning customers and their friends", "خسارة دائمة", "Permanent loss", "لا شيء", "Nothing", "ضرائب أقل", "Lower taxes", "أرخص تسويق.", "The cheapest marketing."],
        ["عرض المستثمر القوي يبدأ بـ؟", "A strong pitch starts with…", "المشكلة والحل", "Problem and solution", "اسم الشركة فقط", "Company name only", "طلب الفلوس فورًا", "Asking for money at once", "قصة حياتك", "Your life story", "دقيقة واحدة مقنعة.", "One convincing minute."],
        ["خسارة شهر تعني؟", "A losing month means…", "راجع السعر والتكلفة والتسويق", "Review price, cost and marketing", "الشركة انتهت حتمًا", "The company is surely dead", "زوّد السعر دائمًا", "Always raise price", "أغلق فورًا", "Close at once", "البيانات ترشد القرار.", "Data guides decisions."],
      ])}
      kind="entrepreneur"
      quizIntroAr="٨ أسئلة عن ريادة الأعمال — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on entrepreneurship — 2 points per correct answer."
      footnoteAr="نموذج سوق تعليمي مبسط: الطلب يتأثر بالسعر والجودة والتسويق والنمو الشهري؛ تقييم المستثمر من المساعد الذكي."
      footnoteEn="A simplified teaching market model: demand responds to price, quality, marketing and monthly growth; investor scoring by the smart assistant.">
      <StationShell icon={<Briefcase className="h-5 w-5" />} title={L(lang, "مقر شركتك", "Your company HQ")}>
        <div className="mt-3 grid gap-3">
          <ChipRow lang={lang} ariaLabel={L(lang, "فكرة الشركة", "Company idea")} value={idea} set={setIdea}
            options={ideas.map((i) => ({ id: i.id, ar: i.ar, en: i.en }))} />
          <div className="grid grid-cols-3 gap-2">
            <StatCard label={L(lang, "الكاش", "Cash")} value={fmtNum(lang, Math.round(cash))}
              color={cash >= 50000 ? "var(--good)" : "var(--bad)"} />
            <StatCard label={L(lang, "الشهر", "Month")} value={fmtNum(lang, month)} />
            <StatCard label={L(lang, "ربح الوحدة", "Unit profit")} value={fmtNum(lang, price - unitCost)}
              color={price > unitCost ? "var(--good)" : "var(--bad)"} />
          </div>
          <SliderRow label={L(lang, "سعر البيع", "Selling price")} value={`${fmtNum(lang, price)} ${L(lang, "جنيه", "EGP")}`}
            min={10} max={150} step={5} val={price} set={setPrice} ariaLabel={L(lang, "سعر البيع", "Selling price")} />
          <SliderRow label={L(lang, "تكلفة الوحدة", "Unit cost")} value={`${fmtNum(lang, unitCost)} ${L(lang, "جنيه", "EGP")}`}
            min={5} max={100} step={5} val={unitCost} set={setUnitCost} ariaLabel={L(lang, "تكلفة الوحدة", "Unit cost")} />
          <SliderRow label={L(lang, "ميزانية التسويق الشهرية", "Monthly marketing")} value={`${fmtNum(lang, marketing)} ${L(lang, "جنيه", "EGP")}`}
            min={0} max={20000} step={1000} val={marketing} set={setMarketing} ariaLabel={L(lang, "ميزانية التسويق", "Marketing budget")} />
          <SliderRow label={L(lang, "جودة المنتج", "Product quality")} value={`${fmtNum(lang, quality)}%`}
            min={10} max={100} step={5} val={quality} set={setQuality} ariaLabel={L(lang, "جودة المنتج", "Product quality")} />
          <div className="grid grid-cols-2 gap-2">
            <BigBtn onClick={runMonth} disabled={cash < 0}>
              <Coins className="h-5 w-5" />{L(lang, "شغّل شهرًا", "Run a month")}
            </BigBtn>
            <BigBtn tone="plain" onClick={reset}><RotateCcw className="h-5 w-5" />{L(lang, "شركة جديدة", "New company")}</BigBtn>
          </div>
          {cash < 0 && (
            <p className="rounded-2xl px-3 py-2 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
              {L(lang, "الكاش خلص والشركة في خطر — ابدأ من جديد بخطة أذكى.", "Cash ran out and the company is in danger — restart with a smarter plan.")}
            </p>
          )}
          {history.length > 0 && (
            <ul className="grid gap-1.5">
              {history.slice(-6).map((h) => (
                <li key={h.month} className="flex items-center gap-2 rounded-2xl border border-line bg-bg px-3 py-2 text-sm">
                  <span className="flex-1 font-bold text-ink">{L(lang, `الشهر ${fmtNum(lang, h.month)}`, `Month ${h.month}`)}</span>
                  <span className="text-dim">{fmtNum(lang, h.units)} {L(lang, "وحدة", "units")}</span>
                  <span className="rounded-full px-2 py-0.5 text-xs font-black"
                    style={{ background: h.profit >= 0 ? "var(--good-soft)" : "var(--bad-soft)", color: h.profit >= 0 ? "var(--good)" : "var(--bad)" }}>
                    {h.profit >= 0 ? "+" : ""}{fmtNum(lang, h.profit)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="grid gap-2 rounded-3xl border border-line bg-bg p-3">
            <p className="font-display font-bold text-ink">{L(lang, "اعرض فكرتك على المستثمر", "Pitch to the investor")}</p>
            <textarea value={pitch} rows={3} maxLength={400}
              aria-label={L(lang, "عرضك للمستثمر", "Your investor pitch")}
              placeholder={L(lang, "المشكلة… الحل… ليه هننجح…", "The problem… the solution… why we will win…")}
              onChange={(e) => setPitch(e.target.value)}
              className="rounded-2xl border border-line bg-surface px-3 py-2.5 text-base leading-relaxed text-ink" />
            <BigBtn tone="gold" onClick={() => void pitchToInvestor()} disabled={busy || !pitch.trim()}>
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
              {L(lang, "اعرض الآن", "Pitch now")}
            </BigBtn>
            {pitchFeedback && (
              <div className="pop-in rounded-2xl bg-surface px-3 py-2.5 text-sm leading-relaxed text-ink" role="status">
                <AnswerText text={pitchFeedback} />
                {pitchScore !== null && (
                  <p className="mt-1 font-display font-black" style={{ color: pitchScore >= 75 ? "var(--good)" : "var(--gold)" }}>
                    {pitchScore >= 75
                      ? L(lang, "المستثمر مهتم بالتمويل!", "The investor is interested in funding!")
                      : L(lang, "المستثمر عايز عرضًا أقوى — حسّنه وحاول تاني.", "The investor wants a stronger pitch — improve and retry.")}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ١٠) حارس الطبيعة — Nature Guardian (reserve protection)
// ============================================================
interface Zone { id: string; ar: string; en: string; speciesAr: string; speciesEn: string; pop: number; carrying: number }
const ZONES: Zone[] = [
  { id: "wetland", ar: "الأراضي الرطبة", en: "Wetlands", speciesAr: "طيور مهاجرة", speciesEn: "Migratory birds", pop: 800, carrying: 1400 },
  { id: "desert", ar: "الصحراء", en: "Desert", speciesAr: "غزال مصري", speciesEn: "Egyptian gazelle", pop: 240, carrying: 500 },
  { id: "reef", ar: "الشعاب المرجانية", en: "Coral reef", speciesAr: "سلاحف بحرية", speciesEn: "Sea turtles", pop: 160, carrying: 320 },
  { id: "forest", ar: "غابة المانجروف", en: "Mangrove forest", speciesAr: "أسماك صغيرة وحضانات بحرية", speciesEn: "Young fish & sea nurseries", pop: 900, carrying: 1600 },
];
const THREATS = [
  { id: "fire", ar: "حريق في الأعشاب الجافة", en: "Dry-grass fire", icon: Flame },
  { id: "flood", ar: "فيضان مفاجئ", en: "Flash flood", icon: Droplets },
  { id: "poach", ar: "صيد جائر", en: "Poaching", icon: ShieldCheck },
  { id: "pollution", ar: "تلوث بلاستيكي", en: "Plastic pollution", icon: Wind },
];

export function NatureGuardianScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-natureguardian-v1");
  const [zones, setZones] = useState<Zone[]>(ZONES);
  const [patrol, setPatrol] = useState<Record<string, number>>({ wetland: 25, desert: 25, reef: 25, forest: 25 });
  const [season, setSeason] = useState(0);
  const [event, setEvent] = useState<{ zoneId: string; threatId: string; severity: number } | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const totalPatrol = Object.values(patrol).reduce((s, v) => s + v, 0);
  const health = Math.round(zones.reduce((s, z) => s + (z.pop / z.carrying) * 100, 0) / zones.length);
  const nextSeason = () => {
    if (totalPatrol > 100) return;
    const zone = zones[Math.floor(Math.random() * zones.length)] ?? zones[0]!;
    const threat = THREATS[Math.floor(Math.random() * THREATS.length)] ?? THREATS[0]!;
    const severity = 15 + Math.floor(Math.random() * 30);
    setEvent({ zoneId: zone.id, threatId: threat.id, severity });
    const next = zones.map((z) => {
      const threatHere = z.id === zone.id ? severity : 6;
      return { ...z, pop: speciesNext(z.pop, z.carrying, threatHere, patrol[z.id] ?? 0) };
    });
    setZones(next);
    setSeason((s) => s + 1);
    mark("season");
    const protectedWell = (patrol[zone.id] ?? 0) >= severity;
    if (protectedWell) mark("protected");
    setLog((l) => [
      protectedWell
        ? L(lang, `${threat.ar} في ${zone.ar} — دورياتك صدّته والكائنات بخير.`, `${threat.en} in ${zone.en} — your patrols stopped it; wildlife is safe.`)
        : L(lang, `${threat.ar} في ${zone.ar} بقوة ${fmtNum(lang, severity)} — الحماية هناك كانت أضعف من الخطر.`, `${threat.en} in ${zone.en} at strength ${severity} — protection there was weaker than the threat.`),
      ...l,
    ]);
    const newHealth = Math.round(next.reduce((s, z) => s + (z.pop / z.carrying) * 100, 0) / next.length);
    if (season + 1 >= 4 && newHealth >= 60) mark("thriving");
  };
  const reset = () => { setZones(ZONES); setSeason(0); setEvent(null); setLog([]); };

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="حارس الطبيعة" titleEn="Nature Guardian"
      icon={<Leaf className="h-5 w-5" />}
      introAr="احمِ محمية طبيعية مصرية بأربع مناطق: وزّع دورياتك المحدودة بين الأراضي الرطبة والصحراء والشعاب والمانجروف، وواجه الحرائق والفيضانات والصيد الجائر والتلوث موسمًا بعد موسم."
      introEn="Guard an Egyptian nature reserve of four zones: split your limited patrols across wetlands, desert, reef and mangroves, and face fires, floods, poaching and pollution season after season."
      badgeAr="حارس المحمية" badgeEn="Reserve Guardian"
      challenges={challengesOf([
        ["season", "عدّي أول موسم حماية", "Complete your first protection season"],
        ["protected", "اصدّ تهديدًا بدوريات كافية", "Stop a threat with enough patrols"],
        ["balanced", "وزّع الدوريات بتوازن على المناطق", "Balance patrols across all zones"],
        ["thriving", "حافظ على صحة المحمية ٦٠٪+ بعد ٤ مواسم", "Keep reserve health 60%+ after 4 seasons"],
      ])}
      learnCards={cards([
        ["المحميات الطبيعية", "Nature reserves", "مصر فيها أكثر من ٣٠ محمية: رأس محمد ووادي الريان وسانت كاترين وغيرها.", "Egypt has over 30 reserves: Ras Mohammed, Wadi El Rayan, Saint Catherine and more."],
        ["التنوع البيولوجي", "Biodiversity", "كل نوع له دور في شبكة الحياة؛ فقدان نوع واحد يهز الشبكة كلها.", "Every species has a role in life's web; losing one shakes the whole web."],
        ["المانجروف", "Mangroves", "غابات ساحلية تحمي الشاطئ من التآكل وحضانة للأسماك الصغيرة ومخزن كربون.", "Coastal forests protecting shores from erosion, nurseries for young fish and carbon stores."],
        ["الصيد الجائر", "Poaching", "صيد الأنواع المحمية يهددها بالانقراض؛ الدوريات والقوانين والتوعية تحاربها معًا.", "Hunting protected species threatens extinction; patrols, laws and awareness fight it together."],
        ["الطيور المهاجرة", "Migratory birds", "مصر ممر عالمي للطيور بين أوروبا وأفريقيا؛ أراضيها الرطبة محطات راحة حياتية.", "Egypt is a global bird corridor between Europe and Africa; its wetlands are life-saving rest stops."],
        ["السعة التحملية", "Carrying capacity", "كل بيئة لها حد أقصى من الكائنات تقدر تعيشه؛ فوقه الجوع والمرض يقللون العدد.", "Every habitat has a maximum population it can support; beyond it hunger and disease cut numbers."],
      ])}
      quiz={makeQuiz([
        ["رأس محمد محمية في؟", "Ras Mohammed reserve is in…", "جنوب سيناء على البحر الأحمر", "South Sinai on the Red Sea", "الصحراء الغربية", "Western Desert", "الدلتا", "The Delta", "أسوان", "Aswan", "أول محمية بحرية مصرية.", "Egypt's first marine reserve."],
        ["المانجروف بيفيد في؟", "Mangroves help by…", "حماية الشاطئ وحضانة الأسماك", "Protecting shores and nursing fish", "تلويث البحر", "Polluting the sea", "منع المطر", "Stopping rain", "لا فائدة", "No benefit", "غابة ساحلية حارسة.", "A guardian coastal forest."],
        ["السعة التحملية تعني؟", "Carrying capacity means…", "أقصى عدد تقدر البيئة تعيشه", "Maximum population a habitat supports", "حجم المحمية", "Reserve size", "عدد الحراس", "Guard count", "سرعة الرياح", "Wind speed", "حد الطبيعة الأقصى.", "Nature's ceiling."],
        ["الطيور المهاجرة بتمر بمصر لأنها؟", "Migratory birds cross Egypt because it is…", "ممر بين أوروبا وأفريقيا", "A corridor between Europe and Africa", "بلد بارد", "A cold country", "جزيرة", "An island", "بلا ماء", "Waterless", "محطة راحة حياتية.", "A life-saving rest stop."],
        ["الصيد الجائر خطره؟", "Poaching's danger?", "انقراض الأنواع المحمية", "Extinction of protected species", "زيادة الأسماك", "More fish", "تنظيف البيئة", "Cleaning the environment", "لا خطر", "No danger", "الدوريات والقانون ضده.", "Patrols and law against it."],
        ["التنوع البيولوجي مهم لأن؟", "Biodiversity matters because…", "كل نوع له دور في شبكة الحياة", "Every species has a role in life's web", "الألوان جميلة", "Colours are pretty", "يزيد التلوث", "It adds pollution", "لا أهمية", "No importance", "فقدان نوع يهز الشبكة.", "Losing one shakes the web."],
        ["توزيع الدوريات المتوازن؟", "Balanced patrols…", "يحمي كل المناطق بلا ثغرات", "Protect all zones without gaps", "يضيع الموارد", "Waste resources", "يخيف الطيور", "Scare birds", "لا يفيد", "Do nothing", "ثغرة واحدة تكفي للخطر.", "One gap is enough for danger."],
        ["عدد محميات مصر حوالي؟", "Egypt's reserves number about…", "أكثر من ٣٠ محمية", "Over 30 reserves", "محمية واحدة", "One reserve", "٥ محميات", "5 reserves", "٥٠٠ محمية", "500 reserves", "من رأس محمد لوادي الريان.", "From Ras Mohammed to Wadi El Rayan."],
      ])}
      kind="natureguardian"
      quizIntroAr="٨ أسئلة عن حماية الطبيعة — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on protecting nature — 2 points per correct answer."
      footnoteAr="نموذج سكاني تعليمي (نمو لوجستي بالسعة التحملية) لمناطق وكائنات مصرية حقيقية."
      footnoteEn="A teaching population model (logistic growth with carrying capacity) for real Egyptian zones and species.">
      <StationShell icon={<TreePine className="h-5 w-5" />} title={L(lang, "غرفة عمليات المحمية", "Reserve operations room")}>
        <div className="mt-3 grid gap-3">
          <div className="grid grid-cols-2 gap-2">
            {zones.map((z) => {
              const pct = Math.round(z.pop / z.carrying * 100);
              const hit = event?.zoneId === z.id;
              return (
                <div key={z.id} className="rounded-3xl border-2 p-3"
                  style={{ borderColor: hit ? "var(--bad)" : "var(--border)", background: "var(--bg)" }}>
                  <p className="flex items-center gap-1.5 font-display font-black text-ink">
                    {z.id === "wetland" ? <Bird className="h-5 w-5 text-accent" />
                      : z.id === "reef" ? <Droplets className="h-5 w-5 text-accent" />
                      : z.id === "forest" ? <TreePine className="h-5 w-5 text-accent" />
                      : <Leaf className="h-5 w-5 text-accent" />}
                    {L(lang, z.ar, z.en)}
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-dim">{L(lang, z.speciesAr, z.speciesEn)}</p>
                  <div className="mt-2">
                    <Meter label={L(lang, "الأعداد", "Population")} pct={pct}
                      color={pct >= 55 ? "var(--good)" : "var(--bad)"}
                      right={`${fmtNum(lang, z.pop)}/${fmtNum(lang, z.carrying)}`} />
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <button type="button" aria-label={L(lang, `قلل دوريات ${z.ar}`, `Reduce ${z.en} patrols`)}
                      onClick={() => setPatrol((prev) => ({ ...prev, [z.id]: Math.max(0, (prev[z.id] ?? 0) - 5) }))}
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface font-black text-ink transition active:scale-95">−</button>
                    <span className="flex-1 text-center text-sm font-black text-ink">
                      {L(lang, `دوريات ${fmtNum(lang, patrol[z.id] ?? 0)}٪`, `Patrols ${patrol[z.id] ?? 0}%`)}
                    </span>
                    <button type="button" aria-label={L(lang, `زود دوريات ${z.ar}`, `Increase ${z.en} patrols`)}
                      onClick={() => {
                        setPatrol((prev) => ({ ...prev, [z.id]: Math.min(70, (prev[z.id] ?? 0) + 5) }));
                        const vals = Object.values(patrol);
                        if (Math.max(...vals) - Math.min(...vals) <= 15) mark("balanced");
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface font-black text-ink transition active:scale-95">+</button>
                  </div>
                </div>
              );
            })}
          </div>
          <Meter label={L(lang, "إجمالي الدوريات المتاحة", "Total patrol capacity")} pct={Math.min(100, totalPatrol)}
            color={totalPatrol > 100 ? "var(--bad)" : "var(--accent)"}
            right={`${fmtNum(lang, totalPatrol)}/١٠٠`} />
          {totalPatrol > 100 && (
            <p className="rounded-2xl px-3 py-2 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">
              {L(lang, "دورياتك محدودة! قلّل منطقة عشان تقوّي منطقة تانية.", "Patrols are limited! Reduce one zone to strengthen another.")}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <StatCard label={L(lang, "صحة المحمية", "Reserve health")} value={`${fmtNum(lang, health)}%`}
              color={health >= 60 ? "var(--good)" : "var(--bad)"} />
            <StatCard label={L(lang, "الموسم", "Season")} value={fmtNum(lang, season)} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <BigBtn onClick={nextSeason} disabled={totalPatrol > 100}>
              <ShieldCheck className="h-5 w-5" />{L(lang, "الموسم اللي بعده", "Next season")}
            </BigBtn>
            <BigBtn tone="plain" onClick={reset}><RotateCcw className="h-5 w-5" />{L(lang, "محمية جديدة", "New reserve")}</BigBtn>
          </div>
          {log.length > 0 && (
            <ul className="grid gap-1.5">
              {log.slice(0, 4).map((entry, i) => (
                <li key={i} className="rounded-2xl bg-bg px-3 py-2 text-sm leading-relaxed text-dim" role="status">{entry}</li>
              ))}
            </ul>
          )}
        </div>
      </StationShell>
    </WowScreenShell>
  );
}
