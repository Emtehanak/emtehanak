// Stage / grade / subject picker shared by the study tools (learning
// path, exam-night mode, community ask form). Mirrors the flashcards
// picker's look: stage chips, grade chips, then a subject grid.

import {
GRADE_SUBJECTS, STAGES, gradeName, stageName, stageOfGrade, subjectName,
t, type Lang, type StageId,
} from "./i18n";

export function SubjectPicker({ lang, grade, subject, onChange }: {
  lang: Lang;
  grade: string;
  subject: string;
  onChange: (grade: string, subject: string) => void;
}) {
  const stage: StageId = stageOfGrade(grade);
  const grades = STAGES.find((s) => s.id === stage)?.grades ?? [];
  const subjects = GRADE_SUBJECTS[grade] ?? [];
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-2" role="radiogroup" aria-label={t(lang, "yourStage")}>
        {STAGES.map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={stage === s.id}
            onClick={() => {
              const g = s.grades[0] ?? grade;
              onChange(g, (GRADE_SUBJECTS[g] ?? ["arabic"])[0] ?? "arabic");
            }}
            className="min-h-11 rounded-full border-2 px-4 font-bold"
            style={stage === s.id
              ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
              : { borderColor: "var(--border)", color: "var(--ink)" }}>
            {stageName(s.id, lang)}
          </button>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap gap-2" role="radiogroup" aria-label={t(lang, "yourGrade")}>
        {grades.map((g) => (
          <button key={g} type="button" role="radio" aria-checked={grade === g}
            onClick={() => onChange(g, (GRADE_SUBJECTS[g] ?? ["arabic"])[0] ?? "arabic")}
            className="min-h-11 rounded-full border-2 px-3.5 text-sm font-bold"
            style={grade === g
              ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
              : { borderColor: "var(--border)", color: "var(--ink)" }}>
            {gradeName(g, lang)}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label={t(lang, "pickSubject")}>
        {subjects.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={subject === s}
            onClick={() => onChange(grade, s)}
            className="flex min-h-12 items-center justify-center rounded-2xl border-2 px-3 font-bold"
            style={subject === s
              ? { borderColor: "var(--accent)", background: "var(--accent-soft)", color: "var(--accent)" }
              : { borderColor: "var(--border)", color: "var(--ink)", background: "var(--surface)" }}>
            {subjectName(s, lang)}
          </button>
        ))}
      </div>
    </div>
  );
}
