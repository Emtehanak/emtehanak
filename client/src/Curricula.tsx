// قسم المناهج — Curricula section.
//
// Organized stage → grade → subject, mirroring the exams flow. For each
// subject it shows the curriculum units as covered by the platform's own
// question bank (via the `getBankUnits` action) and links out to the
// official free sources only: the Egyptian Ministry of Education e-library
// (the official textbook PDF opens on the Ministry's own site) and the
// Egyptian Knowledge Bank. No external book files are hosted here.

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
BookOpen, ChevronLeft, ChevronRight, ExternalLink, GraduationCap,
Landmark, Library, ListOrdered, Globe, Volume2,
} from "lucide-react";
import { api } from "./api";
import { AudioExplainButton } from "./AudioExplain";
import {
GRADE_SUBJECTS, STAGES, gradeName, stageName, stageQuestionCount,
subjectName, t, type DictKey, type Lang, type StageId,
} from "./i18n";
import primImg from "./assets/prim.jpg";
import prepImg from "./assets/prep.jpg";
import secImg from "./assets/sec.jpg";

const STAGE_IMAGES: Record<StageId, string> = { prim: primImg, prep: prepImg, sec: secImg };

interface OfficialSource {
  nameKey: DictKey;
  descKey: DictKey;
  url: string;
  icon: typeof BookOpen;
}

// Official, free sources only — every URL verified against the live site.
const OFFICIAL_SOURCES: OfficialSource[] = [
  {
    nameKey: "srcMoeLibrary",
    descKey: "srcMoeLibraryDesc",
    url: "https://studentbooks.moe.gov.eg/",
    icon: BookOpen,
  },
  {
    nameKey: "srcMoeBooks",
    descKey: "srcMoeBooksDesc",
    url: "https://ellibrary.moe.gov.eg/books/",
    icon: Library,
  },
  {
    nameKey: "srcMoeTextbooks",
    descKey: "srcMoeTextbooksDesc",
    url: "https://moe.gov.eg/ar/general-administration-of-computer/textbooks",
    icon: Landmark,
  },
  {
    nameKey: "srcEkb",
    descKey: "srcEkbDesc",
    url: "https://www.ekb.eg",
    icon: Globe,
  },
];

type CFlow =
  | { step: "stages" }
  | { step: "grades"; stage: StageId }
  | { step: "subjects"; stage: StageId; grade: string }
  | { step: "detail"; stage: StageId; grade: string; subject: string };

function numFmt(lang: Lang): Intl.NumberFormat {
  return new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
}

