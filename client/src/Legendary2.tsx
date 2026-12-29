// ميزات متقدمة — الموجة الثانية (2026-12-29، صاحب المنصة: «كله والمزيد»):
// ١ رحلة فضائية حقيقية ٢ مختبر الاختراعات ٣ مصر عبر العصور
// ٤ استوديو فيلم الدرس ٥ مترجم فوري صوتي ٦ مدرب رياضي بالكاميرا
// ٧ محاكمة تاريخية ٨ بورصة حقيقية افتراضية ٩ غوص تحت البحر
// ١٠ أطلس الكون
// Each screen: bilingual, six learn cards, six challenges, an
// 8-question final quiz paying real points (own kind, both editions),
// no key required. Real engines: Hohmann orbital mechanics, physics
// formulas, the lesson catalogue, the smart assistant's free engine,
// neural voices in all 12 languages, on-device pose estimation,
// live market prices, real ocean/universe data.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Anchor, Award, Battery, Camera, Check, Clapperboard, Cog, Copy, Dumbbell,
  Fan, Fish, Fuel, Gavel, Globe, Hammer, Lamp, Landmark, Languages, Lightbulb,
  Loader2, Mic, Orbit, Package, Pause, Play, Plus, RefreshCw, Rocket,
  RotateCcw, Satellite, Scale, ShieldCheck, Sparkles, Star, Sun, Timer,
  Trash2, TrendingUp, Trophy, Volume2, Waves, Wrench, X, Zap,
} from "lucide-react";
import { AnswerText } from "./AnswerText";
import robotWave from "./assets/robot-wave.webp";
import { LESSONS } from "./lessonsData";
import { neuralSynthesize } from "./neuralTts";
import type { TtsLang } from "./ttsVoices";
import { startListening, speechRecognitionSupported, type ListenHandle } from "./voice";
import {
  ChipRow, L, Meter, SliderRow, StationShell, StatCard, WowScreenShell,
  fmtNum, useWowStore,
} from "./WowKit";
import {
  BigBtn, GradeSubjectPick, askAI, cards, challengesOf, loadJson, makeQuiz,
  saveJson, shellProps, useSpeaker, type LegendaryProps,
} from "./legendaryShared";
import {
  decodeChallenge, diveLightPct, divePressureBar, diveTempC, encodeChallenge,
  inventionTest, jointAngleDeg, lightTravelLabel, marsHohmann, portfolioValue,
  propellantKg, repStep, type Holding, type RepCounter,
} from "./legendary2Model";

