// إعدادات مصدر المساعد — AI source settings (local / Gemini / server).
//
// The panel the student (or the owner, on their own device) uses to
// choose where the smart assistant's answers come from and to paste
// their own Gemini API key. The key is stored ONLY in this browser's
// localStorage (see localAi.ts) — it is never sent to the platform,
// and this panel is the only place it is typed. Saving takes effect
// immediately for the next question.

import { useState } from "react";
import { Check, KeyRound, Loader2, Settings2, X } from "lucide-react";
import { t, type Lang } from "./i18n";
import { isStaticEdition } from "./edition";
import {
GEMINI_MODELS,
loadAiSettings,
saveAiSettings,
testGeminiKey,
type AiSettings as AiSettingsState,
type AiSourcePref,
} from "./localAi";

const SOURCE_OPTIONS: { id: AiSourcePref; titleKey: "aiSourceAuto" | "aiSourceServer" | "aiSourceLocal" | "aiSourceGemini"; descKey: "aiSourceAutoDesc" | "aiSourceServerDesc" | "aiSourceLocalDesc" | "aiSourceGeminiDesc" }[] = [
  { id: "auto", titleKey: "aiSourceAuto", descKey: "aiSourceAutoDesc" },
  { id: "server", titleKey: "aiSourceServer", descKey: "aiSourceServerDesc" },
  { id: "local", titleKey: "aiSourceLocal", descKey: "aiSourceLocalDesc" },
  { id: "gemini", titleKey: "aiSourceGemini", descKey: "aiSourceGeminiDesc" },
];

export function AiSettingsPanel({ lang, onClose }: { lang: Lang; onClose?: () => void }) {
  const [settings, setSettings] = useState<AiSettingsState>(() => loadAiSettings());
  const [testState, setTestState] = useState<"idle" | "testing" | "ok" | "bad">("idle");
  const [saved, setSaved] = useState(false);
  const staticEd = isStaticEdition();

  const patch = (p: Partial<AiSettingsState>) => {
    setSettings((s) => ({ ...s, ...p }));
    setSaved(false);
    setTestState("idle");
  };

  const save = () => {
    saveAiSettings(settings);
    setSaved(true);
  };

  const runTest = async () => {
    saveAiSettings(settings);
    setTestState("testing");
    const res = await testGeminiKey(settings);
    setTestState(res.ok ? "ok" : "bad");
  };

  return (
    <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm" role="group" aria-label={t(lang, "aiSettingsTitle")}>
      <div className="mb-2 flex items-center gap-2">
        <Settings2 className="h-5 w-5 shrink-0 text-accent" />
        <h3 className="min-w-0 flex-1 font-display text-base font-bold">{t(lang, "aiSettingsTitle")}</h3>
        {onClose && (
          <button type="button" onClick={onClose} aria-label={t(lang, "close")}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-bg text-ink">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex flex-col gap-2" role="radiogroup" aria-label={t(lang, "aiSettingsTitle")}>
        {SOURCE_OPTIONS.map((opt) => {
          const active = settings.source === opt.id;
          const disabled = opt.id === "server" && staticEd;
          return (
            <button key={opt.id} type="button" role="radio" aria-checked={active} disabled={disabled}
              onClick={() => patch({ source: opt.id })}
              className="rounded-2xl border-2 px-3.5 py-2.5 text-start transition disabled:opacity-45"
              style={active
                ? { borderColor: "var(--accent)", background: "var(--accent-soft)" }
                : { borderColor: "var(--border)", background: "var(--bg)" }}>
              <span className="flex items-center gap-1.5 text-sm font-black text-ink">
                {active && <Check className="h-4 w-4 shrink-0 text-accent" />}
                {t(lang, opt.titleKey)}
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-dim">{t(lang, opt.descKey)}</span>
            </button>
          );
        })}
      </div>

      {(settings.source === "gemini" || settings.source === "auto") && (
        <div className="mt-3 rounded-2xl border border-line bg-bg p-3.5">
          <label htmlFor="gemini-key-input" className="mb-1.5 flex items-center gap-1.5 text-sm font-black text-ink">
            <KeyRound className="h-4 w-4 text-accent" /> {t(lang, "aiGeminiKeyLabel")}
          </label>
          <input
            id="gemini-key-input"
            type="password"
            autoComplete="off"
            dir="ltr"
            value={settings.geminiKey}
            onChange={(e) => patch({ geminiKey: e.target.value })}
            placeholder={t(lang, "aiGeminiKeyPlaceholder")}
            className="min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-accent"
          />
          <label htmlFor="gemini-model-select" className="mb-1.5 mt-3 block text-sm font-black text-ink">
            {t(lang, "aiGeminiModelLabel")}
          </label>
          <select
            id="gemini-model-select"
            dir="ltr"
            value={settings.geminiModel}
            onChange={(e) => patch({ geminiModel: e.target.value })}
            className="min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-accent"
          >
            {GEMINI_MODELS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <p className="mt-2 text-xs leading-relaxed text-dim">{t(lang, "aiGeminiKeyNote")}</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button type="button" onClick={() => void runTest()} disabled={!settings.geminiKey.trim() || testState === "testing"}
              className="flex min-h-10 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-sm font-bold text-white transition active:scale-[0.98] disabled:opacity-50">
              {testState === "testing" ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              {testState === "testing" ? t(lang, "aiTestingKey") : t(lang, "aiTestKey")}
            </button>
            {settings.geminiKey && (
              <button type="button" onClick={() => patch({ geminiKey: "" })}
                className="min-h-10 rounded-xl border border-line bg-surface px-3.5 text-sm font-bold text-ink">
                {t(lang, "aiClearKey")}
              </button>
            )}
          </div>
          {testState === "ok" && (
            <p className="mt-2 text-xs font-bold" style={{ color: "var(--good)" }} role="status">{t(lang, "aiKeyOk")}</p>
          )}
          {testState === "bad" && (
            <p className="mt-2 text-xs font-bold" style={{ color: "var(--bad)" }} role="alert">{t(lang, "aiKeyBad")}</p>
          )}
        </div>
      )}

      <button type="button" onClick={save}
        className="mt-3 min-h-11 w-full rounded-2xl bg-accent px-4 font-bold text-white transition active:scale-[0.99]">
        {t(lang, "aiSaveSettings")}
      </button>
      {saved && (
        <p className="mt-2 text-center text-xs font-bold" style={{ color: "var(--good)" }} role="status">
          {t(lang, "aiSettingsSaved")}
        </p>
      )}
    </div>
  );
}

/** The small gear button that opens the panel, shared by both chat surfaces. */
export function AiSettingsButton({ lang, open, onToggle }: { lang: Lang; open: boolean; onToggle: () => void }) {
  return (
    <button type="button" onClick={onToggle} aria-expanded={open} aria-label={t(lang, "aiSettingsBtn")}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition active:scale-95"
      style={open
        ? { borderColor: "var(--accent)", background: "var(--accent)", color: "#fff" }
        : { borderColor: "var(--border)", background: "var(--surface)", color: "var(--ink)" }}>
      <Settings2 className="h-5 w-5" />
    </button>
  );
}

/** Source badge shown under an assistant answer (من أين جاءت الإجابة). */
export function AiSourceBadge({ lang, source }: { lang: Lang; source: "server" | "local" | "gemini" | "free" }) {
  const label = source === "server" ? t(lang, "aiBadgeServer") : source === "gemini" ? t(lang, "aiBadgeGemini") : source === "free" ? t(lang, "aiBadgeFree") : t(lang, "aiBadgeLocal");
  return (
    <span className="mt-1.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-black"
      style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
      {label}
    </span>
  );
}
