// أستوديو رسوم متحركة إطار بإطار — Frame-by-frame animation studio.
// (Wow queue wave 2, #8 of 14, 2026-12-12.) Draw each frame by hand on
// the canvas with onion-skin ghosting of the previous frame, duplicate
// and reorder frames, play your film at adjustable FPS, load a bouncing
// -ball template to study motion, and save films on the device. Six
// learn cards, six challenges, 8-question final quiz
// (kind "animationstudio"), badge «صانع الرسوم المتحركة».
import { useEffect, useRef, useState, type PointerEvent as RPE } from "react";
import {
  Clapperboard, Copy, Eraser, Pause, Play, Plus, RotateCcw, Save, Trash2,
} from "lucide-react";
import {
  L, SliderRow, StatCard, StationShell, WowScreenShell,
  flagChallenge, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

const W = 360, H = 220;
const COLORS = ["#17352d", "#c93a3a", "#2471a3", "#178a50", "#e0a83a", "#7a4a9e", "#e07b2a"];
const SAVE_KEY = "emtehanak-animation-film-v1";

function blankFrame(): string {
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  if (ctx) { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H); }
  return c.toDataURL("image/png");
}
function ballFrame(t: number): string {
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) return blankFrame();
  ctx.fillStyle = "#eaf6fc"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#bfe3c8"; ctx.fillRect(0, H - 34, W, 34);
  ctx.fillStyle = "#ffc53d";
  ctx.beginPath(); ctx.arc(322, 34, 20, 0, Math.PI * 2); ctx.fill();
  const x = 36 + t * 288;
  const bounce = Math.abs(Math.sin(t * Math.PI * 3));
  const y = H - 52 - bounce * 108;
  const squash = bounce < 0.12 ? 0.72 : 1;
  ctx.fillStyle = "#c93a3a";
  ctx.beginPath();
  ctx.ellipse(x, y, 19 / squash, 19 * squash, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(x - 6, y - 6, 5, 0, Math.PI * 2); ctx.fill();
  return c.toDataURL("image/png");
}

