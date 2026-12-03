// بنك القوانين والمعادلات التفاعلي — interactive laws & formulas bank.
//
// The student browses the core laws of mathematics, physics and
// chemistry (client/src/lawsData.ts — built-in curriculum reference
// content). Every law card shows its formula and a plain explanation,
// and carries an «experimental calculator» (آلة حاسبة تجريبية): the
// student types values for the law's variables and the result is
// computed live from that exact formula, with the working steps shown
// — so the law is learned by trying it, not by reading it. Favourite
// laws are kept on the device (localStorage) so a student can build a
// quick revision list; no account or server round-trip is needed.

import { useMemo, useState } from "react";
import {
Atom, Calculator, ChevronLeft, ChevronRight, FlaskConical, Lightbulb,
Moon, Pi, RotateCcw, Search, Sigma, Star, Sun, X,
} from "lucide-react";
import { ALL_LAWS, LAW_SUBJECTS, lawsForSubject, toLawValues, type Law, type LawSubject } from "./lawsData";
import { t, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const FAV_KEY = "emtehanak.lawFavs";

function loadFavs(): string[] {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

const SUBJECT_ICON: Record<LawSubject, typeof Pi> = {
  math: Pi,
  physics: Atom,
  chemistry: FlaskConical,
};
const SUBJECT_COLOR: Record<LawSubject, string> = {
  math: "var(--accent)",
  physics: "#7c5cd6",
  chemistry: "#c2690a",
};

type Filter = LawSubject | "all" | "favs";

export function LawsBankScreen({ lang, theme, onToggleTheme, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [filter, setFilter] = useState<Filter>("all");
  const [category, setCategory] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [favs, setFavs] = useState<string[]>(loadFavs);
  const [openId, setOpenId] = useState<string | null>(null);

  const favSet = useMemo(() => new Set(favs), [favs]);
  const toggleFav = (id: string) => {
    setFavs((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try { localStorage.setItem(FAV_KEY, JSON.stringify(next)); } catch { /* private mode */ }
      return next;
    });
  };

  const baseLaws = useMemo(() => {
    if (filter === "favs") return ALL_LAWS.filter((l) => favSet.has(l.id));
    return lawsForSubject(filter);
  }, [filter, favSet]);

  const categories = useMemo(() => {
    const seen = new Map<string, { ar: string; en: string }>();
    for (const law of baseLaws) {
      const key = `${law.subject}:${law.categoryEn}`;
      if (!seen.has(key)) seen.set(key, { ar: law.categoryAr, en: law.categoryEn });
    }
    return [...seen.entries()].map(([key, v]) => ({ key, ...v }));
  }, [baseLaws]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return baseLaws.filter((law) => {
      if (category !== "all" && `${law.subject}:${law.categoryEn}` !== category) return false;
      if (!q) return true;
      return [law.nameAr, law.nameEn, law.descAr, law.descEn, law.formula, law.categoryAr, law.categoryEn]
        .some((s) => s.toLowerCase().includes(q));
    });
  }, [baseLaws, category, query]);

  const pickFilter = (f: Filter) => { setFilter(f); setCategory("all"); };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Sigma className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "بنك القوانين والمعادلات", "Laws & Formulas Bank")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="text-sm leading-relaxed text-ink">
          {L(lang,
            "قوانين الرياضيات والفيزياء والكيمياء الأساسية في مكان واحد. افتح أي قانون وجرّب «الآلة الحاسبة التجريبية»: اكتب أرقامك بنفسك وشاهد النتيجة وخطوات الحل فوراً.",
            "The core laws of mathematics, physics and chemistry in one place. Open any law and try its experimental calculator: type your own numbers and see the result and working steps instantly.")}
        </p>
        <p className="mt-2.5 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
          <span className="rounded-full bg-accentsoft px-3 py-1 text-accent">
            {L(lang, `${ALL_LAWS.length} قانوناً`, `${ALL_LAWS.length} laws`)}
          </span>
          {favs.length > 0 && (
            <span className="flex items-center gap-1 rounded-full px-3 py-1" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
              <Star className="h-4 w-4" fill="currentColor" />
              {L(lang, `${favs.length} في المفضلة`, `${favs.length} favourites`)}
            </span>
          )}
        </p>
      </div>

      {/* ---- subject filter ---- */}
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={L(lang, "تصفية حسب المادة", "Filter by subject")}>
        {LAW_SUBJECTS.map((s) => {
          const active = filter === s.id;
          const Icon = s.id === "all" ? Sigma : SUBJECT_ICON[s.id as LawSubject];
          return (
            <button key={s.id} type="button" role="radio" aria-checked={active}
              onClick={() => pickFilter(s.id)}
              className="flex min-h-11 items-center gap-1.5 rounded-full border-2 px-4 text-sm font-bold"
              style={active
                ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
                : { borderColor: "var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
              <Icon className="h-4.5 w-4.5" />
              {lang === "ar" ? s.ar : s.en}
            </button>
          );
        })}
        <button type="button" role="radio" aria-checked={filter === "favs"}
          onClick={() => pickFilter("favs")}
          className="flex min-h-11 items-center gap-1.5 rounded-full border-2 px-4 text-sm font-bold"
          style={filter === "favs"
            ? { borderColor: "var(--gold)", background: "var(--gold-soft)", color: "var(--gold)" }
            : { borderColor: "var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
          <Star className="h-4.5 w-4.5" fill={filter === "favs" ? "currentColor" : "none"} />
          {L(lang, "المفضلة", "Favourites")}
        </button>
      </div>

      {/* ---- search ---- */}
      <div className="relative mt-4">
        <Search className="pointer-events-none absolute top-1/2 h-5 w-5 -translate-y-1/2 text-dim" style={{ insetInlineStart: "0.9rem" }} />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder={L(lang, "ابحث عن قانون… مثل: أوم، الكثافة، فيثاغورس", "Search a law… e.g. Ohm, density, Pythagoras")}
          aria-label={L(lang, "بحث في القوانين", "Search laws")}
          className="min-h-12 w-full rounded-2xl border-2 border-line bg-surface py-2.5 pe-11 text-base text-ink outline-none transition focus:border-[var(--accent)]"
          style={{ paddingInlineStart: "2.7rem" }} />
        {query && (
          <button type="button" onClick={() => setQuery("")} aria-label={L(lang, "مسح البحث", "Clear search")}
            className="absolute top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-dim"
            style={{ insetInlineEnd: "0.45rem" }}>
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* ---- category chips ---- */}
      {categories.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label={L(lang, "تصفية حسب الموضوع", "Filter by topic")}>
          <button type="button" role="radio" aria-checked={category === "all"} onClick={() => setCategory("all")}
            className="min-h-9 rounded-full border px-3 text-xs font-bold"
            style={category === "all"
              ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
              : { borderColor: "var(--border)", color: "var(--dim)", background: "var(--surface)" }}>
            {L(lang, "كل الموضوعات", "All topics")}
          </button>
          {categories.map((c) => (
            <button key={c.key} type="button" role="radio" aria-checked={category === c.key}
              onClick={() => setCategory(category === c.key ? "all" : c.key)}
              className="min-h-9 rounded-full border px-3 text-xs font-bold"
              style={category === c.key
                ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
                : { borderColor: "var(--border)", color: "var(--dim)", background: "var(--surface)" }}>
              {lang === "ar" ? c.ar : c.en}
            </button>
          ))}
        </div>
      )}

      <p className="mb-2.5 mt-5 text-sm font-bold text-dim" role="status">
        {L(lang, `${visible.length} قانون`, `${visible.length} laws`)}
      </p>

      {visible.length === 0 && (
        <p className="rounded-2xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {filter === "favs" && !query
            ? L(lang, "لا توجد قوانين مفضلة بعد — اضغط النجمة على أي قانون لحفظه هنا للمراجعة السريعة.", "No favourite laws yet — tap the star on any law to keep it here for quick revision.")
            : L(lang, "لا توجد قوانين مطابقة لبحثك — جرّب كلمة أخرى أو غيّر المادة.", "No laws match your search — try another word or change the subject.")}
        </p>
      )}

      <div className="flex flex-col gap-3">
        {visible.map((law) => (
          <LawCard key={law.id} law={law} lang={lang}
            isFav={favSet.has(law.id)} onToggleFav={() => toggleFav(law.id)}
            open={openId === law.id}
            onToggleOpen={() => setOpenId(openId === law.id ? null : law.id)} />
        ))}
      </div>
    </main>
  );
}

function LawCard({ law, lang, isFav, onToggleFav, open, onToggleOpen }: {
  law: Law;
  lang: Lang;
  isFav: boolean;
  onToggleFav: () => void;
  open: boolean;
  onToggleOpen: () => void;
}) {
  const Icon = SUBJECT_ICON[law.subject];
  const color = SUBJECT_COLOR[law.subject];
  const name = lang === "ar" ? law.nameAr : law.nameEn;
  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
      <div className="p-4 pb-3">
        <div className="flex items-start gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
            style={{ background: "var(--bg)", color }}>
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-base font-black leading-snug text-ink">{name}</h2>
            <p className="mt-0.5 text-xs font-bold text-dim">
              {lang === "ar" ? law.categoryAr : law.categoryEn}
              {" · "}
              {lang === "ar"
                ? (law.subject === "math" ? "رياضيات" : law.subject === "physics" ? "فيزياء" : "كيمياء")
                : (law.subject === "math" ? "Mathematics" : law.subject === "physics" ? "Physics" : "Chemistry")}
            </p>
          </div>
          <button type="button" onClick={onToggleFav}
            aria-label={isFav ? L(lang, `إزالة «${name}» من المفضلة`, `Remove “${name}” from favourites`) : L(lang, `حفظ «${name}» في المفضلة`, `Save “${name}” to favourites`)}
            aria-pressed={isFav}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition active:scale-95"
            style={isFav
              ? { borderColor: "var(--gold)", background: "var(--gold-soft)", color: "var(--gold)" }
              : { borderColor: "var(--border)", color: "var(--dim)", background: "var(--bg)" }}>
            <Star className="h-5 w-5" fill={isFav ? "currentColor" : "none"} />
          </button>
        </div>

        <p dir="ltr" className="mt-3 rounded-2xl px-4 py-3 text-center font-display text-lg font-black tracking-wide"
          style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
          {law.formula}
        </p>

        <p className="mt-2.5 text-sm leading-relaxed text-ink">
          {lang === "ar" ? law.descAr : law.descEn}
        </p>

        <button type="button" onClick={onToggleOpen} aria-expanded={open}
          className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl px-4 font-display text-sm font-bold text-white shadow-sm transition active:scale-[0.99]"
          style={{ background: color }}>
          <Calculator className="h-5 w-5" />
          {open ? L(lang, "إخفاء الآلة الحاسبة", "Hide the calculator") : L(lang, "جرّب بنفسك — آلة حاسبة تجريبية", "Try it yourself — experimental calculator")}
        </button>
      </div>

      {open && <LawCalculator law={law} lang={lang} />}
    </article>
  );
}

function LawCalculator({ law, lang }: { law: Law; lang: Lang }) {
  const defaults = useMemo(() => {
    const d: Record<string, string> = {};
    for (const v of law.vars) d[v.key] = String(v.def);
    return d;
  }, [law]);
  const [inputs, setInputs] = useState<Record<string, string>>(defaults);

  const values = useMemo(() => {
    const out: Record<string, number> = {};
    for (const v of law.vars) {
      const n = parseFloat((inputs[v.key] ?? "").replace(",", "."));
      out[v.key] = Number.isFinite(n) ? n : 0;
    }
    return out;
  }, [inputs, law]);

  const hasInvalid = law.vars.some((v) => {
    const raw = (inputs[v.key] ?? "").trim();
    return raw === "" || !Number.isFinite(parseFloat(raw.replace(",", ".")));
  });

  const result = useMemo(() => (hasInvalid ? null : law.compute(toLawValues(values))), [law, values, hasInvalid]);

  return (
    <div className="pop-in border-t border-line bg-bg px-4 py-4">
      <p className="mb-3 flex items-center gap-1.5 text-sm font-bold text-ink">
        <Calculator className="h-4.5 w-4.5 text-accent" />
        {L(lang, "اكتب القيم وشاهد النتيجة فوراً", "Type the values and watch the result live")}
      </p>

      <div className="grid grid-cols-2 gap-2.5">
        {law.vars.map((v) => (
          <label key={v.key} className="block rounded-2xl border border-line bg-surface p-3">
            <span className="flex items-baseline justify-between gap-1">
              <span className="text-sm font-bold text-ink">
                <span dir="ltr" className="font-display text-accent">{v.symbol}</span>
                {" — "}
                {lang === "ar" ? v.nameAr : v.nameEn}
              </span>
            </span>
            <span className="mt-2 flex items-center gap-1.5">
              <input type="number" inputMode="decimal" value={inputs[v.key] ?? ""}
                onChange={(e) => setInputs((prev) => ({ ...prev, [v.key]: e.target.value }))}
                aria-label={`${lang === "ar" ? v.nameAr : v.nameEn} (${v.symbol})`}
                className="min-h-11 w-full min-w-0 rounded-xl border-2 border-line bg-bg px-2.5 text-center font-display text-base font-bold text-ink outline-none transition focus:border-[var(--accent)]" />
              {(lang === "ar" ? v.unitAr : v.unitEn) && (
                <span className="shrink-0 text-xs font-bold text-dim">{lang === "ar" ? v.unitAr : v.unitEn}</span>
              )}
            </span>
          </label>
        ))}
      </div>

      <div className="mt-3 rounded-2xl border-2 p-4 text-center"
        style={result && !result.ok
          ? { borderColor: "var(--bad)", background: "var(--bad-soft)" }
          : { borderColor: "var(--accent)", background: "var(--accent-soft)" }}>
        <p className="text-xs font-bold text-dim">
          <span dir="ltr" className="font-display">{law.resultSymbol}</span>
          {" = "}
          {lang === "ar" ? law.resultNameAr : law.resultNameEn}
        </p>
        {hasInvalid ? (
          <p className="mt-1.5 font-display text-base font-bold" style={{ color: "var(--bad)" }}>
            {L(lang, "اكتب أرقاماً صحيحة في كل الخانات", "Enter a valid number in every field")}
          </p>
        ) : (
          <>
            <p dir="auto" className="mt-1 font-display text-2xl font-black" style={{ color: result?.ok ? "var(--accent)" : "var(--bad)" }}>
              {lang === "ar" ? result?.displayAr : result?.displayEn}
            </p>
            {result?.ok && (
              <p dir="auto" className="mt-2 text-sm leading-relaxed text-ink">
                {lang === "ar" ? result.stepsAr : result.stepsEn}
              </p>
            )}
          </>
        )}
      </div>

      <div className="mt-3 flex items-start gap-2 rounded-2xl bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-ink">
        <Lightbulb className="mt-0.5 h-4.5 w-4.5 shrink-0 text-accent" />
        <span>
          <span className="font-bold text-accent">{L(lang, "مثال محلول", "Worked example")}: </span>
          {lang === "ar" ? law.exampleAr : law.exampleEn}
        </span>
      </div>

      <button type="button"
        onClick={() => setInputs(defaults)}
        className="mt-3 flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-sm font-bold text-dim">
        <RotateCcw className="h-4 w-4" />
        {L(lang, "إعادة قيم المثال", "Reset to the example values")}
      </button>
    </div>
  );
}
