// الشهادات والمكافآت — certificates & rewards.
//
// Certificates are earned from the account's own real achievements
// (game levels, exam success rate and volume, a perfect score, duel
// wins) — the server computes eligibility and issues the certificate
// with a serial number when claimed (`getCertificates` /
// `claimCertificate`). The certificate itself is rendered on a canvas
// in the browser (name, achievement, date, serial) and downloaded as a
// PNG, or shared through the system share sheet when available.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
Award, BookOpen, CalendarCheck, Clock, Compass, Crown, Download, Flame, Gamepad2, Gem,
GraduationCap, Loader2, Medal, QrCode, Rocket, Share2, Shield, Sparkles, Star, Swords, Target,
Trophy, X,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import { t, type DictKey, type Lang } from "./i18n";
import { QrCodeImage, certQrText, drawCertQr } from "./CertQr";

type Cert = ApiResponse<typeof api, "getCertificates">["certificates"][number];
type CertKind = Cert["kind"];

const CERT_META: Record<CertKind, { icon: typeof Star; titleKey: DictKey; descKey: DictKey }> = {
  level5: { icon: Star, titleKey: "certLevel5", descKey: "certLevel5Desc" },
  level10: { icon: Crown, titleKey: "certLevel10", descKey: "certLevel10Desc" },
  level20: { icon: Rocket, titleKey: "certLevel20", descKey: "certLevel20Desc" },
  level50: { icon: Gem, titleKey: "certLevel50", descKey: "certLevel50Desc" },
  scholar90: { icon: GraduationCap, titleKey: "certScholar90", descKey: "certScholar90Desc" },
  scholar95: { icon: Sparkles, titleKey: "certScholar95", descKey: "certScholar95Desc" },
  marathon10: { icon: Medal, titleKey: "certMarathon10", descKey: "certMarathon10Desc" },
  marathon50: { icon: Trophy, titleKey: "certMarathon50", descKey: "certMarathon50Desc" },
  answered1000: { icon: BookOpen, titleKey: "certAnswered1000", descKey: "certAnswered1000Desc" },
  perfect: { icon: Target, titleKey: "certPerfect", descKey: "certPerfectDesc" },
  perfect5: { icon: Award, titleKey: "certPerfect5", descKey: "certPerfect5Desc" },
  subjects6: { icon: Compass, titleKey: "certSubjects6", descKey: "certSubjects6Desc" },
  games100: { icon: Gamepad2, titleKey: "certGames100", descKey: "certGames100Desc" },
  streak7: { icon: Flame, titleKey: "certStreak7", descKey: "certStreak7Desc" },
  streak30: { icon: CalendarCheck, titleKey: "certStreak30", descKey: "certStreak30Desc" },
  allgames: { icon: Shield, titleKey: "certAllgames", descKey: "certAllgamesDesc" },
  dailychamp: { icon: Star, titleKey: "certDailychamp", descKey: "certDailychampDesc" },
  duelchamp: { icon: Swords, titleKey: "certDuelchamp", descKey: "certDuelchampDesc" },
  duelking: { icon: Crown, titleKey: "certDuelking", descKey: "certDuelkingDesc" },
  duelveteran: { icon: Swords, titleKey: "certDuelveteran", descKey: "certDuelveteranDesc" },
  usage20h: { icon: Clock, titleKey: "certUsage20h", descKey: "certUsage20hDesc" },
  weekchamp: { icon: Trophy, titleKey: "certWeekchamp", descKey: "certWeekchampDesc" },
  tourneychamp: { icon: Crown, titleKey: "certTourneychamp", descKey: "certTourneychampDesc" },
};

function numFmt(lang: Lang): Intl.NumberFormat {
  return new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
}