// ============================================================
// ١) رحلة فضائية حقيقية — Real Space Voyage (Earth → Mars)
// ============================================================
export function SpaceVoyageScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-spacevoyage-v1");
  const plan = useMemo(() => marsHohmann(), []);
  const [dryKg, setDryKg] = useState(1200);
  const [isp, setIsp] = useState(450);
  const [fuelKg, setFuelKg] = useState(3200);
  const [phase, setPhase] = useState<"plan" | "fly" | "done">("plan");
  const [day, setDay] = useState(0);
  const [fuelLeft, setFuelLeft] = useState(0);
  const [health, setHealth] = useState(100);
  const [eventIdx, setEventIdx] = useState(-1);
  const [log, setLog] = useState<string[]>([]);
  const needKg = propellantKg(dryKg, plan.dvTotalKmS, isp);
  const totalDays = Math.round(plan.transferDays);
  const events = [
    { at: 0.22, ar: "عاصفة شمسية قوية في الطريق! الإشعاع هيضرب المركبة.", en: "A strong solar storm is coming! Radiation will hit the ship.",
      goodAr: "الاحتماء في حجرة الماء المحمية", goodEn: "Shelter in the water-shielded cabin",
      badAr: "تكملة الشغل بره الحجرة", badEn: "Keep working outside the cabin",
      goodMsgAr: "عدّت العاصفة بأمان — الماء امتص الإشعاع.", goodMsgEn: "The storm passed safely — the water absorbed the radiation.",
      badMsgAr: "الطاقم أخد جرعة إشعاع — الصحة قلّت.", badMsgEn: "The crew took a radiation dose — health dropped." },
    { at: 0.48, ar: "عطل في مضخة تبريد المحرك في نص الطريق.", en: "A coolant pump failed halfway.",
      goodAr: "إصلاحها بقطع الغيار (بيستهلك وقود مناورة بسيط)", goodEn: "Repair it with spares (uses a little manoeuvre fuel)",
      badAr: "تجاهل العطل وتكملة الرحلة", badEn: "Ignore it and fly on",
      goodMsgAr: "اتصلحت المضخة والمركبة مستقرة.", goodMsgEn: "Pump repaired, ship stable.",
      badMsgAr: "الحرارة علت وأضرت بأنظمة المركبة.", badMsgEn: "Heat rose and damaged ship systems." },
    { at: 0.74, ar: "الملاحة بتقول المسار انحرف شوية عن المريخ.", en: "Navigation says the course drifted slightly off Mars.",
      goodAr: "حرق تصحيح مسار صغير دلوقتي", goodEn: "A small course-correction burn now",
      badAr: "الانتظار لآخر الرحلة", badEn: "Wait until the end of the trip",
      goodMsgAr: "رجعنا للمسار الصحيح بدقة.", goodMsgEn: "Back on the exact course.",
      badMsgAr: "الانحراف كبر والوصول بقى أصعب وأخطر.", badMsgEn: "The drift grew; arrival got harder and riskier." },
  ];
  const launch = () => {
    setFuelLeft(fuelKg); setHealth(100); setDay(0); setEventIdx(-1);
    setLog([L(lang, `انطلقت المركبة في مسار هوهمان — الوصول بعد ${fmtNum(lang, totalDays)} يوم.`, `Launched on a Hohmann transfer — arrival in ${totalDays} days.`)]);
    setPhase("fly"); mark("launched");
    if (fuelKg >= needKg) mark("fuelled");
  };
  const advance = (days: number) => {
    const next = Math.min(totalDays, day + days);
    const burn = needKg * (days / totalDays) * 0.92;
    setFuelLeft((f) => Math.max(0, f - burn));
    setDay(next);
    const ev = events.findIndex((e, i) => i > eventIdx && next >= e.at * totalDays);
    if (ev >= 0) setEventIdx(ev);
    if (next >= totalDays) {
      setPhase("done");
      if (fuelLeft - burn > 0 && health >= 60) mark("landed");
    }
  };
  const answerEvent = (good: boolean) => {
    const e = events[eventIdx];
    if (!e) return;
    if (good) {
      mark("handled");
      if (eventIdx === 1 || eventIdx === 2) setFuelLeft((f) => Math.max(0, f - 60));
      setLog((l) => [L(lang, e.goodMsgAr, e.goodMsgEn), ...l]);
    } else {
      setHealth((h) => Math.max(0, h - 22));
      setLog((l) => [L(lang, e.badMsgAr, e.badMsgEn), ...l]);
    }
    setEventIdx(-2 - eventIdx); // resolved marker
  };
  const pendingEvent = eventIdx >= 0 ? events[eventIdx] : undefined;
  const frac = day / totalDays;
  const shipAngle = -90 + frac * 180;
  const shipR = 62 + frac * 34;
  const shipX = 160 + shipR * Math.cos(shipAngle * Math.PI / 180);
  const shipY = 120 + shipR * Math.sin(shipAngle * Math.PI / 180) * 0.72;
  const arrived = phase === "done";
  const success = arrived && fuelLeft > 0 && health >= 60;

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="رحلة فضائية حقيقية" titleEn="Real Space Voyage"
      icon={<Rocket className="h-5 w-5" />}
      introAr="سافر من الأرض للمريخ بفيزياء مدارية حقيقية: احسب الوقود بمعادلة الصاروخ، اختار نافذة الإطلاق، وواجه العواصف الشمسية والأعطال في رحلة ٢٥٩ يومًا."
      introEn="Fly Earth to Mars on real orbital mechanics: size your propellant with the rocket equation, pick the launch window, and face solar storms and faults over a 259-day cruise."
      badgeAr="قائد رحلة المريخ" badgeEn="Mars Mission Commander"
      challenges={challengesOf([
        ["fuelled", "جهّز وقودًا يكفي حسابيًا للرحلة", "Load mathematically enough propellant"],
        ["launched", "أطلق المركبة نحو المريخ", "Launch the ship to Mars"],
        ["handled", "اتعامل صح مع حدث في الطريق", "Handle an in-flight event correctly"],
        ["landed", "اوصل المريخ بوقود وصحة كافيين", "Reach Mars with fuel and health to spare"],
      ])}
      learnCards={cards([
        ["مسار هوهمان", "The Hohmann transfer", "أرخص مسار بين كوكبين: قطع ناقص يلمس مدار الأرض ومدار المريخ، وبياخد ٢٥٩ يومًا — نص سنة المريخ تقريبًا.", "The cheapest path between two planets: an ellipse touching both orbits, taking 259 days — about half a Martian year."],
        ["نافذة الإطلاق", "The launch window", "الأرض والمريخ بيصطفوا صح كل ٧٨٠ يومًا بس، ولازم المريخ يسبق الأرض بـ٤٤ درجة عند الإطلاق عشان تقابله عند الوصول.", "Earth and Mars align only every 780 days, and Mars must lead Earth by 44° at launch so you meet it on arrival."],
        ["معادلة الصاروخ", "The rocket equation", "كل ما تزود وقود، الوقود نفسه بيحتاج وقود عشان يتشال — عشان كده صاروخ المريخ أغلبه خزانات.", "More fuel needs fuel to carry it — that is why a Mars rocket is mostly tanks."],
        ["دلتا-في", "Delta-v", "ميزانية السرعة للرحلة حوالي ٥٫٦ كم/ث من مدار الأرض لمدار المريخ — الرقم اللي بيحكم تصميم أي مهمة.", "The trip's speed budget is about 5.6 km/s from Earth orbit to Mars orbit — the number that governs mission design."],
        ["تأخير الإشارة", "Signal delay", "إشارة الراديو بين الأرض والمريخ بتاخد من ٣ لـ٢٢ دقيقة حسب المسافة — مفيش قيادة لحظية، المركبة لازم تقرر لوحدها.", "Radio between Earth and Mars takes 3–22 minutes — no live control; the ship must decide on its own."],
        ["العواصف الشمسية", "Solar storms", "انفجارات الشمس بترمي جسيمات مشحونة خطيرة؛ الماء والوقود حول حجرة الطاقم بيشتغلوا درع إشعاع طبيعي.", "Solar eruptions throw dangerous charged particles; water and fuel around the crew cabin act as a natural radiation shield."],
      ])}
      quiz={makeQuiz([
        ["رحلة هوهمان للأرض–المريخ بتاخد حوالي؟", "A Hohmann Earth–Mars trip takes about…", "٢٥٩ يومًا", "259 days", "٣٠ يومًا", "30 days", "١٠ سنوات", "10 years", "أسبوع", "A week", "نص مدار القطع الناقص.", "Half the transfer ellipse."],
        ["نافذة إطلاق المريخ بتتكرر كل؟", "Mars launch windows repeat every…", "٧٨٠ يومًا", "780 days", "٣٦٥ يومًا", "365 days", "٣٠ يومًا", "30 days", "١٢ سنة", "12 years", "الدورة الاقترانية بين الكوكبين.", "The synodic period."],
        ["المريخ لازم يسبق الأرض عند الإطلاق بـ؟", "At launch Mars must lead Earth by…", "٤٤ درجة", "44 degrees", "١٨٠ درجة", "180 degrees", "صفر", "Zero", "٩٠ درجة", "90 degrees", "عشان تقابله عند الوصول.", "So you meet it on arrival."],
        ["دلتا-في الرحلة حوالي؟", "The trip's delta-v is about…", "٥٫٦ كم/ث", "5.6 km/s", "٠٫٥ كم/ث", "0.5 km/s", "٥٠ كم/ث", "50 km/s", "٣٠٠ كم/ث", "300 km/s", "من مدار لمدار.", "Orbit to orbit."],
        ["ليه الصاروخ أغلبه وقود؟", "Why is a rocket mostly fuel?", "الوقود بيحتاج وقود عشان يتشال", "Fuel needs fuel to carry it", "للزينة", "Decoration", "الحديد غالي", "Iron is pricey", "عشان الصوت", "For the noise", "معادلة تسيولكوفسكي.", "The Tsiolkovsky equation."],
        ["إشارة الراديو للمريخ بتاخد؟", "Radio to Mars takes…", "٣–٢٢ دقيقة", "3–22 minutes", "ثانية", "One second", "يومًا", "A day", "سنة", "A year", "حسب المسافة بين الكوكبين.", "Depending on the distance."],
        ["درع الإشعاع الطبيعي في المركبة؟", "A natural radiation shield aboard?", "الماء والوقود حول الحجرة", "Water and fuel around the cabin", "الزجاج", "Glass", "البلاستيك الرقيق", "Thin plastic", "الهواء", "Air", "الهيدروجين في الماء يمتص الجسيمات.", "Hydrogen in water absorbs particles."],
        ["مسار هوهمان شكله؟", "A Hohmann transfer is…", "قطع ناقص يلمس المدارين", "An ellipse touching both orbits", "خط مستقيم", "A straight line", "دائرة حول الشمس", "A circle round the Sun", "حلزوني", "A spiral", "أرخص مسار طاقة.", "The cheapest-energy path."],
      ])}
      kind="spacevoyage"
      quizIntroAr="٨ أسئلة عن رحلة المريخ الحقيقية — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on the real Mars voyage — 2 points per correct answer."
      footnoteAr="الأرقام من ميكانيكا مدارية حقيقية (مسار هوهمان، معادلة تسيولكوفسكي) محسوبة على جهازك لحظة بلحظة."
      footnoteEn="Numbers come from real orbital mechanics (Hohmann transfer, Tsiolkovsky equation), computed live on your device.">
      <StationShell icon={<Satellite className="h-5 w-5" />} title={L(lang, "مهمة المريخ", "The Mars mission")}>
        <div className="mt-3 grid gap-3">
          <svg viewBox="0 0 320 240" className="w-full rounded-3xl" style={{ background: "#0b1026" }} role="img"
            aria-label={L(lang, "مسار المركبة من الأرض للمريخ", "Ship trajectory from Earth to Mars")}>
            {Array.from({ length: 40 }).map((_, i) => (
              <circle key={i} cx={(i * 73) % 320} cy={(i * 47) % 240} r={i % 5 === 0 ? 1.6 : 0.9} fill="#ffffff" opacity={0.35 + (i % 4) * 0.15} />
            ))}
            <circle cx="160" cy="120" r="13" fill="#f5b301" />
            <ellipse cx="160" cy="120" rx="62" ry="45" fill="none" stroke="#3b82f6" strokeWidth="1.4" strokeDasharray="4 4" />
            <ellipse cx="160" cy="120" rx="96" ry="69" fill="none" stroke="#e0653a" strokeWidth="1.4" strokeDasharray="4 4" />
            <circle cx="160" cy="75" r="6" fill="#3b82f6" />
            <circle cx={160 + 96 * Math.cos((-90 + 180) * Math.PI / 180)} cy={120 + 69 * Math.sin((-90 + 180) * Math.PI / 180)} r="5" fill="#e0653a" />
            <path d={`M 160 75 A 79 57 0 0 1 160 189`} fill="none" stroke="#2fbfa3" strokeWidth="2" opacity="0.55" />
            <g transform={`translate(${shipX} ${shipY})`}>
              <circle r="7" fill="#2fbfa3" opacity="0.3" />
              <path d="M0 -7 L4 5 L0 2 L-4 5 Z" fill="#ffffff" />
            </g>
            <text x="160" y="62" textAnchor="middle" fill="#bfdbfe" fontSize="10" fontWeight="bold">{L(lang, "الأرض", "Earth")}</text>
            <text x="160" y="208" textAnchor="middle" fill="#fecaca" fontSize="10" fontWeight="bold">{L(lang, "المريخ", "Mars")}</text>
          </svg>
          <div className="grid grid-cols-3 gap-2">
            <StatCard label={L(lang, "مدة الرحلة", "Trip time")} value={`${fmtNum(lang, totalDays)} ${L(lang, "يوم", "days")}`} />
            <StatCard label="Δv" value={`${plan.dvTotalKmS.toFixed(1)} ${L(lang, "كم/ث", "km/s")}`} />
            <StatCard label={L(lang, "نافذة الإطلاق", "Window")} value={`${fmtNum(lang, Math.round(plan.synodicDays))} ${L(lang, "يوم", "days")}`} />
          </div>
          {phase === "plan" && (
            <>
              <SliderRow label={L(lang, "كتلة المركبة الجافة", "Dry mass")} value={`${fmtNum(lang, dryKg)} ${L(lang, "كجم", "kg")}`}
                min={600} max={3000} step={100} val={dryKg} set={setDryKg} ariaLabel={L(lang, "كتلة المركبة الجافة", "Dry mass")} />
              <SliderRow label={L(lang, "كفاءة المحرك (Isp)", "Engine efficiency (Isp)")} value={`${fmtNum(lang, isp)} ${L(lang, "ثانية", "s")}`}
                min={300} max={900} step={10} val={isp} set={setIsp} ariaLabel="Isp" />
              <SliderRow label={L(lang, "الوقود المحمّل", "Propellant loaded")} value={`${fmtNum(lang, fuelKg)} ${L(lang, "كجم", "kg")}`}
                min={500} max={9000} step={100} val={fuelKg} set={setFuelKg} ariaLabel={L(lang, "الوقود المحمّل", "Propellant loaded")} />
              <p className="rounded-2xl px-3 py-2.5 text-sm font-bold leading-relaxed"
                style={fuelKg >= needKg
                  ? { background: "var(--good-soft)", color: "var(--good)" }
                  : { background: "var(--bad-soft)", color: "var(--bad)" }} role="status">
                {fuelKg >= needKg
                  ? L(lang, `الوقود كافٍ: الحساب بيقول محتاج ${fmtNum(lang, Math.round(needKg))} كجم على الأقل، ومعاك هامش أمان.`, `Enough propellant: the maths needs at least ${Math.round(needKg).toLocaleString()} kg, and you have margin.`)
                  : L(lang, `الوقود ناقص: محتاج ${fmtNum(lang, Math.round(needKg))} كجم على الأقل بمعادلة الصاروخ — زوّد الوقود أو خفّف المركبة أو حسّن المحرك.`, `Not enough: the rocket equation needs at least ${Math.round(needKg).toLocaleString()} kg — add fuel, lighten the ship, or improve the engine.`)}
              </p>
              <BigBtn onClick={launch}><Rocket className="h-5 w-5" />{L(lang, "أطلق نحو المريخ", "Launch to Mars")}</BigBtn>
            </>
          )}
          {phase !== "plan" && (
            <>
              <Meter label={L(lang, `اليوم ${fmtNum(lang, day)} من ${fmtNum(lang, totalDays)}`, `Day ${day} of ${totalDays}`)}
                pct={frac * 100} color="var(--accent)"
                right={L(lang, `إشارة الأرض بتتأخر ${fmtNum(lang, Math.round(3 + frac * 12))} دقيقة`, `Earth signal lags ${Math.round(3 + frac * 12)} min`)} />
              <div className="grid grid-cols-2 gap-2">
                <StatCard label={L(lang, "الوقود المتبقي", "Fuel left")} value={`${fmtNum(lang, Math.round(fuelLeft))} ${L(lang, "كجم", "kg")}`}
                  color={fuelLeft > 200 ? "var(--good)" : "var(--bad)"} />
                <StatCard label={L(lang, "صحة الطاقم والمركبة", "Crew & ship health")} value={`${fmtNum(lang, health)}%`}
                  color={health >= 60 ? "var(--good)" : "var(--bad)"} />
              </div>
              {pendingEvent && phase === "fly" ? (
                <div className="pop-in grid gap-2 rounded-3xl border p-3" style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
                  <p className="flex items-center gap-2 font-display font-bold text-ink"><Sun className="h-5 w-5" style={{ color: "var(--gold)" }} />{L(lang, pendingEvent.ar, pendingEvent.en)}</p>
                  <BigBtn onClick={() => answerEvent(true)}>{L(lang, pendingEvent.goodAr, pendingEvent.goodEn)}</BigBtn>
                  <BigBtn tone="plain" onClick={() => answerEvent(false)}>{L(lang, pendingEvent.badAr, pendingEvent.badEn)}</BigBtn>
                </div>
              ) : phase === "fly" ? (
                <div className="grid grid-cols-2 gap-2">
                  <BigBtn tone="plain" onClick={() => advance(15)}>{L(lang, "قدّم ١٥ يومًا", "Advance 15 days")}</BigBtn>
                  <BigBtn onClick={() => advance(45)}>{L(lang, "قدّم ٤٥ يومًا", "Advance 45 days")}</BigBtn>
                </div>
              ) : (
                <div className="pop-in grid gap-2 text-center">
                  <Trophy className="mx-auto h-9 w-9" style={{ color: success ? "var(--gold)" : "var(--dim)" }} />
                  <p className="font-display text-lg font-bold text-ink">
                    {success
                      ? L(lang, "وصلت المريخ! مهمة ناجحة يا قائد", "You reached Mars! Mission accomplished, Commander")
                      : fuelLeft <= 0
                        ? L(lang, "الوقود خلص قبل الوصول — المركبة تايهة في مدار حول الشمس.", "Propellant ran out before arrival — the ship is lost in solar orbit.")
                        : L(lang, "وصلت لكن بصحة متدهورة — المهمة نجت بالعافية.", "You arrived, but badly damaged — the mission barely survived.")}
                  </p>
                  <BigBtn onClick={() => setPhase("plan")}><RotateCcw className="h-5 w-5" />{L(lang, "مهمة جديدة", "New mission")}</BigBtn>
                </div>
              )}
              {log.length > 0 && (
                <ul className="grid gap-1.5">
                  {log.slice(0, 4).map((entry, i) => (
                    <li key={i} className="rounded-2xl bg-bg px-3 py-2 text-sm text-dim">{entry}</li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٢) مختبر الاختراعات — Invention Lab
// ============================================================
interface PartDef { id: string; ar: string; en: string; power: number; gear: number; battery: number; mass: number; cost: number; icon: typeof Cog }
const PARTS: PartDef[] = [
  { id: "motor-s", ar: "محرك صغير ٦٠ واط", en: "Small motor 60 W", power: 60, gear: 1, battery: 0, mass: 1.2, cost: 300, icon: Cog },
  { id: "motor-l", ar: "محرك قوي ٢٥٠ واط", en: "Powerful motor 250 W", power: 250, gear: 1, battery: 0, mass: 4, cost: 900, icon: Zap },
  { id: "gear", ar: "علبة تروس ١٠:١", en: "Gearbox 10:1", power: 0, gear: 10, battery: 0, mass: 1.5, cost: 350, icon: Cog },
  { id: "battery-s", ar: "بطارية ٢٠٠ واط/ساعة", en: "Battery 200 Wh", power: 0, gear: 1, battery: 200, mass: 2, cost: 500, icon: Battery },
  { id: "battery-l", ar: "بطارية ٨٠٠ واط/ساعة", en: "Battery 800 Wh", power: 0, gear: 1, battery: 800, mass: 7, cost: 1500, icon: Battery },
  { id: "solar", ar: "لوح شمسي ١٠٠ واط", en: "Solar panel 100 W", power: 100, gear: 1, battery: 300, mass: 3, cost: 1100, icon: Sun },
  { id: "pump", ar: "مضخة ماء", en: "Water pump", power: 0, gear: 1, battery: 0, mass: 1, cost: 250, icon: Fan },
  { id: "led", ar: "شريط إضاءة LED", en: "LED light strip", power: 0, gear: 1, battery: 0, mass: 0.4, cost: 180, icon: Lamp },
  { id: "frame", ar: "هيكل ألومنيوم خفيف", en: "Light aluminium frame", power: 0, gear: 1, battery: 0, mass: 2.5, cost: 400, icon: Hammer },
  { id: "wheels", ar: "عجلات ومحاور", en: "Wheels & axles", power: 0, gear: 1, battery: 0, mass: 1.8, cost: 300, icon: Cog },
];
interface RegisteredInvention { name: string; goal: string; score: number; date: string }

export function InventionLabScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-inventionlab-v1");
  const [goal, setGoal] = useState<"lift" | "move" | "pump" | "light">("lift");
  const [picked, setPicked] = useState<string[]>(["motor-s", "battery-s"]);
  const [tested, setTested] = useState<ReturnType<typeof inventionTest> | null>(null);
  const [name, setName] = useState("");
  const [registry, setRegistry] = useState<RegisteredInvention[]>(() => loadJson("emtehanak-inventions-v1", []));
  const chosen = PARTS.filter((x) => picked.includes(x.id));
  const power = chosen.reduce((s, x) => s + x.power, 0);
  const gear = chosen.reduce((s, x) => s * x.gear, 1);
  const battery = chosen.reduce((s, x) => s + x.battery, 0);
  const mass = chosen.reduce((s, x) => s + x.mass, 0);
  const cost = chosen.reduce((s, x) => s + x.cost, 0);
  const toggle = (id: string) => {
    setTested(null);
    setPicked((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
    mark("built");
  };
  const test = () => {
    const res = inventionTest(goal, power, gear, battery, mass, cost);
    setTested(res); mark("tested");
    if (res.verdict === "great" || res.verdict === "works") mark("works");
  };
  const register = () => {
    if (!tested || !name.trim()) return;
    const entry = { name: name.trim(), goal, score: tested.score, date: new Date().toISOString().slice(0, 10) };
    const next = [entry, ...registry].slice(0, 12);
    setRegistry(next); saveJson("emtehanak-inventions-v1", next);
    setName(""); mark("registered");
  };
  const goalLabel = { lift: L(lang, "رفع حمل ٢٠ كجم", "Lift a 20 kg load"), move: L(lang, "تحريك عربة ٦٠ كجم", "Move a 60 kg cart"), pump: L(lang, "ضخ ماء لارتفاع ٥ أمتار", "Pump water up 5 m"), light: L(lang, "إضاءة غرفة كاملة", "Light a whole room") }[goal];

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="مختبر الاختراعات" titleEn="Invention Lab"
      icon={<Lightbulb className="h-5 w-5" />}
      introAr="ابنِ جهازك من قطع حقيقية بمواصفات حقيقية، واختبره بقوانين فيزياء حقيقية (قدرة وعزم وطاقة)، ولو نجح سجّله باسمك في سجل المخترعين."
      introEn="Build a device from real parts with real specs, test it against real physics (power, torque, energy), and if it works register it under your name."
      badgeAr="المخترع الصغير" badgeEn="Young Inventor"
      challenges={challengesOf([
        ["built", "ركّب قطع جهازك بنفسك", "Assemble your device's parts"],
        ["tested", "اختبر جهازك بقوانين الفيزياء", "Test your device against physics"],
        ["works", "اعمل جهازًا يشتغل فعلًا", "Make a device that truly works"],
        ["registered", "سجّل اختراعًا باسمك", "Register an invention in your name"],
      ])}
      learnCards={cards([
        ["القدرة بالواط", "Power in watts", "رفع ٢٠ كجم بسرعة نص متر/ثانية محتاج حوالي ١٠٠ واط — القدرة = القوة × السرعة.", "Lifting 20 kg at 0.5 m/s needs about 100 W — power = force × speed."],
        ["التروس والعزم", "Gears and torque", "علبة تروس ١٠:١ بتضاعف العزم عشر مرات لكن بتقلل السرعة عشر مرات — مفيش حاجة ببلاش في الفيزياء.", "A 10:1 gearbox multiplies torque tenfold but cuts speed tenfold — physics gives nothing free."],
        ["الطاقة والبطارية", "Energy and batteries", "بطارية ٨٠٠ واط/ساعة تشغّل محرك ٢٠٠ واط أربع ساعات — الطاقة = القدرة × الزمن.", "An 800 Wh battery runs a 200 W motor for four hours — energy = power × time."],
        ["الكفاءة", "Efficiency", "كل محرك بيضيّع جزء من الطاقة حرارة واحتكاكًا؛ محركاتنا هنا كفاءتها ٨٢٪ زي الحقيقية.", "Every motor loses some energy to heat and friction; ours run at a realistic 82% efficiency."],
        ["براءة الاختراع", "Patents", "المخترع الحقيقي بيسجّل فكرته بتاريخ ووصف دقيق عشان يحمي حقه — زي سجلنا هنا بالظبط.", "A real inventor records the idea with a date and precise description to protect it — just like our registry."],
        ["جرّب وعدّل", "Test and iterate", "أحسن المخترعين فشلوا مئات المرات: إديسون جرّب آلاف الخيوط قبل المصباح. الفشل هنا معلومة، مش نهاية.", "The best inventors failed hundreds of times: Edison tried thousands of filaments. Failure here is data, not the end."],
      ])}
      quiz={makeQuiz([
        ["رفع ٢٠ كجم بسرعة ٠٫٥ م/ث محتاج قدرة حوالي؟", "Lifting 20 kg at 0.5 m/s needs about…", "١٠٠ واط", "100 W", "٥ واط", "5 W", "٥٠٠٠ واط", "5000 W", "صفر", "Zero", "القدرة = الوزن × السرعة.", "Power = weight × speed."],
        ["علبة تروس ١٠:١ تعمل إيه؟", "A 10:1 gearbox…", "تضاعف العزم وتقلل السرعة", "Multiplies torque, cuts speed", "تزود القدرة", "Adds power", "تلغي الاحتكاك", "Removes friction", "تشحن البطارية", "Charges the battery", "مقايضة فيزيائية.", "A physics trade-off."],
        ["بطارية ٨٠٠ واط/ساعة تشغّل ٢٠٠ واط لمدة؟", "An 800 Wh battery runs 200 W for…", "٤ ساعات", "4 hours", "٤ دقائق", "4 minutes", "٤ أيام", "4 days", "٤٠ ساعة", "40 hours", "الطاقة ÷ القدرة.", "Energy ÷ power."],
        ["كفاءة المحرك معناها؟", "Motor efficiency means…", "نسبة الطاقة المفيدة للمدخلة", "Useful energy ÷ input energy", "سرعته القصوى", "Its top speed", "وزنه", "Its weight", "سعره", "Its price", "الباقي بيضيع حرارة.", "The rest is lost as heat."],
        ["ليه نسجّل الاختراع بتاريخ؟", "Why register an invention with a date?", "لحماية حق المخترع", "To protect the inventor's right", "للزينة", "Decoration", "لزيادة الوزن", "To add weight", "لا سبب", "No reason", "إثبات الأسبقية.", "Proof of priority."],
        ["أقوى محرك في المختبر قدرته؟", "The lab's strongest motor is…", "٢٥٠ واط", "250 W", "٦٠ واط", "60 W", "١٠٠٠ واط", "1000 W", "١٠ واط", "10 W", "المحرك القوي.", "The powerful motor."],
        ["ضخ الماء لارتفاع أكبر يحتاج؟", "Pumping water higher needs…", "قدرة أكبر", "More power", "لونًا أجمل", "A nicer colour", "عجلات أكبر", "Bigger wheels", "صوتًا أعلى", "More noise", "شغل ضد الجاذبية.", "Work against gravity."],
        ["أول خطوة عند فشل الاختراع؟", "First step when an invention fails?", "تحليل السبب وتعديل التصميم", "Analyse why and redesign", "رميه فورًا", "Throw it away at once", "لوم القطع", "Blame the parts", "النوم", "Sleep", "الفشل معلومة.", "Failure is data."],
      ])}
      kind="inventionlab"
      quizIntroAr="٨ أسئلة عن فيزياء الاختراعات — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on invention physics — 2 points per correct answer."
      footnoteAr="الاختبار بقوانين حقيقية: قدرة الرفع والضخ والحركة، عزم التروس، وطاقة البطارية — محسوبة على جهازك."
      footnoteEn="Testing uses real laws: lifting/pumping/moving power, gear torque and battery energy — computed on your device.">
      <StationShell icon={<Wrench className="h-5 w-5" />} title={L(lang, "ورشة البناء والاختبار", "Build & test workshop")}>
        <div className="mt-3 grid gap-3">
          <ChipRow lang={lang} ariaLabel={L(lang, "هدف الجهاز", "Device goal")} value={goal}
            set={(g) => { setGoal(g); setTested(null); }}
            options={[
              { id: "lift", ar: "رافعة أحمال", en: "Load lifter" },
              { id: "move", ar: "عربة متحركة", en: "Moving cart" },
              { id: "pump", ar: "مضخة ماء", en: "Water pump" },
              { id: "light", ar: "إضاءة غرفة", en: "Room light" },
            ]} />
          <p className="text-sm font-bold text-dim">{L(lang, "المهمة:", "Mission:")} {goalLabel}</p>
          <div className="grid grid-cols-2 gap-2">
            {PARTS.map((part) => {
              const on = picked.includes(part.id);
              return (
                <button key={part.id} type="button" aria-pressed={on} onClick={() => toggle(part.id)}
                  className="flex min-h-14 items-center gap-2 rounded-2xl border-2 px-3 text-start transition active:scale-[0.99]"
                  style={{
                    borderColor: on ? "var(--accent)" : "var(--border)",
                    background: on ? "var(--accent-soft)" : "var(--bg)",
                  }}>
                  <part.icon className="h-5 w-5 shrink-0 text-accent" />
                  <span className="min-w-0">
                    <span className="block text-sm font-bold leading-tight text-ink">{L(lang, part.ar, part.en)}</span>
                    <span className="block text-xs text-dim">{fmtNum(lang, part.cost)} {L(lang, "جنيه", "EGP")} · {part.mass} {L(lang, "كجم", "kg")}</span>
                  </span>
                  {on && <Check className="ms-auto h-5 w-5 shrink-0" style={{ color: "var(--good)" }} />}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-4 gap-2">
            <StatCard label={L(lang, "القدرة", "Power")} value={`${fmtNum(lang, power)} W`} />
            <StatCard label={L(lang, "البطارية", "Battery")} value={`${fmtNum(lang, battery)} Wh`} />
            <StatCard label={L(lang, "الوزن", "Mass")} value={`${mass.toFixed(1)} kg`} />
            <StatCard label={L(lang, "التكلفة", "Cost")} value={`${fmtNum(lang, cost)}`} />
          </div>
          <BigBtn onClick={test} disabled={power === 0}><Zap className="h-5 w-5" />{L(lang, "اختبر الجهاز", "Test the device")}</BigBtn>
          {tested && (
            <div className="pop-in grid gap-3">
              <Meter label={L(lang, "نتيجة الاختبار", "Test score")} pct={tested.score}
                color={tested.score >= 55 ? "var(--good)" : "var(--bad)"}
                right={`${fmtNum(lang, tested.score)}/١٠٠`} />
              <p className="rounded-2xl px-3 py-2.5 text-sm font-bold leading-relaxed"
                style={tested.score >= 55
                  ? { background: "var(--good-soft)", color: "var(--good)" }
                  : { background: "var(--bad-soft)", color: "var(--bad)" }} role="status">
                {tested.verdict === "great" && L(lang, `اختراع عبقري! العزم ${tested.torqueNm.toFixed(0)} نيوتن·متر والطاقة تكفي تشغيلًا طويلًا.`, `Brilliant invention! Torque ${tested.torqueNm.toFixed(0)} N·m with energy for a long run.`)}
                {tested.verdict === "works" && L(lang, "الجهاز بيشتغل وينجز المهمة — حسّن التكلفة أو البطارية لدرجة أعلى.", "It works and completes the mission — improve cost or battery for a higher score.")}
                {tested.verdict === "weak" && L(lang, "بيتحرك بالعافية: القدرة أو العزم مش كفاية للمهمة — جرّب محركًا أقوى أو علبة تروس.", "It barely moves: power or torque is short — try a stronger motor or a gearbox.")}
                {tested.verdict === "fail" && L(lang, "الفيزياء بتقول لأ: القدرة أقل بكتير من احتياج المهمة. عدّل التصميم وجرّب تاني.", "Physics says no: power is far below the mission's need. Redesign and retry.")}
              </p>
              {tested.score >= 55 && (
                <div className="grid gap-2">
                  <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60}
                    aria-label={L(lang, "اسم الاختراع", "Invention name")}
                    placeholder={L(lang, "سمِّ اختراعك… مثال: رافعة النيل الذكية", "Name your invention… e.g. Smart Nile Lifter")}
                    className="min-h-12 rounded-2xl border border-line bg-bg px-3 font-display font-bold text-ink" />
                  <BigBtn tone="gold" onClick={register} disabled={!name.trim()}>
                    <Award className="h-5 w-5" />{L(lang, "سجّل الاختراع باسمي", "Register it in my name")}
                  </BigBtn>
                </div>
              )}
            </div>
          )}
          {registry.length > 0 && (
            <div>
              <p className="mb-2 flex items-center gap-2 font-display font-bold text-ink">
                <Award className="h-5 w-5" style={{ color: "var(--gold)" }} />{L(lang, "سجل اختراعاتي", "My invention registry")}
              </p>
              <ul className="grid gap-1.5">
                {registry.map((r, i) => (
                  <li key={i} className="flex items-center gap-2 rounded-2xl border border-line bg-bg px-3 py-2 text-sm">
                    <span className="flex-1 font-bold text-ink">{r.name}</span>
                    <span className="text-dim">{r.date}</span>
                    <span className="rounded-full bg-accentsoft px-2 py-0.5 text-xs font-bold text-accent">{fmtNum(lang, r.score)}/١٠٠</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٣) مصر عبر العصور — Egypt Through the Ages
// ============================================================
interface EraStation {
  placeAr: string; placeEn: string; personAr: string; personEn: string;
  sayAr: string; sayEn: string; qAr: string; qEn: string;
  optsAr: string[]; optsEn: string[]; answer: number; factAr: string; factEn: string;
  artifactAr: string; artifactEn: string;
}
interface Era { id: string; ar: string; en: string; yearAr: string; yearEn: string; color: string; stations: EraStation[] }
const ERAS: Era[] = [
  { id: "pharaonic", ar: "القاهرة الفرعونية (منف)", en: "Pharaonic Memphis", yearAr: "حوالي ١٢٧٩ ق.م — عصر رمسيس الثاني", yearEn: "c. 1279 BC — age of Ramesses II", color: "#b97e10", stations: [
    { placeAr: "معبد بتاح", placeEn: "Temple of Ptah", personAr: "الكاهن حورمحب", personEn: "Priest Horemheb",
      sayAr: "أهلًا بك في منف، عاصمة مصر. معبدنا لبتاح، إله الصنّاع والحرفيين.", sayEn: "Welcome to Memphis, Egypt's capital. Our temple honours Ptah, god of craftsmen.",
      qAr: "منف كانت عاصمة مصر في أي عصر؟", qEn: "Memphis was Egypt's capital in which age?",
      optsAr: ["منذ عصر الملك مينا مؤسس الدولة", "في العصر المملوكي", "في العصر الحديث", "لم تكن عاصمة أبدًا"],
      optsEn: ["Since King Menes founded the state", "In the Mamluk age", "In modern times", "It was never a capital"], answer: 0,
      factAr: "أسسها الملك مينا حوالي ٣١٠٠ ق.م وظلت عاصمة إدارية آلاف السنين.", factEn: "Founded by King Menes c. 3100 BC, it stayed an administrative capital for millennia.",
      artifactAr: "تمثال صغير لبتاح", artifactEn: "Small statue of Ptah" },
    { placeAr: "ورشة النحاتين", placeEn: "Sculptors' workshop", personAr: "النحات باك", personEn: "Sculptor Bak",
      sayAr: "بننحت تماثيل الملك من الجرانيت الأسود القادم من أسوان بالنيل.", sayEn: "We carve the king's statues from black granite floated down the Nile from Aswan.",
      qAr: "إزاي كانت الكتل الحجرية الضخمة بتتنقل؟", qEn: "How were huge stone blocks transported?",
      optsAr: ["بالسفن في النيل وقت الفيضان", "بالعربات على الطرق", "بالطيران", "بالقطارات"],
      optsEn: ["By boat on the Nile at flood time", "By carts on roads", "By air", "By train"], answer: 0,
      factAr: "النيل كان الطريق السريع لمصر: الفيضان يرفع السفن المحملة بالأحجار.", factEn: "The Nile was Egypt's highway: the flood lifted stone-laden barges.",
      artifactAr: "إزميل نحات برونزي", artifactEn: "Bronze sculptor's chisel" },
    { placeAr: "سوق منف", placeEn: "Memphis market", personAr: "التاجرة ميريت", personEn: "Trader Merit",
      sayAr: "عندي قمح وكتان وعطور من بلاد بونت. بندفع بالمقايضة وحلقات النحاس.", sayEn: "I sell wheat, linen and incense from Punt. We pay by barter and copper rings.",
      qAr: "المصريون القدماء استخدموا إيه بدل العملات؟", qEn: "What did ancient Egyptians use instead of coins?",
      optsAr: ["المقايضة وأوزان المعادن", "بطاقات بنكية", "عملات ورقية", "شيكات"],
      optsEn: ["Barter and weighed metal", "Bank cards", "Paper money", "Cheques"], answer: 0,
      factAr: "العملات المعدنية ظهرت متأخرًا؛ قبلها المقايضة بمعيار قيمة مثل الدبن.", factEn: "Coins came late; before them, barter against a value standard like the deben.",
      artifactAr: "حلقة نحاس للتبادل", artifactEn: "Copper exchange ring" },
    { placeAr: "ميناء النيل", placeEn: "Nile harbour", personAr: "القبطان أحمس", personEn: "Captain Ahmose",
      sayAr: "سفينتي رايحة طيبة في الجنوب. النيل بيجري شمالًا والرياح بتدفعنا جنوبًا.", sayEn: "My ship sails south to Thebes. The Nile flows north and the wind pushes us south.",
      qAr: "ليه السفر جنوبًا كان بالشراع وشمالًا بالتيار؟", qEn: "Why sail south but drift north?",
      optsAr: ["الرياح شمالية والتيار للشمال", "لأن النيل بيجري جنوبًا", "لأن الجنوب أعلى دائمًا", "صدفة"],
      optsEn: ["Wind blows from the north, current flows north", "The Nile flows south", "The south is always uphill", "Coincidence"], answer: 0,
      factAr: "معادلة عبقرية: شراع للجنوب وتيار للشمال — النيل طريق باتجاهين.", factEn: "A brilliant equation: sail south, drift north — a two-way river road.",
      artifactAr: "خريطة نيلية على بردية", artifactEn: "Papyrus Nile map" },
  ] },
  { id: "mamluk", ar: "القاهرة المملوكية", en: "Mamluk Cairo", yearAr: "حوالي ١٣٥٠م — عصر السلطان الناصر محمد", yearEn: "c. 1350 AD — age of Sultan al-Nasir Muhammad", color: "#0e6b5c", stations: [
    { placeAr: "شارع بين القصرين", placeEn: "Bayn al-Qasrayn street", personAr: "الحاج عمر التاجر", personEn: "Hajj Umar the merchant",
      sayAr: "القاهرة أكبر مدينة في العالم الإسلامي دلوقتي، والقوافل جاية من الشام والحجاز.", sayEn: "Cairo is now the largest city in the Islamic world; caravans arrive from Syria and the Hijaz.",
      qAr: "ليه القاهرة المملوكية ازدهرت تجاريًا؟", qEn: "Why did Mamluk Cairo flourish in trade?",
      optsAr: ["موقعها بين البحرين وطريق التوابل", "لأن فيها مناجم ذهب", "لأنها على المحيط", "بسبب النفط"],
      optsEn: ["Its place between two seas on the spice route", "Gold mines", "It sits on an ocean", "Oil"], answer: 0,
      factAr: "التوابل من الهند تمر بمصر لأوروبا — والمماليك بياخدوا رسوم العبور.", factEn: "Indian spices crossed Egypt to Europe — and the Mamluks taxed the transit.",
      artifactAr: "كيس بهارات هندي", artifactEn: "Bag of Indian spices" },
    { placeAr: "مدرسة السلطان حسن", placeEn: "Madrasa of Sultan Hasan", personAr: "الطالب يوسف", personEn: "Student Yusuf",
      sayAr: "بدرس الفقه على المذاهب الأربعة هنا، والمدرسة فيها سكن وطعام مجانًا.", sayEn: "I study law in the four schools here; the madrasa gives free lodging and food.",
      qAr: "المدرسة المملوكية كانت بتقدم للطالب؟", qEn: "A Mamluk madrasa gave students…",
      optsAr: ["تعليم وسكن وطعام وراتب", "تعليم فقط بمقابل", "رياضة فقط", "لا شيء"],
      optsEn: ["Teaching, lodging, food and a stipend", "Paid teaching only", "Sport only", "Nothing"], answer: 0,
      factAr: "الأوقاف كانت بتموّل المدارس — نظام تعليم مجاني متكامل من ٧٠٠ سنة.", factEn: "Endowments funded the madrasas — a complete free education system 700 years ago.",
      artifactAr: "مخطوطة فقه مزخرفة", artifactEn: "Illuminated law manuscript" },
    { placeAr: "القلعة", placeEn: "The Citadel", personAr: "الأمير أيتمش", personEn: "Amir Aytmish",
      sayAr: "من هنا بنحكم مصر والشام. هزمنا المغول في عين جالوت وحمينا العالم الإسلامي.", sayEn: "From here we rule Egypt and Syria. We defeated the Mongols at Ain Jalut and shielded the Islamic world.",
      qAr: "معركة عين جالوت كانت سنة؟", qEn: "The Battle of Ain Jalut was in…",
      optsAr: ["١٢٦٠م بقيادة قطز والظاهر بيبرس", "١٥١٧م", "١٨٠٥م", "٩٦٩م"],
      optsEn: ["1260 AD under Qutuz and Baybars", "1517 AD", "1805 AD", "969 AD"], answer: 0,
      factAr: "أول هزيمة كبرى للمغول، وبعدها القاهرة بقت عاصمة الخلافة العباسية رمزيًا.", factEn: "The Mongols' first great defeat; Cairo then hosted the Abbasid caliphate in name.",
      artifactAr: "درع مملوكي مزخرف", artifactEn: "Ornamented Mamluk shield" },
    { placeAr: "وكالة الغوري", placeEn: "Wikala of al-Ghuri", personAr: "الوكيل حسن", personEn: "Agent Hasan",
      sayAr: "الوكالة فندق ومخزن وسوق في مبنى واحد للتجار الغرباء وبضائعهم.", sayEn: "The wikala is hotel, warehouse and market in one building for foreign merchants.",
      qAr: "الوكالة المملوكية كانت؟", qEn: "A Mamluk wikala was…",
      optsAr: ["فندق ومخزن وسوق للتجار", "قصر للسلطان", "سجن", "معبد"],
      optsEn: ["Hotel, warehouse and market for merchants", "The sultan's palace", "A prison", "A temple"], answer: 0,
      factAr: "نظام لوجستي متكامل: غرف فوق ومخازن ومحلات تحت حول فناء.", factEn: "A complete logistics system: rooms above, stores and shops below around a courtyard.",
      artifactAr: "مفتاح مخزن وكالة", artifactEn: "Wikala store key" },
  ] },
  { id: "modern", ar: "القاهرة الحديثة", en: "Modern Cairo", yearAr: "اليوم — عاصمة ٢٠ مليون نسمة", yearEn: "Today — a capital of 20 million", color: "#1d4ed8", stations: [
    { placeAr: "مترو الأنفاق", placeEn: "The Metro", personAr: "المهندسة سارة", personEn: "Engineer Sara",
      sayAr: "المترو بينقل ملايين كل يوم، وخطوطه بتربط القاهرة الكبرى كلها.", sayEn: "The metro carries millions daily, linking all of Greater Cairo.",
      qAr: "مترو القاهرة افتُتح سنة؟", qEn: "Cairo Metro opened in…",
      optsAr: ["١٩٨٧م — أول مترو في أفريقيا والشرق الأوسط", "١٩٥٢م", "٢٠١٠م", "١٨٦٩م"],
      optsEn: ["1987 — first metro in Africa and the Middle East", "1952", "2010", "1869"], answer: 0,
      factAr: "الخط الأول من حلوان للمرج، ودلوقتي شبكة خطوط بتتوسع كل سنة.", factEn: "Line 1 ran Helwan to El Marg; the network keeps growing.",
      artifactAr: "تذكرة مترو ذكية", artifactEn: "Smart metro card" },
    { placeAr: "برج القاهرة", placeEn: "Cairo Tower", personAr: "المرشد كريم", personEn: "Guide Karim",
      sayAr: "البرج ١٨٧ مترًا، أطول من الهرم الأكبر، وتصميمه مستوحى من زهرة اللوتس.", sayEn: "The tower is 187 m — taller than the Great Pyramid — inspired by the lotus flower.",
      qAr: "ارتفاع برج القاهرة؟", qEn: "Cairo Tower's height?",
      optsAr: ["١٨٧ مترًا", "١٠٠ متر", "٣٠٠ متر", "٥٠ مترًا"],
      optsEn: ["187 metres", "100 metres", "300 metres", "50 metres"], answer: 0,
      factAr: "بُني ١٩٦١م من الخرسانة المسلحة على شكل ساق لوتس.", factEn: "Built in 1961 of reinforced concrete as a lotus stem.",
      artifactAr: "صورة بانورامية من البرج", artifactEn: "Panorama photo from the tower" },
    { placeAr: "المتحف المصري الكبير", placeEn: "Grand Egyptian Museum", personAr: "عالمة الآثار د. منى", personEn: "Archaeologist Dr Mona",
      sayAr: "هنا كنوز توت عنخ آمون كاملة لأول مرة، على بعد خطوات من الأهرامات.", sayEn: "Here Tutankhamun's treasures are complete for the first time, steps from the pyramids.",
      qAr: "مقبرة توت عنخ آمون اكتُشفت سنة؟", qEn: "Tutankhamun's tomb was found in…",
      optsAr: ["١٩٢٢م بواسطة هوارد كارتر", "١٨٠٠م", "١٩٥٠م", "٢٠٠٠م"],
      optsEn: ["1922 by Howard Carter", "1800", "1950", "2000"], answer: 0,
      factAr: "المقبرة الوحيدة شبه الكاملة لفرعون، وفيها أكثر من ٥٠٠٠ قطعة.", factEn: "The only near-intact pharaoh's tomb, with over 5,000 objects.",
      artifactAr: "نموذج قناع توت عنخ آمون", artifactEn: "Model of Tutankhamun's mask" },
    { placeAr: "كورنيش النيل", placeEn: "Nile Corniche", personAr: "الكابتن محمود", personEn: "Captain Mahmoud",
      sayAr: "الفلوكة دي بتمشي بالرياح زي مراكب الفراعنة من ٥٠٠٠ سنة بالظبط.", sayEn: "This felucca sails on wind exactly like pharaonic boats 5,000 years ago.",
      qAr: "إيه اللي بيربط قاهرة اليوم بمنف القديمة؟", qEn: "What links today's Cairo to ancient Memphis?",
      optsAr: ["النيل — شريان الحياة نفسه", "المترو", "الطائرات", "لا شيء"],
      optsEn: ["The Nile — the same lifeline", "The metro", "Aeroplanes", "Nothing"], answer: 0,
      factAr: "٥٠٠٠ سنة والمدن بتتغير والنيل ثابت: مصدر الماء والنقل والحياة.", factEn: "5,000 years of changing cities, one constant Nile: water, transport, life.",
      artifactAr: "شراع فلوكة صغير", artifactEn: "Miniature felucca sail" },
  ] },
];

export function EgyptAgesScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-egyptages-v1");
  const [eraId, setEraId] = useState("pharaonic");
  const [station, setStation] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [collected, setCollected] = useState<string[]>(() => loadJson("emtehanak-egyptages-artifacts-v1", []));
  const era = ERAS.find((e) => e.id === eraId) ?? ERAS[0]!;
  const st = era.stations[station] ?? era.stations[0]!;
  const eraDone = era.stations.every((s) => collected.includes(`${era.id}:${s.artifactEn}`));
  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === st.answer) {
      mark("met");
      const key = `${era.id}:${st.artifactEn}`;
      if (!collected.includes(key)) {
        const next = [...collected, key];
        setCollected(next); saveJson("emtehanak-egyptages-artifacts-v1", next);
        mark("artifact");
        if (era.stations.every((s) => next.includes(`${era.id}:${s.artifactEn}`))) mark("era");
        if (ERAS.every((e) => e.stations.every((s) => next.includes(`${e.id}:${s.artifactEn}`)))) mark("all-eras");
      }
    }
  };
  const goEra = (id: string) => { setEraId(id); setStation(0); setPicked(null); mark("travelled"); };

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="مصر عبر العصور" titleEn="Egypt Through the Ages"
      icon={<Landmark className="h-5 w-5" />}
      introAr="سافر بالزمن وامشِ في منف الفرعونية وقاهرة المماليك والقاهرة الحديثة: قابل ناس كل عصر، جاوب أسئلتهم، واجمع قطعة أثرية من كل محطة."
      introEn="Time-travel and walk Pharaonic Memphis, Mamluk Cairo and modern Cairo: meet each age's people, answer their questions, and collect an artefact at every station."
      badgeAr="رحّالة العصور" badgeEn="Time Traveller of Egypt"
      challenges={challengesOf([
        ["travelled", "سافر لعصر آخر", "Travel to another age"],
        ["met", "قابل شخصًا من الماضي وجاوب صح", "Meet someone from the past and answer right"],
        ["era", "كمّل محطات عصر كامل", "Complete a whole age's stations"],
        ["all-eras", "اجمع قطع العصور الثلاثة كلها", "Collect all three ages' artefacts"],
      ])}
      learnCards={cards([
        ["منف أول عاصمة", "Memphis, first capital", "الملك مينا وحّد القطرين حوالي ٣١٠٠ ق.م وأسس منف عند التقاء الدلتا بالصعيد.", "King Menes united the Two Lands c. 3100 BC and founded Memphis where Delta meets Upper Egypt."],
        ["القاهرة مدينة الألف مئذنة", "City of a thousand minarets", "المماليك بنوا مدارس ومساجد وقبابًا جعلت القاهرة أعظم مدن العالم الإسلامي.", "The Mamluks built madrasas, mosques and domes that made Cairo the Islamic world's greatest city."],
        ["النيل ثابت", "The constant Nile", "العواصم اتنقلت من منف لطيبة للقاهرة، لكن كلها على ضفاف النيل.", "Capitals moved Memphis → Thebes → Cairo, all on the Nile's banks."],
        ["الأوقاف والتعليم", "Endowments & education", "نظام الوقف موّل مدارس ومستشفيات ومكتبات مجانية لقرون.", "The waqf system funded free schools, hospitals and libraries for centuries."],
        ["عين جالوت ١٢٦٠", "Ain Jalut 1260", "انتصار المماليك على المغول أنقذ مصر والشام وغيّر تاريخ المنطقة.", "The Mamluk victory over the Mongols saved Egypt and Syria and changed regional history."],
        ["القاهرة اليوم", "Cairo today", "أكبر مدينة عربية، فيها مترو وبرج ومتحف هو الأكبر في العالم لآثار حضارة واحدة.", "The largest Arab city, with a metro, a tower, and the world's largest museum of one civilisation."],
      ])}
      quiz={makeQuiz([
        ["من أسس منف؟", "Who founded Memphis?", "الملك مينا", "King Menes", "رمسيس الثاني", "Ramesses II", "صلاح الدين", "Saladin", "محمد علي", "Muhammad Ali", "موحّد القطرين.", "Unifier of the Two Lands."],
        ["عين جالوت كانت سنة؟", "Ain Jalut was in…", "١٢٦٠م", "1260 AD", "١٥١٧م", "1517 AD", "٩٦٩م", "969 AD", "١٨٠٥م", "1805 AD", "قطز وبيبرس ضد المغول.", "Qutuz and Baybars vs the Mongols."],
        ["أول مترو في أفريقيا افتُتح في؟", "Africa's first metro opened in…", "القاهرة ١٩٨٧م", "Cairo 1987", "الجزائر ٢٠١١م", "Algiers 2011", "تونس ١٩٨٥م", "Tunis 1985", "المغرب ٢٠١١م", "Morocco 2011", "مترو القاهرة.", "Cairo Metro."],
        ["برج القاهرة مستوحى من؟", "Cairo Tower is inspired by…", "زهرة اللوتس", "The lotus flower", "الهرم", "The pyramid", "المسلة", "An obelisk", "النخلة", "A palm", "ساق لوتس خرسانية.", "A concrete lotus stem."],
        ["التوابل كانت بتمر بمصر لأنها؟", "Spices crossed Egypt because it…", "بين البحر الأحمر والمتوسط", "Lies between the Red Sea and Mediterranean", "فيها موانئ محيط", "Has ocean ports", "أرخص بلد", "Is cheapest", "فيها توابل محلية", "Grows spices", "جسر بين بحرين.", "A bridge between two seas."],
        ["المدرسة المملوكية موّلها؟", "Mamluk madrasas were funded by…", "الأوقاف", "Endowments (waqf)", "ضرائب الطلاب", "Student fees", "القروض", "Loans", "الإعلانات", "Advertisements", "وقف خيري دائم.", "Perpetual charitable endowment."],
        ["مقبرة توت عنخ آمون اكتُشفت؟", "Tutankhamun's tomb was found in…", "١٩٢٢م", "1922", "١٨٢٢م", "1822", "١٩٥٢م", "1952", "٢٠١١م", "2011", "هوارد كارتر في وادي الملوك.", "Howard Carter in the Valley of the Kings."],
        ["إيه الثابت عبر العصور الثلاثة؟", "The constant across all three ages?", "النيل", "The Nile", "المترو", "The metro", "القلعة", "The Citadel", "العملات", "Coins", "شريان الحياة.", "The lifeline."],
      ])}
      kind="egyptages"
      quizIntroAr="٨ أسئلة عن مصر عبر العصور — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on Egypt through the ages — 2 points per correct answer."
      footnoteAr="الشخصيات تمثيلية لكن الحقائق والأماكن والتواريخ حقيقية من تاريخ مصر ومنهج الدراسات الاجتماعية."
      footnoteEn="The people are representative, but the facts, places and dates are real Egyptian history from the social-studies curriculum.">
      <StationShell icon={<Globe className="h-5 w-5" />} title={L(lang, "آلة الزمن", "The time machine")}>
        <div className="mt-3 grid gap-3">
          <ChipRow lang={lang} ariaLabel={L(lang, "اختر العصر", "Choose the age")} value={eraId} set={goEra}
            options={ERAS.map((e) => ({ id: e.id, ar: e.ar, en: e.en }))} />
          <div className="rounded-3xl p-4 text-white" style={{ background: era.color }}>
            <p className="font-display text-lg font-black">{L(lang, era.ar, era.en)}</p>
            <p className="text-sm opacity-90">{L(lang, era.yearAr, era.yearEn)}</p>
            <div className="mt-3 flex gap-1.5">
              {era.stations.map((s, i) => {
                const got = collected.includes(`${era.id}:${s.artifactEn}`);
                return (
                  <button key={s.placeEn} type="button" aria-label={L(lang, s.placeAr, s.placeEn)}
                    onClick={() => { setStation(i); setPicked(null); }}
                    className="flex h-10 flex-1 items-center justify-center rounded-full text-sm font-black transition active:scale-95"
                    style={{
                      background: i === station ? "#ffffff" : "rgba(255,255,255,0.25)",
                      color: i === station ? era.color : "#ffffff",
                    }}>
                    {got ? "✓" : fmtNum(lang, i + 1)}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid gap-2">
            <p className="font-display text-base font-bold text-ink">{L(lang, st.placeAr, st.placeEn)} — {L(lang, st.personAr, st.personEn)}</p>
            <p className="rounded-2xl bg-bg px-4 py-3 text-base leading-relaxed text-ink">«{L(lang, st.sayAr, st.sayEn)}»</p>
            <p className="font-display font-bold text-accent">{L(lang, st.qAr, st.qEn)}</p>
            <div className="grid gap-2">
              {(lang === "ar" ? st.optsAr : st.optsEn).map((opt, i) => {
                const isA = i === st.answer; const isP = picked === i;
                return (
                  <button key={i} type="button" disabled={picked !== null} onClick={() => pick(i)}
                    className="min-h-12 rounded-2xl border-2 px-4 text-start font-display font-bold text-ink"
                    style={{
                      borderColor: picked !== null && isA ? "var(--good)" : isP ? "var(--bad)" : "var(--border)",
                      background: picked !== null && isA ? "var(--good-soft)" : isP ? "var(--bad-soft)" : "var(--bg)",
                    }}>
                    {opt}
                    {picked !== null && isA && <Check className="ms-2 inline h-5 w-5" style={{ color: "var(--good)" }} />}
                    {isP && !isA && <X className="ms-2 inline h-5 w-5" style={{ color: "var(--bad)" }} />}
                  </button>
                );
              })}
            </div>
            {picked !== null && (
              <div className="pop-in grid gap-2">
                <p className="rounded-2xl bg-accentsoft px-3 py-2.5 text-sm leading-relaxed text-accent">{L(lang, st.factAr, st.factEn)}</p>
                {picked === st.answer && (
                  <p className="flex items-center gap-2 rounded-2xl px-3 py-2.5 font-display font-bold" style={{ background: "var(--gold-soft)", color: "var(--gold)" }} role="status">
                    <Star className="h-5 w-5" />{L(lang, `جمعت قطعة أثرية: ${st.artifactAr}`, `Artefact collected: ${st.artifactEn}`)}
                  </p>
                )}
                {station + 1 < era.stations.length ? (
                  <BigBtn onClick={() => { setStation(station + 1); setPicked(null); }}>{L(lang, "المحطة اللي بعدها", "Next station")}</BigBtn>
                ) : (
                  <p className="text-center font-display font-bold text-ink" role="status">
                    {eraDone
                      ? L(lang, "كمّلت العصر ده كله! جرّب عصرًا تاني من فوق.", "You completed this whole age! Try another age above.")
                      : L(lang, "خلصت محطات العصر — ارجع للمحطات الناقصة من الأرقام فوق.", "End of this age — revisit missed stations from the numbers above.")}
                  </p>
                )}
              </div>
            )}
          </div>
          <p className="text-center text-sm font-bold text-dim" role="status">
            {L(lang, `قطعك الأثرية: ${fmtNum(lang, collected.length)} من ${fmtNum(lang, 12)}`, `Your artefacts: ${collected.length} of 12`)}
          </p>
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٤) استوديو فيلم الدرس — Lesson Film Studio
// ============================================================
interface FilmScene { bg: string; line: string }
interface SavedFilm { title: string; scenes: FilmScene[]; date: string }
const FILM_BGS = [
  { id: "space", ar: "الفضاء", en: "Space", css: "linear-gradient(180deg,#0b1026,#1e2a5a)" },
  { id: "nile", ar: "النيل", en: "The Nile", css: "linear-gradient(180deg,#7dd3fc,#0e7490)" },
  { id: "lab", ar: "المعمل", en: "Laboratory", css: "linear-gradient(180deg,#134e4a,#0e6b5c)" },
  { id: "desert", ar: "الصحراء والأهرامات", en: "Desert & pyramids", css: "linear-gradient(180deg,#fbbf24,#b45309)" },
  { id: "school", ar: "المدرسة", en: "School", css: "linear-gradient(180deg,#fde68a,#f59e0b)" },
  { id: "sea", ar: "أعماق البحر", en: "Deep sea", css: "linear-gradient(180deg,#0369a1,#082f49)" },
];

export function LessonFilmScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-lessonfilm-v1");
  const [grade, setGrade] = useState(p.grade && ["prim1","prim2","prim3","prim4","prim5","prim6","prep1","prep2","prep3","sec1","sec2","sec3"].includes(p.grade) ? p.grade : "prim3");
  const [subject, setSubject] = useState("math");
  const [lessonName, setLessonName] = useState("");
  const [title, setTitle] = useState("");
  const [scenes, setScenes] = useState<FilmScene[]>([
    { bg: "school", line: "" }, { bg: "lab", line: "" }, { bg: "nile", line: "" }, { bg: "space", line: "" },
  ]);
  const [playing, setPlaying] = useState(-1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [films, setFilms] = useState<SavedFilm[]>(() => loadJson("emtehanak-films-v1", []));
  const sp = useSpeaker();
  const lessons = useMemo(
    () => LESSONS.filter((l) => l.grade === grade).slice(0, 60),
    [grade],
  );
  const activeLesson = lessonName || lessons[0]?.lesson || "";
  const draftWithAi = async () => {
    setBusy(true); setErr("");
    try {
      const text = await askAI(p, lang === "ar"
        ? `اكتب سيناريو فيلم كرتون تعليمي قصير من ٤ مشاهد عن درس «${activeLesson}» لطالب في ${grade}. كل مشهد سطر واحد فقط يبدأ بـ«مشهد:» ثم جملة حوار واحدة بسيطة وممتعة تشرح فكرة من الدرس. ٤ أسطر فقط بدون أي مقدمة.`
        : `Write a 4-scene educational cartoon script about the lesson "${activeLesson}" for a ${grade} student. Each scene one line starting with "Scene:" then one simple fun dialogue line explaining an idea. Exactly 4 lines, no introduction.`, subject);
      const lines = text.split(/\n+/).map((s) => s.replace(/^.*?(مشهد|Scene)\s*[:：]?\s*/i, "").replace(/[#>*_`]/g, "").trim()).filter((s) => s.length > 4).slice(0, 4);
      if (!lines.length) throw new Error("empty");
      setScenes((prev) => prev.map((s, i) => ({ ...s, line: lines[i] ?? s.line })));
      if (!title) setTitle(activeLesson);
      mark("drafted");
    } catch {
      setErr(L(lang, "تعذّر توليد السيناريو دلوقتي — اكتب مشاهدك بنفسك، ده أصلًا شغل المخرج!", "Could not draft now — write your own scenes; that is the director's job anyway!"));
    } finally { setBusy(false); }
  };
  const play = () => {
    const ready = scenes.filter((s) => s.line.trim());
    if (!ready.length) { setErr(L(lang, "اكتب حوار مشهد واحد على الأقل الأول.", "Write at least one scene's dialogue first.")); return; }
    setErr(""); setPlaying(0); mark("played");
    sp.speak(ready.map((s) => s.line).join("\n"), lang, (i) => setPlaying(i));
    const total = ready.reduce((sum, s) => sum + Math.max(2600, s.line.length * 95), 0);
    window.setTimeout(() => setPlaying(-1), total);
  };
  const save = () => {
    const ready = scenes.filter((s) => s.line.trim());
    if (!ready.length) return;
    const film = { title: title.trim() || activeLesson, scenes: ready, date: new Date().toISOString().slice(0, 10) };
    const next = [film, ...films].slice(0, 10);
    setFilms(next); saveJson("emtehanak-films-v1", next); mark("saved");
  };
  const readyScenes = scenes.filter((s) => s.line.trim());
  const current = playing >= 0 ? readyScenes[playing] : undefined;
  const currentBg = FILM_BGS.find((b) => b.id === current?.bg) ?? FILM_BGS[0]!;

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="استوديو فيلم الدرس" titleEn="Lesson Film Studio"
      icon={<Clapperboard className="h-5 w-5" />}
      introAr="حوّل أي درس من منهجك لفيلم كرتون من تأليفك: اكتب المشاهد والحوار (أو خلي المساعد يصيغ مسودة)، اختار الخلفيات، وشغّل الفيلم بصوت طبيعي وترجمة على الشاشة."
      introEn="Turn any curriculum lesson into a cartoon film you author: write scenes and dialogue (or let the assistant draft), pick backgrounds, and play it with natural voice and on-screen subtitles."
      badgeAr="مخرج فيلم الدرس" badgeEn="Lesson Film Director"
      challenges={challengesOf([
        ["drafted", "ولّد مسودة سيناريو بالمساعد", "Draft a script with the assistant"],
        ["played", "شغّل فيلمك كاملًا", "Play your whole film"],
        ["saved", "احفظ فيلمًا في مكتبتك", "Save a film to your library"],
        ["authored", "اكتب مشهدًا بنفسك من الصفر", "Write a scene yourself from scratch"],
      ])}
      learnCards={cards([
        ["السيناريو أولًا", "Script first", "أي فيلم ناجح بيبدأ بورقة: مين البطل، عايز إيه، وإيه العقبة — حتى فيلم الدرس.", "Every good film starts on paper: who is the hero, what do they want, what blocks them — even a lesson film."],
        ["المشهد واللقطة", "Scene and shot", "المشهد مكان وزمان واحد؛ تغيير الخلفية عندنا يعني مشهدًا جديدًا بفكرة جديدة.", "A scene is one place and time; changing the background here means a new scene, a new idea."],
        ["الحوار القصير", "Short dialogue", "جملة واحدة واضحة في المشهد بتثبت في الذاكرة أكتر من فقرة طويلة.", "One clear line per scene sticks in memory better than a long paragraph."],
        ["التعليق الصوتي", "Voice-over", "الصوت الطبيعي مع الترجمة المكتوبة بيخلي المعلومة تدخل من قناتين معًا.", "Natural voice plus written subtitles sends the idea through two channels at once."],
        ["التعليم بالقصص", "Learning through story", "المخ بيفتكر القصص أضعاف ما بيفتكر القوائم — عشان كده فيلم الدرس بيعلّم بجد.", "The brain remembers stories far better than lists — that is why a lesson film truly teaches."],
        ["حقوق التأليف", "Authorship", "فيلمك من تأليفك: اسمك عليه وتاريخه محفوظ في مكتبتك على جهازك.", "Your film is your authorship: your name and date saved in your device library."],
      ])}
      quiz={makeQuiz([
        ["أول خطوة في صناعة الفيلم؟", "First step in filmmaking?", "السيناريو", "The script", "التصوير", "Shooting", "المونتاج", "Editing", "الإعلان", "Advertising", "الورقة قبل الكاميرا.", "Paper before camera."],
        ["المشهد هو؟", "A scene is…", "مكان وزمان واحد", "One place and time", "الفيلم كله", "The whole film", "جملة واحدة", "One sentence", "أغنية", "A song", "تغيير المكان = مشهد جديد.", "New place, new scene."],
        ["أحسن حوار تعليمي؟", "Best educational dialogue?", "جملة قصيرة واضحة", "One short clear line", "فقرة طويلة", "A long paragraph", "كلام غامض", "Vague talk", "صمت", "Silence", "الوضوح يثبّت.", "Clarity sticks."],
        ["الصوت مع الترجمة يساعد لأنه؟", "Voice plus subtitles helps because…", "قناتان للمعلومة", "Two channels for the idea", "أعلى صوتًا", "It is louder", "أسرع", "It is faster", "ملون", "It is colourful", "سمع وبصر معًا.", "Hearing and sight together."],
        ["ليه القصص بتعلّم أحسن؟", "Why do stories teach better?", "المخ يفتكر القصص أضعاف القوائم", "The brain remembers stories far more than lists", "لأنها أطول", "They are longer", "لأنها ملونة", "They are colourful", "لأنها سهلة", "They are easy", "السرد يربط الأفكار.", "Narrative links ideas."],
        ["دروس الاستوديو جاية منين؟", "Studio lessons come from…", "كتالوج دروس منهجك الحقيقي", "Your real curriculum lesson catalogue", "الخيال", "Imagination", "صف آخر", "Another grade", "الألعاب", "Games", "نفس دروس الفيديوهات.", "The same lessons as the videos."],
        ["المخرج بيختار إيه؟", "The director chooses…", "المشاهد والخلفيات والحوار", "Scenes, backgrounds and dialogue", "الطقس", "The weather", "الممثلين الحقيقيين فقط", "Only real actors", "لا شيء", "Nothing", "قرارات فنية كاملة.", "Full artistic decisions."],
        ["فيلمك المحفوظ بيتحفظ فين؟", "Your saved film lives…", "في مكتبتك على جهازك", "In your library on your device", "عند الجيران", "At the neighbours'", "في السينما", "At the cinema", "لا يتحفظ", "Nowhere", "مكتبة أفلامك الخاصة.", "Your own film library."],
      ])}
      kind="lessonfilm"
      quizIntroAr="٨ أسئلة عن صناعة فيلم الدرس — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on lesson filmmaking — 2 points per correct answer."
      footnoteAr="الدروس من كتالوج دروس المنصة الحقيقي، والمسودة من المساعد الذكي، والصوت عصبي طبيعي — بدون أي مفتاح."
      footnoteEn="Lessons come from the platform's real catalogue, drafts from the smart assistant, voice is natural neural — no key needed.">
      <StationShell icon={<Clapperboard className="h-5 w-5" />} title={L(lang, "استوديو الإخراج", "Director's studio")}>
        <div className="mt-3 grid gap-3">
          <GradeSubjectPick lang={lang} grade={grade} setGrade={(g) => { setGrade(g); setLessonName(""); }} subject={subject} setSubject={setSubject} />
          <label className="grid gap-1 text-sm font-bold text-ink">
            {L(lang, "درس الفيلم", "Film lesson")}
            <select aria-label={L(lang, "درس الفيلم", "Film lesson")} value={activeLesson}
              onChange={(e) => setLessonName(e.target.value)}
              className="min-h-12 rounded-2xl border border-line bg-bg px-3 font-display font-bold text-ink">
              {lessons.map((l, i) => <option key={`${l.lesson}-${i}`} value={l.lesson}>{l.lesson}</option>)}
            </select>
          </label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80}
            aria-label={L(lang, "عنوان الفيلم", "Film title")}
            placeholder={L(lang, "عنوان فيلمك…", "Your film's title…")}
            className="min-h-12 rounded-2xl border border-line bg-bg px-3 font-display font-bold text-ink" />
          <BigBtn tone="plain" onClick={() => void draftWithAi()} disabled={busy}>
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
            {L(lang, "المساعد يصيغ مسودة السيناريو", "Assistant drafts the script")}
          </BigBtn>
          {err && <p className="rounded-2xl px-3 py-2 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">{err}</p>}
          {scenes.map((scene, i) => (
            <div key={i} className="grid gap-2 rounded-3xl border border-line bg-bg p-3">
              <div className="flex items-center gap-2">
                <span className="font-display font-black text-accent">{L(lang, `مشهد ${fmtNum(lang, i + 1)}`, `Scene ${i + 1}`)}</span>
                <div className="ms-auto flex gap-1" role="group" aria-label={L(lang, `خلفية المشهد ${i + 1}`, `Scene ${i + 1} background`)}>
                  {FILM_BGS.map((bg) => (
                    <button key={bg.id} type="button" aria-pressed={scene.bg === bg.id}
                      aria-label={L(lang, bg.ar, bg.en)} title={L(lang, bg.ar, bg.en)}
                      onClick={() => setScenes((prev) => prev.map((s, j) => j === i ? { ...s, bg: bg.id } : s))}
                      className="h-8 w-8 rounded-full border-2 transition active:scale-95"
                      style={{ background: bg.css, borderColor: scene.bg === bg.id ? "var(--gold)" : "transparent" }} />
                  ))}
                </div>
              </div>
              <textarea value={scene.line} rows={2} maxLength={220}
                aria-label={L(lang, `حوار المشهد ${i + 1}`, `Scene ${i + 1} dialogue`)}
                placeholder={L(lang, "اكتب جملة الحوار هنا…", "Write the dialogue line here…")}
                onChange={(e) => { mark("authored"); setScenes((prev) => prev.map((s, j) => j === i ? { ...s, line: e.target.value } : s)); }}
                className="rounded-2xl border border-line bg-surface px-3 py-2.5 text-base leading-relaxed text-ink" />
            </div>
          ))}
          <div className="relative overflow-hidden rounded-3xl" style={{ background: currentBg.css, minHeight: 190 }}>
            <div className="flex min-h-[190px] flex-col items-center justify-center gap-3 p-4 text-center">
              <img src={robotWave} alt={L(lang, "روبوت بطل الفيلم", "Robot film hero")} className="anim-bot-float h-28 w-auto object-contain drop-shadow-lg" />
              {current ? (
                <p className="pop-in max-w-md rounded-2xl bg-black/55 px-4 py-2.5 font-display text-base font-bold leading-relaxed text-white" role="status">
                  {current.line}
                </p>
              ) : (
                <p className="rounded-2xl bg-black/45 px-4 py-2 font-display font-bold text-white">
                  {title.trim() || activeLesson || L(lang, "فيلمك هيظهر هنا", "Your film appears here")}
                </p>
              )}
              {playing >= 0 && (
                <span className="rounded-full bg-white/85 px-2.5 py-0.5 text-xs font-black text-black">
                  {L(lang, `مشهد ${fmtNum(lang, playing + 1)} من ${fmtNum(lang, readyScenes.length)}`, `Scene ${playing + 1} of ${readyScenes.length}`)}
                </span>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <BigBtn onClick={play} disabled={playing >= 0}><Play className="h-5 w-5" />{L(lang, "شغّل الفيلم", "Play the film")}</BigBtn>
            <BigBtn tone="gold" onClick={save} disabled={!readyScenes.length}><Check className="h-5 w-5" />{L(lang, "احفظ الفيلم", "Save the film")}</BigBtn>
          </div>
          {playing >= 0 && (
            <BigBtn tone="plain" onClick={() => { sp.stop(); setPlaying(-1); }}><Pause className="h-5 w-5" />{L(lang, "إيقاف العرض", "Stop the show")}</BigBtn>
          )}
          {films.length > 0 && (
            <div>
              <p className="mb-2 font-display font-bold text-ink">{L(lang, "مكتبة أفلامي", "My film library")}</p>
              <ul className="grid gap-1.5">
                {films.map((f, i) => (
                  <li key={i} className="flex items-center gap-2 rounded-2xl border border-line bg-bg px-3 py-2 text-sm">
                    <Clapperboard className="h-4 w-4 shrink-0 text-accent" />
                    <span className="min-w-0 flex-1 truncate font-bold text-ink">{f.title}</span>
                    <span className="shrink-0 text-dim">{fmtNum(lang, f.scenes.length)} {L(lang, "مشاهد", "scenes")} · {f.date}</span>
                    <button type="button" aria-label={L(lang, `تحميل فيلم ${f.title}`, `Load film ${f.title}`)}
                      onClick={() => { setTitle(f.title); setScenes([...f.scenes, ...scenes].slice(0, 4)); }}
                      className="shrink-0 rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">
                      {L(lang, "افتح", "Open")}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٥) مترجم فوري صوتي — Live Voice Translator (ar ↔ 11 languages)
// ============================================================
const TRANSLATE_LANGS: { id: TtsLang; ar: string; en: string; native: string; bcp: string }[] = [
  { id: "en", ar: "الإنجليزية", en: "English", native: "English", bcp: "en-US" },
  { id: "fr", ar: "الفرنسية", en: "French", native: "Français", bcp: "fr-FR" },
  { id: "de", ar: "الألمانية", en: "German", native: "Deutsch", bcp: "de-DE" },
  { id: "es", ar: "الإسبانية", en: "Spanish", native: "Español", bcp: "es-ES" },
  { id: "it", ar: "الإيطالية", en: "Italian", native: "Italiano", bcp: "it-IT" },
  { id: "pt", ar: "البرتغالية", en: "Portuguese", native: "Português", bcp: "pt-BR" },
  { id: "ru", ar: "الروسية", en: "Russian", native: "Русский", bcp: "ru-RU" },
  { id: "tr", ar: "التركية", en: "Turkish", native: "Türkçe", bcp: "tr-TR" },
  { id: "zh", ar: "الصينية", en: "Chinese", native: "中文", bcp: "zh-CN" },
  { id: "ko", ar: "الكورية", en: "Korean", native: "한국어", bcp: "ko-KR" },
  { id: "hi", ar: "الهندية", en: "Hindi", native: "हिन्दी", bcp: "hi-IN" },
];
const PHRASES: [string, string][] = [
  ["السلام عليكم، إزيك؟", "Hello, how are you?"],
  ["شكرًا جزيلًا على مساعدتك", "Thank you very much for your help"],
  ["فين أقرب محطة مترو؟", "Where is the nearest metro station?"],
  ["أنا طالب من مصر وبحب أتعلم لغات", "I am a student from Egypt and I love learning languages"],
  ["ممكن تتكلم ببطء شوية؟", "Could you speak a little slower?"],
  ["إلى اللقاء، أتمنى لك يومًا سعيدًا", "Goodbye, have a nice day"],
];

export function VoiceTranslateScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-voicetranslate-v1");
  const [targetId, setTargetId] = useState<TtsLang>("en");
  const [toForeign, setToForeign] = useState(true);
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [err, setErr] = useState("");
  const [history, setHistory] = useState<{ src: string; dst: string; langId: string }[]>([]);
  const listenRef = useRef<ListenHandle | null>(null);
  const target = TRANSLATE_LANGS.find((l) => l.id === targetId) ?? TRANSLATE_LANGS[0]!;
  const srcName = toForeign ? "Arabic (Egyptian)" : target.en;
  const dstName = toForeign ? target.en : "Arabic";
  const dstTts: TtsLang = toForeign ? target.id : "ar";

  const speakOut = async (text: string) => {
    const url = await neuralSynthesize(text, dstTts).catch(() => null);
    if (url) { const audio = new Audio(url); await audio.play().catch(() => undefined); mark("heard"); }
    else setErr(L(lang, "الصوت الطبيعي مش متاح دلوقتي — الترجمة المكتوبة قدامك.", "Natural voice unavailable right now — the written translation is in front of you."));
  };
  const translate = async (raw?: string) => {
    const text = (raw ?? input).trim();
    if (!text) { setErr(L(lang, "اكتب أو قول جملة الأول.", "Write or say a sentence first.")); return; }
    setBusy(true); setErr("");
    try {
      const res = await askAI(p,
        `Translate the following ${srcName} text into ${dstName}. Reply with ONLY the translation, nothing else, no quotes, no explanation:\n${text}`);
      const clean = res.replace(/^[#>*\s]+/, "").replace(/^["«]|["»]$/g, "").trim().split(/\n/)[0]?.trim() ?? "";
      if (!clean) throw new Error("empty");
      setOutput(clean); mark("translated");
      setHistory((h) => [{ src: text, dst: clean, langId: target.id }, ...h].slice(0, 8));
      void speakOut(clean);
    } catch {
      setErr(L(lang, "تعذّرت الترجمة دلوقتي — اتأكد من النت وجرّب تاني.", "Translation failed just now — check your connection and retry."));
    } finally { setBusy(false); }
  };
  const toggleMic = () => {
    if (listening) { listenRef.current?.stop(); setListening(false); return; }
    if (!speechRecognitionSupported()) {
      setErr(L(lang, "التعرف الصوتي مش متاح في المتصفح ده — اكتب الجملة وهتترجم وتتنطق.", "Speech recognition isn't available in this browser — type the sentence and it will translate and speak."));
      return;
    }
    setErr("");
    const handle = startListening({
      lang: toForeign ? "ar-EG" : target.bcp,
      onText: (t) => setInput(t),
      onStart: () => setListening(true),
      onError: () => {
        setListening(false);
        setErr(L(lang, "تعذّر فتح الميكروفون — اسمح بالميكروفون من إعدادات الموقع وحاول تاني.", "Could not open the microphone — allow mic access in site settings and retry."));
      },
      onEnd: () => setListening(false),
    });
    if (!handle) {
      setErr(L(lang, "التعرف الصوتي مش متاح هنا — اكتب الجملة بدلًا من ذلك.", "Speech recognition unavailable here — type instead."));
      return;
    }
    listenRef.current = handle; setListening(true); mark("spoke");
  };
  useEffect(() => () => listenRef.current?.stop(), []);

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="مترجم فوري صوتي" titleEn="Live Voice Translator"
      icon={<Languages className="h-5 w-5" />}
      introAr="اتكلم عربي واسمع كلامك فورًا بأي لغة من لغات المنصة الإحدى عشرة بصوت طبيعي من أهل اللغة — أو العكس: اسمع الأجنبي وافهمه بالعربي. زي مكالمة مترجمة."
      introEn="Speak Arabic and hear yourself instantly in any of the platform's eleven languages in a native natural voice — or the reverse. Like a translated phone call."
      badgeAr="مترجم العالم" badgeEn="World Interpreter"
      challenges={challengesOf([
        ["spoke", "اتكلم بالميكروفون للمترجم", "Speak to the translator by microphone"],
        ["translated", "ترجم جملة كاملة", "Translate a full sentence"],
        ["heard", "اسمع الترجمة بصوت طبيعي", "Hear the translation in a natural voice"],
        ["swapped", "بدّل الاتجاه وترجم للعربي", "Swap direction and translate into Arabic"],
      ])}
      learnCards={cards([
        ["١١ لغة بصوت أهلها", "11 languages, native voices", "الفرنسية بصوت فرنسي والكورية بصوت كوري — كل لغة لها صوت عصبي من أبنائها.", "French in a French voice, Korean in a Korean voice — each language has its own native neural voice."],
        ["التعرف الصوتي", "Speech recognition", "المتصفح بيحوّل صوتك لنص بلغة الكلام اللي اخترتها، وبعدين الترجمة والنطق.", "The browser turns your voice into text in the chosen language, then translation and speech follow."],
        ["الترجمة بالمعنى", "Meaning, not words", "المترجم الذكي بيترجم المعنى والسياق، مش كلمة كلمة — «إزيك» مش بتتترجم حرفيًا أبدًا.", "The smart translator renders meaning and context, not word by word."],
        ["عبارات السفر", "Travel phrases", "جمل جاهزة للسلام والشكر والسؤال عن الطريق — بداية أي محادثة في بلد غريب.", "Ready phrases for greetings, thanks and directions — the start of any conversation abroad."],
        ["اتجاهان", "Two directions", "عربي لأجنبي وأجنبي لعربي بضغطة واحدة — محادثة كاملة بين شخصين.", "Arabic to foreign and back with one tap — a full conversation between two people."],
        ["اتعلم من الترجمة", "Learn from translating", "اسمع الجملة وكررها بصوتك؛ التكرار بعد النطق الصحيح أسرع طريق لطلاقة اللسان.", "Hear the sentence and repeat it aloud; shadowing correct pronunciation is the fastest path to fluency."],
      ])}
      quiz={makeQuiz([
        ["المترجم بيغطي كام لغة أجنبية؟", "How many foreign languages?", "١١ لغة", "11 languages", "٣ لغات", "3 languages", "٥٠ لغة", "50 languages", "لغة واحدة", "One language", "لغات المنصة الإحدى عشرة.", "The platform's eleven."],
        ["صوت الفرنسية بييجي من؟", "The French voice is…", "صوت عصبي فرنسي أصلي", "A native French neural voice", "الصوت العربي", "The Arabic voice", "صوت روبوت", "A robot voice", "لا صوت", "No voice", "كل لغة بصوت أهلها.", "Each language in its native voice."],
        ["الترجمة الذكية بتترجم؟", "Smart translation renders…", "المعنى والسياق", "Meaning and context", "كلمة كلمة حرفيًا", "Word by word literally", "الحروف فقط", "Letters only", "الأرقام فقط", "Numbers only", "المعنى أولًا.", "Meaning first."],
        ["التعرف الصوتي بيشتغل إزاي؟", "Speech recognition works by…", "تحويل الصوت لنص في المتصفح", "Turning voice to text in the browser", "تخمين الكلام", "Guessing speech", "قراءة الشفاه", "Lip reading", "الكاميرا", "The camera", "نص أولًا ثم ترجمة.", "Text first, then translation."],
        ["تبديل الاتجاه بيعمل إيه؟", "Swapping direction…", "يترجم من الأجنبي للعربي", "Translates foreign into Arabic", "يغيّر اللغة", "Changes the language", "يوقف الصوت", "Stops the voice", "يمسح الكلام", "Erases the text", "محادثة باتجاهين.", "A two-way conversation."],
        ["أسرع طريقة لتعلم النطق؟", "Fastest way to learn pronunciation?", "تكرار الجملة بعد سماعها صح", "Repeating after hearing it right", "القراءة الصامتة", "Silent reading", "الحفظ بدون صوت", "Memorising silently", "الترجمة الحرفية", "Literal translation", "المحاكاة الصوتية.", "Shadowing."],
        ["عبارة «فين أقرب محطة؟» تنفع في؟", "“Where is the nearest station?” is for…", "السفر والسؤال عن الطريق", "Travel and directions", "الطبخ", "Cooking", "الرياضة", "Sport", "النوم", "Sleep", "عبارات سفر أساسية.", "Essential travel phrases."],
        ["المترجم محتاج مفتاح؟", "Does the translator need a key?", "لأ — بيشتغل على طول", "No — it just works", "أيوه دائمًا", "Yes always", "اشتراك مدفوع", "A paid subscription", "بطاقة بنكية", "A bank card", "محرك مجاني وصوت طبيعي.", "Free engine, natural voice."],
      ])}
      kind="voicetranslate"
      quizIntroAr="٨ أسئلة عن المترجم الفوري — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on the voice translator — 2 points per correct answer."
      footnoteAr="التعرف الصوتي من متصفحك، والترجمة من محرك المساعد المجاني، والنطق بصوت عصبي طبيعي لكل لغة — بدون أي مفتاح."
      footnoteEn="Recognition from your browser, translation from the assistant's free engine, speech in each language's natural neural voice — no key.">
      <StationShell icon={<Languages className="h-5 w-5" />} title={L(lang, "مكالمة مترجمة", "Translated call")}>
        <div className="mt-3 grid gap-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={L(lang, "اختر اللغة", "Choose language")}>
            {TRANSLATE_LANGS.map((l) => (
              <button key={l.id} type="button" aria-pressed={targetId === l.id}
                onClick={() => { setTargetId(l.id); setOutput(""); }}
                className="min-h-10 rounded-full border px-3.5 py-1.5 text-sm font-bold transition active:scale-[0.98]"
                style={targetId === l.id
                  ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "var(--accent)" }
                  : { background: "var(--surface)", color: "var(--text)", borderColor: "var(--border)" }}>
                {L(lang, l.ar, l.en)} · {l.native}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => { setToForeign((v) => !v); setOutput(""); mark("swapped"); }}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-bg px-4 font-display font-bold text-ink transition active:scale-[0.99]">
            <RefreshCw className="h-5 w-5 text-accent" />
            {toForeign
              ? L(lang, `العربية ← ${target.ar} (اضغط للعكس)`, `Arabic → ${target.en} (tap to reverse)`)
              : L(lang, `${target.ar} ← العربية (اضغط للعكس)`, `${target.en} → Arabic (tap to reverse)`)}
          </button>
          <textarea value={input} rows={3} maxLength={400}
            aria-label={L(lang, "الجملة المراد ترجمتها", "Sentence to translate")}
            placeholder={toForeign
              ? L(lang, "اكتب بالعربي أو اضغط الميكروفون واتكلم…", "Type in Arabic or tap the mic and speak…")
              : L(lang, `اكتب بـ${target.ar} أو اتكلم بالميكروفون…`, `Type in ${target.en} or speak into the mic…`)}
            onChange={(e) => setInput(e.target.value)}
            className="rounded-2xl border border-line bg-bg px-3 py-2.5 text-base leading-relaxed text-ink" />
          <div className="grid grid-cols-2 gap-2">
            <BigBtn tone={listening ? "gold" : "plain"} onClick={toggleMic}>
              <Mic className="h-5 w-5" />{listening ? L(lang, "بسمعك… اضغط للإيقاف", "Listening… tap to stop") : L(lang, "اتكلم", "Speak")}
            </BigBtn>
            <BigBtn onClick={() => void translate()} disabled={busy}>
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Languages className="h-5 w-5" />}
              {L(lang, "ترجم وانطق", "Translate & speak")}
            </BigBtn>
          </div>
          {err && <p className="rounded-2xl px-3 py-2 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">{err}</p>}
          {output && (
            <div className="pop-in grid gap-2 rounded-3xl border border-line bg-bg p-4">
              <p dir="auto" className="text-center font-display text-xl font-black leading-relaxed text-ink">{output}</p>
              <BigBtn tone="plain" onClick={() => void speakOut(output)}>
                <Volume2 className="h-5 w-5" />{L(lang, "اسمعها تاني", "Hear it again")}
              </BigBtn>
            </div>
          )}
          <div>
            <p className="mb-2 font-display font-bold text-ink">{L(lang, "عبارات جاهزة", "Ready phrases")}</p>
            <div className="flex flex-wrap gap-1.5">
              {PHRASES.map(([ar, en]) => (
                <button key={ar} type="button"
                  onClick={() => { const t = toForeign ? ar : en; setInput(t); void translate(t); }}
                  className="min-h-10 rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-bold text-ink transition active:scale-[0.98]">
                  {toForeign ? ar : en}
                </button>
              ))}
            </div>
          </div>
          {history.length > 0 && (
            <ul className="grid gap-1.5">
              {history.map((h, i) => (
                <li key={i} className="rounded-2xl border border-line bg-bg px-3 py-2 text-sm">
                  <span className="font-bold text-ink" dir="auto">{h.src}</span>
                  <span className="text-dim"> ← </span>
                  <span className="text-accent" dir="auto">{h.dst}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٦) مدرب رياضي بالكاميرا — Camera Fitness Coach
// ============================================================
type ExerciseId = "squat" | "jacks" | "arms" | "pushup";
const EXERCISES: { id: ExerciseId; ar: string; en: string; tipAr: string; tipEn: string; downBelow: number; upAbove: number }[] = [
  { id: "squat", ar: "قرفصاء (سكوات)", en: "Squats", tipAr: "انزل لحد ما فخذك يبقى موازي للأرض وركبك في اتجاه صوابع رجلك.", tipEn: "Lower until thighs are parallel to the floor, knees tracking over toes.", downBelow: 110, upAbove: 155 },
  { id: "jacks", ar: "قفزات النجمة", en: "Jumping jacks", tipAr: "ارفع إيديك فوق راسك وافتح رجليك في نفس اللحظة.", tipEn: "Raise hands overhead and spread legs at the same moment.", downBelow: 70, upAbove: 140 },
  { id: "arms", ar: "رفع الذراعين", en: "Arm raises", tipAr: "ارفع ذراعيك مستقيمين لحد مستوى الكتف وارجع ببطء.", tipEn: "Raise straight arms to shoulder height and lower slowly.", downBelow: 60, upAbove: 130 },
  { id: "pushup", ar: "ضغط (بوش أب)", en: "Push-ups", tipAr: "جسمك خط مستقيم، انزل لحد ما كوعك يبقى ٩٠ درجة.", tipEn: "Body in one straight line; lower until elbows reach 90°.", downBelow: 100, upAbove: 150 },
];

function loadScriptOnce(src: string): Promise<void> {
  const w = window as unknown as { __legendaryScripts?: Record<string, Promise<void>> };
  w.__legendaryScripts = w.__legendaryScripts ?? {};
  let pending = w.__legendaryScripts[src];
  if (!pending) {
    pending = new Promise<void>((resolve, reject) => {
      const el = document.createElement("script");
      el.src = src; el.async = true;
      el.onload = () => resolve();
      el.onerror = () => reject(new Error("script_load_failed"));
      document.head.appendChild(el);
    });
    w.__legendaryScripts[src] = pending;
  }
  return pending;
}

interface PoseKeypoint { x: number; y: number; score?: number; name?: string }
interface PoseDetector { estimatePoses: (video: HTMLVideoElement) => Promise<{ keypoints: PoseKeypoint[] }[]>; dispose?: () => void }

export function FitnessCamScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-fitnesscam-v1");
  const [exerciseId, setExerciseId] = useState<ExerciseId>("squat");
  const [reps, setReps] = useState(0);
  const [camOn, setCamOn] = useState(false);
  const [camBusy, setCamBusy] = useState(false);
  const [angle, setAngle] = useState<number | null>(null);
  const [formMsg, setFormMsg] = useState("");
  const [err, setErr] = useState("");
  const [level, setLevel] = useState<"beginner" | "mid" | "pro">("beginner");
  const [plan, setPlan] = useState<string[]>([]);
  const [log, setLog] = useState<{ date: string; exercise: string; reps: number }[]>(() => loadJson("emtehanak-fitness-log-v1", []));
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<PoseDetector | null>(null);
  const counterRef = useRef<RepCounter>({ phase: "up", reps: 0, bestDepth: 180 });
  const rafRef = useRef(0);
  const exercise = EXERCISES.find((e) => e.id === exerciseId) ?? EXERCISES[0]!;

  const metricOf = useCallback((kps: PoseKeypoint[]): number | null => {
    const at = (name: string) => kps.find((k) => k.name === name && (k.score ?? 0) > 0.3);
    if (exerciseId === "squat") {
      const hip = at("left_hip") ?? at("right_hip");
      const knee = at("left_knee") ?? at("right_knee");
      const ankle = at("left_ankle") ?? at("right_ankle");
      if (!hip || !knee || !ankle) return null;
      return jointAngleDeg(hip.x, hip.y, knee.x, knee.y, ankle.x, ankle.y);
    }
    if (exerciseId === "pushup") {
      const sh = at("left_shoulder") ?? at("right_shoulder");
      const el = at("left_elbow") ?? at("right_elbow");
      const wr = at("left_wrist") ?? at("right_wrist");
      if (!sh || !el || !wr) return null;
      return jointAngleDeg(sh.x, sh.y, el.x, el.y, wr.x, wr.y);
    }
    // jacks & arm raises: wrist height above shoulder → pseudo-angle
    const sh = at("left_shoulder"); const wr = at("left_wrist");
    const hip = at("left_hip");
    if (!sh || !wr || !hip) return null;
    const torso = Math.max(1, Math.abs(hip.y - sh.y));
    const lift = (sh.y - wr.y) / torso; // ~1 when hand overhead
    return Math.max(0, Math.min(180, 90 + lift * 90));
  }, [exerciseId]);

  const stopCam = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    detectorRef.current?.dispose?.();
    detectorRef.current = null;
    setCamOn(false); setAngle(null);
  }, []);
  useEffect(() => () => stopCam(), [stopCam]);

  const startCam = async () => {
    setErr(""); setCamBusy(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("no-camera");
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      await loadScriptOnce("https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js");
      await loadScriptOnce("https://cdn.jsdelivr.net/npm/@tensorflow-models/pose-detection@2.1.3/dist/pose-detection.min.js");
      const w = window as unknown as {
        poseDetection?: {
          SupportedModels: { MoveNet: unknown };
          movenet: { modelType: { SINGLEPOSE_LIGHTNING: unknown } };
          createDetector: (model: unknown, cfg: unknown) => Promise<PoseDetector>;
        };
      };
      if (!w.poseDetection) throw new Error("model-missing");
      detectorRef.current = await w.poseDetection.createDetector(
        w.poseDetection.SupportedModels.MoveNet,
        { modelType: w.poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING },
      );
      setCamOn(true); mark("camera");
      const loop = async () => {
        const video = videoRef.current; const detector = detectorRef.current;
        if (!video || !detector) return;
        try {
          const poses = await detector.estimatePoses(video);
          const kps = poses[0]?.keypoints;
          if (kps) {
            const metric = metricOf(kps);
            if (metric !== null) {
              setAngle(Math.round(metric));
              const before = counterRef.current.reps;
              counterRef.current = repStep(counterRef.current, metric, exercise.downBelow, exercise.upAbove);
              if (counterRef.current.reps > before) {
                setReps(counterRef.current.reps);
                mark("counted");
                setFormMsg(counterRef.current.bestDepth < exercise.downBelow - 15
                  ? L(lang, "عمق ممتاز! كمل بنفس الشكل.", "Great depth! Keep that form.")
                  : L(lang, "عدّة محسوبة — انزل أعمق شوية المرة الجاية.", "Rep counted — go a little deeper next time."));
              }
            }
          }
        } catch { /* frame skipped */ }
        rafRef.current = requestAnimationFrame(() => void loop());
      };
      void loop();
    } catch {
      stopCam();
      setErr(L(lang,
        "تعذّر تشغيل عدّاد الكاميرا (إذن الكاميرا أو تحميل نموذج الوضعية) — العدّ اليدوي وخطة اللياقة شغالين عادي تحت.",
        "Camera counting could not start (camera permission or pose-model load) — manual counting and the fitness plan below still work."));
    } finally { setCamBusy(false); }
  };

  const finishSet = () => {
    if (reps <= 0) return;
    const entry = { date: new Date().toISOString().slice(0, 10), exercise: exerciseId, reps };
    const next = [entry, ...log].slice(0, 14);
    setLog(next); saveJson("emtehanak-fitness-log-v1", next);
    mark("logged"); setReps(0);
    counterRef.current = { phase: "up", reps: 0, bestDepth: 180 };
  };
  const makePlan = () => {
    const base = level === "beginner" ? 8 : level === "mid" ? 14 : 20;
    const daysAr = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس"];
    const daysEn = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"];
    const rows = daysAr.map((d, i) => {
      const ex = EXERCISES[i % EXERCISES.length]!;
      const sets = level === "beginner" ? 2 : 3;
      return lang === "ar"
        ? `${d}: ${ex.ar} — ${sets} مجموعات × ${base + i} عدّة + مشي ١٥ دقيقة`
        : `${daysEn[i]}: ${ex.en} — ${sets} sets × ${base + i} reps + 15 min walk`;
    });
    setPlan(rows); mark("planned");
  };

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="مدرب رياضي بالكاميرا" titleEn="Camera Fitness Coach"
      icon={<Dumbbell className="h-5 w-5" />}
      introAr="حط الموبايل قدامك والمدرب هيعدّ عدّاتك من الكاميرا بتحليل وضعية جسمك على جهازك، وينبّهك لعمق الحركة وشكلها — ولو الكاميرا مقفولة، العدّ اليدوي وخطة اللياقة الأسبوعية جاهزين."
      introEn="Prop your phone up and the coach counts your reps from the camera with on-device pose analysis, cueing depth and form — and if the camera is blocked, manual counting and a weekly fitness plan are ready."
      badgeAr="بطل اللياقة" badgeEn="Fitness Champion"
      challenges={challengesOf([
        ["camera", "شغّل عدّاد الكاميرا", "Start the camera counter"],
        ["counted", "الكاميرا تعدّ عدّة كاملة", "Camera counts a full rep"],
        ["planned", "اعمل خطة لياقة أسبوعية", "Build a weekly fitness plan"],
        ["logged", "سجّل مجموعة تمرين منجزة", "Log a finished exercise set"],
      ])}
      learnCards={cards([
        ["تحليل الوضعية", "Pose estimation", "نموذج ذكاء اصطناعي على جهازك بيحدد مفاصل جسمك ١٧ نقطة ويحسب زوايا الركبة والكوع لحظة بلحظة — من غير ما صورتك تسيب الموبايل.", "An on-device AI model finds 17 body joints and computes knee/elbow angles live — your image never leaves the phone."],
        ["زاوية المفصل", "Joint angles", "القرفصاء الكاملة زاوية ركبتها حوالي ٩٠ درجة؛ العدّة بتتحسب لما تنزل تحت الحد وترجع فوقه.", "A full squat bends the knee to about 90°; a rep counts when you cross down and back up."],
        ["الشكل قبل العدد", "Form before reps", "عشر عدّات بشكل صح أحسن من خمسين بشكل غلط بيوجع ركبك وضهرك.", "Ten reps with good form beat fifty sloppy ones that hurt knees and back."],
        ["الإحماء", "Warm-up", "خمس دقائق مشي وحركات خفيفة قبل التمرين بتحمي عضلاتك ومفاصلك.", "Five minutes of walking and light movement before training protects muscles and joints."],
        ["التدرج", "Progressive overload", "زوّد عدّة أو مجموعة كل أسبوع — الجسم بيقوى لما التحدي يكبر بالتدريج.", "Add a rep or a set each week — the body strengthens as the challenge grows gradually."],
        ["النوم والبروتين", "Sleep & protein", "العضلات بتتبني في الراحة: نوم كافٍ وأكل فيه بروتين (بيض، لبن، فول، فراخ).", "Muscles build during rest: enough sleep and protein food (eggs, milk, beans, chicken)."],
      ])}
      quiz={makeQuiz([
        ["نموذج الوضعية بيحدد كام نقطة مفصل؟", "The pose model finds how many joints?", "١٧ نقطة", "17 points", "٣ نقاط", "3 points", "١٠٠ نقطة", "100 points", "نقطة واحدة", "One point", "نموذج MoveNet.", "The MoveNet model."],
        ["زاوية ركبة القرفصاء الكاملة حوالي؟", "Full squat knee angle is about…", "٩٠ درجة", "90 degrees", "١٨٠ درجة", "180 degrees", "١٠ درجات", "10 degrees", "٢٧٠ درجة", "270 degrees", "الفخذ موازي للأرض.", "Thigh parallel to floor."],
        ["صورتك في عدّاد الكاميرا بتروح فين؟", "Where does your camera image go?", "بتفضل على جهازك", "It stays on your device", "لخادم بعيد", "To a far server", "للسوشيال ميديا", "To social media", "للأصدقاء", "To friends", "تحليل محلي كامل.", "Fully local analysis."],
        ["أهم من عدد العدّات؟", "More important than rep count?", "شكل الحركة الصح", "Correct form", "السرعة", "Speed", "الصوت العالي", "Loud noise", "الملابس", "Clothes", "الشكل يحمي المفاصل.", "Form protects joints."],
        ["الإحماء قبل التمرين بيحمي؟", "Warming up protects…", "العضلات والمفاصل", "Muscles and joints", "الموبايل", "The phone", "الأرضية", "The floor", "لا شيء", "Nothing", "خمس دقائق تكفي.", "Five minutes suffice."],
        ["التدرج في التمرين معناه؟", "Progressive overload means…", "زيادة التحدي بالتدريج أسبوعيًا", "Growing the challenge gradually weekly", "التمرين مرة واحدة", "Training once", "أقصى وزن فورًا", "Maximum weight at once", "بدون راحة أبدًا", "Never resting", "عدّة زيادة كل أسبوع.", "A rep more each week."],
        ["العضلات بتتبني إمتى؟", "Muscles build when?", "في الراحة والنوم", "During rest and sleep", "أثناء العدّة نفسها", "During the rep itself", "في المدرسة", "At school", "لا تتبني", "Never", "النوم والبروتين.", "Sleep and protein."],
        ["لو الكاميرا مقفولة، البديل؟", "If the camera is blocked, the fallback?", "العدّ اليدوي والخطة", "Manual counting and the plan", "إلغاء التمرين", "Cancel training", "شراء موبايل", "Buy a phone", "لا بديل", "No fallback", "التمرين ما يقفش.", "Training never stops."],
      ])}
      kind="fitnesscam"
      quizIntroAr="٨ أسئلة عن اللياقة والمدرب الذكي — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on fitness and the smart coach — 2 points per correct answer."
      footnoteAr="تحليل الوضعية بنموذج MoveNet على جهازك بالكامل — صورتك لا تغادر الموبايل أبدًا. العدّ اليدوي بديل دائم."
      footnoteEn="Pose analysis runs entirely on your device with MoveNet — your image never leaves the phone. Manual counting is always available.">
      <StationShell icon={<Dumbbell className="h-5 w-5" />} title={L(lang, "صالة التدريب", "Training hall")}>
        <div className="mt-3 grid gap-3">
          <ChipRow lang={lang} ariaLabel={L(lang, "اختر التمرين", "Choose exercise")} value={exerciseId}
            set={(id) => { setExerciseId(id); counterRef.current = { phase: "up", reps: 0, bestDepth: 180 }; setReps(0); }}
            options={EXERCISES.map((e) => ({ id: e.id, ar: e.ar, en: e.en }))} />
          <p className="rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent">
            {L(lang, "نصيحة الشكل:", "Form tip:")} {L(lang, exercise.tipAr, exercise.tipEn)}
          </p>
          <div className="relative overflow-hidden rounded-3xl bg-black" style={{ minHeight: 220 }}>
            <video ref={videoRef} playsInline muted
              aria-label={L(lang, "كاميرا المدرب الرياضي", "Fitness coach camera")}
              className="h-64 w-full object-cover" style={{ transform: "scaleX(-1)" }} />
            {!camOn && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center">
                <Camera className="h-10 w-10 text-white/80" />
                <p className="font-display font-bold text-white">
                  {L(lang, "حط الموبايل على بعد مترين بحيث جسمك كله يبان", "Prop the phone two metres away so your whole body shows")}
                </p>
              </div>
            )}
            <span className="absolute bottom-3 start-3 rounded-full bg-black/65 px-3 py-1 font-display text-lg font-black text-white" role="status">
              {fmtNum(lang, reps)} {L(lang, "عدّة", "reps")}
              {angle !== null && ` · ${fmtNum(lang, angle)}°`}
            </span>
          </div>
          {err && <p className="rounded-2xl px-3 py-2 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">{err}</p>}
          {formMsg && <p className="rounded-2xl px-3 py-2 text-sm font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }} role="status">{formMsg}</p>}
          <div className="grid grid-cols-2 gap-2">
            {camOn ? (
              <BigBtn tone="plain" onClick={stopCam}><Pause className="h-5 w-5" />{L(lang, "إيقاف الكاميرا", "Stop camera")}</BigBtn>
            ) : (
              <BigBtn onClick={() => void startCam()} disabled={camBusy}>
                {camBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}
                {L(lang, "شغّل عدّاد الكاميرا", "Start camera counter")}
              </BigBtn>
            )}
            <BigBtn tone="plain" onClick={() => { setReps((r) => r + 1); mark("counted"); }}>
              <Plus className="h-5 w-5" />{L(lang, "عدّة يدوية +١", "Manual rep +1")}
            </BigBtn>
          </div>
          <BigBtn tone="gold" onClick={finishSet} disabled={reps <= 0}>
            <Check className="h-5 w-5" />{L(lang, "خلّصت المجموعة — سجّلها", "Set done — log it")}
          </BigBtn>
          <div className="grid gap-2 rounded-3xl border border-line bg-bg p-3">
            <p className="font-display font-bold text-ink">{L(lang, "خطة لياقة أسبوعية", "Weekly fitness plan")}</p>
            <ChipRow lang={lang} ariaLabel={L(lang, "مستواك", "Your level")} value={level} set={setLevel}
              options={[
                { id: "beginner", ar: "مبتدئ", en: "Beginner" },
                { id: "mid", ar: "متوسط", en: "Intermediate" },
                { id: "pro", ar: "محترف", en: "Advanced" },
              ]} />
            <BigBtn tone="plain" onClick={makePlan}><Timer className="h-5 w-5" />{L(lang, "اعمل خطتي", "Build my plan")}</BigBtn>
            {plan.length > 0 && (
              <ul className="grid gap-1.5">
                {plan.map((row, i) => (
                  <li key={i} className="rounded-2xl bg-surface px-3 py-2 text-sm font-bold text-ink">{row}</li>
                ))}
                <li className="rounded-2xl bg-surface px-3 py-2 text-sm text-dim">
                  {L(lang, "الجمعة: راحة ونوم كويس — العضلات بتتبني في الراحة.", "Friday: rest and good sleep — muscles build during rest.")}
                </li>
              </ul>
            )}
          </div>
          {log.length > 0 && (
            <div>
              <p className="mb-2 font-display font-bold text-ink">{L(lang, "سجل تمريني", "My training log")}</p>
              <ul className="grid gap-1.5">
                {log.slice(0, 6).map((entry, i) => (
                  <li key={i} className="flex items-center gap-2 rounded-2xl border border-line bg-bg px-3 py-2 text-sm">
                    <span className="flex-1 font-bold text-ink">
                      {L(lang, EXERCISES.find((e) => e.id === entry.exercise)?.ar ?? entry.exercise, EXERCISES.find((e) => e.id === entry.exercise)?.en ?? entry.exercise)}
                    </span>
                    <span className="text-dim">{entry.date}</span>
                    <span className="rounded-full bg-accentsoft px-2 py-0.5 text-xs font-bold text-accent">{fmtNum(lang, entry.reps)} {L(lang, "عدّة", "reps")}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٧) محاكمة تاريخية — Historical Trial
// ============================================================
interface TrialFigure {
  id: string; ar: string; en: string; chargeAr: string; chargeEn: string;
  evidence: { ar: string; en: string; side: "for" | "against"; weight: number }[];
  verdictAr: string; verdictEn: string;
}
const TRIALS: TrialFigure[] = [
  { id: "napoleon", ar: "نابليون بونابرت في مصر", en: "Napoleon in Egypt",
    chargeAr: "متهم بغزو مصر ١٧٩٨م ونهب آثارها — أم جاب معاه العلم والطباعة؟",
    chargeEn: "Accused of invading Egypt in 1798 and looting its antiquities — or did he bring science and printing?",
    evidence: [
      { ar: "جاب مطبعة وعلماء وصفوا مصر في كتاب «وصف مصر»", en: "He brought a press and scientists who produced the Description of Egypt", side: "for", weight: 2 },
      { ar: "قصف الأزهر وقتل آلاف المصريين في ثورة القاهرة", en: "He bombarded al-Azhar and killed thousands in the Cairo revolt", side: "against", weight: 3 },
      { ar: "اكتشف جنوده حجر رشيد مفتاح الهيروغليفية", en: "His soldiers found the Rosetta Stone, key to hieroglyphs", side: "for", weight: 2 },
      { ar: "سرق آثارًا مصرية لفرنسا حتى اليوم", en: "Egyptian antiquities were taken to France, where many remain", side: "against", weight: 2 },
      { ar: "أنشأ معهد مصر وأدخل الطباعة العربية", en: "He founded the Institut d'Égypte and Arabic printing", side: "for", weight: 1 },
      { ar: "هدفه الحقيقي قطع طريق إنجلترا للهند", en: "His real goal was cutting Britain's route to India", side: "against", weight: 1 },
    ],
    verdictAr: "الحكم التاريخي: غازٍ جاب معاه بذور النهضة — المصريون هم اللي زرعوها بعد رحيله.",
    verdictEn: "History's verdict: an invader who carried seeds of renaissance — Egyptians planted them after he left." },
  { id: "cleopatra", ar: "كليوباترا السابعة", en: "Cleopatra VII",
    chargeAr: "متهمة بإضاعة مصر بتحالفاتها مع روما — أم آخر ملوك مصر العظام؟",
    chargeEn: "Accused of losing Egypt through Roman alliances — or Egypt's last great ruler?",
    evidence: [
      { ar: "تكلمت تسع لغات وحكمت بذكاء ٢١ سنة", en: "She spoke nine languages and ruled cleverly for 21 years", side: "for", weight: 2 },
      { ar: "تحالفت مع قيصر ثم أنطونيوس فخسرت مصر لروما", en: "Alliances with Caesar then Antony ended with Egypt lost to Rome", side: "against", weight: 3 },
      { ar: "حافظت على استقلال مصر أطول ما يمكن أمام روما القوية", en: "She kept Egypt independent as long as possible against mighty Rome", side: "for", weight: 2 },
      { ar: "هزيمة أكتيوم البحرية أنهت الدولة البطلمية", en: "The Actium naval defeat ended the Ptolemaic state", side: "against", weight: 2 },
      { ar: "أحيت الاقتصاد المصري وجعلت الإسكندرية عاصمة ثقافة العالم", en: "She revived Egypt's economy; Alexandria led world culture", side: "for", weight: 1 },
      { ar: "فضلت الموت على أن تُعرض أسيرة في روما", en: "She chose death over being paraded captive in Rome", side: "for", weight: 1 },
    ],
    verdictAr: "الحكم التاريخي: ملكة عظيمة لعبت بأوراق ضعيفة أمام إمبراطورية لا تُقهر.",
    verdictEn: "History's verdict: a great queen playing a weak hand against an unstoppable empire." },
  { id: "muhammad-ali", ar: "محمد علي باشا", en: "Muhammad Ali Pasha",
    chargeAr: "متهم بالاستبداد ومذبحة القلعة — أم مؤسس مصر الحديثة؟",
    chargeEn: "Accused of tyranny and the Citadel massacre — or founder of modern Egypt?",
    evidence: [
      { ar: "بنى جيشًا ومصانع ومدارس وبعثات علمية لأوروبا", en: "He built an army, factories, schools and missions to Europe", side: "for", weight: 3 },
      { ar: "ذبح المماليك في مذبحة القلعة ١٨١١م", en: "He slaughtered the Mamluks in the 1811 Citadel massacre", side: "against", weight: 3 },
      { ar: "أدخل زراعة القطن طويل التيلة فاغتنت مصر", en: "He introduced long-staple cotton and Egypt prospered", side: "for", weight: 2 },
      { ar: "احتكر التجارة وأرهق الفلاحين بالضرائب والتجنيد", en: "He monopolised trade and burdened peasants with taxes and conscription", side: "against", weight: 2 },
      { ar: "جعل مصر قوة إقليمية كبرى هزمت العثمانيين", en: "He made Egypt a great regional power that beat the Ottomans", side: "for", weight: 2 },
      { ar: "حكم بالحديد ولم يشارك المصريين السلطة", en: "He ruled with an iron hand and shared no power with Egyptians", side: "against", weight: 1 },
    ],
    verdictAr: "الحكم التاريخي: مؤسس مصر الحديثة بيد من حديد — البناء والاستبداد وجهان لحكمه.",
    verdictEn: "History's verdict: founder of modern Egypt with an iron hand — building and tyranny were two faces of his rule." },
  { id: "ramses", ar: "رمسيس الثاني", en: "Ramesses II",
    chargeAr: "متهم بتضخيم انتصاراته على المعابد — أم أعظم فراعنة مصر؟",
    chargeEn: "Accused of exaggerating victories on temple walls — or Egypt's greatest pharaoh?",
    evidence: [
      { ar: "حكم ٦٦ سنة وبنى أبو سمبل ومعابد في كل مصر", en: "He reigned 66 years and built Abu Simbel and temples across Egypt", side: "for", weight: 3 },
      { ar: "معركة قادش لم تكن نصرًا حاسمًا كما نقش", en: "Kadesh was no decisive victory as he carved it", side: "against", weight: 2 },
      { ar: "وقع أول معاهدة سلام مكتوبة في التاريخ مع الحيثيين", en: "He signed history's first written peace treaty, with the Hittites", side: "for", weight: 3 },
      { ar: "نقش اسمه على آثار ملوك قبله", en: "He carved his name over earlier kings' monuments", side: "against", weight: 1 },
      { ar: "حمى حدود مصر وأمّن التجارة والمناجم", en: "He guarded Egypt's borders and secured trade and mines", side: "for", weight: 2 },
      { ar: "مشاريعه الضخمة أرهقت موارد الدولة", en: "His giant projects strained the state's resources", side: "against", weight: 1 },
    ],
    verdictAr: "الحكم التاريخي: فرعون عظيم وداعية عبقري لنفسه — التاريخ حفظ الاثنين.",
    verdictEn: "History's verdict: a great pharaoh and a brilliant self-publicist — history kept both." },
];

export function HistoryTrialScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-historytrial-v1");
  const [figureId, setFigureId] = useState("napoleon");
  const [role, setRole] = useState<"defense" | "prosecution" | "judge">("defense");
  const [used, setUsed] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [verdict, setVerdict] = useState<"guilty" | "innocent" | null>(null);
  const figure = TRIALS.find((f) => f.id === figureId) ?? TRIALS[0]!;
  const reset = (id: string) => { setFigureId(id); setUsed([]); setScore(0); setVerdict(null); };
  const present = (i: number) => {
    if (used.includes(i) || verdict) return;
    const ev = figure.evidence[i]!;
    setUsed((u) => [...u, i]);
    mark("evidence");
    const helpsMe = role === "judge" ? true
      : (role === "defense" && ev.side === "for") || (role === "prosecution" && ev.side === "against");
    setScore((s) => s + (helpsMe ? ev.weight : -1));
    if (used.length + 1 >= 4) mark("argued");
  };
  const pronounce = (v: "guilty" | "innocent") => {
    setVerdict(v); mark("verdict");
    if (score >= 4) mark("won");
  };

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="محاكمة تاريخية" titleEn="Historical Trial"
      icon={<Gavel className="h-5 w-5" />}
      introAr="حاكم شخصيات تاريخية كمحامي دفاع أو ادعاء أو قاضٍ: اختر أدلتك من وقائع المنهج الحقيقية، ابنِ حجتك في أربع جولات، واصدر الحكم — ثم قارنه بحكم التاريخ."
      introEn="Try historical figures as defence, prosecution or judge: pick evidence from real curriculum facts, build your case over four rounds, pronounce the verdict — then compare with history's."
      badgeAr="قاضي التاريخ" badgeEn="Judge of History"
      challenges={challengesOf([
        ["evidence", "قدّم دليلًا في المحاكمة", "Present evidence at trial"],
        ["argued", "ابنِ قضية من ٤ أدلة", "Build a case from 4 pieces of evidence"],
        ["verdict", "اصدر حكمك النهائي", "Pronounce your final verdict"],
        ["won", "اكسب قضية بحجة قوية (٤+ نقاط)", "Win a case with a strong argument (4+ points)"],
      ])}
      learnCards={cards([
        ["الدليل قبل الرأي", "Evidence before opinion", "المؤرخ والمحامي بيشتغلوا بنفس الطريقة: وقائع موثقة أولًا، ثم استنتاج.", "Historians and lawyers work alike: documented facts first, then conclusions."],
        ["الوجهان لكل شخصية", "Two faces of every figure", "نابليون غازٍ وصاحب مطبعة؛ محمد علي بانٍ ومستبد — التاريخ نادرًا أبيض أو أسود.", "Napoleon invader and press-bringer; Muhammad Ali builder and tyrant — history is rarely black or white."],
        ["قوة الدليل", "Weight of evidence", "مش كل دليل زي التاني: معاهدة سلام مكتوبة أقوى من نقش دعائي.", "Not all evidence is equal: a written peace treaty outweighs a propaganda carving."],
        ["السياق التاريخي", "Historical context", "احكم على الشخصية بمعايير عصرها وبدائلها الحقيقية، مش بمعايير اليوم فقط.", "Judge figures by their age's standards and real alternatives, not only today's."],
        ["المصادر الأولية", "Primary sources", "النقوش والمعاهدات والرسائل المعاصرة أصدق من كتب اتكتبت بعد قرون.", "Inscriptions, treaties and contemporary letters beat books written centuries later."],
        ["حكم التاريخ", "History's verdict", "الأحكام بتتغير كل ما تظهر أدلة جديدة — عشان كده التاريخ علم حي.", "Verdicts change as new evidence appears — that is why history is a living science."],
      ])}
      quiz={makeQuiz([
        ["حجر رشيد اكتشفه جنود؟", "The Rosetta Stone was found by soldiers of…", "نابليون", "Napoleon", "رمسيس", "Ramesses", "المماليك", "The Mamluks", "الإنجليز", "The British", "أثناء الحملة الفرنسية ١٧٩٩م.", "During the French expedition, 1799."],
        ["أول معاهدة سلام مكتوبة وقعها؟", "The first written peace treaty was signed by…", "رمسيس الثاني", "Ramesses II", "كليوباترا", "Cleopatra", "محمد علي", "Muhammad Ali", "نابليون", "Napoleon", "مع الحيثيين بعد قادش.", "With the Hittites after Kadesh."],
        ["مذبحة القلعة كانت سنة؟", "The Citadel massacre was in…", "١٨١١م", "1811", "١٧٩٨م", "1798", "١٨٨٢م", "1882", "١٩٥٢م", "1952", "محمد علي والمماليك.", "Muhammad Ali and the Mamluks."],
        ["كليوباترا تكلمت كام لغة؟", "Cleopatra spoke how many languages?", "تسع لغات", "Nine", "لغة واحدة", "One", "لغتين", "Two", "عشرين لغة", "Twenty", "منها المصرية القديمة.", "Including ancient Egyptian."],
        ["معركة أكتيوم أنهت؟", "Actium ended…", "الدولة البطلمية", "The Ptolemaic state", "الدولة المملوكية", "The Mamluk state", "الخلافة العباسية", "The Abbasid caliphate", "الدولة العثمانية", "The Ottoman state", "٣١ ق.م لصالح روما.", "31 BC, for Rome."],
        ["أقوى دليل تاريخي؟", "The strongest historical evidence?", "مصدر أولي معاصر", "A contemporary primary source", "إشاعة", "A rumour", "فيلم حديث", "A modern film", "رأي شخصي", "Personal opinion", "النقش والمعاهدة.", "Inscriptions and treaties."],
        ["محمد علي أدخل زراعة؟", "Muhammad Ali introduced…", "القطن طويل التيلة", "Long-staple cotton", "الأرز الياباني", "Japanese rice", "البن البرازيلي", "Brazilian coffee", "الشاي الصيني", "Chinese tea", "ذهب مصر الأبيض.", "Egypt's white gold."],
        ["الحكم على شخصية تاريخية يحتاج؟", "Judging a historical figure needs…", "سياق عصرها وأدلتها", "Their context and evidence", "معايير اليوم فقط", "Only today's standards", "العاطفة", "Emotion", "الصدفة", "Chance", "عدالة تاريخية.", "Historical fairness."],
      ])}
      kind="historytrial"
      quizIntroAr="٨ أسئلة عن محاكمات التاريخ — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on history's trials — 2 points per correct answer."
      footnoteAr="الأدلة وقائع حقيقية من منهج التاريخ والدراسات الاجتماعية؛ أوزانها تقدير تعليمي لقوة الحجة."
      footnoteEn="Evidence is real facts from the history and social-studies curriculum; weights are a teaching estimate of argument strength.">
      <StationShell icon={<Gavel className="h-5 w-5" />} title={L(lang, "قاعة المحكمة", "The courtroom")}>
        <div className="mt-3 grid gap-3">
          <ChipRow lang={lang} ariaLabel={L(lang, "اختر الشخصية", "Choose the figure")} value={figureId} set={reset}
            options={TRIALS.map((f) => ({ id: f.id, ar: f.ar, en: f.en }))} />
          <ChipRow lang={lang} ariaLabel={L(lang, "دورك في المحاكمة", "Your role")} value={role}
            set={(r) => { setRole(r); setUsed([]); setScore(0); setVerdict(null); }}
            options={[
              { id: "defense", ar: "محامي دفاع", en: "Defence lawyer" },
              { id: "prosecution", ar: "ادعاء", en: "Prosecution" },
              { id: "judge", ar: "قاضٍ", en: "Judge" },
            ]} />
          <div className="rounded-3xl border border-line bg-bg p-4">
            <p className="font-display text-lg font-black text-ink">{L(lang, figure.ar, figure.en)}</p>
            <p className="mt-1 text-sm leading-relaxed text-dim">{L(lang, figure.chargeAr, figure.chargeEn)}</p>
            <div className="mt-3">
              <Meter label={L(lang, "قوة حجتك", "Your argument strength")} pct={Math.max(0, Math.min(100, score * 14))}
                color="var(--gold)" right={`${fmtNum(lang, score)} ${L(lang, "نقاط", "points")} · ${fmtNum(lang, used.length)}/٤`} />
            </div>
          </div>
          <p className="font-display font-bold text-ink">
            {role === "judge"
              ? L(lang, "اسمع الأدلة كلها وقيّمها بنفسك:", "Hear all the evidence and weigh it yourself:")
              : L(lang, "اختر أدلتك — الدليل اللي ضد موقفك بيضعفك:", "Pick your evidence — evidence against your side weakens you:")}
          </p>
          <div className="grid gap-2">
            {figure.evidence.map((ev, i) => {
              const isUsed = used.includes(i);
              return (
                <button key={i} type="button" disabled={isUsed || !!verdict} onClick={() => present(i)}
                  className="min-h-12 rounded-2xl border-2 px-4 py-2.5 text-start font-bold leading-relaxed text-ink transition active:scale-[0.99] disabled:opacity-60"
                  style={{
                    borderColor: isUsed ? (ev.side === "for" ? "var(--good)" : "var(--bad)") : "var(--border)",
                    background: isUsed ? (ev.side === "for" ? "var(--good-soft)" : "var(--bad-soft)") : "var(--bg)",
                  }}>
                  {L(lang, ev.ar, ev.en)}
                  {isUsed && (
                    <span className="ms-2 rounded-full bg-surface px-2 py-0.5 text-xs font-black">
                      {ev.side === "for" ? L(lang, "لصالحه", "For them") : L(lang, "ضده", "Against")} · {fmtNum(lang, ev.weight)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {!verdict && used.length >= 4 && (
            <div className="pop-in grid grid-cols-2 gap-2">
              <BigBtn onClick={() => pronounce("innocent")}><Scale className="h-5 w-5" />{L(lang, "براءة / عظيم", "Innocent / Great")}</BigBtn>
              <BigBtn tone="gold" onClick={() => pronounce("guilty")}><Gavel className="h-5 w-5" />{L(lang, "إدانة", "Guilty")}</BigBtn>
            </div>
          )}
          {verdict && (
            <div className="pop-in grid gap-2">
              <p className="rounded-2xl px-4 py-3 font-display font-bold leading-relaxed"
                style={{ background: "var(--gold-soft)", color: "var(--text)" }} role="status">
                {L(lang, `حكمك: ${verdict === "innocent" ? "براءة" : "إدانة"} بقوة حجة ${fmtNum(lang, score)} نقاط.`, `Your verdict: ${verdict} with argument strength ${score} points.`)}
                <br />{L(lang, figure.verdictAr, figure.verdictEn)}
              </p>
              <BigBtn tone="plain" onClick={() => reset(figureId)}><RotateCcw className="h-5 w-5" />{L(lang, "محاكمة جديدة", "New trial")}</BigBtn>
            </div>
          )}
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٨) بورصة حقيقية افتراضية — Real-Price Virtual Stock Exchange
// ============================================================
const STOCKS: { symbol: string; ar: string; en: string }[] = [
  { symbol: "COMI.CA", ar: "البنك التجاري الدولي CIB", en: "CIB Bank (EGX)" },
  { symbol: "HRHO.CA", ar: "إي إف جي هيرميس", en: "EFG Hermes (EGX)" },
  { symbol: "SWDY.CA", ar: "السويدي إلكتريك", en: "Elsewedy Electric (EGX)" },
  { symbol: "ETEL.CA", ar: "المصرية للاتصالات", en: "Telecom Egypt (EGX)" },
  { symbol: "AAPL", ar: "آبل", en: "Apple" },
  { symbol: "MSFT", ar: "مايكروسوفت", en: "Microsoft" },
  { symbol: "NVDA", ar: "إنفيديا", en: "NVIDIA" },
  { symbol: "AMZN", ar: "أمازون", en: "Amazon" },
  { symbol: "GOOGL", ar: "جوجل", en: "Google" },
  { symbol: "TSLA", ar: "تسلا", en: "Tesla" },
];
interface Quote { symbol: string; price: number; prevClose: number; changePct: number; currency: string; closes: number[] }
interface Portfolio { cash: number; holdings: Holding[]; startValue: number }

export function RealStockScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-realstock-v1");
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [fetchedAt, setFetchedAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [portfolio, setPortfolio] = useState<Portfolio>(() =>
    loadJson("emtehanak-portfolio-v1", { cash: 100000, holdings: [], startValue: 100000 }));
  const [qty, setQty] = useState(10);
  const [friendCode, setFriendCode] = useState("");
  const [friend, setFriend] = useState<Portfolio | null>(null);
  const [copied, setCopied] = useState(false);

  const prices = useMemo(() => {
    const out: Record<string, number> = {};
    for (const q of Object.values(quotes)) out[q.symbol] = q.price;
    return out;
  }, [quotes]);
  const myValue = portfolioValue(portfolio.cash, portfolio.holdings, prices);
  const friendValue = friend ? portfolioValue(friend.cash, friend.holdings, prices) : null;

  const refresh = useCallback(async () => {
    setBusy(true); setErr("");
    try {
      const { api } = await import("./api");
      const res = await api.getMarketQuotes({ symbols: STOCKS.map((s) => s.symbol) });
      if (!res.quotes.length) throw new Error("empty");
      const map: Record<string, Quote> = {};
      for (const q of res.quotes) map[q.symbol] = q;
      setQuotes(map); setFetchedAt(res.fetchedAt); mark("live");
    } catch {
      setErr(L(lang,
        "تعذّر جلب الأسعار الحية دلوقتي — المصدر مش بيرد. جرّب تحديث بعد شوية؛ محفظتك محفوظة زي ما هي.",
        "Live prices could not be fetched right now — the source is not responding. Try refreshing shortly; your portfolio is saved as-is."));
    } finally { setBusy(false); }
  }, [lang, mark]);
  useEffect(() => { void refresh(); }, [refresh]);

  const savePortfolio = (next: Portfolio) => { setPortfolio(next); saveJson("emtehanak-portfolio-v1", next); };
  const trade = (symbol: string, side: "buy" | "sell") => {
    const price = prices[symbol];
    if (!price) { setErr(L(lang, "السعر مش متاح للسهم ده دلوقتي.", "No price available for this stock right now.")); return; }
    if (side === "buy") {
      const cost = price * qty;
      if (cost > portfolio.cash) { setErr(L(lang, "فلوسك الافتراضية مش كفاية للصفقة دي.", "Your virtual cash does not cover this trade.")); return; }
      const existing = portfolio.holdings.find((h) => h.symbol === symbol);
      const holdings = existing
        ? portfolio.holdings.map((h) => h.symbol === symbol
          ? { ...h, shares: h.shares + qty, avgCost: (h.avgCost * h.shares + cost) / (h.shares + qty) }
          : h)
        : [...portfolio.holdings, { symbol, shares: qty, avgCost: price }];
      savePortfolio({ ...portfolio, cash: portfolio.cash - cost, holdings });
      mark("bought");
    } else {
      const existing = portfolio.holdings.find((h) => h.symbol === symbol);
      if (!existing || existing.shares < qty) { setErr(L(lang, "معندكش الأسهم دي بالكمية دي.", "You do not hold that many shares.")); return; }
      const holdings = portfolio.holdings
        .map((h) => h.symbol === symbol ? { ...h, shares: h.shares - qty } : h)
        .filter((h) => h.shares > 0);
      savePortfolio({ ...portfolio, cash: portfolio.cash + price * qty, holdings });
      mark("sold");
    }
    setErr("");
  };
  const myCode = encodeChallenge(portfolio.cash, portfolio.holdings, portfolio.startValue);
  const importFriend = () => {
    const decoded = decodeChallenge(friendCode);
    if (!decoded) { setErr(L(lang, "الكود مش صحيح — انسخه كامل من صاحبك.", "That code is not valid — copy it fully from your friend.")); return; }
    setFriend(decoded); setErr(""); mark("compete");
  };

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="بورصة حقيقية افتراضية" titleEn="Real-Price Virtual Exchange"
      icon={<TrendingUp className="h-5 w-5" />}
      introAr="استثمر ١٠٠ ألف جنيه افتراضية في أسهم حقيقية بأسعار السوق الحية (بورصة مصر وشركات عالمية)، تابع محفظتك لحظة بلحظة، ونافس أصحابك بكود تحدي — من غير فلوس حقيقية."
      introEn="Invest 100,000 virtual pounds in real stocks at live market prices (Egyptian EGX and global companies), track your portfolio live, and compete with friends by challenge code — no real money."
      badgeAr="ذئب البورصة" badgeEn="Wolf of the Exchange"
      challenges={challengesOf([
        ["live", "اجلب الأسعار الحية من السوق", "Fetch live market prices"],
        ["bought", "اشترِ أسهمًا حقيقية السعر", "Buy shares at a real price"],
        ["sold", "بيع أسهمًا وحقّق نتيجة", "Sell shares and realise a result"],
        ["compete", "نافس صاحبك بكود التحدي", "Compete with a friend by challenge code"],
      ])}
      learnCards={cards([
        ["السهم يعني ملكية", "A share is ownership", "شراء سهم يعني حصة صغيرة في شركة حقيقية؛ سعره بيتحرك مع أرباحها وأخبارها.", "Buying a share is owning a slice of a real company; its price moves with earnings and news."],
        ["بورصة مصر EGX", "The Egyptian Exchange", "البنك التجاري الدولي وهيرميس والسويدي من أكبر شركات البورصة المصرية.", "CIB, EFG Hermes and Elsewedy are among the EGX's largest companies."],
        ["التنويع يحميك", "Diversification protects", "متحطش كل فلوسك في سهم واحد؛ توزيعها على شركات وقطاعات بيقلل الخسارة.", "Never put everything in one stock; spreading across companies and sectors cuts losses."],
        ["السعر بيتحرك ليه؟", "Why prices move", "نتائج أرباح، أخبار اقتصادية، وعرض وطلب المستثمرين — كلها بتحرك السعر كل ثانية.", "Earnings, economic news and investor supply/demand move prices every second."],
        ["الربح والخسارة", "Profit and loss", "ربحك = (سعر البيع − سعر الشراء) × عدد الأسهم. قبل البيع الربح «على الورق» بس.", "Profit = (sell − buy) × shares. Before selling, gains are only on paper."],
        ["استثمار مش مقامرة", "Investing, not gambling", "المستثمر بيدرس الشركة ويصبر سنين؛ المضارب بيجري ورا حركة يوم. هنا بتتعلم بأمان.", "Investors study companies and wait years; speculators chase daily moves. Here you learn safely."],
      ])}
      quiz={makeQuiz([
        ["السهم يعني؟", "A share means…", "حصة ملكية في شركة", "An ownership slice of a company", "قرض للبنك", "A bank loan", "عملة ذهبية", "A gold coin", "تذكرة حفلة", "A concert ticket", "ملكية جزئية حقيقية.", "Real partial ownership."],
        ["EGX هي؟", "EGX is…", "البورصة المصرية", "The Egyptian Exchange", "بنك مصري", "An Egyptian bank", "شركة اتصالات", "A telecom company", "مطار القاهرة", "Cairo airport", "سوق الأسهم في مصر.", "Egypt's stock market."],
        ["التنويع فايدته؟", "Diversification…", "تقليل الخسارة بتوزيع المخاطر", "Cuts losses by spreading risk", "ضمان الربح دائمًا", "Guarantees profit always", "إلغاء الضرائب", "Removes taxes", "تسريع البيع", "Speeds selling", "لا تضع البيض في سلة واحدة.", "Never one basket for all eggs."],
        ["ربح ١٠ أسهم اشتريتها بـ٥٠ وبعتها بـ٦٠؟", "Profit on 10 shares bought 50, sold 60?", "١٠٠ جنيه", "100 pounds", "١٠ جنيهات", "10 pounds", "٦٠٠ جنيه", "600 pounds", "صفر", "Zero", "(٦٠−٥٠)×١٠.", "(60−50)×10."],
        ["أسعار المحفظة هنا جاية من؟", "Prices here come from…", "سوق حقيقي حي", "A real live market", "أرقام مخترعة", "Invented numbers", "لعبة نرد", "A dice game", "أخبار قديمة", "Old news", "Yahoo Finance مباشرة.", "Yahoo Finance live."],
        ["الربح «على الورق» يعني؟", "Paper profit means…", "ربح لم يتحقق لأنك لم تبع بعد", "Unrealised gain before selling", "ربح مطبوع", "Printed profit", "ربح مضمون", "Guaranteed profit", "خسارة", "A loss", "يتحقق عند البيع.", "Realised on selling."],
        ["المستثمر الحكيم بيعمل إيه؟", "A wise investor…", "يدرس الشركة ويصبر", "Studies the company and waits", "يشتري بعشوائية", "Buys randomly", "يبيع عند أول نزول", "Sells at first dip", "يقترض ليستثمر", "Borrows to invest", "صبر ودراسة.", "Patience and study."],
        ["فلوس المحفظة هنا؟", "The money here is…", "افتراضية للتعلم", "Virtual, for learning", "حقيقية من حسابك", "Real from your account", "قرض بنكي", "A bank loan", "جوائز نقدية", "Cash prizes", "تعلم بلا مخاطرة.", "Learning without risk."],
      ])}
      kind="realstock"
      quizIntroAr="٨ أسئلة عن البورصة والاستثمار — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on the exchange and investing — 2 points per correct answer."
      footnoteAr="الأسعار حقيقية من Yahoo Finance (قد تتأخر دقائق عن السوق)، والأسهم العالمية بالدولار وتُحسب بقيمتها الرقمية في محفظتك الافتراضية للتبسيط، والفلوس افتراضية للتعلم فقط — ليست نصيحة استثمارية."
      footnoteEn="Prices are real from Yahoo Finance (may lag the market by minutes); global stocks are in dollars and counted at face value in your virtual portfolio for simplicity; money is virtual for learning — not investment advice.">
      <StationShell icon={<TrendingUp className="h-5 w-5" />} title={L(lang, "قاعة التداول", "Trading floor")}>
        <div className="mt-3 grid gap-3">
          <div className="grid grid-cols-3 gap-2">
            <StatCard label={L(lang, "قيمة محفظتك", "Portfolio value")} value={fmtNum(lang, Math.round(myValue))} />
            <StatCard label={L(lang, "الكاش", "Cash")} value={fmtNum(lang, Math.round(portfolio.cash))} />
            <StatCard label={L(lang, "الربح/الخسارة", "Profit/loss")}
              value={`${myValue >= portfolio.startValue ? "+" : ""}${fmtNum(lang, Math.round(myValue - portfolio.startValue))}`}
              color={myValue >= portfolio.startValue ? "var(--good)" : "var(--bad)"} />
          </div>
          <div className="flex items-center gap-2">
            <p className="flex-1 text-xs font-bold text-dim" role="status">
              {fetchedAt
                ? L(lang, `أسعار حية من Yahoo Finance — آخر تحديث ${new Date(fetchedAt).toLocaleTimeString("ar-EG")}`, `Live prices from Yahoo Finance — updated ${new Date(fetchedAt).toLocaleTimeString("en-GB")}`)
                : L(lang, "بنجيب الأسعار الحية…", "Fetching live prices…")}
            </p>
            <button type="button" onClick={() => void refresh()} disabled={busy}
              className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-accentsoft px-3.5 text-sm font-bold text-accent transition active:scale-[0.98]">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              {L(lang, "حدّث الأسعار", "Refresh prices")}
            </button>
          </div>
          {err && <p className="rounded-2xl px-3 py-2 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} role="alert">{err}</p>}
          <SliderRow label={L(lang, "عدد الأسهم في الصفقة", "Shares per trade")} value={fmtNum(lang, qty)}
            min={1} max={200} step={1} val={qty} set={setQty} ariaLabel={L(lang, "عدد الأسهم", "Share quantity")} />
          <ul className="grid gap-2">
            {STOCKS.map((stock) => {
              const q = quotes[stock.symbol];
              const held = portfolio.holdings.find((h) => h.symbol === stock.symbol);
              const up = (q?.changePct ?? 0) >= 0;
              return (
                <li key={stock.symbol} className="rounded-3xl border border-line bg-bg p-3">
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display font-bold text-ink">{L(lang, stock.ar, stock.en)}</span>
                      <span className="block text-xs font-bold text-dim" dir="ltr">{stock.symbol}{held ? ` · ${held.shares} @ ${held.avgCost.toFixed(2)}` : ""}</span>
                    </span>
                    {q ? (
                      <span className="shrink-0 text-end">
                        <span className="block font-display text-lg font-black text-ink" dir="ltr">{q.price.toFixed(2)} {q.currency}</span>
                        <span className="block text-xs font-black" style={{ color: up ? "var(--good)" : "var(--bad)" }} dir="ltr">
                          {up ? "▲" : "▼"} {Math.abs(q.changePct).toFixed(2)}%
                        </span>
                      </span>
                    ) : (
                      <span className="shrink-0 text-sm font-bold text-dim">{busy ? "…" : L(lang, "غير متاح", "Unavailable")}</span>
                    )}
                  </div>
                  {q && q.closes.length > 1 && (
                    <svg viewBox="0 0 100 24" className="mt-1 h-6 w-full" aria-hidden="true">
                      <polyline fill="none" strokeWidth="2" stroke={up ? "var(--good)" : "var(--bad)"}
                        points={q.closes.map((c, i) => {
                          const min = Math.min(...q.closes); const max = Math.max(...q.closes);
                          const x = (i / (q.closes.length - 1)) * 100;
                          const y = 22 - ((c - min) / Math.max(0.0001, max - min)) * 20;
                          return `${x},${y}`;
                        }).join(" ")} />
                    </svg>
                  )}
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => trade(stock.symbol, "buy")} disabled={!q}
                      className="min-h-11 rounded-2xl font-display font-bold text-white transition active:scale-[0.99] disabled:opacity-40"
                      style={{ background: "var(--good)" }}>
                      {L(lang, `اشترِ ${fmtNum(lang, qty)}`, `Buy ${qty}`)}
                    </button>
                    <button type="button" onClick={() => trade(stock.symbol, "sell")} disabled={!q || !held}
                      className="min-h-11 rounded-2xl font-display font-bold text-white transition active:scale-[0.99] disabled:opacity-40"
                      style={{ background: "var(--bad)" }}>
                      {L(lang, `بيع ${fmtNum(lang, qty)}`, `Sell ${qty}`)}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="grid gap-2 rounded-3xl border border-line bg-bg p-3">
            <p className="flex items-center gap-2 font-display font-bold text-ink">
              <Trophy className="h-5 w-5" style={{ color: "var(--gold)" }} />{L(lang, "نافس أصحابك", "Compete with friends")}
            </p>
            <p className="text-sm leading-relaxed text-dim">
              {L(lang, "ابعت كودك لصاحبك وخليه يبعتلك كوده — قيمة المحفظتين بتتحسب بالأسعار الحية نفسها.", "Send your code to a friend and get theirs — both portfolios are valued at the same live prices.")}
            </p>
            <div className="flex gap-2">
              <input readOnly value={myCode} aria-label={L(lang, "كود التحدي بتاعك", "Your challenge code")}
                className="min-h-12 min-w-0 flex-1 rounded-2xl border border-line bg-surface px-3 text-xs font-bold text-ink" dir="ltr" />
              <button type="button" aria-label={L(lang, "انسخ كود التحدي", "Copy challenge code")}
                onClick={() => { void navigator.clipboard?.writeText(myCode).catch(() => undefined); setCopied(true); }}
                className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-2xl bg-accent px-4 font-display font-bold text-white transition active:scale-[0.98]">
                {copied ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}{L(lang, "انسخ", "Copy")}
              </button>
            </div>
            <div className="flex gap-2">
              <input value={friendCode} onChange={(e) => setFriendCode(e.target.value)}
                aria-label={L(lang, "كود صاحبك", "Friend's code")}
                placeholder={L(lang, "الصق كود صاحبك هنا…", "Paste your friend's code…")}
                className="min-h-12 min-w-0 flex-1 rounded-2xl border border-line bg-surface px-3 text-xs font-bold text-ink" dir="ltr" />
              <button type="button" onClick={importFriend}
                className="min-h-12 shrink-0 rounded-2xl px-4 font-display font-bold text-white transition active:scale-[0.98]"
                style={{ background: "var(--gold)" }}>
                {L(lang, "قارن", "Compare")}
              </button>
            </div>
            {friend && friendValue !== null && (
              <div className="pop-in grid grid-cols-2 gap-2" role="status">
                <StatCard label={L(lang, "محفظتك", "Your portfolio")} value={fmtNum(lang, Math.round(myValue))}
                  color={myValue >= friendValue ? "var(--good)" : "var(--bad)"} />
                <StatCard label={L(lang, "محفظة صاحبك", "Friend's portfolio")} value={fmtNum(lang, Math.round(friendValue))}
                  color={friendValue > myValue ? "var(--good)" : "var(--bad)"} />
                <p className="col-span-2 text-center font-display font-bold text-ink">
                  {myValue >= friendValue
                    ? L(lang, "انت الكسبان دلوقتي — حافظ على تقدمك!", "You are winning right now — hold your lead!")
                    : L(lang, "صاحبك متقدم — راجع محفظتك وعدّل صفقاتك.", "Your friend leads — review your portfolio and adjust.")}
                </p>
              </div>
            )}
          </div>
          <BigBtn tone="plain" onClick={() => savePortfolio({ cash: 100000, holdings: [], startValue: 100000 })}>
            <RotateCcw className="h-5 w-5" />{L(lang, "ابدأ من جديد بـ١٠٠ ألف", "Restart with 100,000")}
          </BigBtn>
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ٩) غوص تحت البحر — Deep-Sea Dive (Red Sea & oceans)
// ============================================================
interface Creature { depth: number; ar: string; en: string; factAr: string; factEn: string }
const CREATURES: Creature[] = [
  { depth: 5, ar: "سمكة المهرج", en: "Clownfish", factAr: "تعيش داخل شقائق النعمان اللاسعة وتحميها من المفترسات.", factEn: "Lives inside stinging anemones that protect it from predators." },
  { depth: 15, ar: "سلحفاة بحرية خضراء", en: "Green sea turtle", factAr: "ترجع لنفس الشاطئ اللي اتولدت عليه عشان تبيض.", factEn: "Returns to the very beach where it hatched to lay eggs." },
  { depth: 25, ar: "سمكة نابليون (الطرادي)", en: "Napoleon wrasse", factAr: "من أكبر أسماك الشعاب، تعيش أكثر من ٣٠ سنة.", factEn: "One of the reef's largest fish, living over 30 years." },
  { depth: 40, ar: "قرش الشعاب الرمادي", en: "Grey reef shark", factAr: "مفترس قمة بيحافظ على توازن الشعاب المرجانية.", factEn: "An apex predator keeping the reef in balance." },
  { depth: 60, ar: "سمكة الشمس (مولا مولا)", en: "Ocean sunfish", factAr: "أثقل سمكة عظمية في العالم، تصل لطن كامل.", factEn: "The heaviest bony fish in the world, up to a tonne." },
  { depth: 100, ar: "حبار عملاق صغير", en: "Young giant squid", factAr: "عيونه بحجم طبق العشاء عشان يشوف في الظلام.", factEn: "Eyes the size of dinner plates to see in the dark." },
  { depth: 200, ar: "سمكة الفانوس", en: "Lanternfish", factAr: "جسمها بينوّر بنفسه (إضاءة حيوية) للتخفي والتواصل.", factEn: "Its body glows by bioluminescence for camouflage and signals." },
  { depth: 400, ar: "سمكة أبو الشص (الصياد)", en: "Anglerfish", factAr: "بتصطاد بفانوس مضيء فوق راسها في ظلام الأعماق.", factEn: "It fishes with a glowing lure above its head in the deep dark." },
  { depth: 800, ar: "أخطبوط دامبو", en: "Dumbo octopus", factAr: "بيسبح بزعانف شبه ودان الفيل دامبو.", factEn: "Swims with ear-like fins like Dumbo the elephant." },
  { depth: 1500, ar: "سمكة التنين الأسود", en: "Black dragonfish", factAr: "أسنان شفافة وجسم أسود يمتص ٩٩٪ من الضوء.", factEn: "Transparent teeth and a body absorbing 99% of light." },
];

export function DeepDiveScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-deepdive-v1");
  const [depth, setDepth] = useState(0);
  const [oxygen, setOxygen] = useState(100);
  const [seen, setSeen] = useState<string[]>(() => loadJson("emtehanak-dive-seen-v1", []));
  const [msg, setMsg] = useState("");
  const pressure = divePressureBar(depth);
  const temp = diveTempC(depth);
  const light = diveLightPct(depth);
  const zone = depth < 40 ? L(lang, "منطقة الشعاب المرجانية", "Coral reef zone")
    : depth < 200 ? L(lang, "منطقة الشفق", "Twilight zone")
    : depth < 1000 ? L(lang, "منطقة الظلام", "Midnight zone")
    : L(lang, "الأعماق السحيقة", "The abyss");
  const move = (delta: number) => {
    const next = Math.max(0, Math.min(2000, depth + delta));
    const cost = Math.abs(delta) / 25 + (next > 100 ? 4 : 1);
    const nextOxygen = Math.max(0, oxygen - cost);
    setDepth(next); setOxygen(nextOxygen);
    if (next >= 40) mark("deep");
    if (next >= 200) mark("twilight");
    const found = CREATURES.filter((c) => Math.abs(c.depth - next) <= Math.max(12, next * 0.18) && !seen.includes(c.en));
    if (found.length) {
      const merged = [...seen, ...found.map((c) => c.en)];
      setSeen(merged); saveJson("emtehanak-dive-seen-v1", merged);
      mark("spotted");
      if (merged.length >= 6) mark("collector");
      setMsg(L(lang, `اكتشفت: ${found.map((c) => c.ar).join("، ")}!`, `Discovered: ${found.map((c) => c.en).join(", ")}!`));
    } else if (nextOxygen <= 15 && next > 0) {
      setMsg(L(lang, "الأكسجين بيخلص! اصعد ببطء للسطح قبل ما يخلص.", "Oxygen running low! Ascend slowly to the surface."));
    } else {
      setMsg("");
    }
    if (nextOxygen <= 0) {
      setMsg(L(lang, "خلص الأكسجين — فريق الإنقاذ طلعك للسطح. املأ الأسطوانة وجرّب تاني بحذر.", "Out of oxygen — the rescue team brought you up. Refill and dive more carefully."));
      setDepth(0); setOxygen(100);
    }
  };
  const surface = () => {
    if (depth > 100) setMsg(L(lang, "صعود سريع من العمق ده خطر (مرض تخفيف الضغط) — اصعد على مراحل.", "Fast ascent from this depth is dangerous (decompression sickness) — ascend in stages."));
    setDepth(0); setOxygen(100);
  };
  const bg = depth < 40 ? "linear-gradient(180deg,#38bdf8,#0369a1)"
    : depth < 200 ? "linear-gradient(180deg,#0369a1,#0c2d4d)"
    : depth < 1000 ? "linear-gradient(180deg,#0c2d4d,#04101f)"
    : "linear-gradient(180deg,#04101f,#000000)";

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="غوص تحت البحر" titleEn="Deep-Sea Dive"
      icon={<Waves className="h-5 w-5" />}
      introAr="اغوص في البحر الأحمر والمحيطات من الشعاب المرجانية للأعماق السحيقة: الضغط والحرارة والضوء بيتغيروا بقوانين حقيقية، وكل عمق فيه كائنات حقيقية تكتشفها — بس راقب أكسجينك."
      introEn="Dive the Red Sea and oceans from coral reefs to the abyss: pressure, temperature and light change by real laws, every depth hides real creatures to discover — but watch your oxygen."
      badgeAr="غواص الأعماق" badgeEn="Deep-Sea Diver"
      challenges={challengesOf([
        ["spotted", "اكتشف كائنًا بحريًا في الغوص", "Discover a sea creature on the dive"],
        ["deep", "انزل لعمق ٤٠ مترًا أو أكثر", "Descend to 40 m or deeper"],
        ["twilight", "اوصل منطقة الشفق (٢٠٠ متر)", "Reach the twilight zone (200 m)"],
        ["collector", "اجمع ٦ كائنات في سجل غوصك", "Collect 6 creatures in your dive log"],
      ])}
      learnCards={cards([
        ["الضغط تحت الماء", "Underwater pressure", "كل ١٠ أمتار عمق بتزود الضغط بار كامل — عند ٤٠ مترًا الضغط خمسة أضعاف السطح.", "Every 10 m of depth adds a full bar — at 40 m pressure is five times the surface."],
        ["مناطق المحيط", "Ocean zones", "منطقة ضوء الشمس لحد ٢٠٠ متر، ثم الشفق، ثم ظلام كامل — وكل منطقة لها كائناتها.", "Sunlight zone to 200 m, then twilight, then total darkness — each with its own creatures."],
        ["البحر الأحمر الدافئ", "The warm Red Sea", "مياه البحر الأحمر العميقة دافئة (٢١٫٥°) عشان مضيق باب المندب الضحل بيحبسها — عكس المحيطات الباردة.", "Red Sea deep water stays warm (21.5°C) because the shallow Bab el-Mandeb sill traps it — unlike cold oceans."],
        ["الإضاءة الحيوية", "Bioluminescence", "في الظلام، كائنات الأعماق بتصنع نورها بنفسها كيميائيًا للصيد والتخفي.", "In the dark, deep creatures make their own light chemically for hunting and hiding."],
        ["الشعاب المرجانية", "Coral reefs", "شعاب البحر الأحمر من أغنى شعاب العالم، وبيت لربع أنواع السمك البحرية.", "Red Sea reefs are among the world's richest, home to a quarter of marine fish species."],
        ["الصعود الآمن", "Safe ascent", "الصعود السريع بيكوّن فقاعات نيتروجين في الدم — الغواص بيصعد ببطء ويقف وقفات أمان.", "Fast ascent forms nitrogen bubbles in blood — divers ascend slowly with safety stops."],
      ])}
      quiz={makeQuiz([
        ["الضغط عند عمق ٤٠ مترًا حوالي؟", "Pressure at 40 m is about…", "٥ بار", "5 bar", "١ بار", "1 bar", "٤٠ بار", "40 bar", "صفر", "Zero", "بار لكل ١٠ أمتار + ضغط الهواء.", "A bar per 10 m plus air pressure."],
        ["منطقة الشفق تبدأ من عمق؟", "The twilight zone starts around…", "٢٠٠ متر", "200 m", "٥ أمتار", "5 m", "٥٠٠٠ متر", "5000 m", "٥٠ مترًا", "50 m", "بعد منطقة ضوء الشمس.", "Below the sunlight zone."],
        ["مياه البحر الأحمر العميقة؟", "Red Sea deep water is…", "دافئة حوالي ٢١٫٥ درجة", "Warm, about 21.5°C", "متجمدة", "Frozen", "ساخنة كالشاي", "Tea-hot", "صفر درجة", "0°C", "مضيق باب المندب يحبسها.", "Trapped by the Bab el-Mandeb sill."],
        ["الإضاءة الحيوية بتفيد كائنات الأعماق في؟", "Bioluminescence helps deep creatures…", "الصيد والتخفي والتواصل", "Hunt, hide and signal", "التنفس", "Breathe", "السباحة أسرع", "Swim faster", "الهضم", "Digest", "نور كيميائي ذاتي.", "Self-made chemical light."],
        ["سمكة المهرج تعيش في؟", "Clownfish live in…", "شقائق النعمان", "Sea anemones", "الكهوف الجافة", "Dry caves", "الأنهار", "Rivers", "الرمال", "Sand", "حماية متبادلة.", "Mutual protection."],
        ["الصعود السريع من العمق خطر بسبب؟", "Fast ascent is dangerous because of…", "فقاعات النيتروجين في الدم", "Nitrogen bubbles in blood", "البرد", "Cold", "الظلام", "Darkness", "الملوحة", "Salinity", "مرض تخفيف الضغط.", "Decompression sickness."],
        ["أثقل سمكة عظمية؟", "Heaviest bony fish?", "سمكة الشمس مولا مولا", "Ocean sunfish", "سمكة المهرج", "Clownfish", "السردين", "Sardine", "البلطي", "Tilapia", "تصل لطن كامل.", "Up to a tonne."],
        ["الشعاب المرجانية بيت لحوالي؟", "Coral reefs house about…", "ربع أنواع السمك البحرية", "A quarter of marine fish species", "كل السمك", "All fish", "لا سمك", "No fish", "سمكة واحدة", "One fish", "مدينة البحر المزدحمة.", "The sea's crowded city."],
      ])}
      kind="deepdive"
      quizIntroAr="٨ أسئلة عن الغوص والأعماق — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on diving and the deep — 2 points per correct answer."
      footnoteAr="الضغط والحرارة والضوء بقوانين فيزيائية حقيقية وبيانات البحر الأحمر؛ الكائنات وأعماقها حقيقية."
      footnoteEn="Pressure, temperature and light follow real physics and Red Sea data; creatures and their depths are real.">
      <StationShell icon={<Anchor className="h-5 w-5" />} title={L(lang, "رحلة الغوص", "The dive")}>
        <div className="mt-3 grid gap-3">
          <div className="relative overflow-hidden rounded-3xl p-4 text-white transition-all duration-700" style={{ background: bg, minHeight: 210 }}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display text-3xl font-black" role="status">{fmtNum(lang, depth)} {L(lang, "متر", "m")}</p>
                <p className="text-sm font-bold opacity-90">{zone}</p>
              </div>
              <Fish className="h-10 w-10 opacity-80" />
            </div>
            <div className="mt-8 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-white/15 px-2 py-2">
                <span className="block text-[11px] font-bold opacity-85">{L(lang, "الضغط", "Pressure")}</span>
                <span className="block font-display font-black">{pressure.toFixed(1)} {L(lang, "بار", "bar")}</span>
              </div>
              <div className="rounded-2xl bg-white/15 px-2 py-2">
                <span className="block text-[11px] font-bold opacity-85">{L(lang, "الحرارة", "Temperature")}</span>
                <span className="block font-display font-black">{temp.toFixed(1)}°</span>
              </div>
              <div className="rounded-2xl bg-white/15 px-2 py-2">
                <span className="block text-[11px] font-bold opacity-85">{L(lang, "ضوء الشمس", "Sunlight")}</span>
                <span className="block font-display font-black">{fmtNum(lang, Math.round(light))}%</span>
              </div>
            </div>
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-xs font-bold">
                <span>{L(lang, "الأكسجين", "Oxygen")}</span><span>{fmtNum(lang, Math.round(oxygen))}%</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-white/25">
                <div className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${oxygen}%`, background: oxygen > 30 ? "#2fbfa3" : "#ff7a6e" }} />
              </div>
            </div>
          </div>
          {msg && <p className="pop-in rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">{msg}</p>}
          <div className="grid grid-cols-3 gap-2">
            <BigBtn tone="plain" onClick={() => move(-50)} disabled={depth <= 0}>{L(lang, "اصعد ٥٠م", "Up 50 m")}</BigBtn>
            <BigBtn onClick={() => move(50)}>{L(lang, "انزل ٥٠م", "Down 50 m")}</BigBtn>
            <BigBtn tone="gold" onClick={() => move(200)}>{L(lang, "انزل ٢٠٠م", "Down 200 m")}</BigBtn>
          </div>
          <BigBtn tone="plain" onClick={surface} disabled={depth === 0}>
            <Waves className="h-5 w-5" />{L(lang, "ارجع للسطح واملأ الأكسجين", "Return to surface & refill")}
          </BigBtn>
          <div>
            <p className="mb-2 font-display font-bold text-ink">
              {L(lang, `سجل كائناتك: ${fmtNum(lang, seen.length)} من ${fmtNum(lang, CREATURES.length)}`, `Your creature log: ${seen.length} of ${CREATURES.length}`)}
            </p>
            <ul className="grid gap-1.5">
              {CREATURES.map((c) => {
                const got = seen.includes(c.en);
                return (
                  <li key={c.en} className="flex items-center gap-2 rounded-2xl border border-line bg-bg px-3 py-2 text-sm">
                    <Fish className="h-4 w-4 shrink-0" style={{ color: got ? "var(--accent)" : "var(--dim)" }} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold text-ink">{got ? L(lang, c.ar, c.en) : L(lang, "كائن مجهول…", "Unknown creature…")}</span>
                      {got && <span className="block text-xs leading-relaxed text-dim">{L(lang, c.factAr, c.factEn)}</span>}
                    </span>
                    <span className="shrink-0 rounded-full bg-accentsoft px-2 py-0.5 text-xs font-bold text-accent">
                      {fmtNum(lang, c.depth)} {L(lang, "م", "m")}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </StationShell>
    </WowScreenShell>
  );
}

// ============================================================
// ١٠) أطلس الكون — Universe Atlas
// ============================================================
interface CosmicStop {
  id: string; ar: string; en: string; sizeKm: number; distKm: number;
  factAr: string; factEn: string; color: string;
}
const COSMIC: CosmicStop[] = [
  { id: "earth", ar: "كوكب الأرض", en: "Planet Earth", sizeKm: 12742, distKm: 0, color: "#3b82f6",
    factAr: "بيتنا: قطرها ١٢٬٧٤٢ كم، والكوكب الوحيد المعروف بالحياة.", factEn: "Our home: 12,742 km across, the only known living world." },
  { id: "sun", ar: "الشمس", en: "The Sun", sizeKm: 1392700, distKm: 149597870, color: "#f5b301",
    factAr: "نجمنا: تسع ١٫٣ مليون أرض، وضوؤها بيوصلك في ٨ دقائق.", factEn: "Our star: fits 1.3 million Earths; its light reaches you in 8 minutes." },
  { id: "solar", ar: "المجموعة الشمسية", en: "The Solar System", sizeKm: 9e9, distKm: 4.5e9, color: "#2fbfa3",
    factAr: "من الشمس لنبتون ٤٫٥ مليار كم — مركبة فوياجر ١ خرجت منها بعد ٣٥ سنة سفر.", factEn: "Sun to Neptune is 4.5 billion km — Voyager 1 left it after 35 years of travel." },
  { id: "proxima", ar: "أقرب نجم: بروكسيما", en: "Nearest star: Proxima", sizeKm: 214550, distKm: 4.01e13, color: "#e0653a",
    factAr: "أقرب نجم لينا على بعد ٤٫٢٤ سنة ضوئية — أسرع صاروخ هياخد آلاف السنين.", factEn: "The nearest star, 4.24 light-years away — our fastest rocket would need millennia." },
  { id: "milkyway", ar: "مجرة درب التبانة", en: "Milky Way galaxy", sizeKm: 9.46e17, distKm: 2.5e17, color: "#8b5cf6",
    factAr: "مجرة حلزونية فيها ٢٠٠ مليار نجم، واحنا على ذراع جانبي منها.", factEn: "A spiral galaxy of 200 billion stars; we live on a side arm." },
  { id: "andromeda", ar: "مجرة أندروميدا", en: "Andromeda galaxy", sizeKm: 2.08e18, distKm: 2.37e19, color: "#ec4899",
    factAr: "جارتنا الكبيرة على بعد ٢٫٥ مليون سنة ضوئية، وبتقرب مننا وهتندمج معانا بعد ٤ مليارات سنة.", factEn: "Our big neighbour, 2.5 million light-years away, approaching to merge in 4 billion years." },
  { id: "localgroup", ar: "المجموعة المحلية", en: "The Local Group", sizeKm: 9.46e19, distKm: 4.7e19, color: "#06b6d4",
    factAr: "أكثر من ٨٠ مجرة مربوطة بالجاذبية، أكبرها أندروميدا ودرب التبانة.", factEn: "Over 80 galaxies bound by gravity, led by Andromeda and the Milky Way." },
  { id: "observable", ar: "الكون المرصود", en: "Observable universe", sizeKm: 8.8e23, distKm: 4.4e23, color: "#f43f5e",
    factAr: "قطره ٩٣ مليار سنة ضوئية وفيه تريليوني مجرة — وده بس الجزء اللي ضوؤه وصلنا.", factEn: "93 billion light-years across with two trillion galaxies — only the part whose light reached us." },
];

export function UniverseAtlasScreen(p: LegendaryProps) {
  const { lang } = p;
  const { store, update, mark } = useWowStore("emtehanak-universeatlas-v1");
  const [idx, setIdx] = useState(0);
  const [visited, setVisited] = useState<string[]>(["earth"]);
  const stop = COSMIC[idx] ?? COSMIC[0]!;
  const light = lightTravelLabel(stop.distKm);
  const unitLabel = { sec: L(lang, "ثانية", "seconds"), min: L(lang, "دقيقة", "minutes"), hour: L(lang, "ساعة", "hours"), day: L(lang, "يوم", "days"), year: L(lang, "سنة ضوئية", "light-years") }[light.unit];
  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(COSMIC.length - 1, next));
    setIdx(clamped);
    const id = COSMIC[clamped]!.id;
    if (!visited.includes(id)) {
      const merged = [...visited, id];
      setVisited(merged);
      if (clamped >= 3) mark("star");
      if (clamped >= 5) mark("galaxy");
      if (merged.length >= COSMIC.length) mark("all");
    }
    mark("flew");
  };
  const fmtBig = (km: number) => {
    if (km < 1e6) return `${fmtNum(lang, Math.round(km))} ${L(lang, "كم", "km")}`;
    if (km < 9.46e12) return `${(km / 1e9).toFixed(1)} ${L(lang, "مليار كم", "billion km")}`;
    return `${(km / 9.46e12).toLocaleString(lang === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 2 })} ${L(lang, "سنة ضوئية", "light-years")}`;
  };

  return (
    <WowScreenShell {...shellProps(p)} store={store} update={update}
      titleAr="أطلس الكون" titleEn="Universe Atlas"
      icon={<Orbit className="h-5 w-5" />}
      introAr="طِر من الأرض لأطراف الكون المرصود: كل محطة بحجمها ومسافتها الحقيقية، واكتشف إزاي الضوء نفسه بياخد مليارات السنين عشان يوصلنا."
      introEn="Fly from Earth to the edge of the observable universe: every stop at its real size and distance, and discover how light itself needs billions of years to reach us."
      badgeAr="رحّالة الكون" badgeEn="Universe Voyager"
      challenges={challengesOf([
        ["flew", "طِر لمحطة أبعد في الكون", "Fly to a farther cosmic stop"],
        ["star", "اوصل لأقرب نجم بروكسيما", "Reach the nearest star, Proxima"],
        ["galaxy", "اوصل لمجرة أندروميدا", "Reach the Andromeda galaxy"],
        ["all", "زور محطات الكون الثمانية كلها", "Visit all eight cosmic stops"],
      ])}
      learnCards={cards([
        ["السنة الضوئية", "The light-year", "مسافة مش زمن: الضوء بيمشي ٣٠٠ ألف كم في الثانية، وفي سنة بيقطع ٩٫٤٦ تريليون كم.", "A distance, not a time: light travels 300,000 km/s, covering 9.46 trillion km in a year."],
        ["احنا شايفين الماضي", "We see the past", "ضوء الشمس عمره ٨ دقائق، وضوء أندروميدا عمره ٢٫٥ مليون سنة — النظر للسماء سفر بالزمن.", "Sunlight is 8 minutes old, Andromeda's 2.5 million years — looking up is time travel."],
        ["الثقوب السوداء", "Black holes", "في قلب مجرتنا ثقب أسود كتلته ٤ ملايين شمس، وجاذبيته بتحبس حتى الضوء.", "Our galaxy's heart holds a black hole of 4 million Suns, trapping even light."],
        ["عدد المجرات", "Counting galaxies", "الكون المرصود فيه حوالي تريليوني مجرة، كل واحدة بمليارات النجوم.", "The observable universe holds about two trillion galaxies, each with billions of stars."],
        ["الكون بيتمدد", "The expanding universe", "المجرات بتبعد عن بعضها والفضاء نفسه بيتمدد من الانفجار العظيم قبل ١٣٫٨ مليار سنة.", "Galaxies recede as space itself expands, since the Big Bang 13.8 billion years ago."],
        ["مقياس الكون", "Cosmic scale", "لو الشمس بحجم كرة قدم، الأرض حبة رمل على بعد ٢٦ مترًا، وأقرب نجم على بعد ٧٠٠٠ كم.", "If the Sun were a football, Earth is a sand grain 26 m away and the nearest star 7,000 km off."],
      ])}
      quiz={makeQuiz([
        ["السنة الضوئية وحدة؟", "A light-year is a unit of…", "مسافة", "Distance", "زمن", "Time", "سرعة", "Speed", "حرارة", "Temperature", "٩٫٤٦ تريليون كم.", "9.46 trillion km."],
        ["ضوء الشمس بيوصلك في؟", "Sunlight reaches you in…", "٨ دقائق", "8 minutes", "ثانية", "One second", "يوم", "A day", "سنة", "A year", "١٥٠ مليون كم.", "150 million km."],
        ["أقرب نجم للأرض بعد الشمس؟", "Nearest star after the Sun?", "بروكسيما سنتوري", "Proxima Centauri", "سيريوس", "Sirius", "القطب الشمالي", "Polaris", "فيجا", "Vega", "٤٫٢٤ سنة ضوئية.", "4.24 light-years."],
        ["مجرة درب التبانة فيها حوالي؟", "The Milky Way holds about…", "٢٠٠ مليار نجم", "200 billion stars", "مليون نجم", "A million stars", "١٠٠٠ نجم", "1,000 stars", "تريليون مجرة", "A trillion galaxies", "مجرة حلزونية عملاقة.", "A giant spiral."],
        ["أندروميدا هتعمل إيه بعد ٤ مليارات سنة؟", "In 4 billion years Andromeda will…", "تندمج مع مجرتنا", "Merge with our galaxy", "تختفي", "Vanish", "تنفجر", "Explode", "تقرب من الشمس", "Approach the Sun", "اصطدام مجري بطيء.", "A slow galactic collision."],
        ["قطر الكون المرصود؟", "Observable universe diameter?", "٩٣ مليار سنة ضوئية", "93 billion light-years", "٩٣ سنة ضوئية", "93 light-years", "مليون سنة ضوئية", "A million light-years", "١٠٠٠ سنة ضوئية", "1,000 light-years", "أكبر مما تتخيل.", "Bigger than imagination."],
        ["الثقب الأسود في قلب مجرتنا كتلته؟", "Our galaxy's central black hole is…", "٤ ملايين كتلة شمس", "4 million solar masses", "كتلة شمس واحدة", "One solar mass", "كتلة الأرض", "Earth's mass", "صفر", "Zero", "القوس أ*.", "Sagittarius A*."],
        ["عمر الكون حوالي؟", "The universe is about…", "١٣٫٨ مليار سنة", "13.8 billion years old", "١٣٫٨ مليون سنة", "13.8 million years", "٥٠٠٠ سنة", "5,000 years", "تريليون سنة", "A trillion years", "منذ الانفجار العظيم.", "Since the Big Bang."],
      ])}
      kind="universeatlas"
      quizIntroAr="٨ أسئلة عن الكون ومقاييسه — كل إجابة صح بنقطتين."
      quizIntroEn="8 questions on the universe and its scales — 2 points per correct answer."
      footnoteAr="الأحجام والمسافات فلكية حقيقية؛ زمن وصول الضوء محسوب من سرعة الضوء الثابتة."
      footnoteEn="Sizes and distances are real astronomy; light-travel times are computed from the constant speed of light.">
      <StationShell icon={<Orbit className="h-5 w-5" />} title={L(lang, "رحلة الطيران الكوني", "Cosmic flight")}>
        <div className="mt-3 grid gap-3">
          <div className="relative overflow-hidden rounded-3xl p-4 text-white" style={{ background: "#070b1d", minHeight: 230 }}>
            {Array.from({ length: 46 }).map((_, i) => (
              <span key={i} className="absolute rounded-full bg-white"
                style={{
                  left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%`,
                  width: i % 6 === 0 ? 3 : 2, height: i % 6 === 0 ? 3 : 2,
                  opacity: 0.3 + (i % 4) * 0.18,
                }} />
            ))}
            <div className="relative flex flex-col items-center gap-2 pt-2 text-center">
              <span key={stop.id} className="pop-in block rounded-full transition-all duration-700"
                style={{
                  width: 54 + idx * 13, height: 54 + idx * 13, background: stop.color,
                  boxShadow: `0 0 ${26 + idx * 8}px ${stop.color}`,
                }} role="img" aria-label={L(lang, stop.ar, stop.en)} />
              <p className="font-display text-xl font-black">{L(lang, stop.ar, stop.en)}</p>
              <p className="max-w-md text-sm leading-relaxed opacity-90">{L(lang, stop.factAr, stop.factEn)}</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <StatCard label={L(lang, "القطر الحقيقي", "Real diameter")} value={fmtBig(stop.sizeKm)} />
            <StatCard label={L(lang, "المسافة من الأرض", "Distance from Earth")} value={stop.distKm === 0 ? L(lang, "احنا هنا", "We are here") : fmtBig(stop.distKm)} />
            <StatCard label={L(lang, "الضوء بياخد", "Light takes")}
              value={stop.distKm === 0 ? "—" : `${light.value < 10 ? light.value.toFixed(1) : fmtNum(lang, Math.round(light.value))} ${unitLabel}`} />
          </div>
          <div className="flex gap-1.5" role="group" aria-label={L(lang, "محطات الكون", "Cosmic stops")}>
            {COSMIC.map((c, i) => (
              <button key={c.id} type="button" aria-label={L(lang, c.ar, c.en)} aria-pressed={i === idx}
                onClick={() => go(i)}
                className="flex h-10 flex-1 items-center justify-center rounded-full text-xs font-black transition active:scale-95"
                style={{
                  background: i === idx ? c.color : visited.includes(c.id) ? "var(--accent-soft)" : "var(--surface-2)",
                  color: i === idx ? "#ffffff" : "var(--text)",
                }}>
                {visited.includes(c.id) && i !== idx ? "✓" : fmtNum(lang, i + 1)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <BigBtn tone="plain" onClick={() => go(idx - 1)} disabled={idx === 0}>
              {L(lang, "ارجع أقرب للأرض", "Back toward Earth")}
            </BigBtn>
            <BigBtn onClick={() => go(idx + 1)} disabled={idx >= COSMIC.length - 1}>
              <Star className="h-5 w-5" />{L(lang, "طِر أبعد", "Fly farther")}
            </BigBtn>
          </div>
          <p className="text-center text-sm font-bold text-dim" role="status">
            {L(lang, `زرت ${fmtNum(lang, visited.length)} من ${fmtNum(lang, COSMIC.length)} محطات كونية`, `Visited ${visited.length} of ${COSMIC.length} cosmic stops`)}
          </p>
        </div>
      </StationShell>
    </WowScreenShell>
  );
}
