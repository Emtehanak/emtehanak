// Shareable achievement card (بطاقة إنجاز قابلة للمشاركة): a personal
// card — the student's picture, name, rank, level, points, exams,
// accuracy, certificates and day streak — drawn on a canvas from the
// account's real server data, ready to download as a PNG or share.
// Opened from the share icon beside the pencil and camera icons next
// to the student's name in Settings.

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { Download, Loader2, Share2, X } from "lucide-react";
import { api, type ApiResponse } from "./api";
import { gradeName, stageName, t, type Lang } from "./i18n";
import { levelOf, localToday } from "./Games";
import { presetImage } from "./UserAvatar";
import logoImg from "./assets/logo.webp";

type MeUser = NonNullable<ApiResponse<typeof api, "getMe">["user"]>;
type RankInfo = NonNullable<ApiResponse<typeof api, "getMe">["rank"]>;

const RANK_LABEL_KEY = {
  bronze: "rankBronze", silver: "rankSilver", gold: "rankGold", diamond: "rankDiamond",
  global: "rankGlobal", legendary: "rankLegendary", super: "rankSuper",
} as const;

const RANK_COLORS: Record<string, string> = {
  bronze: "#c98a4b", silver: "#9fb2bd", gold: "#e0a83a", diamond: "#39b8cc",
  global: "#4b83e3", legendary: "#d6337f", super: "#e36414",
};

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRect(cx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  cx.beginPath();
  cx.moveTo(x + r, y);
  cx.arcTo(x + w, y, x + w, y + h, r);
  cx.arcTo(x + w, y + h, x, y + h, r);
  cx.arcTo(x, y + h, x, y, r);
  cx.arcTo(x, y, x + w, y, r);
  cx.closePath();
}

