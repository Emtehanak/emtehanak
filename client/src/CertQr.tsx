// Certificate QR codes + the public verification box (التحقق من الشهادات).
//
// Every issued certificate carries a serial number (EMT-<account>-<id>)
// and a 6-character verification code. The QR code printed on the
// certificate (and shown in the achievement profile) encodes both as
// plain text, so any phone camera reveals them; the parent or teacher
// then types them into the verification box — on the sign-in page or
// inside the achievement profile — and the server confirms the
// certificate is genuine (`verifyCertificate`, no account needed).

import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import QRCode from "qrcode";
import { BadgeCheck, Loader2, SearchCheck, ShieldAlert } from "lucide-react";
import { api, type ApiResponse } from "./api";
import { gradeName, stageName, t, type DictKey, type Lang } from "./i18n";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";

const FIELDS = actionFields<typeof Actions>();

/** The text a certificate's QR code encodes: platform, serial, code. */
export function certQrText(serial: string, verifyCode: string): string {
  return `Emtehanak Certificate\nSerial: ${serial}\nCode: ${verifyCode}`;
}

/** Draws a certificate's QR code onto a canvas (used by the PNG render). */
export async function drawCertQr(
  cx: CanvasRenderingContext2D,
  serial: string,
  verifyCode: string,
  x: number,
  y: number,
  size: number,
): Promise<void> {
  try {
    const qrCanvas = document.createElement("canvas");
    await QRCode.toCanvas(qrCanvas, certQrText(serial, verifyCode), {
      width: size,
      margin: 1,
      errorCorrectionLevel: "M",
    });
    cx.fillStyle = "#ffffff";
    cx.fillRect(x - 6, y - 6, size + 12, size + 12);
    cx.drawImage(qrCanvas, x, y, size, size);
  } catch {
    // A certificate without its QR still carries the printed serial + code.
  }
}

/** A certificate's QR code as an <img>, generated on-device. */
export function QrCodeImage({ text, size, label }: { text: string; size: number; label: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(text, { width: size * 3, margin: 1, errorCorrectionLevel: "M" })
      .then((url) => { if (alive) setSrc(url); })
      .catch(() => { if (alive) setSrc(null); });
    return () => { alive = false; };
  }, [text, size]);
  if (!src) {
    return (
      <span aria-hidden="true" className="inline-block rounded-lg bg-surface2"
        style={{ width: size, height: size }} />
    );
  }
  return (
    <img src={src} alt={label} width={size} height={size}
      className="rounded-lg bg-white p-1 ring-1 ring-black/10" style={{ width: size, height: size }} />
  );
}

/** Display title key for a certificate kind (standard or seasonal). */
export function certKindTitleKey(kind: string): DictKey {
  if (kind.startsWith("season:")) {
    const key = kind.slice("season:".length).split("_")[0] ?? "";
    if (key === "school" || key === "midyear" || key === "ramadan" || key === "finals") {
      return `season_${key}` as DictKey;
    }
    return "seasonCertTitle";
  }
  const known: Record<string, DictKey> = {
    level5: "certLevel5", level10: "certLevel10", level20: "certLevel20", level50: "certLevel50",
    scholar90: "certScholar90", scholar95: "certScholar95", marathon10: "certMarathon10",
    marathon50: "certMarathon50", answered1000: "certAnswered1000", perfect: "certPerfect",
    perfect5: "certPerfect5", subjects6: "certSubjects6", games100: "certGames100",
    streak7: "certStreak7", streak30: "certStreak30", allgames: "certAllgames",
    dailychamp: "certDailychamp", duelchamp: "certDuelchamp", duelking: "certDuelking",
    duelveteran: "certDuelveteran", usage20h: "certUsage20h", weekchamp: "certWeekchamp",
    tourneychamp: "certTourneychamp",
  };
  return known[kind] ?? "certTitle";
}

type VerifyResult = ApiResponse<typeof api, "verifyCertificate">;