const LEARN: LearnCard[] = [
  { ar: "وهم الحركة", en: "The illusion of motion",
    bAr: "عينك ومخك بيحتفظوا بالصورة لحظة بعد ما تختفي، فلو عرضت صور ثابتة متتالية بسرعة كفاية هتشوفها حركة واحدة ناعمة. ده أساس السينما والكرتون كله من أكتر من ١٠٠ سنة.",
    bEn: "Your eye and brain hold an image briefly after it vanishes, so still pictures shown fast enough become smooth motion. That is the foundation of all cinema and cartoons for over a century." },
  { ar: "إطارات في الثانية (FPS)", en: "Frames per second (FPS)",
    bAr: "الكرتون الكلاسيكي بيترسم غالبًا على ١٢ إطار في الثانية (كل رسمة بتتعرض مرتين) والسينما ٢٤. كل ما الإطارات زادت الحركة بقت أنعم — وكل ما الشغل زاد!",
    bEn: "Classic cartoons are often drawn at 12 frames per second (each drawing shown twice), cinema at 24. More frames means smoother motion — and much more work!" },
  { ar: "قشرة البصل (الأونيون سكين)", en: "Onion skinning",
    bAr: "الرسام بيحط ورقة شفافة فوق الرسمة اللي قبلها عشان يشوفها باهتة وهو بيرسم الإطار الجديد، فيظبط مكان الشخصية بدقة. في البرامج الرقمية نفس الفكرة اسمها أونيون سكين.",
    bEn: "Animators lay translucent paper over the previous drawing to see it faintly while drawing the next frame, placing the character precisely. Digital tools call the same idea onion skinning." },
  { ar: "الانضغاط والتمدد", en: "Squash and stretch",
    bAr: "أشهر مبادئ ديزني الاثني عشر: الكرة وهي بتخبط الأرض بتنضغط، وهي طايرة بتتمدد. المبالغة البسيطة دي بتدي إحساس بالوزن والحياة حتى لو الشكل مش واقعي.",
    bEn: "The most famous of Disney's twelve principles: a ball squashes when it hits the ground and stretches in flight. That slight exaggeration gives weight and life even when shapes are not realistic." },
  { ar: "التوقيت والمسافات", en: "Timing and spacing",
    bAr: "حركة سريعة = إطارات قليلة ومسافات كبيرة بين الرسومات، وحركة بطيئة = إطارات كتير متقاربة. التباطؤ عند بداية الحركة ونهايتها (إيز إن/آوت) بيخليها طبيعية.",
    bEn: "Fast motion = few frames with wide spacing; slow motion = many close frames. Easing in and out at the start and end makes movement feel natural." },
  { ar: "من الورق للكمبيوتر", en: "From paper to computer",
    bAr: "أفلام زمان اترسمت إطار إطار على ورق واتصورت بكاميرا، وفيلم دقيقة واحدة ممكن يحتاج أكتر من ١٤٠٠ رسمة. النهاردة البرامج بتساعد، بس عين الفنان وإحساسه بالحركة لسه الأساس.",
    bEn: "Old films were drawn frame by frame on paper and photographed; one minute could need over 1,400 drawings. Software helps today, but the artist's eye for motion remains the foundation." },
];
const QUIZ: QuizQ[] = [
  { qAr: "الرسوم المتحركة بتشتغل بسبب…", qEn: "Animation works because of…",
    optsAr: ["السحر", "وهم الحركة: صور ثابتة سريعة بتبان حركة", "الصوت", "الألوان"], optsEn: ["Magic", "The illusion of motion: fast stills look like movement", "Sound", "Colours"],
    answer: 1, whyAr: "المخ بيحتفظ بالصورة لحظة بعد اختفائها.", whyEn: "The brain holds each image briefly." },
  { qAr: "الكرتون الكلاسيكي بيترسم غالبًا على…", qEn: "Classic cartoons are often drawn at…",
    optsAr: ["إطار واحد في الثانية", "١٢ إطار في الثانية", "١٠٠ إطار", "٥ إطارات"], optsEn: ["1 fps", "12 fps", "100 fps", "5 fps"],
    answer: 1, whyAr: "وكل رسمة بتتعرض مرتين لتوصل ٢٤.", whyEn: "Each drawing shown twice to reach 24." },
  { qAr: "الأونيون سكين فايدتها إيه؟", qEn: "Onion skinning helps you…",
    optsAr: ["تلوين الخلفية", "تشوف الإطار اللي قبله باهت وانت بترسم الجديد", "تمسح الرسمة", "تسرّع الفيلم"], optsEn: ["Colour backgrounds", "See the previous frame faintly while drawing the next", "Erase drawings", "Speed up the film"],
    answer: 1, whyAr: "عشان تظبط مكان الشخصية بدقة.", whyEn: "To place the character precisely." },
  { qAr: "الكرة وهي بتخبط الأرض في الكرتون…", qEn: "A cartoon ball hitting the ground…",
    optsAr: ["بتكبر", "بتنضغط (سكواش) وبعدين تتمدد وهي طايرة", "بتختفي", "بتقف"], optsEn: ["Grows", "Squashes, then stretches in flight", "Vanishes", "Stops"],
    answer: 1, whyAr: "أشهر مبادئ ديزني الاثني عشر.", whyEn: "The most famous of Disney's twelve principles." },
  { qAr: "حركة سريعة في الرسوم معناها…", qEn: "Fast animated motion means…",
    optsAr: ["إطارات كتير متقاربة", "إطارات قليلة ومسافات كبيرة بين الرسومات", "ألوان أكتر", "صوت أعلى"], optsEn: ["Many close frames", "Few frames with wide spacing", "More colours", "Louder sound"],
    answer: 1, whyAr: "والبطيئة عكسها تمامًا.", whyEn: "Slow motion is the opposite." },
  { qAr: "فيلم دقيقة مرسوم على ٢٤ إطار يحتاج…", qEn: "One minute at 24 fps needs…",
    optsAr: ["٢٤ رسمة", "أكتر من ١٤٠٠ رسمة", "٦٠ رسمة", "١٠٠ رسمة"], optsEn: ["24 drawings", "Over 1,400 drawings", "60 drawings", "100 drawings"],
    answer: 1, whyAr: "٢٤ × ٦٠ = ١٤٤٠ إطار.", whyEn: "24 × 60 = 1,440 frames." },
  { qAr: "«إيز إن/آوت» معناها…", qEn: "Ease in/out means…",
    optsAr: ["حركة ثابتة السرعة", "تباطؤ عند بداية الحركة ونهايتها عشان تبان طبيعية", "قفز مفاجئ", "تكرار الإطار"], optsEn: ["Constant speed", "Slowing at the start and end so motion feels natural", "Sudden jumps", "Repeating frames"],
    answer: 1, whyAr: "زي أي جسم حقيقي بيبدأ ويقف تدريجيًا.", whyEn: "Like real objects starting and stopping gradually." },
  { qAr: "السينما بتتعرض عادة على…", qEn: "Cinema usually runs at…",
    optsAr: ["١٢ إطار", "٢٤ إطار في الثانية", "٦٠ إطار", "٥ إطارات"], optsEn: ["12 fps", "24 fps", "60 fps", "5 fps"],
    answer: 1, whyAr: "معيار السينما من عصر الأفلام الناطقة.", whyEn: "The cinema standard since the sound era." },
];

