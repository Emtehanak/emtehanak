// أطلس حيوانات ونباتات مصر — atlas of Egypt's animals & plants.
//
// A field guide to real Egyptian nature: nineteen real species
// across the country's five great habitats — the deserts, the Nile
// Valley & Delta, the Red Sea, the Mediterranean coast and the
// oases. The student filters by habitat, by kind (animal / plant)
// or searches by name, opens any species for its story, its real
// scientific name, its conservation status and one true fact, then
// answers that species' quick question. Every species opened joins
// the student's explorer collection (device-local, like the
// crossword's best scores), and an «Atlas Challenge» mixes eight
// questions drawn from all the species into one scored round.
// All content is built-in school biology about Egypt; nothing is
// fetched, no server action, no new table.

import { useMemo, useState } from "react";
import {
Binoculars, Check, ChevronLeft, ChevronRight, Eye, Fish, Leaf,
Moon, PawPrint, RotateCcw, Search, Shell, Sparkles, Sun, TreePalm,
Trophy, Waves, X,
} from "lucide-react";
import { t, type Lang } from "./i18n";
import {
HABITATS, SPECIES, STATUS_LABEL,
type HabitatId, type SpeciesDef, type SpeciesKind,
} from "./egyptAtlasData";
import atlasHero from "./assets/egypt-atlas.webp";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const SEEN_KEY = "emtehanak.atlas.seen.v1";
const BEST_KEY = "emtehanak.atlas.best.v1";

function loadSeen(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    const arr: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === "string") : [];
  } catch { return []; }
}
function saveSeen(ids: string[]) {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(ids)); } catch { /* private mode */ }
}
function loadBest(): number {
  try { return Number(localStorage.getItem(BEST_KEY) ?? 0) || 0; } catch { return 0; }
}
function saveBest(n: number) {
  try { localStorage.setItem(BEST_KEY, String(n)); } catch { /* private mode */ }
}

const HABITAT_ICON: Record<HabitatId, typeof Sun> = {
  desert: Sun, nile: Waves, redsea: Fish, med: Shell, oases: TreePalm,
};

const STATUS_STYLE: Record<SpeciesDef["status"], { dot: string; chip: string }> = {
  safe: { dot: "var(--good)", chip: "bg-goodsoft text-good" },
  watch: { dot: "var(--gold)", chip: "bg-goldsoft text-gold" },
  danger: { dot: "var(--bad)", chip: "bg-badsoft text-bad" },
  domestic: { dot: "var(--accent)", chip: "bg-accentsoft text-accent" },
};

const habitatName = (lang: Lang, id: HabitatId) => {
  const h = HABITATS.find((x) => x.id === id);
  return h ? (lang === "ar" ? h.nameAr : h.nameEn) : id;
};

// Deterministic-ish shuffle for the challenge draw (per run seed).
function shuffled<T>(arr: T[], seed: number): T[] {
  const out = [...arr];
  let s = seed * 9301 + 49297;
  const rnd = () => { s = (s * 233280 + 9301) % 233280; return (s % 1000) / 1000; };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const a = out[i]!; out[i] = out[j]!; out[j] = a;
  }
  return out;
}

