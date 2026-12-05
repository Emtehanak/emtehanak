// ملف الإنجاز — the student's achievement profile page.
//
// One page that gathers the student's real record on the platform:
// picture, name, stage/grade, rank and level, the headline numbers
// (points, exams, correct-answer rate, day streak) and every official
// certificate the platform has issued to the account — each shown with
// its serial number, its verification code and a QR code encoding
// both, so a parent or teacher can confirm the certificate is genuine
// in the verification box at the bottom of this page (the same box
// also sits on the sign-in page for parents/teachers with no account).
// Everything comes from the account's own server data — nothing here
// is typed in or invented.

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
Award, ChevronLeft, ChevronRight, FileDown, IdCard, Moon, Share2, Sun,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { gradeName, stageName, t, type Lang } from "./i18n";
import { levelOf, localToday } from "./Games";
import { RankBadge, type RankTier } from "./Rank";
import { AdminBadge } from "./AdminBadge";
import { UserAvatar } from "./UserAvatar";
import { CertificateVerifyBox, QrCodeImage, certKindTitleKey, certQrText } from "./CertQr";
import { ShareCardModal } from "./ShareCard";
import { ProgressReportScreen } from "./ProgressReport";

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type RankInfo = NonNullable<ApiResponse<typeof api, "getMe">["rank"]>;

