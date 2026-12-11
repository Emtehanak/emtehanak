// أستوديو تأليف موسيقى — music composition studio.
// (Wow queue #2 of 14, 2026-12-11.) A real step sequencer: three
// layers (melody on a scale grid, bass line, drums) over 16 steps,
// played live with WebAudio oscillators/noise — instruments
// (piano-like, synth, oud-ish pluck), tempo, swing, scales including
// maqam Hijaz, a dice that composes inside the scale, and a device
// library of saved songs. Six learn cards, six challenges,
// 8-question final quiz (kind "musicstudio"), badge «ملحّن النجوم».
import { useEffect, useRef, useState } from "react";
import {
  AudioLines, Dices, Drum, Guitar, Piano, Play, Save, Square, Trash2,
} from "lucide-react";
import {
  ChipRow, L, SliderRow, StationShell, WowScreenShell,
  flagChallenge, fmtNum, learnChallenge, quizChallenge, useWowStore,
  type LearnCard, type QuizQ, type WowScreenProps,
} from "./WowKit";

const STEPS = 16;
type Layer = "melody" | "bass" | "drums";
type Instrument = "piano" | "synth" | "pluck";
type ScaleId = "major" | "minor" | "hijaz" | "penta";
const SCALES: Record<ScaleId, { ar: string; en: string; semis: number[] }> = {
  major: { ar: "سلم كبير (ماجور)", en: "Major scale", semis: [0, 2, 4, 5, 7, 9, 11, 12] },
  minor: { ar: "سلم صغير (مينور)", en: "Minor scale", semis: [0, 2, 3, 5, 7, 8, 10, 12] },
  hijaz: { ar: "مقام حجاز", en: "Maqam Hijaz", semis: [0, 1, 4, 5, 7, 8, 10, 12] },
  penta: { ar: "خماسي (بنتاتونيك)", en: "Pentatonic", semis: [0, 2, 4, 7, 9, 12, 14, 16] },
};
const NOTE_AR = ["دو", "ري", "مي", "فا", "صول", "لا", "سي", "دو العالية"];
const NOTE_EN = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Ti", "High Do"];
const BASS_ROWS = 4;
const DRUM_ROWS = [
  { ar: "طبلة كبيرة (كيك)", en: "Kick drum" },
  { ar: "تصفيق (سنير)", en: "Snare / clap" },
  { ar: "هاي هات", en: "Hi-hat" },
];
type Grid = boolean[][];
const emptyGrid = (rows: number): Grid =>
  Array.from({ length: rows }, () => Array.from({ length: STEPS }, () => false));
interface Song {
  name: string; tempo: number; scale: ScaleId; instrument: Instrument;
  melody: Grid; bass: Grid; drums: Grid;
}
const SONGS_KEY = "emtehanak-music-songs-v1";
function loadSongs(): Song[] {
  try {
    const raw = localStorage.getItem(SONGS_KEY);
    if (!raw) return [];
    const p = JSON.parse(raw) as Song[];
    return Array.isArray(p) ? p.filter((s) => s && typeof s.name === "string") : [];
  } catch { return []; }
}
const countNotes = (g: Grid) => g.flat().filter(Boolean).length;