function SubjectDetail({ grade, subject, lang }: { grade: string; subject: string; lang: Lang }) {
  const bankId = `${grade}-${subject}`;
  const unitsQ = useQuery({
    queryKey: ["bankUnits", bankId],
    queryFn: () => api.getBankUnits({ bankId }),
  });
  const units = unitsQ.data?.units ?? [];
  const topicsQ = useQuery({
    queryKey: ["bankTopics", bankId],
    queryFn: () => api.getBankTopics({ bankId }),
  });
  const topics = topicsQ.data?.topics ?? [];
  // Audio rows: the bank's topics; for banks whose topic list comes back
  // empty, fall back to the curriculum units so the «اسمع شرح الموضوع»
  // button still appears on every subject page.
  const audioTopics = topics.length > 0 ? topics : units;
  const nf = numFmt(lang);

  return (
    <div>
      {/* Audio explanations FIRST on the subject page, so the
          «اسمع شرح الموضوع» button is found without scrolling past
          the whole study plan. */}
      {(topicsQ.isPending || unitsQ.isPending || audioTopics.length > 0) && (
        <section className="mb-6" aria-label={t(lang, "audioSectionTitle")}>
          <h2 className="mb-1 flex items-center gap-2 font-display text-lg font-bold">
            <Volume2 className="h-5 w-5 text-accent" /> {t(lang, "audioSectionTitle")}
          </h2>
          <p className="mb-2.5 text-sm leading-relaxed text-dim">{t(lang, "audioSectionDesc")}</p>
          {(topicsQ.isPending || unitsQ.isPending) && audioTopics.length === 0 && (
            <p className="py-3 text-center text-dim">{t(lang, "loadingQuestions")}</p>
          )}
          <div className="flex flex-col gap-2">
            {audioTopics.map((topic) => (
              <div key={topic.name} className="rounded-2xl border border-line bg-surface px-4 py-3 shadow-sm">
                <div className="mb-2 flex items-center gap-3">
                  <span className="min-w-0 flex-1 truncate font-bold text-ink">{topic.name}</span>
                  <span className="shrink-0 text-xs font-bold text-dim">{t(lang, "questionsCount", { n: nf.format(topic.count) })}</span>
                </div>
                <AudioExplainButton bankId={bankId} topic={topic.name} lang={lang} />
              </div>
            ))}
          </div>
        </section>
      )}

      <section aria-label={t(lang, "planTitle")}>
        <h2 className="mb-2 flex items-center gap-2 font-display text-lg font-bold">
          <ListOrdered className="h-5 w-5 text-accent" /> {t(lang, "planTitle")}
        </h2>
        {unitsQ.isPending && <p className="py-4 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
        {unitsQ.data && units.length > 0 && (
          <>
            <div className="flex flex-col gap-2">
              {units.map((u, i) => (
                <div key={u.name} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-sm">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accentsoft font-display text-sm font-black text-accent">
                    {nf.format(i + 1)}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-bold text-ink">{u.name}</span>
                  <span className="shrink-0 text-xs font-bold text-dim">{t(lang, "questionsCount", { n: nf.format(u.count) })}</span>
                </div>
              ))}
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-dim">{t(lang, "planUnitsNote")}</p>
          </>
        )}
        {unitsQ.data && units.length === 0 && (
          <p className="rounded-2xl border border-dashed border-line bg-surface p-4 text-sm leading-relaxed text-dim">
            {t(lang, "planNoUnits")}
          </p>
        )}
      </section>

      <section className="mt-6" aria-label={t(lang, "officialSources")}>
        <h2 className="mb-2.5 font-display text-lg font-bold">{t(lang, "officialSources")}</h2>
        <div className="flex flex-col gap-2.5">
          {OFFICIAL_SOURCES.map((s) => (
            <a key={s.url} href={s.url} target="_blank" rel="noreferrer"
              className="flex items-start gap-3 rounded-3xl border border-line bg-surface p-4 shadow-sm transition active:scale-[0.99]">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accentsoft text-accent">
                <s.icon className="h-5.5 w-5.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display font-bold leading-snug text-ink">{t(lang, s.nameKey)}</span>
                <span className="mt-0.5 block text-sm leading-relaxed text-dim">{t(lang, s.descKey)}</span>
                <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-accentsoft px-2.5 py-1 text-xs font-bold text-accent">
                  {t(lang, "officialFree")}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1 pt-1 text-sm font-bold text-accent">
                {t(lang, "openSource")} <ExternalLink className="h-4 w-4" />
              </span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}

export function CurriculaSection({ lang }: { lang: Lang }) {
  const [flow, setFlow] = useState<CFlow>({ step: "stages" });
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const FwdIcon = lang === "ar" ? ChevronLeft : ChevronRight;
  const nf = numFmt(lang);

  const back = () => {
    if (flow.step === "detail") setFlow({ step: "subjects", stage: flow.stage, grade: flow.grade });
    else if (flow.step === "subjects") setFlow({ step: "grades", stage: flow.stage });
    else if (flow.step === "grades") setFlow({ step: "stages" });
  };

  const title =
    flow.step === "stages" ? t(lang, "curricula")
    : flow.step === "grades" ? stageName(flow.stage, lang)
    : flow.step === "subjects" ? gradeName(flow.grade, lang)
    : `${subjectName(flow.subject, lang)} · ${gradeName(flow.grade, lang)}`;

  return (
    <div>
      <div className="mb-3 mt-2 flex items-center gap-2">
        {flow.step !== "stages" && (
          <button type="button" onClick={back} aria-label={t(lang, "back")}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
            <BackIcon className="h-5 w-5" />
          </button>
        )}
        <h1 className="min-w-0 flex-1 truncate font-display text-xl font-bold">{title}</h1>
      </div>

      {flow.step === "stages" && (
        <>
          <section className="interior-hero world-hero mb-4 min-h-52">
            <div className="hero-aurora absolute inset-0" aria-hidden="true" />
            <span className="hero-orb" style={{ width: 110, height: 110, top: -45, insetInlineEnd: -25, background: "rgba(140,220,255,.35)" }} aria-hidden="true" />
            <div className="relative flex items-center gap-3 p-5">
              <span className="icon-medallion h-14 w-14 shrink-0" style={{ background: "linear-gradient(135deg, rgba(255,255,255,.32), rgba(255,255,255,.12))", border: "1px solid rgba(255,255,255,.4)" }}><BookOpen className="h-7 w-7" /></span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-2xl font-black leading-tight">{t(lang, "curricula")}</p>
                <p className="mt-1 text-sm leading-relaxed text-white/85">{t(lang, "curriculaDesc")}</p>
              </div>
            </div>
          </section>
          <div className="flex flex-col gap-3.5">
            {STAGES.map((s) => {
              const grades = s.grades;
              const subjectTotal = grades.reduce((n, g) => n + (GRADE_SUBJECTS[g]?.length ?? 0), 0);
              return (
                <button key={s.id} type="button" onClick={() => setFlow({ step: "grades", stage: s.id })}
                  aria-label={stageName(s.id, lang)}
                  className="world-tile group block w-full overflow-hidden rounded-[2.2rem] border border-white/40 bg-surface text-start shadow-2xl transition active:scale-[0.99]">
                  <div className="relative h-52 w-full overflow-hidden sm:h-60">
                    <img src={STAGE_IMAGES[s.id]} alt="" className="h-full w-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
                    <div className="absolute bottom-2 start-4 end-4 flex items-end justify-between">
                      <span className="font-display text-xl font-bold text-white drop-shadow">{stageName(s.id, lang)}</span>
                      <span className="flex items-center gap-1 rounded-full bg-black/35 px-2.5 py-1 text-xs font-bold text-white">
                        <GraduationCap className="h-3.5 w-3.5" />
                        {t(lang, "gradesCount", { n: grades.length })}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between px-4 py-3">
                    <span className="text-sm text-dim">
                      {t(lang, "subjectsCount", { n: subjectTotal })} · {t(lang, "questionsCount", { n: nf.format(stageQuestionCount(s.id)) })}
                    </span>
                    <FwdIcon className="h-5 w-5 text-accent" />
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}

      {flow.step === "grades" && (
        <div className="journey-path grid grid-cols-2 gap-3 ps-1">
          {(STAGES.find((s) => s.id === flow.stage)?.grades ?? []).map((g) => (
            <button key={g} type="button" onClick={() => setFlow({ step: "subjects", stage: flow.stage, grade: g })}
              className="level-node flex min-h-32 w-full flex-col items-start justify-between gap-3 rounded-[2rem] border border-line bg-surface p-4 text-start shadow-xl transition active:scale-[0.98]">
              <span className="font-display font-bold text-ink">{gradeName(g, lang)}</span>
              <span className="flex items-center gap-2 text-sm text-dim">
                {t(lang, "subjectsCount", { n: GRADE_SUBJECTS[g]?.length ?? 0 })}
                <FwdIcon className="h-5 w-5 text-accent" />
              </span>
            </button>
          ))}
        </div>
      )}

      {flow.step === "subjects" && (
        <div className="grid grid-cols-2 gap-3">
          {(GRADE_SUBJECTS[flow.grade] ?? []).map((sub) => (
            <button key={sub} type="button"
              onClick={() => setFlow({ step: "detail", stage: flow.stage, grade: flow.grade, subject: sub })}
              className="level-node flex min-h-32 items-end justify-between gap-2 rounded-[2rem] border border-line bg-surface p-4 text-start shadow-xl transition active:scale-[0.98]">
              <span className="font-display font-bold text-ink">{subjectName(sub, lang)}</span>
              <FwdIcon className="h-5 w-5 shrink-0 text-accent" />
            </button>
          ))}
        </div>
      )}

      {flow.step === "detail" && <SubjectDetail grade={flow.grade} subject={flow.subject} lang={lang} />}
    </div>
  );
}
