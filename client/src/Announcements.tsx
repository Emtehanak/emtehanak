// الإعلانات والمسابقات الرسمية — official announcements & contests
// published by the admin. The signed-in student sees everything the
// admin published for all students plus the posts for exactly their
// grade (the server filters), newest first. A contest carries its
// prize and an entry button: one tap enters the student (server-side
// entry row, deduped), and the button then shows their entered state
// with the live entries count. All state is server-backed
// (getAnnouncements / joinOfficialContest).

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
Award, CalendarClock, Check, ChevronLeft, ChevronRight, Megaphone, Moon, Sun, Trophy, Users,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { gradeName, t, type Lang } from "./i18n";

type Ann = ApiResponse<typeof api, "getAnnouncements">["items"][number];

export function announcementTargetLabel(lang: Lang, a: Ann): string {
  return a.targetGrade ? t(lang, "annForGrade", { grade: gradeName(a.targetGrade, lang) }) : t(lang, "annAllGrades");
}

export function AnnouncementCard({ lang, a, token, compact = false }: {
  lang: Lang;
  a: Ann;
  token: string | null;
  compact?: boolean;
}) {
  const queryClient = useQueryClient();
  const [joinedMsg, setJoinedMsg] = useState(false);
  const ended = a.endsAt !== null && a.endsAt < Date.now();
  const joinM = useMutation({
    mutationFn: async () => await api.joinOfficialContest({ token: token ?? "", announcementId: a.id }),
    onSuccess: (res) => {
      if (res.ok) {
        setJoinedMsg(true);
        void queryClient.invalidateQueries({ queryKey: ["announcements"] });
        void queryClient.invalidateQueries({ queryKey: ["adminAnnouncements"] });
      }
    },
    onError: () => void queryClient.invalidateQueries({ queryKey: ["announcements"] }),
  });
  const isContest = a.kind === "contest";
  return (
    <article className="rounded-3xl border p-4 shadow-sm"
      style={isContest
        ? { borderColor: "var(--gold)", background: "var(--gold-soft)" }
        : { borderColor: "var(--border)", background: "var(--surface)" }}>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black text-white"
          style={{ background: isContest ? "var(--gold)" : "var(--accent)" }}>
          {isContest ? <Trophy className="h-3.5 w-3.5" /> : <Megaphone className="h-3.5 w-3.5" />}
          {t(lang, isContest ? "annKindContest" : "annKindAnnouncement")}
        </span>
        <span className="rounded-full bg-surface px-2.5 py-1 text-[11px] font-bold text-dim">
          {announcementTargetLabel(lang, a)}
        </span>
        <span className="ms-auto text-[11px] text-dim">
          {new Date(a.createdAt).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "short" })}
        </span>
      </div>
      <h3 className="mt-2.5 font-display text-base font-bold leading-snug text-ink">{a.title}</h3>
      <p className={`mt-1 whitespace-pre-line text-sm leading-relaxed text-dim ${compact ? "line-clamp-3" : ""}`}>{a.body}</p>
      {isContest && a.prize && (
        <p className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-surface px-3 py-2 text-sm font-bold text-ink">
          <Award className="mt-0.5 h-4.5 w-4.5 shrink-0" style={{ color: "var(--gold)" }} />
          <span>{t(lang, "annPrize", { prize: a.prize })}</span>
        </p>
      )}
      {isContest && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {a.endsAt !== null && (
            <span className="flex items-center gap-1 text-xs font-bold" style={{ color: ended ? "var(--bad)" : undefined }}>
              <CalendarClock className="h-4 w-4 shrink-0" />
              {ended
                ? t(lang, "annEnded")
                : t(lang, "annEnds", { date: new Date(a.endsAt).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) })}
            </span>
          )}
          <span className="flex items-center gap-1 text-xs font-bold text-dim">
            <Users className="h-4 w-4 shrink-0" /> {t(lang, "annEntries", { n: a.entriesCount })}
          </span>
          <span className="ms-auto">
            {a.entered ? (
              <span className="flex min-h-10 items-center gap-1.5 rounded-xl px-3.5 text-sm font-bold text-white" style={{ background: "var(--good)" }}>
                <Check className="h-4.5 w-4.5" /> {t(lang, "annJoined")}
              </span>
            ) : (
              <button type="button" disabled={ended || joinM.isPending || !token}
                onClick={() => joinM.mutate()}
                className="flex min-h-10 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-sm font-bold text-white transition active:scale-95 disabled:opacity-50">
                <Trophy className="h-4.5 w-4.5" /> {t(lang, "annJoin")}
              </button>
            )}
          </span>
        </div>
      )}
      {joinedMsg && a.entered && (
        <p className="mt-2 text-xs font-bold" style={{ color: "var(--good)" }} role="status">{t(lang, "annJoinDone")}</p>
      )}
    </article>
  );
}

export function AnnouncementsScreen({ lang, theme, onToggleTheme, token, user, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: unknown;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const annQ = useQuery({
    queryKey: ["announcements", token],
    queryFn: () => api.getAnnouncements({ token: token ?? "" }),
    enabled: !!token,
  });
  const items = annQ.data?.items ?? [];
  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose}
          aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Megaphone className="h-5 w-5 shrink-0" style={{ color: "var(--gold)" }} />
          <span className="truncate">{t(lang, "annTitle")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>
      <p className="mb-4 text-sm leading-relaxed text-dim">{t(lang, "annDesc")}</p>
      {!token || !user ? (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {t(lang, "annNeedAccount")}
        </p>
      ) : annQ.isPending ? (
        <p className="py-8 text-center text-dim">{t(lang, "loadingQuestions")}</p>
      ) : items.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {t(lang, "annEmpty")}
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {items.map((a) => <AnnouncementCard key={a.id} lang={lang} a={a} token={token} />)}
        </div>
      )}
    </main>
  );
}
