// ورشة الهيروغليفية — the hieroglyphs workshop.
// (Batch queue #6 of 14, 2026-12-07; built and tested individually,
// held for the batch publish with the rest of the queue.)
//
// Real uniliteral (one-sound) signs with Gardiner codes from the
// pure model in hieroglyphModel.ts: an alphabet explorer, a
// decode-the-word game over real Middle Egyptian words (rn, pr, rꜥ,
// mwt, ḥtp…), writing your own name by sound inside a cartouche,
// a silent-determinative matching game, famous whole-word signs
// (ankh, Eye of Horus, scarab, djed, was, Maat's feather), six
// learn cards, six challenges and an 8-question final quiz paying
// real account points through recordChallengeResult (kind
// "hieroglyphs", 2 points per correct answer). Progress persists on
// the device; finishing all six challenges earns the
// «كاتب الفراعنة» badge. Glyphs render in Noto Sans Egyptian
// Hieroglyphs (theme.css .hiero) so phones don't show tofu boxes.

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
Award, BookOpen, Check, ChevronLeft, ChevronRight, Flag,
GraduationCap, Landmark, Lightbulb, Moon, PenLine, RotateCcw,
ScrollText, Shapes, Sun, Trophy, X,
} from "lucide-react";
import { api } from "./api";
import { localToday } from "./Games";
import { t, type Lang } from "./i18n";
import {
DET_ROUNDS, DETERMINATIVES, FAMOUS, SIGNS, WORDS, nameToSigns,
signById, type WordDef,
} from "./hieroglyphModel";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const arDigits = (s: string) =>
  s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
const fmtNum = (lang: Lang, n: number) => {
  const s = String(n);
  return lang === "ar" ? arDigits(s) : s;
};
const fmtStr = (lang: Lang, s: string) => (lang === "ar" ? arDigits(s) : s);

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i] as T;
    a[i] = a[j] as T;
    a[j] = tmp;
  }
  return a;
}

// ------------------------------------------------------------------
// Persistent progress + challenges.
// ------------------------------------------------------------------
interface HieroStore {
  explored: string[];
  decodeRight: number;
  cartoucheSigns: number;
  detRight: number;
  cardsRead: number[];
  quizBest: number;
}

const STORE_KEY = "emtehanak-hieroglyphs-v1";
const EMPTY_STORE: HieroStore = {
  explored: [],
  decodeRight: 0,
  cartoucheSigns: 0,
  detRight: 0,
  cardsRead: [],
  quizBest: 0,
};

function loadStore(): HieroStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE };
    const p = JSON.parse(raw) as Partial<HieroStore>;
    const num = (v: unknown) =>
      typeof v === "number" && Number.isFinite(v) ? v : 0;
    return {
      explored: Array.isArray(p.explored)
        ? p.explored.filter((x): x is string => typeof x === "string")
        : [],
      decodeRight: num(p.decodeRight),
      cartoucheSigns: num(p.cartoucheSigns),
      detRight: num(p.detRight),
      cardsRead: Array.isArray(p.cardsRead)
        ? p.cardsRead.filter((x): x is number => typeof x === "number")
        : [],
      quizBest: num(p.quizBest),
    };
  } catch {
    return { ...EMPTY_STORE };
  }
}

function saveStore(s: HieroStore) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    /* private mode */
  }
}

interface ChallengeDef {
  id: string;
  ar: string;
  en: string;
  done: (s: HieroStore) => boolean;
  progress: (s: HieroStore) => string;
}

const CHALLENGES: ChallengeDef[] = [
  {
    id: "explore",
    ar: "استكشف ١٢ علامة من علامات الأصوات",
    en: "Explore 12 of the one-sound signs",
    done: (s) => s.explored.length >= 12,
    progress: (s) => `${Math.min(s.explored.length, 12)}/12`,
  },
  {
    id: "decode",
    ar: "فكّ ٥ كلمات هيروغليفية صح",
    en: "Decode 5 hieroglyphic words correctly",
    done: (s) => s.decodeRight >= 5,
    progress: (s) => `${Math.min(s.decodeRight, 5)}/5`,
  },
  {
    id: "cartouche",
    ar: "اكتب اسمًا من ٣ علامات أو أكثر داخل خرطوش",
    en: "Write a name of 3+ signs inside a cartouche",
    done: (s) => s.cartoucheSigns >= 3,
    progress: (s) => `${Math.min(s.cartoucheSigns, 3)}/3`,
  },
  {
    id: "det",
    ar: "اختر المخصِّص الصامت الصح ٤ مرات",
    en: "Pick the right silent determinative 4 times",
    done: (s) => s.detRight >= 4,
    progress: (s) => `${Math.min(s.detRight, 4)}/4`,
  },
  {
    id: "learn",
    ar: "اقرأ بطاقات التعلّم الست كلها",
    en: "Read all six learn cards",
    done: (s) => s.cardsRead.length >= 6,
    progress: (s) => `${Math.min(s.cardsRead.length, 6)}/6`,
  },
  {
    id: "quiz",
    ar: "هات ٦ من ٨ أو أكثر في الاختبار الختامي",
    en: "Score 6 of 8 or more in the final quiz",
    done: (s) => s.quizBest >= 6,
    progress: (s) => `${Math.min(s.quizBest, 8)}/8`,
  },
];

