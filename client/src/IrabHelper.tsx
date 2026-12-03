// مساعد إعراب عربي — Arabic sentence parsing (i'rab) helper.
//
// The student types any Arabic sentence and the helper parses EVERY
// word of it the school way: the word's full grammatical role with
// its case marker (فاعل مرفوع وعلامة رفعه الضمة…), a one-sentence
// plain reason WHY the word carries that role in this sentence, then
// a walk-through of how the sentence is built and one golden grammar
// rule it teaches. The parse itself is done server-side
// (api.irabSentence, one inference call over the student's own
// sentence — stateless, nothing is stored). The screen is bilingual
// inline like the other recent feature screens; the sentence input
// and the parsed words are always Arabic (dir=rtl), whatever the UI
// language is.

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
BookOpen, ChevronLeft, ChevronRight, GraduationCap, Loader2, Moon,
RotateCcw, Sparkles, SpellCheck, Sun,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { t, type Lang } from "./i18n";

const FIELDS = actionFields<typeof Actions>();

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

type IrabResult = ApiResponse<typeof api, "irabSentence">;

// Ready-made practice sentences (standard school-curriculum shapes:
// a plain verbal sentence, إنّ, كان, a negation with لم, a sentence
// with a حال and a ظرف). Tapping one fills the box — the student can
// parse it as-is or edit it first.
const EXAMPLES: { label: string; sentence: string }[] = [
  { label: "جملة فعلية بسيطة", sentence: "كتبَ الطالبُ الدرسَ في الدفترِ" },
  { label: "إنَّ وأخواتها", sentence: "إنَّ العلمَ نافعٌ للإنسانِ" },
  { label: "كان وأخواتها", sentence: "كانَ الجوُّ جميلًا والشمسُ مشرقةً" },
  { label: "نفي وجزم", sentence: "لمْ يُهملِ المجتهدُ واجبَهُ أبدًا" },
  { label: "حال وظرف", sentence: "عادَ الجيشُ منتصرًا صباحًا" },
  { label: "مبتدأ وخبر", sentence: "المكتبةُ واسعةٌ وهادئةٌ" },
];

