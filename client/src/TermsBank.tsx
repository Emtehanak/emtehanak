// بنك المصطلحات لكل مادة — subject terms bank.
//
// The student picks a grade and subject and gets that subject's key
// curriculum terms (client/src/termsData.ts — built-in reference
// content with an Arabic and an English name, definition and example
// for every term). A search box filters the terms live (both
// languages, names and definitions), and the star on each card saves
// the term to the student's favourites — stored server-side against
// the account (getTermFavorites / toggleTermFavorite), so favourites
// follow the student across devices. A «كل مفضلتي» view gathers the
// starred terms of every subject in one review list.

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
BookMarked, ChevronLeft, ChevronRight, Lightbulb, Moon, Search, Star, Sun, X,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { SubjectPicker } from "./SubjectPicker";
import { ALL_TERMS, termsForSubject, type TermEntry } from "./termsData";
import { subjectName, t, type Lang } from "./i18n";

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;

type View = "all" | "favs" | "allfavs";

export function TermsBankScreen({ lang, theme, onToggleTheme, token, user, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: MeUser | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [grade, setGrade] = useState(user?.grade ?? "prim1");
  const [subject, setSubject] = useState<string>("arabic");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>("all");
  const [signInMsg, setSignInMsg] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const favsQ = useQuery({
    queryKey: ["termFavorites", token],
    queryFn: () => api.getTermFavorites({ token: token ?? "" }),
    enabled: Boolean(token),
  });
  const favSet = useMemo(
    () => new Set(favsQ.data?.favorites ?? []),
    [favsQ.data],
  );

  const toggleM = useMutation({
    mutationFn: async (termId: string) =>
      await api.toggleTermFavorite({ token: token ?? "", termId }),
    onMutate: async (termId: string) => {
      // Optimistic star flip; rolled back by the refetch on error.
      await queryClient.cancelQueries({ queryKey: ["termFavorites", token] });
      const prev = queryClient.getQueryData<{ favorites: string[] }>(["termFavorites", token]);
      const cur = prev?.favorites ?? [];
      queryClient.setQueryData(["termFavorites", token], {
        favorites: cur.includes(termId) ? cur.filter((x) => x !== termId) : [...cur, termId],
      });
      return { prev };
    },
    onError: (_err, _termId, context) => {
      if (context?.prev) queryClient.setQueryData(["termFavorites", token], context.prev);
      setSaveError(true);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["termFavorites", token] });
    },
  });

  const onStar = (term: TermEntry) => {
    setSaveError(false);
    if (!token) {
      setSignInMsg(true);
      return;
    }
    toggleM.mutate(term.id);
  };

  const matches = (term: TermEntry): boolean => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [term.termAr, term.termEn, term.defAr, term.defEn, term.exampleAr, term.exampleEn]
      .some((s) => s.toLowerCase().includes(q));
  };

  const subjectTerms = useMemo(() => termsForSubject(subject), [subject]);
  const visible: TermEntry[] = useMemo(() => {
    if (view === "allfavs") {
      return ALL_TERMS.filter((x) => favSet.has(x.id)).filter(matches);
    }
    const base = view === "favs" ? subjectTerms.filter((x) => favSet.has(x.id)) : subjectTerms;
    return base.filter(matches);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, subjectTerms, favSet, query]);

  const subjectFavCount = subjectTerms.filter((x) => favSet.has(x.id)).length;

  const viewChips: { key: View; label: string }[] = [
    { key: "all", label: t(lang, "termsAll") },
    { key: "favs", label: t(lang, "termsFavsOnly") },
    { key: "allfavs", label: t(lang, "termsAllSubjectsFavs") },
  ];

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <BookMarked className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{t(lang, "termsTitle")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
        <p className="text-sm leading-relaxed text-ink">{t(lang, "termsDesc")}</p>
        <p className="mt-2.5 flex flex-wrap items-center gap-2 text-sm font-bold text-dim">
          <span className="rounded-full bg-accentsoft px-3 py-1 text-accent">
            {subjectName(subject, lang)} · {t(lang, "termsCount", { n: subjectTerms.length })}
          </span>
          {token && (
            <span className="flex items-center gap-1 rounded-full px-3 py-1" style={{ background: "var(--gold-soft)", color: "var(--gold)" }}>
              <Star className="h-4 w-4" fill="currentColor" />
              {t(lang, "termsFavCount", { n: favSet.size })}
            </span>
          )}
        </p>
      </div>

      <SubjectPicker lang={lang} grade={grade} subject={subject}
        onChange={(g, s) => { setGrade(g); setSubject(s); if (view === "allfavs") setView("all"); }} />

      {/* ---- search ---- */}
      <div className="relative mt-5">
        <Search className="pointer-events-none absolute top-1/2 h-5 w-5 -translate-y-1/2 text-dim" style={{ insetInlineStart: "0.9rem" }} />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder={t(lang, "termsSearchPh")} aria-label={t(lang, "termsSearchLabel")}
          className="min-h-12 w-full rounded-2xl border-2 border-line bg-surface py-2.5 pe-11 text-base text-ink outline-none transition focus:border-[var(--accent)]"
          style={{ paddingInlineStart: "2.7rem" }} />
        {query && (
          <button type="button" onClick={() => setQuery("")} aria-label={t(lang, "termsSearchLabel")}
            className="absolute top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-dim"
            style={{ insetInlineEnd: "0.45rem" }}>
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* ---- view filter ---- */}
      <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label={t(lang, "termsTitle")}>
        {viewChips.map((chip) => (
          <button key={chip.key} type="button" role="radio" aria-checked={view === chip.key}
            onClick={() => setView(chip.key)}
            className="min-h-11 rounded-full border-2 px-4 text-sm font-bold"
            style={view === chip.key
              ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
              : { borderColor: "var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
            {chip.label}
            {chip.key === "favs" && subjectFavCount > 0 ? ` (${subjectFavCount})` : ""}
            {chip.key === "allfavs" && favSet.size > 0 ? ` (${favSet.size})` : ""}
          </button>
        ))}
      </div>

      {!token && (
        <p className="mt-3 rounded-2xl bg-accentsoft px-3.5 py-2.5 text-sm leading-relaxed text-ink">
          {t(lang, "termsSignInHint")}
        </p>
      )}
      {signInMsg && !token && (
        <p className="mt-2 text-center text-sm font-bold" role="status" style={{ color: "var(--bad)" }}>
          {t(lang, "termsSignInHint")}
        </p>
      )}
      {saveError && (
        <p className="mt-2 text-center text-sm font-bold" role="status" style={{ color: "var(--bad)" }}>
          {t(lang, "loadError")}
        </p>
      )}

      <p className="mb-2.5 mt-5 text-sm font-bold text-dim" role="status">
        {t(lang, "termsCount", { n: visible.length })}
        {view !== "allfavs" && <> · {subjectName(subject, lang)}</>}
      </p>

      {visible.length === 0 && (
        <p className="rounded-2xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {view === "all"
            ? t(lang, "termsEmptySearch")
            : view === "favs"
              ? (query ? t(lang, "termsEmptySearch") : t(lang, "termsEmptyFavs"))
              : (query ? t(lang, "termsEmptySearch") : t(lang, "termsEmptyFavs"))}
        </p>
      )}

      <div className="flex flex-col gap-3">
        {visible.map((term) => {
          const isFav = favSet.has(term.id);
          const mainName = lang === "ar" ? term.termAr : term.termEn;
          const otherName = lang === "ar" ? term.termEn : term.termAr;
          return (
            <article key={term.id} className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <div className="flex items-start gap-2.5">
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-lg font-black leading-snug text-ink">{mainName}</h2>
                  <p className="mt-0.5 text-sm font-semibold text-dim" dir="auto">{otherName}</p>
                </div>
                {view === "allfavs" && (
                  <span className="shrink-0 rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">
                    {subjectName(term.subject, lang)}
                  </span>
                )}
                <button type="button" onClick={() => onStar(term)}
                  aria-label={isFav ? t(lang, "termsRemoveFav", { term: mainName }) : t(lang, "termsAddFav", { term: mainName })}
                  aria-pressed={isFav}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition active:scale-95"
                  style={isFav
                    ? { borderColor: "var(--gold)", background: "var(--gold-soft)", color: "var(--gold)" }
                    : { borderColor: "var(--border)", color: "var(--dim)", background: "var(--bg)" }}>
                  <Star className="h-5.5 w-5.5" fill={isFav ? "currentColor" : "none"} />
                </button>
              </div>
              <p className="mt-2 text-[15px] leading-loose text-ink">
                {lang === "ar" ? term.defAr : term.defEn}
              </p>
              <p className="mt-1 text-sm leading-loose text-dim">
                {lang === "ar" ? term.defEn : term.defAr}
              </p>
              <p className="mt-3 flex items-start gap-2 rounded-2xl bg-bg px-3.5 py-2.5 text-sm leading-relaxed text-ink">
                <Lightbulb className="mt-0.5 h-4.5 w-4.5 shrink-0 text-accent" />
                <span>
                  <span className="font-bold text-accent">{t(lang, "termsExample")}: </span>
                  {lang === "ar" ? term.exampleAr : term.exampleEn}
                </span>
              </p>
            </article>
          );
        })}
      </div>
    </main>
  );
}