export function AnimationStudioScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-animationstudio-v1");
  const [frames, setFrames] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as string[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed.slice(0, 40);
      }
    } catch { /* fresh */ }
    return [];
  });
  const [current, setCurrent] = useState(0);
  const [color, setColor] = useState(COLORS[0]!);
  const [brush, setBrush] = useState(5);
  const [erasing, setErasing] = useState(false);
  const [onion, setOnion] = useState(true);
  const [fps, setFps] = useState(8);
  const [playing, setPlaying] = useState(false);
  const [playIdx, setPlayIdx] = useState(0);
  const [log, setLog] = useState("");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastRef = useRef<{ x: number; y: number } | null>(null);

  // Initialise with one blank frame once mounted (canvas APIs need DOM).
  useEffect(() => {
    if (frames.length === 0) setFrames([blankFrame()]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Paint current frame (+ onion ghost) onto the canvas.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || playing) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
    const draw = (src: string, alpha: number) => {
      const img = new Image();
      img.onload = () => {
        ctx.globalAlpha = alpha;
        ctx.drawImage(img, 0, 0, W, H);
        ctx.globalAlpha = 1;
      };
      img.src = src;
    };
    const cur = frames[current];
    if (cur) draw(cur, 1);
  }, [frames, current, playing]);

  useEffect(() => {
    if (!playing || frames.length === 0) return;
    const id = window.setInterval(() => {
      setPlayIdx((i) => (i + 1) % frames.length);
    }, Math.round(1000 / fps));
    return () => window.clearInterval(id);
  }, [playing, fps, frames.length]);

  const commitCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const data = canvas.toDataURL("image/png");
    setFrames((prev) => prev.map((f, i) => (i === current ? data : f)));
  };

  const pointerPos = (ev: RPE<HTMLCanvasElement>) => {
    const rect = ev.currentTarget.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * W,
      y: ((ev.clientY - rect.top) / rect.height) * H,
    };
  };
  const onDown = (ev: RPE<HTMLCanvasElement>) => {
    if (playing) return;
    ev.currentTarget.setPointerCapture(ev.pointerId);
    drawingRef.current = true;
    lastRef.current = pointerPos(ev);
  };
  const onMove = (ev: RPE<HTMLCanvasElement>) => {
    if (!drawingRef.current || playing) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const last = lastRef.current;
    if (!canvas || !ctx || !last) return;
    const pos = pointerPos(ev);
    ctx.strokeStyle = erasing ? "#ffffff" : color;
    ctx.lineWidth = erasing ? brush * 3 : brush;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    lastRef.current = pos;
  };
  const onUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastRef.current = null;
    commitCanvas();
  };

  const addFrame = (duplicate: boolean) => {
    if (frames.length >= 40) return;
    const src = duplicate ? (frames[current] ?? blankFrame()) : blankFrame();
    const next = [...frames.slice(0, current + 1), src, ...frames.slice(current + 1)];
    setFrames(next);
    setCurrent(current + 1);
    if (next.length >= 8) mark("frames8");
  };
  const deleteFrame = () => {
    if (frames.length <= 1) return;
    const next = frames.filter((_, i) => i !== current);
    setFrames(next);
    setCurrent(Math.max(0, current - 1));
  };
  const loadTemplate = () => {
    const tpl = Array.from({ length: 12 }, (_, i) => ballFrame(i / 11));
    setFrames(tpl);
    setCurrent(0);
    mark("frames8");
    setLog(L(lang, "حمّلت قالب الكرة النطاطة (١٢ إطارًا) — شغّله ولاحظ الانضغاط والتمدد، وبعدين عدّل عليه.",
      "Loaded the bouncing-ball template (12 frames) — play it, notice squash & stretch, then edit it."));
  };
  const saveFilm = () => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(frames));
      mark("save");
      setLog(L(lang, `اتحفظ فيلمك (${fmtNum(lang, frames.length)} إطارًا) على الجهاز.`,
        `Your film (${frames.length} frames) is saved on this device.`));
    } catch {
      setLog(L(lang, "الحفظ مش متاح دلوقتي على الجهاز ده.", "Saving is unavailable on this device right now."));
    }
  };
  const playFilm = () => {
    if (frames.length < 2) return;
    setPlayIdx(0);
    setPlaying(true);
    mark("play");
    if (frames.length >= 12) mark("longfilm");
  };

  const challenges = [
    flagChallenge("frames8", "اعمل فيلم من ٨ إطارات أو أكثر", "Make a film of 8 frames or more"),
    flagChallenge("play", "شغّل فيلمك وشوفه بيتحرك", "Play your film and watch it move"),
    flagChallenge("longfilm", "شغّل فيلم من ١٢ إطارًا أو أكثر", "Play a film of 12 frames or more"),
    flagChallenge("save", "احفظ فيلمك على الجهاز", "Save your film on the device"),
    learnChallenge, quizChallenge,
  ];

  return (
    <WowScreenShell {...props}
      titleAr="أستوديو رسوم متحركة إطار بإطار" titleEn="Frame Animation Studio"
      icon={<Clapperboard className="h-5 w-5" />}
      introAr="ارسم كل إطار بإيدك على اللوحة، واستخدم قشرة البصل عشان تشوف الإطار اللي قبله باهت وانت بترسم، وبعدين شغّل فيلمك بسرعات مختلفة واحفظه على جهازك. جرّب قالب الكرة النطاطة عشان تشوف الانضغاط والتمدد عمليًا. خلّص التحديات الستة واكسب شارة «صانع الرسوم المتحركة»."
      introEn="Draw each frame by hand, use onion skinning to see the previous frame faintly as you draw, then play your film at different speeds and save it on your device. Try the bouncing-ball template to see squash & stretch in action. Finish all six challenges and earn the “Animator” badge."
      badgeAr="صانع الرسوم المتحركة" badgeEn="Animator"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="animationstudio"
      quizIntroAr="٨ أسئلة عن وهم الحركة والإطارات وقشرة البصل والانضغاط والتمدد — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on the illusion of motion, FPS, onion skinning and squash & stretch — every correct answer earns 2 real account points."
      footnoteAr="أفلامك بتتحفظ على جهازك بس؛ مبادئ الحركة (إطارات، توقيت، انضغاط وتمدد) هي مبادئ الرسوم المتحركة الحقيقية."
      footnoteEn="Your films are saved only on your device; the motion principles (frames, timing, squash & stretch) are the real animation principles.">
      <StationShell icon={<Clapperboard className="h-5 w-5" />}
        title={L(lang, "لوحة الرسم", "Drawing Board")}>
        <div className="relative mt-3 overflow-hidden rounded-2xl border border-line">
          {playing ? (
            <img src={frames[playIdx]} alt={L(lang, "فيلمك بيشتغل", "Your film playing")}
              className="block w-full" />
          ) : (
            <canvas ref={canvasRef} width={W} height={H}
              className="block w-full touch-none bg-white"
              aria-label={L(lang, "لوحة رسم الإطار", "Frame drawing canvas")}
              onPointerDown={onDown} onPointerMove={onMove}
              onPointerUp={onUp} onPointerCancel={onUp} />
          )}
          {!playing && onion && current > 0 && frames[current - 1] && (
            <img src={frames[current - 1]} alt="" aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-30" />
          )}
          <span className="absolute bottom-2 start-2 rounded-full bg-black/55 px-2.5 py-0.5 text-xs font-bold text-white">
            {playing
              ? L(lang, `إطار ${fmtNum(lang, playIdx + 1)}/${fmtNum(lang, frames.length)} · ${fmtNum(lang, fps)} FPS`,
                  `Frame ${playIdx + 1}/${frames.length} · ${fps} FPS`)
              : L(lang, `إطار ${fmtNum(lang, current + 1)} من ${fmtNum(lang, frames.length)}`,
                  `Frame ${current + 1} of ${frames.length}`)}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group"
          aria-label={L(lang, "ألوان الفرشة", "Brush colours")}>
          {COLORS.map((c) => (
            <button key={c} type="button" aria-pressed={color === c && !erasing}
              aria-label={L(lang, `لون ${c}`, `Colour ${c}`)}
              onClick={() => { setColor(c); setErasing(false); }}
              className="h-10 w-10 rounded-full border-2"
              style={{
                background: c,
                borderColor: color === c && !erasing ? "var(--accent)" : "var(--border)",
              }} />
          ))}
          <button type="button" aria-pressed={erasing} onClick={() => setErasing((v) => !v)}
            className="flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold"
            style={erasing
              ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "var(--accent)" }
              : { background: "var(--surface)", color: "var(--text)", borderColor: "var(--border)" }}>
            <Eraser className="h-4 w-4" /> {L(lang, "ممحاة", "Eraser")}
          </button>
          <button type="button" aria-pressed={onion} onClick={() => setOnion((v) => !v)}
            className="min-h-10 rounded-full border px-3.5 text-xs font-bold"
            style={onion
              ? { background: "var(--accent)", color: "var(--on-accent)", borderColor: "var(--accent)" }
              : { background: "var(--surface)", color: "var(--text)", borderColor: "var(--border)" }}>
            {L(lang, "قشرة البصل", "Onion skin")}
          </button>
        </div>
        <div className="mt-3">
          <SliderRow label={L(lang, "سمك الفرشة", "Brush size")} value={fmtNum(lang, brush)}
            min={2} max={16} step={1} val={brush} set={setBrush}
            ariaLabel={L(lang, "سمك الفرشة", "Brush size")} />
        </div>

        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1" role="group"
          aria-label={L(lang, "شريط الإطارات", "Frame strip")}>
          {frames.map((f, i) => (
            <button key={i} type="button" aria-pressed={current === i}
              aria-label={L(lang, `إطار ${fmtNum(lang, i + 1)}`, `Frame ${i + 1}`)}
              onClick={() => { setPlaying(false); setCurrent(i); }}
              className="shrink-0 overflow-hidden rounded-lg border-2"
              style={{ borderColor: current === i ? "var(--accent)" : "var(--border)" }}>
              <img src={f} alt="" className="h-11 w-[72px] object-cover" />
            </button>
          ))}
        </div>

        <div className="mt-2 grid grid-cols-3 gap-2">
          <button type="button" onClick={() => addFrame(false)} disabled={playing}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-2 text-sm font-bold text-ink disabled:opacity-40">
            <Plus className="h-4 w-4 text-accent" /> {L(lang, "إطار جديد", "New frame")}
          </button>
          <button type="button" onClick={() => addFrame(true)} disabled={playing}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-2 text-sm font-bold text-ink disabled:opacity-40">
            <Copy className="h-4 w-4 text-accent" /> {L(lang, "كرّر الإطار", "Duplicate")}
          </button>
          <button type="button" onClick={deleteFrame} disabled={playing || frames.length <= 1}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-2 text-sm font-bold text-ink disabled:opacity-40">
            <Trash2 className="h-4 w-4" style={{ color: "var(--bad)" }} /> {L(lang, "احذف الإطار", "Delete frame")}
          </button>
        </div>

        <div className="mt-4">
          <SliderRow label={L(lang, "سرعة التشغيل (إطار/ثانية)", "Playback speed (FPS)")}
            value={`${fmtNum(lang, fps)} FPS`} min={2} max={24} step={1}
            val={fps} set={setFps}
            ariaLabel={L(lang, "سرعة التشغيل", "Playback speed")} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <StatCard label={L(lang, "عدد الإطارات", "Frames")} value={fmtNum(lang, frames.length)} />
          <StatCard label={L(lang, "مدة الفيلم", "Film length")}
            value={`${fmtNum(lang, Math.round((frames.length / fps) * 10) / 10)} ${L(lang, "ثانية", "sec")}`} />
        </div>
        {log && (
          <p className="mt-2.5 rounded-2xl bg-accentsoft px-3 py-2.5 text-sm font-bold leading-relaxed text-accent" role="status">
            {log}
          </p>
        )}
        <button type="button" onClick={() => (playing ? setPlaying(false) : playFilm())}
          disabled={frames.length < 2}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white disabled:opacity-40">
          {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
          {playing ? L(lang, "وقف الفيلم", "Stop the film") : L(lang, "شغّل الفيلم", "Play the film")}
        </button>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button type="button" onClick={loadTemplate} disabled={playing}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-2 text-sm font-bold text-ink disabled:opacity-40">
            <RotateCcw className="h-4 w-4 text-accent" /> {L(lang, "قالب الكرة النطاطة", "Bouncing-ball template")}
          </button>
          <button type="button" onClick={saveFilm} disabled={playing}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface px-2 text-sm font-bold text-ink disabled:opacity-40">
            <Save className="h-4 w-4 text-accent" /> {L(lang, "احفظ الفيلم", "Save film")}
          </button>
        </div>
      </StationShell>
    </WowScreenShell>
  );
}