export function IrabScreen({ lang, theme, onToggleTheme, token, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;

  const [draft, setDraft] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<IrabResult | null>(null);
  const [actionError, setActionError] = useState(false);

  const parseMut = useMutation({
    mutationFn: async (): Promise<IrabResult> => await api.irabSentence({
      token: token ?? "", lang, sentence: draft.trim(),
    }),
    onSuccess: (res) => { setActionError(false); setResult(res); },
    onError: () => setActionError(true),
  });

  const submit = () => {
    const s = draft.trim();
    if (s.split(/\s+/).filter(Boolean).length < 2) {
      setFormError(L(lang, "اكتب جملة عربية كاملة من كلمتين على الأقل عشان نقدر نعربها.", "Write a full Arabic sentence of at least two words so we can parse it."));
      return;
    }
    if (!/[؀-ۿ]/.test(s)) {
      setFormError(L(lang, "المساعد ده للإعراب العربي — اكتب الجملة بالعربية.", "This helper parses Arabic — write the sentence in Arabic."));
      return;
    }
    setFormError(null);
    parseMut.mutate();
  };

  const resetAll = () => {
    setResult(null);
    setDraft("");
    setFormError(null);
    setActionError(false);
  };

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <SpellCheck className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "مساعد إعراب عربي", "Arabic I'rab Helper")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {!token && (
        <p className="mb-4 rounded-2xl border border-dashed border-line bg-surface p-4 text-center text-sm text-dim">
          {L(lang, "سجّل دخولك بحسابك عشان تستخدم مساعد الإعراب.", "Sign in with your account to use the I'rab helper.")}
        </p>
      )}

      {!result && (
        <div>
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-ink">
              {L(lang,
                "اكتب أي جملة عربية، والمساعد هيعرب لك كل كلمة فيها إعرابًا كاملًا زي المدرسة بالضبط: وظيفتها النحوية وعلامة إعرابها، وكمان سبب الإعراب بجملة بسيطة — عشان تفهم ليه الكلمة أخدت الإعراب ده، مش تحفظه وخلاص.",
                "Type any Arabic sentence and the helper parses every word in it, exactly the school way: its grammatical role and case marker, plus the reason for that role in one simple sentence — so you understand why the word is parsed that way instead of just memorising it.")}
            </p>
          </div>

          <p className="mb-2 text-sm font-bold text-ink">
            {L(lang, "جرّب جملة جاهزة:", "Try a ready-made sentence:")}
          </p>
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={L(lang, "جمل جاهزة للتدريب", "Ready-made practice sentences")}>
            {EXAMPLES.map((ex) => (
              <button key={ex.sentence} type="button" aria-pressed={draft.trim() === ex.sentence}
                onClick={() => { setDraft(ex.sentence); if (formError) setFormError(null); }}
                className="min-h-10 rounded-full border-2 px-3.5 text-sm font-bold"
                style={draft.trim() === ex.sentence
                  ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
                  : { borderColor: "var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
                {ex.label}
              </button>
            ))}
          </div>

          <label className="mb-2 block text-sm font-bold text-ink" htmlFor="irab-sentence">
            {L(lang, "الجملة اللي عايز تعربها", "The sentence you want parsed")}
          </label>
          <textarea id="irab-sentence" {...FIELDS.irabSentence.sentence} value={draft}
            onChange={(e) => { setDraft(e.target.value); if (formError) setFormError(null); }}
            placeholder={L(lang, "مثال: نجحَ الطالبُ المجتهدُ في الامتحانِ", "Example: نجحَ الطالبُ المجتهدُ في الامتحانِ")}
            rows={3} dir="rtl" lang="ar"
            className="w-full rounded-2xl border border-line bg-surface p-3.5 text-base leading-loose text-ink shadow-sm outline-none placeholder:text-dim focus:border-accent" />

          {formError && <p className="mt-3 text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">{formError}</p>}
          {actionError && (
            <p className="mt-3 text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">
              {L(lang, "حصلت مشكلة في الإعراب — جرّب تاني، ولو الجملة طويلة قصّرها شوية.", "Something went wrong with the parsing — try again, and if the sentence is long, shorten it a little.")}
            </p>
          )}

          <button type="button" onClick={submit} disabled={!token || parseMut.isPending}
            className="mt-4 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display text-base font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-60">
            {parseMut.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <SpellCheck className="h-5 w-5" />}
            {parseMut.isPending
              ? L(lang, "بنعرب الجملة…", "Parsing the sentence…")
              : L(lang, "اعرب الجملة", "Parse the sentence")}
          </button>
        </div>
      )}

      {result && (
        <div>
          {/* The sentence itself + its kind */}
          <section className="pop-in rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-xs font-bold text-dim">{L(lang, "جملتك", "Your sentence")}</p>
            <p className="mt-1.5 text-lg font-bold leading-loose text-ink" dir="rtl" lang="ar">{result.sentence}</p>
            {result.kind && (
              <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-accentsoft px-3 py-1 text-xs font-bold text-accent">
                <BookOpen className="h-3.5 w-3.5" /> {result.kind}
              </p>
            )}
          </section>

          {/* Word-by-word parse */}
          <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
              <SpellCheck className="h-5 w-5 text-accent" />
              {L(lang, "إعراب الجملة كلمة كلمة", "The parse, word by word")}
            </h2>
            <div className="mt-3 flex flex-col gap-2.5">
              {result.words.map((w, i) => (
                <div key={i} className="rounded-2xl border border-line p-3.5">
                  <p className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    <span className="font-display text-lg font-black leading-snug text-ink" dir="rtl" lang="ar">{w.word}</span>
                    <span className="text-xs font-bold text-dim">{i + 1}</span>
                  </p>
                  <p className="mt-1.5 text-sm font-bold leading-relaxed" style={{ color: "var(--accent)" }}>{w.role}</p>
                  {w.reason && (
                    <p className="mt-1 text-sm leading-relaxed text-dim">
                      <span className="font-bold text-ink">{L(lang, "ليه؟ ", "Why? ")}</span>
                      {w.reason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* How the sentence is built */}
          {result.summary && (
            <section className="mt-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
                <GraduationCap className="h-5 w-5 text-accent" />
                {L(lang, "إزاي الجملة مبنية؟", "How is the sentence built?")}
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-loose text-ink">{result.summary}</p>
            </section>
          )}

          {/* The golden rule */}
          {result.rule && (
            <section className="mt-4 rounded-3xl border p-4 shadow-sm"
              style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
              <h2 className="flex items-center gap-2 font-display text-base font-black" style={{ color: "var(--gold)" }}>
                <Sparkles className="h-5 w-5" />
                {L(lang, "القاعدة الذهبية من الجملة دي", "The golden rule from this sentence")}
              </h2>
              <p className="mt-2 text-sm font-bold leading-loose text-ink">{result.rule}</p>
            </section>
          )}

          <button type="button" onClick={resetAll}
            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
            <RotateCcw className="h-5 w-5" />
            {L(lang, "جملة جديدة", "A new sentence")}
          </button>
        </div>
      )}
    </main>
  );
}