function fmtDate(iso: string, lang: Lang): string {
  return new Date(iso).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/** Wraps text to a max pixel width for canvas drawing. */
function wrapLines(cx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (cx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Draws the certificate and returns it as a PNG blob. */
async function renderCertificatePng(args: {
  lang: Lang;
  studentName: string;
  title: string;
  desc: string;
  dateStr: string;
  serial: string;
  verifyCode: string;
}): Promise<Blob | null> {
  const { lang } = args;
  const W = 1240;
  const H = 960;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const cx = canvas.getContext("2d");
  if (!cx) return null;
  // Paper + double gold border.
  cx.fillStyle = "#fffdf4";
  cx.fillRect(0, 0, W, H);
  cx.strokeStyle = "#b97e10";
  cx.lineWidth = 8;
  cx.strokeRect(28, 28, W - 56, H - 56);
  cx.lineWidth = 2;
  cx.strokeRect(48, 48, W - 96, H - 96);
  // Corner accents.
  cx.fillStyle = "#b97e10";
  for (const [x, y] of [[28, 28], [W - 28, 28], [28, H - 28], [W - 28, H - 28]] as const) {
    cx.beginPath();
    cx.arc(x, y, 10, 0, Math.PI * 2);
    cx.fill();
  }
  cx.textAlign = "center";
  cx.fillStyle = "#b97e10";
  cx.font = "700 30px Tajawal, sans-serif";
  cx.fillText(t(lang, "certPlatform"), W / 2, 128);
  cx.fillStyle = "#17352d";
  cx.font = "900 72px Cairo, Tajawal, sans-serif";
  cx.fillText(t(lang, "certTitle"), W / 2, 218);
  // Gold divider.
  cx.fillRect(W / 2 - 120, 248, 240, 4);
  cx.fillStyle = "#5d7169";
  cx.font = "500 30px Tajawal, sans-serif";
  cx.fillText(t(lang, "certThisCertifies"), W / 2, 318);
  cx.fillStyle = "#0e6b5c";
  cx.font = "900 60px Cairo, Tajawal, sans-serif";
  cx.fillText(args.studentName, W / 2, 396);
  cx.fillStyle = "#17352d";
  cx.font = "800 40px Cairo, Tajawal, sans-serif";
  cx.fillText(args.title, W / 2, 486);
  cx.fillStyle = "#5d7169";
  cx.font = "500 28px Tajawal, sans-serif";
  const lines = wrapLines(cx, args.desc, W - 300);
  lines.forEach((line, i) => cx.fillText(line, W / 2, 540 + i * 40));
  // Footer: date + serial on the sides; QR code + verification code
  // centered, so a parent or teacher can verify the printed copy.
  cx.font = "700 24px Tajawal, sans-serif";
  cx.fillStyle = "#17352d";
  cx.textAlign = lang === "ar" ? "right" : "left";
  cx.fillText(`${t(lang, "certDateLabel")}: ${args.dateStr}`, lang === "ar" ? W - 110 : 110, H - 108);
  cx.textAlign = lang === "ar" ? "left" : "right";
  cx.fillText(`${t(lang, "certSerial")}: ${args.serial}`, lang === "ar" ? 110 : W - 110, H - 108);
  await drawCertQr(cx, args.serial, args.verifyCode, W / 2 - 65, H - 218, 130);
  cx.textAlign = "center";
  cx.fillStyle = "#5d7169";
  cx.font = "700 22px Tajawal, sans-serif";
  cx.fillText(`${t(lang, "certVerifyCodeLabel")}: ${args.verifyCode}`, W / 2, H - 52);
  return await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

export function CertificatesSection({ lang, token, studentName }: {
  lang: Lang;
  token: string | null;
  studentName: string;
}) {
  const queryClient = useQueryClient();
  const [openCert, setOpenCert] = useState<Cert | null>(null);
  const [busy, setBusy] = useState(false);
  const nf = numFmt(lang);

  const q = useQuery({
    queryKey: ["certificates", token],
    queryFn: () => api.getCertificates({ token: token ?? undefined }),
    enabled: token !== null,
  });
  const certs = q.data?.certificates ?? [];

  const claimM = useMutation({
    mutationFn: async (kind: CertKind) => await api.claimCertificate({ token: token ?? "", kind }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["certificates"] });
    },
  });

  const download = async (cert: Cert) => {
    if (!cert.issuedAt || !cert.serial || !cert.verifyCode || busy) return;
    setBusy(true);
    try {
      const blob = await renderCertificatePng({
        lang,
        studentName,
        title: t(lang, CERT_META[cert.kind].titleKey),
        desc: t(lang, CERT_META[cert.kind].descKey),
        dateStr: fmtDate(cert.issuedAt, lang),
        serial: cert.serial,
        verifyCode: cert.verifyCode,
      });
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `emtehanak-certificate-${cert.kind}.png`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    } finally {
      setBusy(false);
    }
  };

  const share = async (cert: Cert) => {
    if (!cert.issuedAt || !cert.serial || !cert.verifyCode || busy) return;
    setBusy(true);
    try {
      const blob = await renderCertificatePng({
        lang,
        studentName,
        title: t(lang, CERT_META[cert.kind].titleKey),
        desc: t(lang, CERT_META[cert.kind].descKey),
        dateStr: fmtDate(cert.issuedAt, lang),
        serial: cert.serial,
        verifyCode: cert.verifyCode,
      });
      if (!blob) return;
      const file = new File([blob], `emtehanak-certificate-${cert.kind}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: t(lang, CERT_META[cert.kind].titleKey) });
      }
    } catch {
      // Share sheet dismissed — nothing to do.
    } finally {
      setBusy(false);
    }
  };

  const canShareFiles = typeof navigator !== "undefined" && typeof navigator.canShare === "function";

  return (
    <section aria-label={t(lang, "certsTitle")}>
      <h2 className="mb-1 flex items-center gap-2 font-display text-lg font-bold">
        <Award className="h-5 w-5" style={{ color: "var(--gold)" }} /> {t(lang, "certsTitle")}
      </h2>
      <p className="mb-3 text-sm leading-relaxed text-dim">{t(lang, "certsDesc")}</p>

      {!token && (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {t(lang, "certsSignInHint")}
        </p>
      )}
      {token && q.isPending && <p className="py-3 text-center text-dim">{t(lang, "loadingQuestions")}</p>}

      <div className="flex flex-col gap-2.5">
        {certs.map((cert) => {
          const Meta = CERT_META[cert.kind];
          const issued = cert.issuedAt !== null;
          const pct = cert.target > 0 ? Math.min(100, Math.round((cert.progress / cert.target) * 100)) : 0;
          return (
            <div key={cert.kind}
              className="rounded-3xl border p-4 shadow-sm"
              style={issued
                ? { background: "var(--gold-soft)", borderColor: "var(--gold)" }
                : { background: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
                  style={cert.earned
                    ? { background: "var(--gold)", color: "#fff" }
                    : { background: "var(--surface-2)", color: "var(--dim)" }}>
                  <Meta.icon className="h-5.5 w-5.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display font-bold text-ink">{t(lang, Meta.titleKey)}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-dim">{t(lang, Meta.descKey)}</p>
                  {(cert.kind === "scholar90" || cert.kind === "scholar95") && cert.metric !== null && (
                    <p className="mt-1 text-xs font-bold text-dim">{t(lang, "certSuccessNow", { n: nf.format(cert.metric) })}</p>
                  )}
                  {cert.kind === "weekchamp" && cert.metric !== null && (
                    <p className="mt-1 text-xs font-bold text-dim">{t(lang, "certWeekRankNow", { n: nf.format(cert.metric) })}</p>
                  )}
                  {issued && cert.issuedAt && (
                    <p className="mt-1 text-xs font-bold" style={{ color: "var(--gold)" }}>
                      {t(lang, "certEarnedOn", { d: fmtDate(cert.issuedAt, lang) })} · {cert.serial}
                    </p>
                  )}
                  {issued && cert.verifyCode && (
                    <p className="mt-1 flex items-center gap-1.5 text-xs font-bold text-dim">
                      <QrCode className="h-3.5 w-3.5 shrink-0" />
                      <span>{t(lang, "certVerifyCodeLabel")}:</span>
                      <span dir="ltr">{cert.verifyCode}</span>
                    </p>
                  )}
                </div>
              </div>
              {!issued && (
                <div className="mt-3">
                  <div className="mb-1 flex items-center justify-between text-xs font-bold text-dim">
                    <span>{t(lang, "certProgressOf", { a: nf.format(cert.progress), b: nf.format(cert.target) })}</span>
                    <span>{nf.format(pct)}%</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-surface2">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, background: cert.earned ? "var(--gold)" : "var(--accent)" }} />
                  </div>
                </div>
              )}
              {cert.earned && !issued && (
                <button type="button" disabled={claimM.isPending}
                  onClick={() => claimM.mutate(cert.kind)}
                  className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 font-display font-bold text-white disabled:opacity-50"
                  style={{ background: "var(--gold)" }}>
                  {claimM.isPending ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Award className="h-4.5 w-4.5" />}
                  {t(lang, "certClaim")}
                </button>
              )}
              {issued && (
                <div className="mt-3 flex gap-2">
                  <button type="button" disabled={busy} onClick={() => void download(cert)}
                    className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-3 font-display font-bold text-white disabled:opacity-50"
                    style={{ background: "var(--gold)" }}>
                    {busy ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Download className="h-4.5 w-4.5" />}
                    {t(lang, "certDownload")}
                  </button>
                  {canShareFiles && (
                    <button type="button" disabled={busy} onClick={() => void share(cert)}
                      className="flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 px-3.5 font-bold disabled:opacity-50"
                      style={{ borderColor: "var(--gold)", color: "var(--gold)" }}>
                      <Share2 className="h-4.5 w-4.5" /> {t(lang, "certShare")}
                    </button>
                  )}
                  <button type="button" onClick={() => setOpenCert(cert)}
                    className="flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface px-3.5 font-bold text-ink">
                    {t(lang, "certView")}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {openCert && openCert.issuedAt && openCert.serial && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 sm:items-center"
          role="dialog" aria-modal="true" aria-label={t(lang, CERT_META[openCert.kind].titleKey)}
          onClick={() => setOpenCert(null)}>
          <div className="pop-in w-full max-w-lg rounded-3xl bg-surface p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-base font-bold">{t(lang, CERT_META[openCert.kind].titleKey)}</h3>
              <button type="button" onClick={() => setOpenCert(null)} aria-label={t(lang, "close")}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-dim">
                <X className="h-5 w-5" />
              </button>
            </div>
            {/* On-screen certificate preview (the PNG download draws the same content on canvas). */}
            <div className="rounded-2xl p-1.5" style={{ background: "linear-gradient(135deg, #f6d365, #b97e10, #f7e08a)" }}>
              <div className="rounded-xl px-5 py-6 text-center" style={{ background: "#fffdf4", color: "#17352d" }}>
                <p className="text-xs font-bold tracking-wide" style={{ color: "#b97e10" }}>{t(lang, "certPlatform")}</p>
                <p className="mt-1 font-display text-3xl font-black">{t(lang, "certTitle")}</p>
                <div className="mx-auto my-3 h-1 w-24 rounded-full" style={{ background: "#b97e10" }} />
                <p className="text-sm" style={{ color: "#5d7169" }}>{t(lang, "certThisCertifies")}</p>
                <p className="mt-1 font-display text-2xl font-black" style={{ color: "#0e6b5c" }}>{studentName}</p>
                <p className="mt-3 font-display text-lg font-bold">{t(lang, CERT_META[openCert.kind].titleKey)}</p>
                <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed" style={{ color: "#5d7169" }}>
                  {t(lang, CERT_META[openCert.kind].descKey)}
                </p>
                <div className="mt-4 flex items-center justify-between text-xs font-bold" style={{ color: "#5d7169" }}>
                  <span>{t(lang, "certDateLabel")}: {fmtDate(openCert.issuedAt, lang)}</span>
                  <span dir="ltr">{openCert.serial}</span>
                </div>
                {openCert.verifyCode && (
                  <div className="mt-4 flex flex-col items-center gap-1.5 border-t border-dashed pt-4" style={{ borderColor: "#e2dbc9" }}>
                    <QrCodeImage text={certQrText(openCert.serial, openCert.verifyCode)} size={120}
                      label={`${t(lang, "certSerial")} ${openCert.serial}`} />
                    <p className="text-xs font-bold" style={{ color: "#5d7169" }}>
                      {t(lang, "certVerifyCodeLabel")}: <span dir="ltr">{openCert.verifyCode}</span>
                    </p>
                    <p className="max-w-sm text-[11px] leading-relaxed" style={{ color: "#5d7169" }}>
                      {t(lang, "certVerifyHint")}
                    </p>
                  </div>
                )}
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={busy} onClick={() => void download(openCert)}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-3 font-display font-bold text-white disabled:opacity-50"
                style={{ background: "var(--gold)" }}>
                {busy ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Download className="h-4.5 w-4.5" />}
                {t(lang, "certDownload")}
              </button>
              {canShareFiles && (
                <button type="button" disabled={busy} onClick={() => void share(openCert)}
                  className="flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 px-3.5 font-bold disabled:opacity-50"
                  style={{ borderColor: "var(--gold)", color: "var(--gold)" }}>
                  <Share2 className="h-4.5 w-4.5" /> {t(lang, "certShare")}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