const LEARN: LearnCard[] = [
  { ar: "السلم الموسيقي", en: "The musical scale",
    bAr: "السلم مجموعة نغمات ماشية مع بعضها بانسجام. لو لحّنت جوّه سلم واحد، النغمات هتليق على بعضها غالبًا. السلم الكبير مبهج، والصغير حزين أكتر، ومقام الحجاز له طعم شرقي واضح من أول نغمة.",
    bEn: "A scale is a family of notes that harmonise. Compose inside one scale and notes usually fit together. Major sounds bright, minor sadder, and maqam Hijaz has an unmistakable Eastern flavour from the first note." },
  { ar: "الإيقاع والسرعة (BPM)", en: "Rhythm and tempo (BPM)",
    bAr: "السرعة بتتقاس بالنبضات في الدقيقة: ٦٠ بطيء وهادي، و١٢٠ نشيط زي المشي السريع، و١٤٠+ حماسي. نفس اللحن بسرعات مختلفة بيحكي قصص مختلفة تمامًا.",
    bEn: "Tempo is measured in beats per minute: 60 is slow and calm, 120 is brisk like fast walking, 140+ is energetic. The same melody at different tempos tells completely different stories." },
  { ar: "اللحن والباص والطبول", en: "Melody, bass and drums",
    bAr: "الأغنية طبقات: اللحن هو اللي بتغنيه، والباص هو الأرضية العميقة اللي شايلة الهارموني، والطبول هي نبض القلب. لو شلت طبقة واحدة هتحس إن حاجة ناقصة فورًا.",
    bEn: "A song is layers: the melody is what you hum, the bass is the deep floor carrying the harmony, and the drums are the heartbeat. Remove one layer and something feels missing at once." },
  { ar: "التكرار والتنويع", en: "Repetition and variation",
    bAr: "المخ بيحب يتعرف على نمط بيتكرر، وبيملّ لو اتكرر بالحرف. سر الألحان اللي بتعلق: جملة بتتكرر مع تغيير صغير كل مرة — نغمة أعلى، أو وقفة، أو نهاية مختلفة.",
    bEn: "The brain loves recognising a repeating pattern and gets bored by exact copies. The secret of sticky melodies: a phrase that repeats with a small change each time — a higher note, a pause, a different ending." },
  { ar: "الآلات وألوان الصوت", en: "Instruments and timbre",
    bAr: "نفس النغمة على البيانو غيرها على العود غيرها على السينث: ده اسمه لون الصوت. البيانو واضح ودافئ، والنقر حاد وقصير، والسينث ممكن يبقى أي حاجة تتخيلها.",
    bEn: "The same note on piano, oud or synth sounds different: that is timbre. Piano is clear and warm, a pluck is sharp and short, and a synth can become anything you imagine." },
  { ar: "السوينج (التأرجح)", en: "Swing",
    bAr: "في السوينج النغمات مش متساوية: الأولى بتطول والتانية بتقصر، فالإيقاع بيتمايل بدل ما يمشي عسكري. ده سر إحساس الجاز والبلوز — جرّبه على لحنك واسمع الفرق.",
    bEn: "In swing, notes are unequal: the first stretches, the second shrinks, so the rhythm sways instead of marching. That is the secret feel of jazz and blues — try it on your melody and hear the difference." },
];
const QUIZ: QuizQ[] = [
  { qAr: "السرعة الموسيقية بتتقاس بإيه؟", qEn: "What is musical tempo measured in?",
    optsAr: ["كيلومتر/ساعة", "نبضات في الدقيقة BPM", "درجات حرارة", "أمتار"], optsEn: ["Kilometres per hour", "Beats per minute (BPM)", "Degrees", "Metres"],
    answer: 1, whyAr: "BPM يعني عدد النبضات في الدقيقة الواحدة.", whyEn: "BPM means beats per minute." },
  { qAr: "أنهي سلم صوته مبهج ومشرق غالبًا؟", qEn: "Which scale usually sounds bright and cheerful?",
    optsAr: ["الكبير (ماجور)", "الصغير (مينور)", "ولا واحد", "الاتنين زي بعض"], optsEn: ["Major", "Minor", "Neither", "Both sound identical"],
    answer: 0, whyAr: "السلم الكبير مبهج، والصغير أميل للحزن والهدوء.", whyEn: "Major is bright; minor leans sad and calm." },
  { qAr: "مقام الحجاز مشهور بإيه؟", qEn: "What is maqam Hijaz known for?",
    optsAr: ["طعمه الشرقي الواضح", "إنه أسرع سلم", "إنه من غير نغمات", "إنه للطبول بس"], optsEn: ["Its clear Eastern flavour", "Being the fastest scale", "Having no notes", "Being only for drums"],
    answer: 0, whyAr: "مسافاته المميزة بتدي إحساس شرقي فوري.", whyEn: "Its distinctive intervals give an instant Eastern feel." },
  { qAr: "دور الباص في الأغنية إيه؟", qEn: "What is the bass line's job in a song?",
    optsAr: ["الغنا الرئيسي", "الأرضية العميقة اللي شايلة الهارموني", "التصفيق", "الزينة بس"], optsEn: ["The main singing", "The deep floor carrying the harmony", "Clapping", "Pure decoration"],
    answer: 1, whyAr: "الباص بيربط اللحن بالإيقاع ويدي إحساس العمق.", whyEn: "The bass ties melody to rhythm and gives depth." },
  { qAr: "ليه اللحن اللي بيتكرر مع تغيير صغير بيعلق في الودن؟", qEn: "Why does a repeating melody with small changes stick in your ear?",
    optsAr: ["لأنه مزعج", "المخ بيحب النمط وبيستنى المفاجأة الصغيرة", "لأنه أطول", "صدفة"], optsEn: ["Because it is annoying", "The brain loves the pattern and waits for the small surprise", "Because it is longer", "Pure chance"],
    answer: 1, whyAr: "التعرف على النمط + مفاجأة صغيرة = لحن ما بيتنسيش.", whyEn: "Pattern recognition plus a small surprise equals an unforgettable tune." },
  { qAr: "«لون الصوت» معناه إيه؟", qEn: "What does timbre mean?",
    optsAr: ["لون الآلة", "اختلاف صوت نفس النغمة من آلة لآلة", "سرعة العزف", "عدد النغمات"], optsEn: ["The instrument's colour", "How the same note sounds different on different instruments", "Playing speed", "Number of notes"],
    answer: 1, whyAr: "عشان كده بتعرف البيانو من العود من أول نغمة.", whyEn: "That is why you recognise piano from oud on the first note." },
  { qAr: "السوينج بيعمل إيه في الإيقاع؟", qEn: "What does swing do to the rhythm?",
    optsAr: ["بيخليه عسكري متساوي", "بيطوّل نغمة ويقصّر اللي بعدها فيتمايل", "بيوقفه", "بيسرّعه الضعف"], optsEn: ["Makes it military-even", "Stretches one note and shrinks the next so it sways", "Stops it", "Doubles its speed"],
    answer: 1, whyAr: "التمايل ده سر إحساس الجاز والبلوز.", whyEn: "That sway is the secret feel of jazz and blues." },
  { qAr: "سرعة ١٤٠ BPM تعتبر إيه؟", qEn: "A tempo of 140 BPM is…",
    optsAr: ["بطيئة جدًا", "نوم", "حماسية وسريعة", "مستحيلة"], optsEn: ["Very slow", "Sleepy", "Energetic and fast", "Impossible"],
    answer: 2, whyAr: "١٤٠ نبضة في الدقيقة إيقاع راقص حماسي.", whyEn: "140 beats a minute is an energetic dance tempo." },
];

