// مجتمع الأسئلة — questions community.
//
// Students post questions about a subject's lessons and answer each
// other. The question's author can pin one answer as the best answer;
// pinning awards its author 15 points in the shared points pool
// (server-side, pinBestAnswer). Names carry the author's rank badge.
// All content is the students' own posts, read fresh from the server.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
BadgeCheck, ChevronLeft, ChevronRight, MessageCircleQuestion, Moon, Pin, Plus, Send, Sun, Users,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { SubjectPicker } from "./SubjectPicker";
import { RankBadge } from "./Rank";
import { AdminBadge } from "./AdminBadge";
import { UserAvatar } from "./UserAvatar";
import { localToday } from "./Games";
import {
gradeName, subjectName, t, type Lang,
} from "./i18n";

const FIELDS = actionFields<typeof Actions>();

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type QuestionRow = ApiResponse<typeof api, "listCommunityQuestions">["questions"][number];

export function CommunityScreen({ lang, theme, onToggleTheme, token, user, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: MeUser | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const queryClient = useQueryClient();
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
  const [openId, setOpenId] = useState<number | null>(null);
  const [asking, setAsking] = useState(false);
  const [filterBank, setFilterBank] = useState<string>("");
  const defaultGrade = user?.grade ?? "prim1";
  const [grade, setGrade] = useState(defaultGrade);
  const [subject, setSubject] = useState<string>("arabic");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [postError, setPostError] = useState(false);
  const [answerText, setAnswerText] = useState("");
  const [pinMsg, setPinMsg] = useState(false);

  const listQ = useQuery({
    queryKey: ["community", token, filterBank],
    queryFn: () => api.listCommunityQuestions({ token: token ?? "", bankId: filterBank || undefined }),
    enabled: Boolean(token) && openId === null,
  });

  const detailQ = useQuery({
    queryKey: ["communityQuestion", token, openId],
    queryFn: () => api.getCommunityQuestion({ token: token ?? "", id: openId ?? 0 }),
    enabled: Boolean(token) && openId !== null,
  });

  const postQM = useMutation({
    mutationFn: async () =>
      await api.postCommunityQuestion({ token: token ?? "", bankId: `${grade}-${subject}`, title: title.trim(), body: body.trim() }),
    onSuccess: (res) => {
      setTitle("");
      setBody("");
      setAsking(false);
      setPostError(false);
      void queryClient.invalidateQueries({ queryKey: ["community"] });
      setOpenId(res.id);
    },
    onError: () => setPostError(true),
  });

  const postAM = useMutation({
    mutationFn: async () =>
      await api.postCommunityAnswer({ token: token ?? "", questionId: openId ?? 0, body: answerText.trim() }),
    onSuccess: () => {
      setAnswerText("");
      void queryClient.invalidateQueries({ queryKey: ["communityQuestion"] });
      void queryClient.invalidateQueries({ queryKey: ["community"] });
    },
  });

  const pinM = useMutation({
    mutationFn: async (answerId: number) =>
      await api.pinBestAnswer({ token: token ?? "", questionId: openId ?? 0, answerId, today: localToday() }),
    onSuccess: (res) => {
      if (res.ok) {
        setPinMsg(true);
        void queryClient.invalidateQueries({ queryKey: ["communityQuestion"] });
        void queryClient.invalidateQueries({ queryKey: ["community"] });
        void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
        void queryClient.invalidateQueries({ queryKey: ["me"] });
      }
    },
  });

  const submitQuestion = () => {
    if (title.trim().length < 3 || body.trim().length < 3) {
      setPostError(true);
      return;
    }
    setPostError(false);
    postQM.mutate();
  };

  const detail = detailQ.data;

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button"
          onClick={() => { if (openId !== null) { setOpenId(null); setPinMsg(false); } else onClose(); }}
          aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Users className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{t(lang, "commTitle")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {openId === null && (
        <div>
          <div className="mb-4 rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <p className="text-sm leading-relaxed text-ink">{t(lang, "commDesc")}</p>
          </div>

          {!asking ? (
            <button type="button" onClick={() => setAsking(true)}
              className="mb-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-display font-bold text-white shadow-sm transition active:scale-[0.99]">
              <Plus className="h-5 w-5" /> {t(lang, "commAsk")}
            </button>
          ) : (
            <div className="mb-4 rounded-3xl border-2 border-line bg-surface p-4 shadow-sm" style={{ borderColor: "var(--accent)" }}>
              <SubjectPicker lang={lang} grade={grade} subject={subject}
                onChange={(g, s) => { setGrade(g); setSubject(s); }} />
              <div className="mt-4">
                <label className="mb-1 block text-sm font-bold" htmlFor="comm-title">{t(lang, "commTitleLabel")}</label>
                <input id="comm-title" {...FIELDS.postCommunityQuestion.title} value={title} onChange={(e) => setTitle(e.target.value)}
                  placeholder={t(lang, "commTitlePlaceholder")}
                  className="min-h-12 w-full rounded-2xl border border-line bg-bg px-3.5 text-sm font-bold text-ink outline-none focus:border-accent" />
              </div>
              <div className="mt-3">
                <label className="mb-1 block text-sm font-bold" htmlFor="comm-body">{t(lang, "commBodyLabel")}</label>
                <textarea id="comm-body" {...FIELDS.postCommunityQuestion.body} value={body} onChange={(e) => setBody(e.target.value)}
                  placeholder={t(lang, "commBodyPlaceholder")} rows={3}
                  className="w-full resize-none rounded-2xl border border-line bg-bg px-3.5 py-2.5 text-sm leading-relaxed text-ink outline-none focus:border-accent" />
              </div>
              {postError && (
                <p className="mt-2 text-sm font-bold" style={{ color: "var(--bad)" }} role="alert">{t(lang, "commPostError")}</p>
              )}
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={submitQuestion} disabled={postQM.isPending}
                  className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-bold text-white disabled:opacity-60">
                  <Send className="h-4.5 w-4.5" /> {t(lang, "commPost")}
                </button>
                <button type="button" onClick={() => { setAsking(false); setPostError(false); }}
                  className="flex min-h-12 items-center justify-center rounded-2xl border border-line bg-surface px-4 font-bold text-ink">
                  {t(lang, "commCancel")}
                </button>
              </div>
            </div>
          )}

          <div className="mb-3 flex items-center gap-2">
            <label className="text-sm font-bold text-dim" htmlFor="comm-filter">{t(lang, "pickSubject")}</label>
            <select id="comm-filter" value={filterBank} onChange={(e) => setFilterBank(e.target.value)}
              className="min-h-11 flex-1 rounded-xl border border-line bg-surface px-3 text-sm font-bold text-ink">
              <option value="">{t(lang, "commAllSubjects")}</option>
              {(listQ.data?.questions ?? []).reduce<string[]>((acc, q) => (acc.includes(q.bankId) ? acc : [...acc, q.bankId]), []).map((b) => (
                <option key={b} value={b}>{subjectName(b.split("-").slice(1).join("-"), lang)} · {gradeName(b.split("-")[0] ?? "", lang)}</option>
              ))}
            </select>
          </div>

          {listQ.isPending && <p className="py-8 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
          {listQ.error && (
            <div className="py-6 text-center">
              <p className="mb-3" style={{ color: "var(--bad)" }}>{t(lang, "loadError")}</p>
              <button type="button" onClick={() => void listQ.refetch()} className="rounded-xl bg-accent px-4 py-2.5 font-bold text-white">
                {t(lang, "retry")}
              </button>
            </div>
          )}
          {listQ.data && listQ.data.questions.length === 0 && (
            <p className="rounded-2xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
              {t(lang, "commEmpty")}
            </p>
          )}
          <div className="flex flex-col gap-2.5">
            {(listQ.data?.questions ?? []).map((q: QuestionRow) => (
              <button key={q.id} type="button" onClick={() => { setOpenId(q.id); setAnswerText(""); setPinMsg(false); }}
                className="rounded-3xl border border-line bg-surface p-4 text-start shadow-sm transition active:scale-[0.99]">
                <span className="flex items-start gap-2.5">
                  <UserAvatar source={{ name: q.authorName, avatarPreset: q.authorAvatarPreset, avatarUrl: null }} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-ink">
                      {q.authorName}
                      {q.authorIsAdmin && <AdminBadge lang={lang} />}
                      <RankBadge tier={q.authorRankTier} lang={lang} />
                      {q.mine && (
                        <span className="rounded-full bg-accentsoft px-2 py-0.5 text-[11px] font-black text-accent">{t(lang, "commMine")}</span>
                      )}
                    </span>
                    <span className="block text-xs text-dim">
                      {subjectName(q.subject, lang)} · {gradeName(q.grade, lang)}
                    </span>
                  </span>
                </span>
                <span className="mt-2 block font-display text-base font-bold leading-relaxed text-ink">{q.title}</span>
                <span className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-bold text-dim">
                  <span className="flex items-center gap-1">
                    <MessageCircleQuestion className="h-4 w-4" /> {t(lang, "commAnswersCount", { n: nf.format(q.answersCount) })}
                  </span>
                  {q.hasBest && (
                    <span className="flex items-center gap-1 rounded-full px-2 py-0.5" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                      <BadgeCheck className="h-3.5 w-3.5" /> {t(lang, "commHasBest")}
                    </span>
                  )}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {openId !== null && (
        <div>
          {detailQ.isPending && <p className="py-8 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
          {detailQ.error && (
            <div className="py-6 text-center">
              <p className="mb-3" style={{ color: "var(--bad)" }}>{t(lang, "loadError")}</p>
              <button type="button" onClick={() => void detailQ.refetch()} className="rounded-xl bg-accent px-4 py-2.5 font-bold text-white">
                {t(lang, "retry")}
              </button>
            </div>
          )}
          {detail && (
            <div>
              <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
                <div className="flex items-start gap-2.5">
                  <UserAvatar source={{ name: detail.question.authorName, avatarPreset: detail.question.authorAvatarPreset, avatarUrl: null }} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-ink">
                      {detail.question.authorName}
                      {detail.question.authorIsAdmin && <AdminBadge lang={lang} />}
                      <RankBadge tier={detail.question.authorRankTier} lang={lang} />
                    </p>
                    <p className="text-xs text-dim">
                      {subjectName(detail.question.subject, lang)} · {gradeName(detail.question.grade, lang)}
                    </p>
                  </div>
                </div>
                <h2 className="mt-3 font-display text-lg font-bold leading-relaxed text-ink">{detail.question.title}</h2>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-loose text-ink">{detail.question.body}</p>
              </div>

              <h3 className="mb-2.5 mt-5 font-display text-base font-bold">
                {t(lang, "commAnswersCount", { n: nf.format(detail.answers.length) })}
              </h3>
              {pinMsg && (
                <p className="mb-3 flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }} role="status">
                  <BadgeCheck className="h-5 w-5" /> {t(lang, "commPinnedDone")}
                </p>
              )}
              {detail.answers.length === 0 && (
                <p className="rounded-2xl border border-dashed border-line bg-surface p-4 text-center text-sm text-dim">
                  {t(lang, "commNoAnswers")}
                </p>
              )}
              <div className="flex flex-col gap-2.5">
                {detail.answers.map((a) => (
                  <div key={a.id} className="rounded-3xl border bg-surface p-4 shadow-sm"
                    style={a.isBest ? { borderColor: "var(--good)", borderWidth: 2 } : { borderColor: "var(--border)" }}>
                    <div className="flex items-start gap-2.5">
                      <UserAvatar source={{ name: a.authorName, avatarPreset: a.authorAvatarPreset, avatarUrl: null }} size={34} />
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-ink">
                          {a.authorName}
                          {a.authorIsAdmin && <AdminBadge lang={lang} />}
                          <RankBadge tier={a.authorRankTier} lang={lang} />
                          {a.isBest && (
                            <span className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-black" style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                              <BadgeCheck className="h-3.5 w-3.5" /> {t(lang, "commBest")}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-loose text-ink">{a.body}</p>
                    {detail.question.canPin && !a.isBest && !a.mine && (
                      <button type="button" onClick={() => pinM.mutate(a.id)} disabled={pinM.isPending}
                        className="mt-3 flex min-h-10 items-center gap-1.5 rounded-xl px-3.5 text-sm font-bold text-white disabled:opacity-60"
                        style={{ background: "var(--good)" }}>
                        <Pin className="h-4 w-4" /> {t(lang, "commPin")}
                      </button>
                    )}
                    {pinM.isError && (
                      <p className="mt-2 text-sm font-bold" style={{ color: "var(--bad)" }}>{t(lang, "loadError")}</p>
                    )}
                  </div>
                ))}
              </div>

              <form className="mt-5 rounded-3xl border border-line bg-surface p-4 shadow-sm"
                onSubmit={(e) => { e.preventDefault(); if (answerText.trim().length >= 2) postAM.mutate(); }}>
                <label className="mb-1.5 block text-sm font-bold" htmlFor="comm-answer">{t(lang, "commPostAnswer")}</label>
                <textarea id="comm-answer" {...FIELDS.postCommunityAnswer.body} value={answerText} onChange={(e) => setAnswerText(e.target.value)}
                  placeholder={t(lang, "commAnswerPlaceholder")} rows={3}
                  className="w-full resize-none rounded-2xl border border-line bg-bg px-3.5 py-2.5 text-sm leading-relaxed text-ink outline-none focus:border-accent" />
                <button type="submit" disabled={answerText.trim().length < 2 || postAM.isPending}
                  className="mt-2.5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-bold text-white disabled:opacity-60">
                  <Send className="h-4.5 w-4.5" /> {t(lang, "commPostAnswer")}
                </button>
                {postAM.isError && (
                  <p className="mt-2 text-sm font-bold" style={{ color: "var(--bad)" }}>{t(lang, "loadError")}</p>
                )}
              </form>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