// ------------------------------------------------------------------
// Shared small pieces.
// ------------------------------------------------------------------
function StationShell({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
        <span className="text-accent">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

// ------------------------------------------------------------------
// Station 1 — the one-sound alphabet explorer.
// ------------------------------------------------------------------
function AlphabetStation({
  lang,
  explored,
  onExplore,
}: {
  lang: Lang;
  explored: string[];
  onExplore: (id: string) => void;
}) {
  const [sel, setSel] = useState<string>("m");
  const sign = signById(sel);
  return (
    <StationShell
      icon={<Shapes className="h-5 w-5" />}
      title={L(lang, "علامات الأصوات — الأبجدية الهيروغليفية", "One-Sound Signs — the Hieroglyphic Alphabet")}
    >
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "المصريون القدماء كان عندهم علامات كل واحدة منها صوت واحد، زي حروف الأبجدية بالظبط. اضغط أي علامة لتعرف صورتها وصوتها وكودها في قائمة جاردنر.",
          "The ancient Egyptians had signs that each stood for a single sound, just like alphabet letters. Tap any sign for its picture, its sound and its Gardiner-list code.",
        )}
      </p>
      <div className="mt-3 grid grid-cols-6 gap-1.5" dir="ltr">
        {SIGNS.map((s) => {
          const isSel = s.id === sel;
          const seen = explored.includes(s.id);
          return (
            <button
              key={s.id}
              type="button"
              aria-label={`${s.pictureEn} — ${s.translit}`}
              aria-pressed={isSel}
              onClick={() => {
                setSel(s.id);
                onExplore(s.id);
              }}
              className="relative flex min-h-14 flex-col items-center justify-center rounded-xl border-2 px-0.5 py-1"
              style={{
                borderColor: isSel ? "var(--accent)" : "var(--border)",
                background: isSel ? "var(--accent-soft)" : "var(--bg)",
              }}
            >
              <span className="hiero text-2xl text-ink">{s.glyph}</span>
              <span className="text-[11px] font-bold text-dim">{s.translit}</span>
              {seen && (
                <Check
                  className="absolute end-0.5 top-0.5 h-3 w-3"
                  style={{ color: "var(--good)" }}
                />
              )}
            </button>
          );
        })}
      </div>
      <div className="pop-in mt-3 flex items-center gap-3 rounded-2xl border border-line bg-bg p-3" key={sign.id}>
        <span className="hiero shrink-0 text-6xl text-ink" aria-hidden="true">{sign.glyph}</span>
        <div className="min-w-0">
          <p className="font-display text-base font-black text-ink">
            {L(lang, sign.pictureAr, sign.pictureEn)}
            <span className="ms-2 text-sm font-bold text-accent" dir="ltr">
              {sign.translit} · {sign.gardiner}
            </span>
          </p>
          <p className="mt-0.5 text-sm leading-relaxed text-dim">
            {L(lang, `الصوت: ${sign.soundAr}`, `Sound: ${sign.soundEn}`)}
          </p>
          <p className="mt-0.5 text-xs font-bold text-dim">
            {L(
              lang,
              `استكشفت ${fmtNum(lang, explored.length)} من ${fmtNum(lang, SIGNS.length)} علامة`,
              `Explored ${explored.length} of ${SIGNS.length} signs`,
            )}
          </p>
        </div>
      </div>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 2 — decode real words sign by sign.
// ------------------------------------------------------------------
function wordGlyphs(word: WordDef): Array<{ glyph: string; label: string; silent: boolean }> {
  return word.parts.map((p) => {
    if (p.startsWith("det:")) {
      const det = DETERMINATIVES[p.slice(4)];
      return { glyph: det?.glyph ?? "𓏤", label: "—", silent: true };
    }
    const s = signById(p);
    return { glyph: s.glyph, label: s.translit, silent: false };
  });
}

function DecodeStation({
  lang,
  onRight,
}: {
  lang: Lang;
  onRight: () => void;
}) {
  const [order, setOrder] = useState<WordDef[]>(() => shuffle(WORDS));
  const [idx, setIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [right, setRight] = useState(0);
  const word = order[idx % order.length] as WordDef;
  const options = useMemo(() => {
    const wrongs = shuffle(WORDS.filter((w) => w.id !== word.id)).slice(0, 3);
    return shuffle([word, ...wrongs]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word.id, idx]);

  const pick = (id: string) => {
    if (picked !== null) return;
    setPicked(id);
    if (id === word.id) {
      setRight((r) => r + 1);
      onRight();
    }
  };
  const next = () => {
    setPicked(null);
    setRevealed(false);
    if (idx + 1 >= order.length) {
      setOrder(shuffle(WORDS));
      setIdx(0);
    } else {
      setIdx(idx + 1);
    }
  };

  return (
    <StationShell
      icon={<ScrollText className="h-5 w-5" />}
      title={L(lang, "فكّ الكلمة — اقرأ زي الكاتب المصري", "Decode the Word — Read Like an Egyptian Scribe")}
    >
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "كلمة حقيقية مكتوبة بعلامات الأصوات. اكشف أصواتها ثم خمّن معناها. العلامة الأخيرة أحيانًا مخصِّص صامت لا يُنطق.",
          "A real word spelled with one-sound signs. Reveal its sounds, then guess its meaning. The last sign is sometimes a silent determinative.",
        )}
      </p>
      <div className="mt-3 flex items-end justify-center gap-2 rounded-2xl border border-line bg-bg px-3 py-4" dir="ltr">
        {wordGlyphs(word).map((g, i) => (
          <span key={i} className="flex flex-col items-center gap-1">
            <span
              className="hiero text-5xl"
              style={{ color: g.silent ? "var(--gold)" : "var(--text)" }}
            >
              {g.glyph}
            </span>
            <span className="min-h-4 text-xs font-black text-accent">
              {revealed || picked !== null ? g.label : "؟"}
            </span>
          </span>
        ))}
      </div>
      {!revealed && picked === null && (
        <button
          type="button"
          onClick={() => setRevealed(true)}
          className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border-2 border-accent px-4 font-display text-sm font-bold text-accent"
        >
          <Lightbulb className="h-4 w-4" />
          {L(lang, "اكشف الأصوات", "Reveal the sounds")}
        </button>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        {options.map((opt) => {
          const isAnswer = opt.id === word.id;
          const isPicked = picked === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => pick(opt.id)}
              disabled={picked !== null}
              className="min-h-12 rounded-2xl border-2 px-3 font-display text-base font-bold text-ink"
              style={{
                borderColor:
                  picked !== null && isAnswer
                    ? "var(--good)"
                    : isPicked
                      ? "var(--bad)"
                      : "var(--border)",
                background:
                  picked !== null && isAnswer
                    ? "var(--good-soft)"
                    : isPicked
                      ? "var(--bad-soft)"
                      : "var(--bg)",
              }}
            >
              {L(lang, opt.meaningAr, opt.meaningEn)}
              {picked !== null && isAnswer && (
                <Check className="ms-1.5 inline h-4 w-4" style={{ color: "var(--good)" }} />
              )}
              {isPicked && !isAnswer && (
                <X className="ms-1.5 inline h-4 w-4" style={{ color: "var(--bad)" }} />
              )}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <div className="pop-in mt-3 rounded-2xl p-3" style={{ background: "var(--accent-soft)" }} role="status">
          <p className="text-sm leading-relaxed text-ink">
            <span className="font-display font-black" dir="ltr">{word.translit}</span>
            {" — "}
            {L(lang, word.noteAr, word.noteEn)}
          </p>
          <button
            type="button"
            onClick={next}
            className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-sm font-bold text-white"
          >
            {L(lang, "الكلمة التالية", "Next word")}
          </button>
        </div>
      )}
      <p className="mt-2 text-xs font-bold text-dim">
        {L(lang, `فككت صح في هذه الجولة: ${fmtNum(lang, right)}`, `Decoded correctly this session: ${right}`)}
      </p>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 3 — write your name in a cartouche.
// ------------------------------------------------------------------
function CartoucheStation({
  lang,
  onSigns,
}: {
  lang: Lang;
  onSigns: (count: number) => void;
}) {
  const [name, setName] = useState(lang === "ar" ? "محمود" : "Mahmoud");
  const result = useMemo(() => nameToSigns(name), [name]);
  const examples = lang === "ar" ? ["محمود", "نور", "سارة", "عمر", "ليلى"] : ["Mahmoud", "Nour", "Sara", "Omar", "Layla"];


  return (
    <StationShell
      icon={<PenLine className="h-5 w-5" />}
      title={L(lang, "اكتب اسمك داخل خرطوش", "Write Your Name in a Cartouche")}
    >
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "الخرطوش هو الإطار البيضاوي الذي كان يحمي اسم الملك. اكتب اسمك بالعربي أو بالإنجليزي وسيُكتب بأصواته علامةً علامة — المصريون لم يكتبوا الحركات القصيرة، فهذه كتابة بالأصوات.",
          "The cartouche is the oval ring that protected a king's name. Type your name in Arabic or English and it is spelled sound by sound — Egyptians did not write short vowels, so this is a sound spelling.",
        )}
      </p>
      <label className="mt-3 block">
        <span className="text-sm font-bold text-ink">{L(lang, "اسمك", "Your name")}</span>
        <input
          value={name}
          onChange={(e) => {
            const v = e.target.value.slice(0, 24);
            setName(v);
            onSigns(nameToSigns(v).signs.length);
          }}
          maxLength={24}
          dir="auto"
          aria-label={L(lang, "اسمك", "Your name")}
          className="mt-1 min-h-12 w-full rounded-2xl border-2 border-line bg-bg px-4 font-display text-lg font-bold text-ink outline-none focus:border-accent"
        />
      </label>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {examples.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => {
              setName(ex);
              onSigns(nameToSigns(ex).signs.length);
            }}
            className="min-h-9 rounded-full border border-line bg-bg px-3 text-sm font-bold text-dim"
          >
            {ex}
          </button>
        ))}
      </div>

      <div className="mt-4 flex justify-center" dir="ltr">
        <div
          className="relative flex min-h-24 items-center justify-center gap-1 rounded-[999px] border-4 px-8 py-3"
          style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}
          role="img"
          aria-label={L(lang, `خرطوش باسم ${name}`, `Cartouche with the name ${name}`)}
        >
          {result.signs.length > 0 ? (
            result.signs.map((s, i) => (
              <span key={i} className="hiero text-5xl text-ink">{s.glyph}</span>
            ))
          ) : (
            <span className="text-sm font-bold text-dim">
              {L(lang, "اكتب اسمًا لتراه هنا", "Type a name to see it here")}
            </span>
          )}
          <span
            className="absolute -bottom-2 h-2.5 w-16 rounded-full"
            style={{ background: "var(--gold)" }}
            aria-hidden="true"
          />
        </div>
      </div>

      {result.signs.length > 0 && (
        <div className="mt-4 flex flex-wrap justify-center gap-1.5" dir="ltr">
          {result.signs.map((s, i) => (
            <span
              key={i}
              className="flex items-center gap-1 rounded-full border border-line bg-bg px-2.5 py-1 text-xs font-bold text-dim"
            >
              <span className="hiero text-base text-ink">{s.glyph}</span>
              {s.translit}
            </span>
          ))}
        </div>
      )}
      {result.usedLAsR && (
        <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-dim" role="note">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          {L(
            lang,
            "المصرية القديمة لم يكن فيها صوت «ل» أصلًا، فكان الكتبة يكتبون الأسماء الأجنبية التي فيها ل بعلامة «ر» (الفم) — لذلك ظهرت ر في اسمك.",
            "Ancient Egyptian had no “l” sound, so scribes wrote foreign names containing l with the r sign (the mouth) — that is why an r appears in your name.",
          )}
        </p>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 4 — silent determinatives game.
// ------------------------------------------------------------------
function DeterminativeStation({
  lang,
  onRight,
}: {
  lang: Lang;
  onRight: () => void;
}) {
  const [order, setOrder] = useState(() => shuffle(DET_ROUNDS));
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const round = order[idx % order.length] as (typeof DET_ROUNDS)[number];
  const options = useMemo(() => {
    const keys = Object.keys(DETERMINATIVES).filter((k) => k !== round.answer);
    return shuffle([round.answer, ...shuffle(keys).slice(0, 3)]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round.answer, idx]);

  const pick = (key: string) => {
    if (picked !== null) return;
    setPicked(key);
    if (key === round.answer) onRight();
  };
  const next = () => {
    setPicked(null);
    if (idx + 1 >= order.length) {
      setOrder(shuffle(DET_ROUNDS));
      setIdx(0);
    } else {
      setIdx(idx + 1);
    }
  };

  return (
    <StationShell
      icon={<Shapes className="h-5 w-5" />}
      title={L(lang, "المخصِّص الصامت — العلامة التي لا تُنطق", "The Silent Determinative — the Sign You Don't Pronounce")}
    >
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "في آخر كثير من الكلمات علامة صامتة لا تُقرأ، وظيفتها تصنيف معنى الكلمة. اختر المخصِّص المناسب:",
          "Many words end with a silent sign that is never read aloud — it classifies the word's meaning. Pick the right determinative:",
        )}
      </p>
      <p className="mt-3 rounded-2xl border border-line bg-bg px-4 py-3 text-center font-display text-base font-black text-ink">
        {L(lang, round.wordAr, round.wordEn)}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {options.map((key) => {
          const det = DETERMINATIVES[key] as (typeof DETERMINATIVES)[string];
          const isAnswer = key === round.answer;
          const isPicked = picked === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => pick(key)}
              disabled={picked !== null}
              aria-label={L(lang, det.classAr, det.classEn)}
              className="flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-3 py-2"
              style={{
                borderColor:
                  picked !== null && isAnswer
                    ? "var(--good)"
                    : isPicked
                      ? "var(--bad)"
                      : "var(--border)",
                background:
                  picked !== null && isAnswer
                    ? "var(--good-soft)"
                    : isPicked
                      ? "var(--bad-soft)"
                      : "var(--bg)",
              }}
            >
              <span className="hiero text-4xl text-ink">{det.glyph}</span>
              <span className="text-xs font-bold text-dim">
                {L(lang, det.classAr, det.classEn)}
              </span>
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <div className="pop-in mt-3 rounded-2xl p-3" style={{ background: "var(--accent-soft)" }} role="status">
          <p className="text-sm leading-relaxed text-ink">
            {picked === round.answer
              ? L(lang, "صح! ", "Correct! ")
              : L(lang, "مش دي. ", "Not that one. ")}
            {L(lang, round.whyAr, round.whyEn)}
          </p>
          <button
            type="button"
            onClick={next}
            className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-sm font-bold text-white"
          >
            {L(lang, "التالي", "Next")}
          </button>
        </div>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Station 5 — famous whole-word signs.
// ------------------------------------------------------------------
function FamousStation({ lang }: { lang: Lang }) {
  const [sel, setSel] = useState(0);
  const item = FAMOUS[sel] as (typeof FAMOUS)[number];
  return (
    <StationShell
      icon={<Landmark className="h-5 w-5" />}
      title={L(lang, "علامات مشهورة — كلمة كاملة في صورة", "Famous Signs — a Whole Word in One Picture")}
    >
      <p className="mt-1 text-sm leading-relaxed text-dim">
        {L(
          lang,
          "بعض العلامات لا تمثل صوتًا واحدًا بل كلمة كاملة. اضغط أي علامة لتعرف قصتها.",
          "Some signs stand not for one sound but for a whole word. Tap any sign for its story.",
        )}
      </p>
      <div className="mt-3 grid grid-cols-6 gap-1.5" dir="ltr">
        {FAMOUS.map((f, i) => (
          <button
            key={f.translit}
            type="button"
            aria-label={L(lang, f.ar, f.en)}
            aria-pressed={i === sel}
            onClick={() => setSel(i)}
            className="flex min-h-14 items-center justify-center rounded-xl border-2"
            style={{
              borderColor: i === sel ? "var(--gold)" : "var(--border)",
              background: i === sel ? "var(--gold-soft)" : "var(--bg)",
            }}
          >
            <span className="hiero text-3xl text-ink">{f.glyph}</span>
          </button>
        ))}
      </div>
      <div className="pop-in mt-3 flex items-center gap-3 rounded-2xl border border-line bg-bg p-3" key={item.translit}>
        <span className="hiero shrink-0 text-6xl text-ink" aria-hidden="true">{item.glyph}</span>
        <div className="min-w-0">
          <p className="font-display text-base font-black text-ink">
            {L(lang, item.ar, item.en)}
            <span className="ms-2 text-sm font-bold text-accent" dir="ltr">{item.translit}</span>
          </p>
          <p className="mt-0.5 text-sm leading-relaxed text-dim">
            {L(lang, item.bodyAr, item.bodyEn)}
          </p>
        </div>
      </div>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Learn cards.
// ------------------------------------------------------------------
const LEARN_CARDS: Array<{ ar: string; en: string; bodyAr: string; bodyEn: string }> = [
  {
    ar: "حجر رشيد وشامبليون",
    en: "The Rosetta Stone and Champollion",
    bodyAr: "ظلّت الهيروغليفية لغزًا أكثر من ١٤٠٠ سنة حتى اكتُشف حجر رشيد سنة ١٧٩٩ مكتوبًا بثلاثة خطوط منها اليونانية. سنة ١٨٢٢ فكّ جان فرانسوا شامبليون الرموز عندما لاحظ أن الخراطيش تحوي أسماء الملوك مثل رمسيس وتحتمس.",
    bodyEn: "Hieroglyphs stayed a mystery for over 1,400 years until the Rosetta Stone was found in 1799, written in three scripts including Greek. In 1822 Jean-François Champollion cracked the code by noticing cartouches held royal names like Ramesses and Thutmose.",
  },
  {
    ar: "ثلاثة أنواع من العلامات",
    en: "Three kinds of signs",
    bodyAr: "العلامات الصوتية تمثل أصواتًا (علامة لصوت واحد أو صوتين أو ثلاثة)، وعلامات الكلمات تمثل كلمة كاملة بصورة واحدة مثل العنخ، والمخصِّصات الصامتة في آخر الكلمة تصنّف معناها ولا تُنطق.",
    bodyEn: "Sound signs stand for sounds (one, two or three consonants), word signs stand for a whole word in one picture like the ankh, and silent determinatives at a word's end classify its meaning without being pronounced.",
  },
  {
    ar: "أين الحركات؟",
    en: "Where are the vowels?",
    bodyAr: "الكتابة الهيروغليفية كتبت الحروف الساكنة فقط تقريبًا، بلا حركات قصيرة — مثل العربية بلا تشكيل. لذلك نقرأ «رن» ونعرف أنها «اسم»، لكن نطقها الدقيق بالمصري القديم لا نعرفه يقينًا.",
    bodyEn: "Hieroglyphic writing recorded almost only consonants, without short vowels — like Arabic without vowel marks. So we read “rn” and know it means “name”, but its exact ancient pronunciation is not certain.",
  },
  {
    ar: "اتجاه القراءة",
    en: "Reading direction",
    bodyAr: "العلامات ذات الوجوه (طيور وبشر) تنظر إلى بداية السطر: اقرأ في الاتجاه الذي تنظر إليه الوجوه. قد يُقرأ النص من اليمين أو اليسار أو من أعلى لأسفل حسب النقش.",
    bodyEn: "Signs with faces (birds and people) look toward the start of the line: read in the direction the faces look. A text may run right-to-left, left-to-right or top-to-bottom depending on the carving.",
  },
  {
    ar: "الخرطوش وحلقة الشن",
    en: "The cartouche and the shen ring",
    bodyAr: "الخرطوش حلقة حبل بيضاوية مشدودة من أسفل، أصلها حلقة «شن» التي ترمز للحماية الأبدية. كان اسم الملك داخلها محميًا سحريًا، ولذلك ساعدت الخراطيش شامبليون على فك الرموز.",
    bodyEn: "The cartouche is an oval rope loop tied at the bottom, from the “shen” ring of eternal protection. The king's name inside was magically protected — which is why cartouches helped Champollion crack the code.",
  },
  {
    ar: "الهيراطيقي والديموطيقي",
    en: "Hieratic and Demotic",
    bodyAr: "الهيروغليفية خط النقوش والمعابد. الكتبة في حياتهم اليومية كتبوا بخط أسرع على البردي اسمه الهيراطيقي، ثم ظهر الديموطيقي الشعبي لاحقًا — وهو أحد خطوط حجر رشيد الثلاثة.",
    bodyEn: "Hieroglyphs were the script of carvings and temples. Scribes writing daily on papyrus used a faster cursive called hieratic, and later the popular demotic appeared — one of the Rosetta Stone's three scripts.",
  },
];

function LearnCards({
  lang,
  read,
  onRead,
}: {
  lang: Lang;
  read: number[];
  onRead: (i: number) => void;
}) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <StationShell
      icon={<BookOpen className="h-5 w-5" />}
      title={L(lang, "بطاقات التعلّم", "Learn Cards")}
    >
      <div className="mt-3 flex flex-col gap-2">
        {LEARN_CARDS.map((card, i) => {
          const isOpen = open === i;
          const isRead = read.includes(i);
          return (
            <div key={card.en} className="rounded-2xl border border-line bg-bg">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => {
                  setOpen(isOpen ? null : i);
                  if (!isOpen) onRead(i);
                }}
                className="flex min-h-12 w-full items-center gap-2 px-3.5 text-start font-display text-sm font-bold text-ink"
              >
                <span className="flex-1">{L(lang, card.ar, card.en)}</span>
                {isRead && <Check className="h-4 w-4 shrink-0" style={{ color: "var(--good)" }} />}
              </button>
              {isOpen && (
                <p className="pop-in px-3.5 pb-3.5 text-sm leading-relaxed text-dim">
                  {L(lang, card.bodyAr, card.bodyEn)}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Final quiz — 8 questions, real points.
// ------------------------------------------------------------------
interface QuizOption {
  ar: string;
  en: string;
}
interface QuizQ {
  textAr: string;
  textEn: string;
  options: QuizOption[];
  answer: number;
}

function makeQuiz(): QuizQ[] {
  const qs: QuizQ[] = [];
  const add = (textAr: string, textEn: string, right: QuizOption, wrongs: QuizOption[]) => {
    const options = shuffle([right, ...wrongs]);
    qs.push({ textAr, textEn, options, answer: options.indexOf(right) });
  };

  // Two computed sign-sound questions from the alphabet itself.
  for (const sign of shuffle(SIGNS).slice(0, 2)) {
    const wrongs = shuffle(SIGNS.filter((s) => s.id !== sign.id)).slice(0, 3);
    add(
      `علامة «${sign.pictureAr}» ${sign.glyph} تمثل أي صوت؟`,
      `The “${sign.pictureEn}” sign ${sign.glyph} stands for which sound?`,
      { ar: sign.soundAr, en: sign.soundEn },
      wrongs.map((s) => ({ ar: s.soundAr, en: s.soundEn })),
    );
  }
  // One computed word-meaning question.
  const word = shuffle(WORDS)[0] as WordDef;
  add(
    `الكلمة ${wordGlyphs(word).map((g) => g.glyph).join("")} (${word.translit}) معناها؟`,
    `The word ${wordGlyphs(word).map((g) => g.glyph).join("")} (${word.translit}) means?`,
    { ar: word.meaningAr, en: word.meaningEn },
    shuffle(WORDS.filter((w) => w.id !== word.id))
      .slice(0, 3)
      .map((w) => ({ ar: w.meaningAr, en: w.meaningEn })),
  );
  add(
    "من فكّ رموز الهيروغليفية سنة ١٨٢٢؟",
    "Who deciphered hieroglyphs in 1822?",
    { ar: "جان فرانسوا شامبليون", en: "Jean-François Champollion" },
    [
      { ar: "هوارد كارتر", en: "Howard Carter" },
      { ar: "نابليون بونابرت", en: "Napoleon Bonaparte" },
      { ar: "زاهي حواس", en: "Zahi Hawass" },
    ],
  );
  add(
    "ما وظيفة المخصِّص في آخر الكلمة؟",
    "What does a determinative at the end of a word do?",
    {
      ar: "يصنّف معنى الكلمة ولا يُنطق",
      en: "It classifies the word's meaning and is not pronounced",
    },
    [
      { ar: "يضيف صوتًا أخيرًا للكلمة", en: "It adds a final sound to the word" },
      { ar: "يعني أن الكلمة اسم ملك", en: "It means the word is a king's name" },
      { ar: "زخرفة بلا معنى", en: "It is decoration with no meaning" },
    ],
  );
  add(
    "الخرطوش كان يحمي اسم من؟",
    "Whose name did the cartouche protect?",
    { ar: "الملك (الفرعون)", en: "The king (pharaoh)" },
    [
      { ar: "الكاتب", en: "The scribe" },
      { ar: "الفلاح", en: "The farmer" },
      { ar: "التاجر", en: "The merchant" },
    ],
  );
  add(
    "كيف تعرف اتجاه قراءة نقش هيروغليفي؟",
    "How do you know which way to read a hieroglyphic inscription?",
    {
      ar: "اقرأ في الاتجاه الذي تنظر إليه وجوه العلامات",
      en: "Read in the direction the signs' faces look",
    },
    [
      { ar: "دائمًا من اليسار لليمين", en: "Always left to right" },
      { ar: "دائمًا من أسفل لأعلى", en: "Always bottom to top" },
      { ar: "من أكبر علامة لأصغرها", en: "From the biggest sign to the smallest" },
    ],
  );
  add(
    "علامة العنخ 𓋹 تعني؟",
    "The ankh sign 𓋹 means?",
    { ar: "الحياة", en: "Life" },
    [
      { ar: "الموت", en: "Death" },
      { ar: "النيل", en: "The Nile" },
      { ar: "الشمس", en: "The sun" },
    ],
  );
  add(
    "لماذا كُتبت الأسماء الأجنبية التي فيها «ل» بعلامة «ر»؟",
    "Why were foreign names with “l” written with the r sign?",
    {
      ar: "لأن المصرية القديمة لم يكن فيها صوت ل",
      en: "Because ancient Egyptian had no l sound",
    },
    [
      { ar: "لأن علامة ل كانت سرية", en: "Because the l sign was secret" },
      { ar: "لأن ر أجمل شكلًا", en: "Because r looked prettier" },
      { ar: "لأن الكتبة نسوا علامة ل", en: "Because scribes forgot the l sign" },
    ],
  );

  return shuffle(qs).slice(0, 8);
}

function FinalQuiz({
  lang,
  token,
  onScore,
}: {
  lang: Lang;
  token: string | null;
  onScore: (score: number) => void;
}) {
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [questions, setQuestions] = useState<QuizQ[]>([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [awarded, setAwarded] = useState<number | null>(null);
  const startedRef = useRef(Date.now());
  const done = started && idx >= questions.length;
  const q = questions[idx];

  const recordM = useMutation({
    mutationFn: async (args: { correct: number; total: number; durationSec: number }) =>
      await api.recordChallengeResult({
        token: token ?? "",
        kind: "hieroglyphs",
        correct: args.correct,
        total: args.total,
        durationSec: args.durationSec,
        localDate: localToday(),
      }),
    onSuccess: (res) => {
      setAwarded(res.pointsAwarded);
      void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
    },
    onError: () => setAwarded(0),
  });

  const start = () => {
    setQuestions(makeQuiz());
    setIdx(0);
    setPicked(null);
    setScore(0);
    setAwarded(null);
    startedRef.current = Date.now();
    setStarted(true);
  };

  const pick = (i: number) => {
    if (picked !== null || !q) return;
    setPicked(i);
    const ok = i === q.answer;
    const nextScore = score + (ok ? 1 : 0);
    if (ok) setScore(nextScore);
    window.setTimeout(() => {
      const nextIdx = idx + 1;
      setPicked(null);
      setIdx(nextIdx);
      if (nextIdx >= questions.length) {
        onScore(nextScore);
        if (token) {
          const dur = Math.max(10, Math.round((Date.now() - startedRef.current) / 1000));
          recordM.mutate({ correct: nextScore, total: questions.length, durationSec: dur });
        }
      }
    }, 900);
  };

  return (
    <StationShell
      icon={<GraduationCap className="h-5 w-5" />}
      title={L(lang, "الاختبار الختامي", "Final Quiz")}
    >
      {started && !done && (
        <p className="mt-1 text-sm font-bold text-dim">
          {fmtNum(lang, idx + 1)}/{fmtNum(lang, questions.length)}
        </p>
      )}

      {!started && (
        <div className="pop-in mt-3 text-center">
          <p className="text-sm leading-relaxed text-dim">
            {L(
              lang,
              "٨ أسئلة عن علامات الأصوات والكلمات والمخصِّصات والخرطوش وحجر رشيد — وكل إجابة صح بنقطتين حقيقيتين على حسابك.",
              "8 questions on the one-sound signs, words, determinatives, the cartouche and the Rosetta Stone — every correct answer earns 2 real account points.",
            )}
          </p>
          <button
            type="button"
            onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
          >
            <ScrollText className="h-5 w-5" /> {L(lang, "ابدأ الاختبار", "Start the quiz")}
          </button>
        </div>
      )}

      {started && !done && q && (
        <div className="pop-in mt-3" key={idx}>
          <p className="font-display text-lg font-bold leading-relaxed text-ink">
            <span className="hiero">{fmtStr(lang, L(lang, q.textAr, q.textEn))}</span>
          </p>
          <div className="mt-3 grid gap-2">
            {q.options.map((opt, i) => {
              const isAnswer = i === q.answer;
              const isPicked = picked === i;
              return (
                <button
                  key={`${opt.en}-${i}`}
                  type="button"
                  onClick={() => pick(i)}
                  disabled={picked !== null}
                  className="min-h-12 rounded-2xl border-2 px-4 text-start font-display text-base font-bold text-ink"
                  style={{
                    borderColor:
                      picked !== null && isAnswer
                        ? "var(--good)"
                        : isPicked
                          ? "var(--bad)"
                          : "var(--border)",
                    background:
                      picked !== null && isAnswer
                        ? "var(--good-soft)"
                        : isPicked
                          ? "var(--bad-soft)"
                          : "var(--bg)",
                  }}
                >
                  <span dir="auto" className="inline-block">{L(lang, opt.ar, opt.en)}</span>
                  {picked !== null && isAnswer && (
                    <Check className="ms-2 inline h-5 w-5" style={{ color: "var(--good)" }} />
                  )}
                  {isPicked && !isAnswer && (
                    <X className="ms-2 inline h-5 w-5" style={{ color: "var(--bad)" }} />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {done && (
        <div className="pop-in mt-3 text-center">
          <Trophy className="mx-auto h-9 w-9" style={{ color: "var(--gold)" }} />
          <p className="mt-2 font-display text-lg font-bold text-ink">
            {L(
              lang,
              `جبت ${fmtNum(lang, score)} من ${fmtNum(lang, questions.length)}`,
              `You scored ${score} of ${questions.length}`,
            )}
          </p>
          <p className="mt-1 text-sm text-dim" role="status">
            {token
              ? awarded !== null
                ? awarded > 0
                  ? L(
                      lang,
                      `كسبت ${fmtNum(lang, awarded)} نقطة انضافت لنقاطك.`,
                      `You earned ${awarded} points, added to your total.`,
                    )
                  : L(lang, "مفيش نقاط المرة دي — جرّب تاني.", "No points this time — try again.")
                : L(lang, "بنحفظ نتيجتك…", "Saving your result…")
              : L(
                  lang,
                  "سجّل دخولك عشان الإجابات الصحيحة تتحول لنقاط.",
                  "Sign in so correct answers turn into points.",
                )}
          </p>
          <button
            type="button"
            onClick={start}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white"
          >
            <RotateCcw className="h-5 w-5" /> {L(lang, "اختبار جديد", "New quiz")}
          </button>
        </div>
      )}
    </StationShell>
  );
}

// ------------------------------------------------------------------
// Screen shell — stations + challenges + badge.
// ------------------------------------------------------------------
export function HieroglyphsScreen({
  lang,
  theme,
  onToggleTheme,
  token,
  onClose,
}: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [store, setStore] = useState<HieroStore>(() => loadStore());

  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-generated-space-root]")?.scrollTo(0, 0);
  }, []);

  const update = (fn: (s: HieroStore) => HieroStore) => {
    setStore((prev) => {
      const next = fn(prev);
      saveStore(next);
      return next;
    });
  };

  const doneCount = useMemo(
    () => CHALLENGES.filter((c) => c.done(store)).length,
    [store],
  );
  const allDone = doneCount === CHALLENGES.length;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button
          type="button"
          onClick={onClose}
          aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink"
        >
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <ScrollText className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "ورشة الهيروغليفية", "Hieroglyphs Workshop")}</span>
        </h1>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink"
        >
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="flex flex-col gap-4">
        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <p className="text-sm leading-relaxed text-dim">
            {L(
              lang,
              "من ٥٠٠٠ سنة كتب المصريون القدماء بصور صغيرة: بومة تعني «م»، وفم يعني «ر»، وتموّج ماء يعني «ن». في هذه الورشة تتعلّم علامات الأصوات الحقيقية، وتفك كلمات مصرية قديمة، وتكتب اسمك داخل خرطوش، وتكتشف العلامات الصامتة، وتكسب شارة «كاتب الفراعنة».",
              "Five thousand years ago Egyptians wrote with little pictures: an owl for “m”, a mouth for “r”, a water ripple for “n”. In this workshop you learn the real one-sound signs, decode ancient Egyptian words, write your name in a cartouche, discover the silent signs, and earn the “Scribe of the Pharaohs” badge.",
            )}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Flag className="h-4 w-4 shrink-0 text-accent" />
            <div className="h-2.5 flex-1 rounded-full" style={{ background: "var(--surface-2)" }}>
              <div
                className="h-2.5 rounded-full transition-all duration-500"
                style={{ width: `${(doneCount / CHALLENGES.length) * 100}%`, background: "var(--accent)" }}
              />
            </div>
            <span className="text-sm font-bold text-dim">
              {fmtNum(lang, doneCount)}/{fmtNum(lang, CHALLENGES.length)}
            </span>
          </div>
          {allDone && (
            <p
              className="pop-in mt-3 flex items-center gap-2 rounded-2xl p-3 font-display text-sm font-black text-ink"
              style={{ background: "var(--gold-soft)" }}
              role="status"
            >
              <Award className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
              {L(
                lang,
                "شارة «كاتب الفراعنة» — خلّصت التحديات الستة كلها!",
                "The “Scribe of the Pharaohs” badge — you finished all six challenges!",
              )}
            </p>
          )}
        </section>

        <AlphabetStation
          lang={lang}
          explored={store.explored}
          onExplore={(id) =>
            update((s) =>
              s.explored.includes(id) ? s : { ...s, explored: [...s.explored, id] },
            )
          }
        />
        <DecodeStation
          lang={lang}
          onRight={() => update((s) => ({ ...s, decodeRight: s.decodeRight + 1 }))}
        />
        <CartoucheStation
          lang={lang}
          onSigns={(count) =>
            update((s) =>
              count > s.cartoucheSigns ? { ...s, cartoucheSigns: count } : s,
            )
          }
        />
        <DeterminativeStation
          lang={lang}
          onRight={() => update((s) => ({ ...s, detRight: s.detRight + 1 }))}
        />
        <FamousStation lang={lang} />
        <LearnCards
          lang={lang}
          read={store.cardsRead}
          onRead={(i) =>
            update((s) =>
              s.cardsRead.includes(i) ? s : { ...s, cardsRead: [...s.cardsRead, i] },
            )
          }
        />
        <FinalQuiz
          lang={lang}
          token={token}
          onScore={(sc) => update((s) => ({ ...s, quizBest: Math.max(s.quizBest, sc) }))}
        />

        <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Trophy className="h-5 w-5 text-accent" />
            {L(lang, "التحديات", "Challenges")}
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            {CHALLENGES.map((c) => {
              const done = c.done(store);
              return (
                <li
                  key={c.id}
                  className="flex items-center gap-2.5 rounded-2xl border border-line px-3.5 py-2.5"
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    style={{
                      background: done ? "var(--good-soft)" : "var(--surface-2)",
                      color: done ? "var(--good)" : "var(--dim)",
                    }}
                  >
                    {done ? <Check className="h-4 w-4" /> : <Flag className="h-4 w-4" />}
                  </span>
                  <span className="flex-1 text-sm font-bold text-ink">{L(lang, c.ar, c.en)}</span>
                  <span className="shrink-0 font-display text-sm font-black text-dim" dir="ltr">
                    {fmtStr(lang, c.progress(store))}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-dim">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span className="hiero">
              {L(
                lang,
                "كلمة «هيروغليفي» أصلها يوناني ومعناها «النقش المقدس»، أما المصريون فسمّوا خطهم «مدو نتر» أي كلام الآلهة 𓊹.",
                "“Hieroglyph” comes from Greek for “sacred carving”; the Egyptians called their script “medu netjer” — the words of the gods 𓊹.",
              )}
            </span>
          </p>
        </section>
      </div>
    </main>
  );
}