export function MusicStudioScreen(props: WowScreenProps) {
  const { lang } = props;
  const { store, update, mark } = useWowStore("emtehanak-music-v1");
  const [layer, setLayer] = useState<Layer>("melody");
  const [scale, setScale] = useState<ScaleId>("hijaz");
  const [instrument, setInstrument] = useState<Instrument>("pluck");
  const [tempo, setTempo] = useState(112);
  const [swing, setSwing] = useState(0);
  const [melody, setMelody] = useState<Grid>(() => {
    const g = emptyGrid(8);
    const seed: [number, number][] = [[7,0],[5,2],[6,4],[7,6],[4,8],[5,10],[3,12],[4,14]];
    for (const [r, c] of seed) { const row = g[r]; if (row) row[c] = true; }
    return g;
  });
  const [bass, setBass] = useState<Grid>(() => {
    const g = emptyGrid(BASS_ROWS);
    for (const c of [0, 4, 8, 12]) { const row = g[3]; if (row) row[c] = true; }
    return g;
  });
  const [drums, setDrums] = useState<Grid>(() => {
    const g = emptyGrid(3);
    for (const c of [0, 8]) { const row = g[0]; if (row) row[c] = true; }
    for (const c of [4, 12]) { const row = g[1]; if (row) row[c] = true; }
    for (let c = 0; c < STEPS; c += 2) { const row = g[2]; if (row) row[c] = true; }
    return g;
  });
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState(-1);
  const [songs, setSongs] = useState<Song[]>(() => loadSongs());
  const [songName, setSongName] = useState("");
  const audioRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const stateRef = useRef({ melody, bass, drums, scale, instrument, tempo, swing });
  stateRef.current = { melody, bass, drums, scale, instrument, tempo, swing };

  const ensureAudio = () => {
    if (!audioRef.current) {
      const AC = window.AudioContext
        ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      audioRef.current = new AC();
    }
    if (audioRef.current.state === "suspended") void audioRef.current.resume();
    return audioRef.current;
  };

  const playNote = (ctx: AudioContext, freq: number, when: number, kind: Instrument, gainVal: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    osc.type = kind === "synth" ? "sawtooth" : kind === "pluck" ? "triangle" : "sine";
    const dur = kind === "pluck" ? 0.5 : kind === "piano" ? 0.9 : 0.35;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(gainVal, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    let node: AudioNode = osc;
    if (kind === "synth") {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass"; filter.frequency.value = 1800;
      osc.connect(filter); node = filter;
    }
    node.connect(gain); gain.connect(ctx.destination);
    osc.start(when); osc.stop(when + dur + 0.05);
    if (kind === "piano") {
      const harm = ctx.createOscillator();
      const hg = ctx.createGain();
      harm.frequency.value = freq * 2; harm.type = "sine";
      hg.gain.setValueAtTime(gainVal * 0.35, when);
      hg.gain.exponentialRampToValueAtTime(0.0001, when + dur * 0.6);
      harm.connect(hg); hg.connect(ctx.destination);
      harm.start(when); harm.stop(when + dur);
    }
  };
  const playDrum = (ctx: AudioContext, row: number, when: number) => {
    if (row === 0) {
      const osc = ctx.createOscillator(); const gain = ctx.createGain();
      osc.frequency.setValueAtTime(150, when);
      osc.frequency.exponentialRampToValueAtTime(45, when + 0.18);
      gain.gain.setValueAtTime(0.5, when);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.22);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(when); osc.stop(when + 0.25);
      return;
    }
    const len = Math.floor(ctx.sampleRate * (row === 1 ? 0.16 : 0.05));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass"; filter.frequency.value = row === 1 ? 1200 : 7000;
    const gain = ctx.createGain(); gain.gain.value = row === 1 ? 0.32 : 0.16;
    src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
    src.start(when);
  };

  const stop = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    setPlaying(false); setStep(-1);
  };
  useEffect(() => () => { if (timerRef.current) window.clearTimeout(timerRef.current); }, []);

  const play = () => {
    const ctx = ensureAudio();
    if (!ctx) return;
    stop();
    setPlaying(true);
    mark("played");
    let current = 0;
    const tick = () => {
      const s = stateRef.current;
      const stepDur = 60 / s.tempo / 2; // eighth notes
      const when = ctx.currentTime + 0.03;
      const semis = SCALES[s.scale].semis;
      s.melody.forEach((row, r) => {
        if (row[current]) {
          const semi = semis[7 - r] ?? 0;
          playNote(ctx, 261.63 * Math.pow(2, semi / 12), when, s.instrument, 0.24);
        }
      });
      s.bass.forEach((row, r) => {
        if (row[current]) {
          const semi = [12, 7, 4, 0][r] ?? 0;
          playNote(ctx, 130.81 * Math.pow(2, semi / 12), when, "piano", 0.3);
        }
      });
      s.drums.forEach((row, r) => { if (row[current]) playDrum(ctx, r, when); });
      setStep(current);
      const swingDelay = current % 2 === 1 ? (s.swing / 100) * stepDur * 0.6 : 0;
      current = (current + 1) % STEPS;
      timerRef.current = window.setTimeout(tick, (stepDur + swingDelay) * 1000);
    };
    tick();
  };

  const grids: Record<Layer, Grid> = { melody, bass, drums };
  const setters: Record<Layer, (g: Grid) => void> = {
    melody: setMelody, bass: setBass, drums: setDrums,
  };
  const toggle = (r: number, c: number) => {
    const g = grids[layer].map((row) => [...row]);
    const row = g[r]; if (!row) return;
    row[c] = !row[c];
    setters[layer](g);
    const total = countNotes(layer === "melody" ? g : melody)
      + countNotes(layer === "bass" ? g : bass)
      + countNotes(layer === "drums" ? g : drums);
    if (total >= 24) mark("composed");
    if (row[c] && layer === "melody") {
      const ctx = ensureAudio();
      if (ctx) {
        const semi = SCALES[scale].semis[7 - r] ?? 0;
        playNote(ctx, 261.63 * Math.pow(2, semi / 12), ctx.currentTime, instrument, 0.22);
      }
    }
  };

  const dice = () => {
    const g = emptyGrid(8);
    let pos = 3 + Math.floor(Math.random() * 3);
    for (let c = 0; c < STEPS; c++) {
      if (Math.random() < 0.72) {
        pos = Math.max(0, Math.min(7, pos + Math.floor(Math.random() * 5) - 2));
        const row = g[pos]; if (row) row[c] = true;
      }
    }
    setMelody(g);
    mark("dice");
  };

  const saveSong = () => {
    const name = songName.trim()
      || L(lang, `أغنيتي ${fmtNum(lang, songs.length + 1)}`, `My song ${songs.length + 1}`);
    const next = [...songs, { name, tempo, scale, instrument, melody, bass, drums }];
    setSongs(next); setSongName("");
    try { localStorage.setItem(SONGS_KEY, JSON.stringify(next)); } catch { /* private mode */ }
    mark("saved");
    if (next.length >= 2) mark("library");
  };
  const loadSong = (s: Song) => {
    setTempo(s.tempo); setScale(s.scale); setInstrument(s.instrument);
    setMelody(s.melody); setBass(s.bass); setDrums(s.drums);
  };
  const deleteSong = (i: number) => {
    const next = songs.filter((_, j) => j !== i);
    setSongs(next);
    try { localStorage.setItem(SONGS_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  };

  const rowLabels = layer === "melody"
    ? NOTE_AR.map((ar, i) => ({ ar: NOTE_AR[7 - i] ?? ar, en: NOTE_EN[7 - i] ?? "" }))
    : layer === "bass"
      ? [0, 1, 2, 3].map((i) => ({
          ar: ["صول", "مي", "دو", "دو العميقة"][i] ?? "",
          en: ["Sol", "Mi", "Do", "Deep Do"][i] ?? "" }))
      : DRUM_ROWS;
  const grid = grids[layer];

  const challenges = [
    flagChallenge("composed", "ركّب ٢٤ نغمة أو أكثر في طبقاتك التلاتة", "Place 24 or more notes across your three layers"),
    flagChallenge("played", "شغّل لحنك واسمعه بيتعاد", "Play your melody and hear it loop"),
    flagChallenge("dice", "جرّب نرد التلحين وعدّل على نتيجته", "Try the composing dice and edit its result"),
    flagChallenge("library", "احفظ أغنيتين في مكتبتك على الجهاز", "Save two songs to your device library"),
    learnChallenge, quizChallenge,
  ];

  return (
    <WowScreenShell {...props}
      titleAr="أستوديو تأليف موسيقى" titleEn="Music Composition Studio"
      icon={<AudioLines className="h-5 w-5" />}
      introAr="استوديو تلحين حقيقي في جيبك: شبكة نغمات من ١٦ خطوة و٣ طبقات (لحن وباص وطبول) بتتسمع فورًا، وسلالم موسيقية منها مقام الحجاز، وآلات وسرعة وسوينج، ونرد بيقترح لحن جوّه السلم، ومكتبة أغانيك محفوظة على جهازك. خلّص التحديات الستة واكسب شارة «ملحّن النجوم»."
      introEn="A real composing studio in your pocket: a 16-step note grid with three layers (melody, bass, drums) you hear instantly, scales including maqam Hijaz, instruments, tempo and swing, a dice that suggests a melody inside the scale, and your song library saved on your device. Finish all six challenges and earn the “Star Composer” badge."
      badgeAr="ملحّن النجوم" badgeEn="Star Composer"
      store={store} update={update} challenges={challenges}
      learnCards={LEARN} quiz={QUIZ} kind="musicstudio"
      quizIntroAr="٨ أسئلة عن السلالم والإيقاع والطبقات ولون الصوت — وكل إجابة صح بنقطتين حقيقيتين على حسابك."
      quizIntroEn="8 questions on scales, rhythm, layers and timbre — every correct answer earns 2 real account points."
      footnoteAr="الأصوات بتتولّد لحظيًا في متصفحك (WebAudio) وأغانيك بتتحفظ على جهازك بس. البس سماعات عشان تسمع الباص والطبول بوضوح."
      footnoteEn="Sounds are generated live in your browser (WebAudio) and your songs are saved only on your device. Headphones help you hear the bass and drums clearly.">
      <StationShell icon={<Piano className="h-5 w-5" />}
        title={L(lang, "شبكة التلحين", "The Composing Grid")}>
        <div className="mt-3">
          <ChipRow lang={lang} value={layer} set={setLayer}
            ariaLabel={L(lang, "الطبقة", "Layer")}
            options={[
              { id: "melody", ar: "اللحن", en: "Melody" },
              { id: "bass", ar: "الباص", en: "Bass" },
              { id: "drums", ar: "الطبول", en: "Drums" },
            ]} />
        </div>
        <div className="mt-3" dir="ltr">
          {grid.map((row, r) => (
            <div key={r} className="mb-1 flex items-center gap-1">
              <span className="w-14 shrink-0 truncate text-end text-[10px] font-bold text-dim" dir="auto">
                {L(lang, rowLabels[r]?.ar ?? "", rowLabels[r]?.en ?? "")}
              </span>
              <div className="grid flex-1 grid-cols-[repeat(16,minmax(0,1fr))] gap-1">
                {row.map((on, c) => (
                  <button key={c} type="button" aria-pressed={on}
                    aria-label={`${L(lang, rowLabels[r]?.ar ?? "", rowLabels[r]?.en ?? "")} ${c + 1}`}
                    onClick={() => toggle(r, c)}
                    className="aspect-square min-h-0 rounded-md border transition"
                    style={{
                      borderColor: step === c ? "var(--gold)" : "var(--border)",
                      background: on
                        ? layer === "drums" ? "#c93a3a" : layer === "bass" ? "#7c4dbd" : "var(--accent)"
                        : c % 4 === 0 ? "var(--surface-2)" : "var(--bg)",
                      opacity: step === c || step === -1 ? 1 : 0.75,
                    }} />
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs font-bold text-dim">
          {L(lang,
            `نغماتك: لحن ${fmtNum(lang, countNotes(melody))} · باص ${fmtNum(lang, countNotes(bass))} · طبول ${fmtNum(lang, countNotes(drums))}`,
            `Your notes: melody ${countNotes(melody)} · bass ${countNotes(bass)} · drums ${countNotes(drums)}`)}
        </p>
        <div className="mt-3 flex gap-2">
          {playing ? (
            <button type="button" onClick={stop}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-4 font-display font-bold text-white"
              style={{ background: "var(--bad)" }}>
              <Square className="h-5 w-5" /> {L(lang, "وقف", "Stop")}
            </button>
          ) : (
            <button type="button" onClick={play}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white">
              <Play className="h-5 w-5" /> {L(lang, "شغّل لحنك", "Play your tune")}
            </button>
          )}
          <button type="button" onClick={dice}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-display text-sm font-bold text-ink">
            <Dices className="h-5 w-5 text-accent" /> {L(lang, "نرد التلحين", "Melody dice")}
          </button>
        </div>
      </StationShell>

      <StationShell icon={<Guitar className="h-5 w-5" />}
        title={L(lang, "الصوت والإيقاع", "Sound & Rhythm")}>
        <p className="mt-2.5 text-xs font-bold text-dim">{L(lang, "السلم / المقام", "Scale / maqam")}</p>
        <div className="mt-1.5">
          <ChipRow lang={lang} value={scale} set={setScale}
            ariaLabel={L(lang, "السلم الموسيقي", "Scale")}
            options={(Object.keys(SCALES) as ScaleId[]).map((id) => ({
              id, ar: SCALES[id].ar, en: SCALES[id].en }))} />
        </div>
        <p className="mt-3.5 text-xs font-bold text-dim">{L(lang, "آلة اللحن", "Melody instrument")}</p>
        <div className="mt-1.5">
          <ChipRow lang={lang} value={instrument} set={setInstrument}
            ariaLabel={L(lang, "الآلة", "Instrument")}
            options={[
              { id: "piano", ar: "بيانو", en: "Piano" },
              { id: "synth", ar: "سينث", en: "Synth" },
              { id: "pluck", ar: "نقر عود", en: "Oud pluck" },
            ]} />
        </div>
        <div className="mt-4 grid gap-4">
          <SliderRow label={L(lang, "السرعة", "Tempo")}
            value={`${fmtNum(lang, tempo)} BPM`} min={60} max={160} step={2}
            val={tempo} set={setTempo} ariaLabel={L(lang, "السرعة", "Tempo")} />
          <SliderRow label={L(lang, "السوينج (التمايل)", "Swing")}
            value={`${fmtNum(lang, swing)}٪`.replace("٪", lang === "ar" ? "٪" : "%")}
            min={0} max={60} step={5} val={swing} set={setSwing}
            ariaLabel={L(lang, "السوينج", "Swing")} />
        </div>
      </StationShell>

      <StationShell icon={<Drum className="h-5 w-5" />}
        title={L(lang, "مكتبة أغانيك", "Your Song Library")}>
        <div className="mt-3 flex gap-2">
          <input value={songName} onChange={(e) => setSongName(e.target.value)}
            placeholder={L(lang, "اسم الأغنية…", "Song name…")}
            aria-label={L(lang, "اسم الأغنية", "Song name")} maxLength={40}
            className="min-h-12 min-w-0 flex-1 rounded-2xl border border-line bg-bg px-3.5 text-sm font-bold text-ink" />
          <button type="button" onClick={saveSong}
            className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-2xl bg-accent px-4 font-display text-sm font-bold text-white">
            <Save className="h-4 w-4" /> {L(lang, "احفظ", "Save")}
          </button>
        </div>
        {songs.length === 0 ? (
          <p className="mt-3 text-sm text-dim">
            {L(lang, "لسه مفيش أغاني محفوظة — لحّن حاجة تعجبك واحفظها هنا.",
              "No saved songs yet — compose something you love and save it here.")}
          </p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {songs.map((s, i) => (
              <li key={`${s.name}-${i}`}
                className="flex items-center gap-2 rounded-2xl border border-line bg-bg px-3.5 py-2.5">
                <AudioLines className="h-4 w-4 shrink-0 text-accent" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-sm font-bold text-ink">{s.name}</span>
                  <span className="block text-xs text-dim">
                    {L(lang, SCALES[s.scale].ar, SCALES[s.scale].en)} · {fmtNum(lang, s.tempo)} BPM
                  </span>
                </span>
                <button type="button" onClick={() => loadSong(s)}
                  className="min-h-10 shrink-0 rounded-full border border-line bg-surface px-3.5 text-xs font-bold text-ink">
                  {L(lang, "افتح", "Open")}
                </button>
                <button type="button" onClick={() => deleteSong(i)}
                  aria-label={L(lang, `امسح ${s.name}`, `Delete ${s.name}`)}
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