function fmtDate(iso: string, lang: Lang): string {
  return new Date(iso).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/**
 * The public verification box: serial + code in, genuine/not-found out.
 * Rendered on the sign-in gate (for parents/teachers with no account)
 * and inside the achievement profile.
 */
export function CertificateVerifyBox({ lang }: { lang: Lang }) {
  const [serial, setSerial] = useState("");
  const [code, setCode] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<VerifyResult | null>(null);

  const verifyM = useMutation({
    mutationFn: async () => await api.verifyCertificate({ serial: serial.trim(), code: code.trim() }),
    onSuccess: (data) => setResult(data),
    onError: () => setResult({ found: false, studentName: null, stage: null, grade: null, kind: null, issuedAt: null, serial: null }),
  });

  const submit = () => {
    if (!serial.trim() || !code.trim()) {
      setFormError(t(lang, "verifyFillBoth"));
      setResult(null);
      return;
    }
    setFormError(null);
    setResult(null);
    verifyM.mutate();
  };

  const inputCls =
    "min-h-12 w-full rounded-xl border border-line bg-surface px-3.5 font-bold text-ink outline-none placeholder:font-normal placeholder:text-dim focus:border-accent";

  return (
    <section aria-label={t(lang, "certVerifyTitle")}
      className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
      <h2 className="flex items-center gap-2 font-display text-base font-bold">
        <SearchCheck className="h-5 w-5 text-accent" /> {t(lang, "certVerifyTitle")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-dim">{t(lang, "verifyDesc")}</p>
      <div className="mt-3 flex flex-col gap-2.5">
        <label className="block">
          <span className="sr-only">{t(lang, "verifySerialPh")}</span>
          <input {...FIELDS.verifyCertificate.serial} value={serial} onChange={(e) => setSerial(e.target.value)} dir="ltr"
            placeholder={t(lang, "verifySerialPh")} aria-label={t(lang, "verifySerialPh")}
            autoComplete="off" autoCapitalize="characters" className={`${inputCls} text-left`} />
        </label>
        <label className="block">
          <span className="sr-only">{t(lang, "verifyCodePh")}</span>
          <input {...FIELDS.verifyCertificate.code} value={code} onChange={(e) => setCode(e.target.value)} dir="ltr"
            placeholder={t(lang, "verifyCodePh")} aria-label={t(lang, "verifyCodePh")}
            autoComplete="off" autoCapitalize="characters" className={`${inputCls} text-left`} />
        </label>
        <button type="button" disabled={verifyM.isPending} onClick={submit}
          className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent px-4 font-display font-bold text-white disabled:opacity-50">
          {verifyM.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <SearchCheck className="h-5 w-5" />}
          {verifyM.isPending ? t(lang, "verifyChecking") : t(lang, "verifyBtn")}
        </button>
      </div>
      {formError && (
        <p className="mt-3 rounded-xl px-3.5 py-2.5 text-sm font-bold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
          {formError}
        </p>
      )}
      {result && !result.found && (
        <p className="mt-3 flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-sm font-bold leading-relaxed"
          style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" /> {t(lang, "verifyInvalid")}
        </p>
      )}
      {result && result.found && (
        <div className="pop-in mt-3 rounded-2xl border-2 p-4" style={{ borderColor: "var(--good)", background: "var(--good-soft)" }}>
          <p className="flex items-center gap-2 font-display text-base font-black" style={{ color: "var(--good)" }}>
            <BadgeCheck className="h-5.5 w-5.5" /> {t(lang, "verifyValidTitle")}
          </p>
          <p className="mt-1 text-sm text-ink">{t(lang, "verifyValidDesc")}</p>
          <dl className="mt-3 flex flex-col gap-1.5 text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="shrink-0 font-bold text-dim">{t(lang, "verifyHolder")}</dt>
              <dd className="font-display font-bold text-ink">{result.studentName}</dd>
            </div>
            {(result.stage || result.grade) && (
              <div className="flex items-baseline justify-between gap-3">
                <dt className="shrink-0 font-bold text-dim">{t(lang, "verifyStageGrade")}</dt>
                <dd className="font-bold text-ink">
                  {[result.stage ? stageName(result.stage as "prim" | "prep" | "sec", lang) : "",
                    result.grade ? gradeName(result.grade, lang) : ""].filter(Boolean).join(" · ")}
                </dd>
              </div>
            )}
            <div className="flex items-baseline justify-between gap-3">
              <dt className="shrink-0 font-bold text-dim">{t(lang, "verifyKind")}</dt>
              <dd className="font-bold text-ink">{result.kind ? t(lang, certKindTitleKey(result.kind)) : ""}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="shrink-0 font-bold text-dim">{t(lang, "verifyIssued")}</dt>
              <dd className="font-bold text-ink">{result.issuedAt ? fmtDate(result.issuedAt, lang) : ""}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="shrink-0 font-bold text-dim">{t(lang, "certSerial")}</dt>
              <dd dir="ltr" className="font-bold text-ink">{result.serial}</dd>
            </div>
          </dl>
        </div>
      )}
    </section>
  );
}