export function ShareCardModal({ lang, token, user, rank, onClose }: {
  lang: Lang;
  token: string | null;
  user: MeUser;
  rank: RankInfo | null;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [ready, setReady] = useState(false);
  const [shared, setShared] = useState(false);
  const nf = useMemo(() => new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US"), [lang]);

  const statsQ = useQuery({
    queryKey: ["shareCardStats", token],
    queryFn: () => api.getGameStats({ token: token ?? undefined, today: localToday() }),
    enabled: !!token,
  });
  const attemptsQ = useQuery({
    queryKey: ["shareCardAttempts", token],
    queryFn: () => api.listAttempts({ token: token ?? undefined, limit: 1 }),
    enabled: !!token,
  });
  const certsQ = useQuery({
    queryKey: ["shareCardCerts", token],
    queryFn: () => api.getCertificates({ token: token ?? "" }),
    enabled: !!token,
  });

  const gameStats = statsQ.data;
  const attemptStats = attemptsQ.data?.stats;
  const certCount = (certsQ.data?.certificates ?? []).filter((c) => c.issuedAt !== null).length;
  const dataReady = !!gameStats && !!attemptStats && certsQ.data !== undefined;

  useEffect(() => {
    if (!dataReady || !canvasRef.current || !gameStats || !attemptStats) return;
    let cancelled = false;
    (async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const W = 1000;
      const H = 1250;
      canvas.width = W;
      canvas.height = H;
      const cx = canvas.getContext("2d");
      if (!cx) return;
      try { await document.fonts.ready; } catch { /* fonts fall back */ }
      if (cancelled) return;

      // background: deep teal gradient with a gold arc
      const grad = cx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, "#0e6b5c");
      grad.addColorStop(0.55, "#0b4a3e");
      grad.addColorStop(1, "#082e27");
      cx.fillStyle = grad;
      cx.fillRect(0, 0, W, H);
      cx.beginPath();
      cx.arc(W * 0.92, -60, 340, 0, Math.PI * 2);
      cx.fillStyle = "rgba(224,168,58,0.16)";
      cx.fill();
      cx.beginPath();
      cx.arc(30, H * 0.98, 300, 0, Math.PI * 2);
      cx.fillStyle = "rgba(255,255,255,0.05)";
      cx.fill();

      const center = W / 2;
      cx.textAlign = "center";

      // logo + platform name
      const logo = await loadImage(logoImg);
      if (cancelled) return;
      if (logo) {
        cx.save();
        roundRect(cx, center - 52, 54, 104, 104, 26);
        cx.clip();
        cx.drawImage(logo, center - 52, 54, 104, 104);
        cx.restore();
      }
      cx.fillStyle = "#ffffff";
      cx.font = "800 44px Cairo, Tajawal, sans-serif";
      cx.fillText(t(lang, "appName"), center, 216);

      // avatar
      const avatarSrc = user.avatarUrl ?? presetImage(user.avatarPreset);
      const avatar = avatarSrc ? await loadImage(avatarSrc) : null;
      if (cancelled) return;
      const avY = 268;
      cx.beginPath();
      cx.arc(center, avY + 92, 96, 0, Math.PI * 2);
      cx.fillStyle = "#ffffff";
      cx.fill();
      if (avatar) {
        cx.save();
        cx.beginPath();
        cx.arc(center, avY + 92, 90, 0, Math.PI * 2);
        cx.clip();
        cx.drawImage(avatar, center - 90, avY + 2, 180, 180);
        cx.restore();
      } else {
        cx.beginPath();
        cx.arc(center, avY + 92, 90, 0, Math.PI * 2);
        cx.fillStyle = "#0e6b5c";
        cx.fill();
        cx.fillStyle = "#ffffff";
        cx.font = "800 84px Cairo, Tajawal, sans-serif";
        cx.textBaseline = "middle";
        cx.fillText(user.name.trim().charAt(0) || "؟", center, avY + 96);
        cx.textBaseline = "alphabetic";
      }

      // name (shrinks to fit)
      let nameSize = 56;
      cx.font = `800 ${nameSize}px Cairo, Tajawal, sans-serif`;
      while (cx.measureText(user.name).width > W - 140 && nameSize > 30) {
        nameSize -= 4;
        cx.font = `800 ${nameSize}px Cairo, Tajawal, sans-serif`;
      }
      cx.fillStyle = "#ffffff";
      cx.fillText(user.name, center, avY + 248);

      // stage / grade line
      cx.font = "600 30px Tajawal, sans-serif";
      cx.fillStyle = "rgba(255,255,255,0.85)";
      const sub = [
        user.stage ? stageName(user.stage as "prim" | "prep" | "sec", lang) : "",
        user.grade ? gradeName(user.grade, lang) : "",
      ].filter(Boolean).join(" · ");
      if (sub) cx.fillText(sub, center, avY + 292);

      // rank pill
      const tier = rank?.tier ?? "bronze";
      const rankLabel = t(lang, RANK_LABEL_KEY[tier]);
      cx.font = "800 34px Cairo, Tajawal, sans-serif";
      const pillW = cx.measureText(rankLabel).width + 90;
      roundRect(cx, center - pillW / 2, avY + 322, pillW, 62, 31);
      cx.fillStyle = RANK_COLORS[tier] ?? "#e0a83a";
      cx.fill();
      cx.fillStyle = "#ffffff";
      cx.fillText(rankLabel, center, avY + 366);

      // stats grid (2 rows × 3)
      const level = gameStats.levelOverride ?? levelOf(gameStats.totalPoints).level;
      const accuracy = attemptStats.questionsAnswered > 0
        ? Math.round((attemptStats.correctTotal / attemptStats.questionsAnswered) * 100)
        : 0;
      const stats: { label: string; value: string }[] = [
        { label: t(lang, "shareCardLevel"), value: nf.format(level) },
        { label: t(lang, "shareCardPoints"), value: nf.format(rank?.points ?? gameStats.totalPoints) },
        { label: t(lang, "shareCardExams"), value: nf.format(attemptStats.exams) },
        { label: t(lang, "shareCardAccuracy"), value: `${nf.format(accuracy)}%` },
        { label: t(lang, "shareCardCerts"), value: nf.format(certCount) },
        { label: t(lang, "shareCardStreak"), value: nf.format(gameStats.streakDays) },
      ];
      const gridTop = avY + 430;
      const cellW = (W - 160) / 3;
      stats.forEach((s, i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const x = 80 + col * cellW;
        const y = gridTop + row * 148;
        roundRect(cx, x + 8, y, cellW - 16, 128, 22);
        cx.fillStyle = "rgba(255,255,255,0.10)";
        cx.fill();
        cx.fillStyle = "#ffd97a";
        cx.font = "800 46px Cairo, Tajawal, sans-serif";
        cx.fillText(s.value, x + cellW / 2, y + 62);
        cx.fillStyle = "rgba(255,255,255,0.85)";
        cx.font = "600 26px Tajawal, sans-serif";
        cx.fillText(s.label, x + cellW / 2, y + 102);
      });

      // footer
      cx.fillStyle = "rgba(255,255,255,0.65)";
      cx.font = "600 26px Tajawal, sans-serif";
      cx.fillText(new Date().toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US", { year: "numeric", month: "long", day: "numeric" }), center, H - 44);

      if (!cancelled) setReady(true);
    })();
    return () => { cancelled = true; };
  }, [dataReady, gameStats, attemptStats, certCount, lang, user, rank, nf]);

  const toBlob = (): Promise<Blob | null> =>
    new Promise((resolve) => canvasRef.current?.toBlob(resolve, "image/png") ?? resolve(null));

  const download = async () => {
    const blob = await toBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "emtehanak-achievement.png";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const share = async () => {
    const blob = await toBlob();
    if (!blob) return;
    const file = new File([blob], "emtehanak-achievement.png", { type: "image/png" });
    const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
    if (nav.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text: t(lang, "shareCardShareText") });
        setShared(true);
      } catch { /* user dismissed the share sheet */ }
    } else {
      await download();
    }
  };

  const canShareApi = typeof navigator !== "undefined" && "share" in navigator;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/45 p-4"
      role="dialog" aria-modal="true" aria-label={t(lang, "shareCardTitle")}
      onClick={onClose}>
      <div className="pop-in max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-surface p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <Share2 className="h-5 w-5 text-accent" /> {t(lang, "shareCardTitle")}
          </h2>
          <button type="button" onClick={onClose} aria-label={t(lang, "close")}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-dim">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-dim">{t(lang, "shareCardDesc")}</p>

        <div className="relative mx-auto mt-4 w-full max-w-[320px]">
          <canvas ref={canvasRef} className="w-full rounded-2xl shadow" style={{ aspectRatio: "1000/1250" }}
            aria-label={t(lang, "shareCardTitle")} />
          {!ready && (
            <div className="absolute inset-0 flex items-center justify-center gap-2 rounded-2xl bg-surface2 font-bold text-dim">
              <Loader2 className="h-5 w-5 animate-spin" /> {t(lang, "shareCardPreparing")}
            </div>
          )}
        </div>

        <div className="mt-4 flex gap-2.5">
          <button type="button" disabled={!ready} onClick={() => void download()}
            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-4 font-bold text-white disabled:opacity-50">
            <Download className="h-5 w-5" /> {t(lang, "shareCardDownload")}
          </button>
          {canShareApi && (
            <button type="button" disabled={!ready} onClick={() => void share()}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-4 font-bold text-white disabled:opacity-50"
              style={{ background: "var(--gold)" }}>
              <Share2 className="h-5 w-5" /> {t(lang, "shareCardShare")}
            </button>
          )}
        </div>
        {shared && <p className="mt-2 text-center text-sm font-bold" style={{ color: "var(--good)" }}>✓</p>}
      </div>
    </div>,
    document.body,
  );
}
