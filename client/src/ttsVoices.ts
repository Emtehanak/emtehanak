// ============================================================================
// أصوات اللغات — the natural neural voice for every language the
// platform speaks. One map shared by the direct Edge Read-Aloud path
// (edgeTts.ts) and the Supabase `tts` Edge Function caller
// (neuralTts.ts); the Edge Function keeps its own copy of this table
// (supabase/functions/tts/index.ts — Deno, standalone) and the two
// MUST stay in sync.
//
// Every voice below is a real Microsoft neural voice of the same
// Read-Aloud service the Arabic/Egyptian and English voices already
// use, so French is spoken by a French voice, Korean by a Korean
// voice, and so on — never by the Arabic voice reading foreign text.
// ============================================================================

export type TtsLang =
  | "ar" | "en" | "fr" | "de" | "es" | "it" | "pt"
  | "ru" | "tr" | "zh" | "ko" | "hi";

export const TTS_VOICES: Record<TtsLang, { voice: string; xmlLang: string }> = {
  ar: { voice: "ar-EG-SalmaNeural", xmlLang: "ar-EG" },
  en: { voice: "en-US-AvaNeural", xmlLang: "en-US" },
  fr: { voice: "fr-FR-DeniseNeural", xmlLang: "fr-FR" },
  de: { voice: "de-DE-KatjaNeural", xmlLang: "de-DE" },
  es: { voice: "es-ES-ElviraNeural", xmlLang: "es-ES" },
  it: { voice: "it-IT-ElsaNeural", xmlLang: "it-IT" },
  pt: { voice: "pt-BR-FranciscaNeural", xmlLang: "pt-BR" },
  ru: { voice: "ru-RU-SvetlanaNeural", xmlLang: "ru-RU" },
  tr: { voice: "tr-TR-EmelNeural", xmlLang: "tr-TR" },
  zh: { voice: "zh-CN-XiaoxiaoNeural", xmlLang: "zh-CN" },
  ko: { voice: "ko-KR-SunHiNeural", xmlLang: "ko-KR" },
  hi: { voice: "hi-IN-SwaraNeural", xmlLang: "hi-IN" },
};

export function isTtsLang(v: string): v is TtsLang {
  return v in TTS_VOICES;
}