function fmtDate(iso: string, lang: Lang): string {
  return new Date(iso).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function AchievementProfileScreen({ lang, theme, onToggleTheme, token, user, rank, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: MeUser;
  rank: RankInfo | null;
  onClose: () => void;
}) {
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const [shareOpen, setShareOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");

  const statsQ = useQuery({
    queryKey: ["profileGameStats", token],
    queryFn: () => api.getGameStats({ token: token ?? undefined, today: localToday() }),
    enabled: !!token,
  });
  const attemptsQ = useQuery({
    queryKey: ["profileAttempts", token],
    queryFn: () => api.listAttempts({ token: token ?? undefined, limit: 1 }),
    enabled: !!token,
  });
  const certsQ = useQuery({
    queryKey: ["myCertificates", token],
    queryFn: () => api.getMyCertificates({ token: token ?? "" }),
    enabled: !!token,
  });

  if (reportOpen) {
    return (
      <ProgressReportScreen lang={lang} theme={theme} onToggleTheme={onToggleTheme} token={token}
        user={user} rank={rank} onClose={() => setReportOpen(false)} />
    );
  }

  const gameStats = statsQ.data;
  const attemptStats = attemptsQ.data?.stats;
  const certs = certsQ.data?.certificates ?? [];
  const level = gameStats ? (gameStats.levelOverride ?? levelOf(gameStats.totalPoints).level) : null;
  const accuracy = attemptStats && attemptStats.questionsAnswered > 0
    ? Math.round((attemptStats.correctTotal / attemptStats.questionsAnswered) * 100)
    : null;

  const statCells: { label: string; value: string }[] = [
    { label: t(lang, "shareCardLevel"), value: level !== null ? nf.format(level) : "—" },
    { label: t(lang, "shareCardPoints"), value: nf.format(rank?.points ?? gameStats?.totalPoints ?? 0) },
    { label: t(lang, "statsExams"), value: nf.format(attemptStats?.exams ?? 0) },
    { label: t(lang, "profileAccuracy"), value: accuracy !== null ? `${nf.format(accuracy)}%` : "—" },
    { label: t(lang, "shareCardCerts"), value: nf.format(certs.length) },
    { label: t(lang, "shareCardStreak"), value: nf.format(gameStats?.streakDays ?? 0) },
  ];

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <IdCard className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{t(lang, "profileTitle")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      <p className="mb-4 text-sm leading-relaxed text-dim">{t(lang, "profileDesc")}</p>

      {/* Identity + headline numbers */}
      <section aria-label={t(lang, "profileTitle")}
        className="rounded-3xl border p-5 shadow-sm"
        style={{ borderColor: "var(--gold)", background: "var(--gold-soft)" }}>
        <div className="flex items-center gap-3.5">
          <UserAvatar source={user} size={72} />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-display text-xl font-black text-ink">
              <span className="min-w-0 truncate">{user.name}</span>
              {user.role === "admin" && <AdminBadge lang={lang} />}
              {rank && <RankBadge tier={rank.tier as RankTier} lang={lang} />}
            </p>
            <p className="mt-0.5 text-sm font-bold text-dim">
              {[user.stage ? stageName(user.stage as "prim" | "prep" | "sec", lang) : "",
                user.grade ? gradeName(user.grade, lang) : ""].filter(Boolean).join(" · ")}
            </p>
            <p className="mt-0.5 text-xs text-dim">
              {t(lang, "profileMemberSince", { d: fmtDate(user.createdAt, lang) })}
            </p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {statCells.map((s) => (
            <div key={s.label} className="rounded-2xl bg-surface px-2 py-3 text-center shadow-sm">
              <p className="font-display text-lg font-black" style={{ color: "var(--gold)" }}>{s.value}</p>
              <p className="mt-0.5 text-[11px] font-bold leading-tight text-dim">{s.label}</p>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setShareOpen(true)}
          className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 font-display font-bold text-white"
          style={{ background: "var(--gold)" }}>
          <Share2 className="h-4.5 w-4.5" /> {t(lang, "profileShareCardBtn")}
        </button>
        <button type="button" onClick={() => setReportOpen(true)}
          className="mt-2.5 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 font-display font-bold text-white">
          <FileDown className="h-4.5 w-4.5" /> {t(lang, "reportProgressBtn")}
        </button>
      </section>

      {/* Official certificates with serial + QR */}
      <h2 className="mb-2.5 mt-6 flex items-center gap-2 font-display text-lg font-bold">
        <Award className="h-5 w-5" style={{ color: "var(--gold)" }} /> {t(lang, "profileCertsHead")}
      </h2>
      {certsQ.isPending && <p className="py-4 text-center text-dim">{t(lang, "loadingQuestions")}</p>}
      {!certsQ.isPending && certs.length === 0 && (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {t(lang, "profileNoCerts")}
        </p>
      )}
      <div className="flex flex-col gap-2.5">
        {certs.map((c) => (
          <div key={c.serial} className="rounded-3xl border p-4 shadow-sm"
            style={{ background: "var(--gold-soft)", borderColor: "var(--gold)" }}>
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-display font-bold text-ink">{t(lang, certKindTitleKey(c.kind))}</p>
                <p className="mt-1 text-xs font-bold" style={{ color: "var(--gold)" }}>
                  {t(lang, "certEarnedOn", { d: fmtDate(c.issuedAt, lang) })}
                </p>
                <p className="mt-1.5 text-sm text-ink">
                  <span className="font-bold text-dim">{t(lang, "certSerial")}: </span>
                  <span dir="ltr" className="font-black">{c.serial}</span>
                </p>
                <p className="text-sm text-ink">
                  <span className="font-bold text-dim">{t(lang, "certVerifyCodeLabel")}: </span>
                  <span dir="ltr" className="font-black">{c.verifyCode}</span>
                </p>
              </div>
              <QrCodeImage text={certQrText(c.serial, c.verifyCode)} size={92}
                label={`${t(lang, "certSerial")} ${c.serial}`} />
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-dim">{t(lang, "certVerifyHint")}</p>
          </div>
        ))}
      </div>

      {/* Public verification box (same one as on the sign-in page) */}
      <div className="mt-6">
        <CertificateVerifyBox lang={lang} />
      </div>

      {shareOpen && (
        <ShareCardModal lang={lang} token={token} user={user} rank={rank}
          onClose={() => setShareOpen(false)} />
      )}
    </main>
  );
}