export function EgyptAtlasScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const [habitat, setHabitat] = useState<HabitatId | "all">("all");
  const [kind, setKind] = useState<SpeciesKind | "all">("all");
  const [query, setQuery] = useState("");
  const [seen, setSeen] = useState<string[]>(loadSeen);
  const [openId, setOpenId] = useState<string | null>(null);
  const [detailPicked, setDetailPicked] = useState<number | null>(null);

  // Atlas challenge state
  const [challengeRun, setChallengeRun] = useState(0); // 0 = not started
  const [chIdx, setChIdx] = useState(0);
  const [chPicked, setChPicked] = useState<number | null>(null);
  const [chScore, setChScore] = useState(0);
  const [chDone, setChDone] = useState(false);
  const [best, setBest] = useState<number>(loadBest);

  const challengeSet = useMemo(
    () => (challengeRun > 0 ? shuffled(SPECIES, challengeRun * 7 + 3).slice(0, 8) : []),
    [challengeRun],
  );

  const filtered = useMemo(() => {
    const q = query.trim();
    return SPECIES.filter((s) =>
      (habitat === "all" || s.habitat === habitat)
      && (kind === "all" || s.kind === kind)
      && (q === "" || s.nameAr.includes(q) || s.nameEn.toLowerCase().includes(q.toLowerCase())),
    );
  }, [habitat, kind, query]);

  const openSpecies = openId ? SPECIES.find((s) => s.id === openId) ?? null : null;
  const activeHabitat = habitat !== "all" ? HABITATS.find((h) => h.id === habitat) ?? null : null;

  const openDetail = (s: SpeciesDef) => {
    setOpenId(s.id);
    setDetailPicked(null);
    if (!seen.includes(s.id)) {
      const next = [...seen, s.id];
      setSeen(next);
      saveSeen(next);
    }
  };

  const startChallenge = () => {
    setChallengeRun((r) => r + 1);
    setChIdx(0); setChPicked(null); setChScore(0); setChDone(false);
  };
  const chSpecies = challengeSet[chIdx] ?? null;
  const pickChallenge = (i: number) => {
    if (chPicked !== null || !chSpecies) return;
    setChPicked(i);
    if (i === chSpecies.quiz.answer) setChScore((v) => v + 1);
  };
  const nextChallenge = () => {
    if (chIdx + 1 >= challengeSet.length) {
      setChDone(true);
      const total = chScore;
      if (total > best) { setBest(total); saveBest(total); }
    } else { setChIdx(chIdx + 1); setChPicked(null); }
  };

  const header = (title: string, onBack: () => void) => (
    <header className="flex items-center gap-2 py-3">
      <button type="button" onClick={onBack} aria-label={t(lang, "back")}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
        <BackIcon className="h-5 w-5" />
      </button>
      <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
        <Binoculars className="h-5 w-5 shrink-0 text-accent" />
        <span className="truncate">{title}</span>
      </h1>
      <button type="button" onClick={onToggleTheme}
        aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
        {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
      </button>
    </header>
  );

  // ------------------------------------------------------------ detail
  if (openSpecies) {
    const s = openSpecies;
    const st = STATUS_STYLE[s.status];
    const picked = detailPicked;
    return (
      <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
        {header(lang === "ar" ? s.nameAr : s.nameEn, () => setOpenId(null))}
        <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
          <div className="flex flex-col items-center gap-2 bg-accentsoft px-4 pb-5 pt-6">
            <span className="text-6xl leading-none" aria-hidden="true">{s.emoji}</span>
            <h2 className="text-center font-display text-2xl font-black text-ink">{lang === "ar" ? s.nameAr : s.nameEn}</h2>
            <p className="text-center text-sm text-dim">
              {lang === "ar" ? s.nameEn : s.nameAr} · <span className="italic">{s.latin}</span>
            </p>
            <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
              <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-bold text-accent">{habitatName(lang, s.habitat)}</span>
              <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-bold text-accent">
                {s.kind === "animal" ? L(lang, "حيوان", "Animal") : L(lang, "نبات", "Plant")}
              </span>
              <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${st.chip}`}>
                <span className="h-2 w-2 rounded-full" style={{ background: st.dot }} />
                {lang === "ar" ? STATUS_LABEL[s.status].ar : STATUS_LABEL[s.status].en}
              </span>
            </div>
          </div>
          <div className="flex flex-col gap-4 p-4">
            <p className="text-sm leading-relaxed text-ink">{lang === "ar" ? s.descAr : s.descEn}</p>
            <div className="rounded-2xl bg-goldsoft p-3.5">
              <p className="flex items-center gap-1.5 font-display text-sm font-bold text-gold">
                <Sparkles className="h-4 w-4" /> {L(lang, "معلومة سريعة", "Quick fact")}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-ink">{lang === "ar" ? s.factAr : s.factEn}</p>
            </div>
            <div className="rounded-2xl border border-line p-3.5">
              <p className="font-display text-sm font-bold text-ink">{L(lang, "سؤال سريع", "Quick question")}</p>
              <p className="mt-1.5 text-sm font-semibold leading-relaxed text-ink">{lang === "ar" ? s.quiz.qAr : s.quiz.qEn}</p>
              <div className="mt-2.5 flex flex-col gap-2">
                {(lang === "ar" ? s.quiz.optsAr : s.quiz.optsEn).map((opt, i) => {
                  const isAnswer = i === s.quiz.answer;
                  const isPicked = picked === i;
                  const revealed = picked !== null;
                  return (
                    <button key={i} type="button" disabled={revealed}
                      onClick={() => setDetailPicked(i)}
                      className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-start text-sm font-semibold transition ${
                        revealed && isAnswer ? "border-transparent bg-goodsoft text-good"
                        : revealed && isPicked ? "border-transparent bg-badsoft text-bad"
                        : "border-line bg-surface text-ink active:scale-[0.99]"}`}>
                      <span className="flex-1">{opt}</span>
                      {revealed && isAnswer && <Check className="h-4.5 w-4.5 shrink-0" />}
                      {revealed && isPicked && !isAnswer && <X className="h-4.5 w-4.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
              {picked !== null && (
                <p className={`mt-2.5 flex items-start gap-1.5 text-sm leading-relaxed ${picked === s.quiz.answer ? "text-good" : "text-bad"}`}>
                  {picked === s.quiz.answer ? <Check className="mt-0.5 h-4 w-4 shrink-0" /> : <X className="mt-0.5 h-4 w-4 shrink-0" />}
                  <span>{lang === "ar" ? s.quiz.whyAr : s.quiz.whyEn}</span>
                </p>
              )}
            </div>
          </div>
        </section>
      </main>
    );
  }

  // ---------------------------------------------------------- challenge
  if (challengeRun > 0) {
    return (
      <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
        {header(L(lang, "تحدي الأطلس", "Atlas Challenge"), () => setChallengeRun(0))}
        {chDone ? (
          <section className="flex flex-col items-center gap-3 rounded-3xl border border-line bg-surface p-6 text-center shadow-sm">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-goldsoft text-gold">
              <Trophy className="h-8 w-8" />
            </span>
            <h2 className="font-display text-xl font-black text-ink">
              {L(lang, `أجبت صح ${chScore} من ${challengeSet.length}`, `You scored ${chScore} of ${challengeSet.length}`)}
            </h2>
            <p className="text-sm leading-relaxed text-dim">
              {chScore >= 7
                ? L(lang, "مستكشف طبيعة حقيقي! بقيت تعرف كائنات مصر زي ما تكون عايش معاها.", "A true nature explorer! You know Egypt's creatures as if you lived among them.")
                : chScore >= 4
                  ? L(lang, "شغل جميل! كمّل تصفح الأطلس وهتبقى خبير في كائنات بلدك.", "Nice work! Keep browsing the atlas and you'll become an expert on your country's wildlife.")
                  : L(lang, "بداية كويسة! اتصفح بطاقات الكائنات الأول وبعدين ارجع للتحدي.", "A good start! Browse the species cards first, then come back to the challenge.")}
            </p>
            <p className="text-xs font-bold text-dim">
              {L(lang, `أفضل نتيجة: ${best} من ${challengeSet.length}`, `Best score: ${best} of ${challengeSet.length}`)}
            </p>
            <div className="mt-1 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={startChallenge}
                className="flex items-center gap-1.5 rounded-full bg-accent px-4 py-2.5 text-sm font-bold text-white">
                <RotateCcw className="h-4 w-4" /> {L(lang, "العب تاني", "Play again")}
              </button>
              <button type="button" onClick={() => setChallengeRun(0)}
                className="rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink">
                {L(lang, "ارجع للأطلس", "Back to the atlas")}
              </button>
            </div>
          </section>
        ) : chSpecies ? (
          <section className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">
                {L(lang, `سؤال ${chIdx + 1} من ${challengeSet.length}`, `Question ${chIdx + 1} of ${challengeSet.length}`)}
              </span>
              <span className="flex items-center gap-1 text-xs font-bold text-gold">
                <Trophy className="h-4 w-4" /> {chScore}
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface2">
              <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${((chIdx + (chPicked !== null ? 1 : 0)) / challengeSet.length) * 100}%` }} />
            </div>
            <div className="mt-4 flex items-center gap-3">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-3xl" aria-hidden="true">{chSpecies.emoji}</span>
              <div className="min-w-0">
                <p className="font-display text-base font-bold text-ink">{lang === "ar" ? chSpecies.nameAr : chSpecies.nameEn}</p>
                <p className="text-xs text-dim">{habitatName(lang, chSpecies.habitat)}</p>
              </div>
            </div>
            <p className="mt-3 text-sm font-semibold leading-relaxed text-ink">{lang === "ar" ? chSpecies.quiz.qAr : chSpecies.quiz.qEn}</p>
            <div className="mt-2.5 flex flex-col gap-2">
              {(lang === "ar" ? chSpecies.quiz.optsAr : chSpecies.quiz.optsEn).map((opt, i) => {
                const isAnswer = i === chSpecies.quiz.answer;
                const isPicked = chPicked === i;
                const revealed = chPicked !== null;
                return (
                  <button key={i} type="button" disabled={revealed}
                    onClick={() => pickChallenge(i)}
                    className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-start text-sm font-semibold transition ${
                      revealed && isAnswer ? "border-transparent bg-goodsoft text-good"
                      : revealed && isPicked ? "border-transparent bg-badsoft text-bad"
                      : "border-line bg-surface text-ink active:scale-[0.99]"}`}>
                    <span className="flex-1">{opt}</span>
                    {revealed && isAnswer && <Check className="h-4.5 w-4.5 shrink-0" />}
                    {revealed && isPicked && !isAnswer && <X className="h-4.5 w-4.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
            {chPicked !== null && (
              <>
                <p className={`mt-2.5 flex items-start gap-1.5 text-sm leading-relaxed ${chPicked === chSpecies.quiz.answer ? "text-good" : "text-bad"}`}>
                  {chPicked === chSpecies.quiz.answer ? <Check className="mt-0.5 h-4 w-4 shrink-0" /> : <X className="mt-0.5 h-4 w-4 shrink-0" />}
                  <span>{lang === "ar" ? chSpecies.quiz.whyAr : chSpecies.quiz.whyEn}</span>
                </p>
                <button type="button" onClick={nextChallenge}
                  className="mt-3 w-full rounded-full bg-accent py-2.5 text-sm font-bold text-white">
                  {chIdx + 1 >= challengeSet.length ? L(lang, "النتيجة", "See the result") : L(lang, "السؤال اللي بعده", "Next question")}
                </button>
              </>
            )}
          </section>
        ) : null}
      </main>
    );
  }

  // --------------------------------------------------------------- list
  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-12 pt-safe">
      {header(L(lang, "أطلس حيوانات ونباتات مصر", "Atlas of Egypt's Animals & Plants"), onClose)}

      <div className="overflow-hidden rounded-3xl border border-line shadow-sm">
        <img src={atlasHero} alt={L(lang, "رسم لبيئات مصر: صحراء فيها فنك وجمل، وضفة نيل فيها نخيل وبردي وأبو قردان، وبحر أحمر فيه سلحفاة وشعاب مرجانية", "An illustration of Egypt's habitats: a desert with a fennec and a camel, a Nile bank with palms, papyrus and a cattle egret, and a Red Sea with a turtle and coral")}
          className="block aspect-[3/1] w-full object-cover" />
      </div>

      <p className="mt-4 text-sm leading-relaxed text-dim">
        {L(lang,
          "مصر مش صحراء وبس — فيها خمس بيئات طبيعية مختلفة، وكل بيئة فيها حيوانات ونباتات مدهشة اتأقلمت تعيش فيها. اتصفح الأطلس واتعرف على كائنات بلدك، واجمعها كلها في سجلّك كمستكشف.",
          "Egypt is not just desert — it has five different natural habitats, and each is home to amazing animals and plants adapted to live there. Browse the atlas, meet your country's creatures, and collect them all in your explorer's log.")}
      </p>

      {/* explorer progress + challenge */}
      <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 font-display text-sm font-bold text-ink">
            <Eye className="h-4.5 w-4.5 text-accent" />
            {L(lang, "سجلّ المستكشف", "Explorer's log")}
          </p>
          <span className="text-xs font-bold text-dim">
            {L(lang, `شاهدت ${seen.length} من ${SPECIES.length}`, `Seen ${seen.length} of ${SPECIES.length}`)}
          </span>
        </div>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-surface2">
          <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${(seen.length / SPECIES.length) * 100}%` }} />
        </div>
        <button type="button" onClick={startChallenge}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-gold py-2.5 text-sm font-bold text-white">
          <Trophy className="h-4.5 w-4.5" />
          {L(lang, "تحدي الأطلس: ٨ أسئلة من كل الكائنات", "Atlas Challenge: 8 questions from all the species")}
          {best > 0 && <span className="text-xs opacity-90">· {L(lang, `الأفضل ${best}/٨`, `best ${best}/8`)}</span>}
        </button>
      </section>

      {/* habitat chips */}
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={L(lang, "اختر البيئة", "Choose the habitat")}>
        <button type="button" onClick={() => setHabitat("all")}
          className={`rounded-full px-3.5 py-2 text-sm font-bold transition ${habitat === "all" ? "bg-accent text-white" : "border border-line bg-surface text-ink"}`}>
          {L(lang, "كل البيئات", "All habitats")} · {SPECIES.length}
        </button>
        {HABITATS.map((h) => {
          const Icon = HABITAT_ICON[h.id];
          const count = SPECIES.filter((s) => s.habitat === h.id).length;
          const active = habitat === h.id;
          return (
            <button key={h.id} type="button" onClick={() => setHabitat(active ? "all" : h.id)}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-bold transition ${active ? "bg-accent text-white" : "border border-line bg-surface text-ink"}`}>
              <Icon className="h-4 w-4" />
              {lang === "ar" ? h.nameAr : h.nameEn} · {count}
            </button>
          );
        })}
      </div>

      {activeHabitat && (
        <p className="mt-3 rounded-2xl bg-accentsoft p-3.5 text-sm leading-relaxed text-ink">
          {lang === "ar" ? activeHabitat.descAr : activeHabitat.descEn}
        </p>
      )}

      {/* kind + search */}
      <div className="mt-3 flex flex-col gap-2.5">
        <div className="flex gap-2" role="group" aria-label={L(lang, "نوع الكائن", "Kind of creature")}>
          {([
            { id: "all" as const, ar: "الكل", en: "All", icon: Binoculars },
            { id: "animal" as const, ar: "حيوانات", en: "Animals", icon: PawPrint },
            { id: "plant" as const, ar: "نباتات", en: "Plants", icon: Leaf },
          ]).map((k) => (
            <button key={k.id} type="button" onClick={() => setKind(k.id)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-sm font-bold transition ${kind === k.id ? "bg-accent text-white" : "border border-line bg-surface text-ink"}`}>
              <k.icon className="h-4 w-4" />
              {lang === "ar" ? k.ar : k.en}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1">
          <Search className="h-4.5 w-4.5 shrink-0 text-dim" />
          <span className="sr-only">{L(lang, "ابحث باسم الكائن", "Search by species name")}</span>
          <input type="text" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder={L(lang, "ابحث باسم كائن… زي الفنك أو البردي", "Search a species… like fennec or papyrus")}
            className="min-w-0 flex-1 bg-transparent py-1.5 text-sm text-ink outline-none placeholder:text-dim" />
          {query !== "" && (
            <button type="button" onClick={() => setQuery("")} aria-label={L(lang, "امسح البحث", "Clear search")}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-dim">
              <X className="h-4 w-4" />
            </button>
          )}
        </label>
      </div>

      {/* species grid */}
      {filtered.length === 0 ? (
        <p className="mt-8 text-center text-sm text-dim">
          {L(lang, "مفيش كائنات مطابقة لاختياراتك — جرّب توسّع البحث أو تغيّر البيئة.", "No species match your choices — try widening the search or changing the habitat.")}
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {filtered.map((s) => {
            const st = STATUS_STYLE[s.status];
            const isSeen = seen.includes(s.id);
            return (
              <button key={s.id} type="button" onClick={() => openDetail(s)}
                className="relative flex flex-col gap-2 rounded-3xl border border-line bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]">
                {isSeen && (
                  <span className="absolute end-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-goodsoft text-good" aria-label={L(lang, "شاهدته قبل كده", "Seen before")}>
                    <Check className="h-3.5 w-3.5" />
                  </span>
                )}
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accentsoft text-3xl" aria-hidden="true">{s.emoji}</span>
                <span className="font-display text-base font-bold leading-snug text-ink">{lang === "ar" ? s.nameAr : s.nameEn}</span>
                <span className="flex flex-wrap items-center gap-1.5 text-xs text-dim">
                  <span>{habitatName(lang, s.habitat)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{s.kind === "animal" ? L(lang, "حيوان", "Animal") : L(lang, "نبات", "Plant")}</span>
                </span>
                <span className="flex items-center gap-1.5 text-xs font-bold" style={{ color: st.dot }}>
                  <span className="h-2 w-2 rounded-full" style={{ background: st.dot }} />
                  {lang === "ar" ? STATUS_LABEL[s.status].ar : STATUS_LABEL[s.status].en}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <p className="mt-5 text-center text-xs leading-relaxed text-dim">
        {L(lang,
          "حماية الكائنات دي مسؤوليتنا كلنا: ما ترميش بلاستيك في البحر ولا على الشاطئ، وما تقطعش نباتات المحميات، ولو شفت سلحفاة بتحط بيضها سيبها في حالها وبلّغ إدارة المحمية.",
          "Protecting these creatures is everyone's job: never throw plastic in the sea or on the beach, never pick reserve plants, and if you see a turtle laying eggs, leave her in peace and tell the reserve staff.")}
      </p>
    </main>
  );
}
