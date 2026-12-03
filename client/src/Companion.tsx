// الشخصية المرافقة — the study companion: a small character that lives
// on the home screen with the student and EVOLVES as the student's
// player level grows (egg → little → energetic → champion →
// legendary). It is fully derived from the account's real level and
// streak — no separate state: the species is the student's own chosen
// avatar (the owl by default), the evolution stage comes from the
// effective level (an admin-granted level counts, exactly like
// everywhere else), and its encouragement line reacts to the student's
// streak and whether they already played today.
//
// Customization (تخصيص الشخصية): the companion can wear a hat, an
// outfit and an accessory. Each item is unlocked free at a player
// level or bought once in the points store (ownership in
// store_purchases); what is worn is stored on the account
// (users.companion_hat / _outfit / _accessory) and equipped through
// the equipCompanion action, which re-checks ownership/level.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
Bird, Check, ChevronLeft, ChevronRight, Crown, Egg, Glasses,
GraduationCap, HardHat, Heart, Medal, Moon, Shirt, ShoppingBag,
Sparkles, Star, Sun,
} from "lucide-react";
import { presetImage } from "./UserAvatar";
import { api } from "./api";
import { levelOf, localToday } from "./Games";
import { t, type DictKey, type Lang } from "./i18n";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const STAGE_MIN_LEVEL = [1, 3, 5, 10, 20];
const STAGE_NAME_KEYS: DictKey[] = [
  "companionStage1",
  "companionStage2",
  "companionStage3",
  "companionStage4",
  "companionStage5",
];
const STAGE_ICONS = [Egg, Bird, Sparkles, Medal, Crown];
const STAGE_RINGS = ["var(--border)", "var(--accent)", "var(--accent)", "var(--gold)", "var(--gold)"];

export function companionStageOf(level: number): number {
  let stage = 0;
  for (let i = 0; i < STAGE_MIN_LEVEL.length; i++) {
    if (level >= STAGE_MIN_LEVEL[i]!) stage = i;
  }
  return stage;
}

// ---------- customization catalog (mirrors COMPANION_ITEMS + STORE_ITEMS on the server) ----------

export type CompanionSlot = "hat" | "outfit" | "accessory";

export interface CompanionItem {
  id: string;
  slot: CompanionSlot;
  cost: number;
  freeLevel: number | null;
  icon: typeof Crown;
  color: string;
  nameAr: string; nameEn: string;
}

export const COMPANION_CATALOG: CompanionItem[] = [
  { id: "comp_hat_cap", slot: "hat", cost: 100, freeLevel: 3, icon: HardHat, color: "#2563eb", nameAr: "كاب رياضي", nameEn: "Sports cap" },
  { id: "comp_hat_grad", slot: "hat", cost: 250, freeLevel: 8, icon: GraduationCap, color: "#37474f", nameAr: "قبعة التخرج", nameEn: "Graduation cap" },
  { id: "comp_hat_crown", slot: "hat", cost: 400, freeLevel: null, icon: Crown, color: "#b97e10", nameAr: "تاج الأبطال", nameEn: "Champions crown" },
  { id: "comp_outfit_sport", slot: "outfit", cost: 150, freeLevel: 5, icon: Shirt, color: "#1e7a46", nameAr: "زي رياضي", nameEn: "Sports outfit" },
  { id: "comp_outfit_hero", slot: "outfit", cost: 300, freeLevel: null, icon: Shirt, color: "#c0392b", nameAr: "زي البطل", nameEn: "Hero outfit" },
  { id: "comp_outfit_royal", slot: "outfit", cost: 600, freeLevel: 15, icon: Shirt, color: "#6a3fb5", nameAr: "زي ملكي", nameEn: "Royal outfit" },
  { id: "comp_acc_glasses", slot: "accessory", cost: 120, freeLevel: 4, icon: Glasses, color: "#455a64", nameAr: "نظارة العباقرة", nameEn: "Genius glasses" },
  { id: "comp_acc_scarf", slot: "accessory", cost: 180, freeLevel: null, icon: Heart, color: "#d81b60", nameAr: "وشاح دافئ", nameEn: "Warm scarf" },
  { id: "comp_acc_medal", slot: "accessory", cost: 350, freeLevel: 10, icon: Medal, color: "#b97e10", nameAr: "ميدالية التفوق", nameEn: "Excellence medal" },
];

export function companionItemOf(id: string | null | undefined): CompanionItem | null {
  if (!id) return null;
  return COMPANION_CATALOG.find((i) => i.id === id) ?? null;
}

const OUTFIT_BG: Record<string, string> = {
  comp_outfit_sport: "#e3f4e8",
  comp_outfit_hero: "#fbe9e7",
  comp_outfit_royal: "#efe8fa",
};

export function CompanionCard({ lang, level, streakDays, playedToday, avatarPreset, hat, outfit, accessory, onCustomize }: {
  lang: Lang;
  level: number;
  streakDays: number;
  playedToday: boolean;
  avatarPreset: string | null;
  hat?: string | null;
  outfit?: string | null;
  accessory?: string | null;
  onCustomize?: () => void;
}) {
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
  const stage = companionStageOf(level);
  const StageIcon = STAGE_ICONS[stage]!;
  const nextMin = STAGE_MIN_LEVEL[stage + 1];
  const img = presetImage(avatarPreset) ?? presetImage("owl");
  const size = 56 + stage * 8;
  const hatItem = companionItemOf(hat);
  const outfitItem = companionItemOf(outfit);
  const accItem = companionItemOf(accessory);
  const HatIcon = hatItem?.icon;
  const AccIcon = accItem?.icon;

  // The encouragement line: streak pride first, then "already played
  // today", otherwise a daily rotation.
  const dayIndex = Math.floor(Date.now() / 86400000);
  const rotation: DictKey[] = ["companionMsg1", "companionMsg2", "companionMsg3", "companionMsg6"];
  const msgKey: DictKey = streakDays >= 3
    ? "companionMsg4"
    : playedToday
      ? "companionMsg5"
      : rotation[dayIndex % rotation.length]!;

  // Progress toward the next evolution, in levels.
  const prevMin = STAGE_MIN_LEVEL[stage]!;
  const progressPct = nextMin !== undefined
    ? Math.min(100, Math.max(0, ((level - prevMin) / (nextMin - prevMin)) * 100))
    : 100;

  return (
    <section className="mt-4 flex items-center gap-3.5 rounded-3xl border border-line bg-surface p-4 shadow-sm"
      aria-label={t(lang, "companionTitle")}>
      <span className="relative flex shrink-0 items-center justify-center rounded-full"
        style={{
          width: size + 14,
          height: size + 14,
          border: `2.5px ${stage === 0 ? "dashed" : "solid"} ${outfitItem ? outfitItem.color : STAGE_RINGS[stage]}`,
          background: outfit ? (OUTFIT_BG[outfit] ?? "var(--accent-soft)") : "var(--accent-soft)",
        }}>
        {img && (
          <img src={img} alt="" width={size} height={size}
            className="rounded-full object-cover"
            style={{
              width: size,
              height: size,
              filter: stage === 0 ? "saturate(0.35) brightness(1.05)" : stage >= 4 ? "saturate(1.15)" : undefined,
            }} />
        )}
        {HatIcon && hatItem && (
          <span className="absolute -top-2.5 start-1/2 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded-full text-white shadow ring-2 ring-white"
            style={{ background: hatItem.color }} aria-label={L(lang, hatItem.nameAr, hatItem.nameEn)}>
            <HatIcon className="h-4 w-4" />
          </span>
        )}
        {AccIcon && accItem && (
          <span className="absolute -bottom-1.5 -start-1.5 flex h-7 w-7 items-center justify-center rounded-full text-white shadow ring-2 ring-white"
            style={{ background: accItem.color }} aria-label={L(lang, accItem.nameAr, accItem.nameEn)}>
            <AccIcon className="h-4 w-4" />
          </span>
        )}
        <span className="absolute -bottom-1.5 -end-1.5 flex h-7 w-7 items-center justify-center rounded-full text-white shadow"
          style={{ background: stage >= 3 ? "var(--gold)" : "var(--accent)" }}>
          <StageIcon className="h-4 w-4" />
        </span>
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 font-display text-base font-bold text-ink">
          {t(lang, "companionTitle")}
          <span className="rounded-full px-2 py-0.5 text-[11px] font-bold"
            style={{ background: stage >= 3 ? "var(--gold-soft)" : "var(--accent-soft)", color: stage >= 3 ? "var(--gold)" : "var(--accent)" }}>
            {t(lang, STAGE_NAME_KEYS[stage]!)}
          </span>
        </p>
        <p className="mt-0.5 text-sm leading-relaxed text-dim">{t(lang, msgKey)}</p>
        {(hatItem || outfitItem || accItem) && (
          <p className="mt-1 flex flex-wrap gap-1">
            {[hatItem, outfitItem, accItem].filter(Boolean).map((it) => (
              <span key={it!.id} className="rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: it!.color }}>
                {L(lang, it!.nameAr, it!.nameEn)}
              </span>
            ))}
          </p>
        )}
        {nextMin !== undefined ? (
          <>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface2">
              <div className="h-full rounded-full transition-all"
                style={{ width: `${progressPct}%`, background: stage >= 3 ? "var(--gold)" : "var(--accent)" }} />
            </div>
            <p className="mt-1 text-[11px] font-bold text-dim">
              {t(lang, "companionNext", { n: nf.format(nextMin) })}
            </p>
          </>
        ) : (
          <p className="mt-1.5 text-[11px] font-bold" style={{ color: "var(--gold)" }}>
            {t(lang, "companionMaxed")}
          </p>
        )}
        {onCustomize && (
          <button type="button" onClick={onCustomize}
            className="mt-2 flex min-h-10 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-sm font-bold text-white shadow-sm">
            <Shirt className="h-4 w-4" /> {L(lang, "خصّص رفيقك", "Dress your companion")}
          </button>
        )}
      </div>
    </section>
  );
}

// ---------- customization studio ----------

export function CompanionStudio({ lang, theme, onToggleTheme, token, user, onClose }: {
  lang: Lang;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  token: string | null;
  user: { name: string; avatarPreset: string | null; companionHat: string | null; companionOutfit: string | null; companionAccessory: string | null } | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const BackIcon = lang === "ar" ? ChevronRight : ChevronLeft;
  const nf = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const today = localToday();

  const storeQ = useQuery({
    queryKey: ["store", token, today],
    queryFn: () => api.getStore({ token: token ?? "", today }),
    enabled: Boolean(token),
  });
  const statsQ = useQuery({
    queryKey: ["gameStats", token, today],
    queryFn: () => api.getGameStats({ token: token ?? undefined, today }),
    enabled: Boolean(token),
  });
  const level = statsQ.data ? (statsQ.data.levelOverride ?? levelOf(statsQ.data.totalPoints).level) : 1;
  const stage = companionStageOf(level);
  const ownedOf = (id: string) => storeQ.data?.items.find((i) => i.id === id)?.owned ?? false;
  const unlockedOf = (item: CompanionItem) => ownedOf(item.id) || (item.freeLevel !== null && level >= item.freeLevel);
  const equippedOf = (item: CompanionItem) =>
    item.slot === "hat" ? user?.companionHat === item.id
    : item.slot === "outfit" ? user?.companionOutfit === item.id
    : user?.companionAccessory === item.id;

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["me"] });
    void queryClient.invalidateQueries({ queryKey: ["store"] });
    void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
  };
  const buyM = useMutation({
    mutationFn: async (itemId: string) => await api.buyStoreItem({ token: token ?? "", itemId, today }),
    onSuccess: (res) => {
      if (res.ok) { setNotice({ ok: true, text: L(lang, "اشتريته! دلوقتي تقدر تلبّسه لرفيقك.", "Bought! Now you can equip it on your companion.") }); refresh(); }
      else setNotice({ ok: false, text: res.error === "insufficient_points" ? L(lang, "نقاطك مش كفاية لسه — العب واجمع أكتر.", "Not enough points yet — play and earn more.") : L(lang, "حصلت مشكلة، حاول تاني.", "Something went wrong, try again.") });
    },
    onError: () => setNotice({ ok: false, text: L(lang, "حصلت مشكلة، حاول تاني.", "Something went wrong, try again.") }),
  });
  const equipM = useMutation({
    mutationFn: async (args: { slot: CompanionSlot; itemId: string | null }) =>
      await api.equipCompanion({ token: token ?? "", slot: args.slot, itemId: args.itemId }),
    onSuccess: (res) => {
      if (res.ok) refresh();
      else setNotice({ ok: false, text: L(lang, "العنصر ده مقفول لسه.", "That item is still locked.") });
    },
    onError: () => setNotice({ ok: false, text: L(lang, "حصلت مشكلة، حاول تاني.", "Something went wrong, try again.") }),
  });

  const slots: Array<{ id: CompanionSlot; label: string }> = [
    { id: "hat", label: L(lang, "القبعات", "Hats") },
    { id: "outfit", label: L(lang, "الملابس", "Outfits") },
    { id: "accessory", label: L(lang, "الإكسسوارات", "Accessories") },
  ];

  return (
    <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
      <header className="flex items-center gap-2 py-3">
        <button type="button" onClick={onClose} aria-label={t(lang, "back")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <BackIcon className="h-5 w-5" />
        </button>
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
          <Shirt className="h-5 w-5 shrink-0 text-accent" />
          <span className="truncate">{L(lang, "تخصيص الشخصية المرافقة", "Companion Customization")}</span>
        </h1>
        <button type="button" onClick={onToggleTheme}
          aria-label={theme === "dark" ? t(lang, "switchToLight") : t(lang, "switchToDark")}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink">
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {!token || !user ? (
        <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
          {L(lang, "سجّل دخولك عشان تخصّص رفيقك وتحفظ لبسه في حسابك.", "Sign in to dress your companion and save it on your account.")}
        </p>
      ) : (
        <>
          <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
            <CompanionCard lang={lang} level={level} streakDays={statsQ.data?.streakDays ?? 0}
              playedToday={statsQ.data?.playedToday ?? false} avatarPreset={user.avatarPreset}
              hat={user.companionHat} outfit={user.companionOutfit} accessory={user.companionAccessory} />
            <p className="mt-2 flex items-center gap-1.5 text-sm font-bold text-ink">
              <Star className="h-4 w-4" style={{ color: "var(--gold)" }} />
              {L(lang, `رصيدك القابل للصرف: ${nf.format(storeQ.data?.balance ?? 0)} نقطة · مستواك: ${nf.format(level)}`,
                `Your spendable balance: ${nf.format(storeQ.data?.balance ?? 0)} points · Your level: ${nf.format(level)}`)}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-dim">
              {L(lang, "كل عنصر بيتفتح مجاناً عند مستوى معين، أو تقدر تشتريه بالنقاط وتفتحه فوراً. الشراء مش بيقلل مستواك.", "Each item unlocks free at a level, or buy it with points to open it now. Buying never lowers your level.")}
            </p>
          </div>

          {notice && (
            <p className="mt-3 rounded-xl px-3.5 py-2.5 text-sm font-bold" role="status"
              style={notice.ok ? { background: "var(--good-soft)", color: "var(--good)" } : { background: "var(--bad-soft)", color: "var(--bad)" }}>
              {notice.text}
            </p>
          )}

          {slots.map((slot) => (
            <section key={slot.id} className="mt-5" aria-label={slot.label}>
              <h2 className="mb-2 font-display text-base font-bold text-ink">{slot.label}</h2>
              <div className="flex flex-col gap-2.5">
                {COMPANION_CATALOG.filter((i) => i.slot === slot.id).map((item) => {
                  const owned = ownedOf(item.id);
                  const unlocked = unlockedOf(item);
                  const equipped = equippedOf(item);
                  const afford = (storeQ.data?.balance ?? 0) >= item.cost;
                  return (
                    <div key={item.id} className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-3.5 shadow-sm">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white" style={{ background: item.color }}>
                        <item.icon className="h-6 w-6" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-display font-bold text-ink">{L(lang, item.nameAr, item.nameEn)}</p>
                        <p className="text-xs leading-relaxed text-dim">
                          {owned
                            ? L(lang, "اشتريته — ملكك على طول", "Bought — yours forever")
                            : item.freeLevel !== null
                              ? level >= item.freeLevel
                                ? L(lang, `اتفتح مجاناً بمستواك ${nf.format(item.freeLevel)}`, `Unlocked free at level ${nf.format(item.freeLevel)}`)
                                : L(lang, `بيتفتح مجاناً عند المستوى ${nf.format(item.freeLevel)} · أو اشتريه بـ ${nf.format(item.cost)} نقطة`, `Free at level ${nf.format(item.freeLevel)} · or buy for ${nf.format(item.cost)} points`)
                              : L(lang, `في المتجر بـ ${nf.format(item.cost)} نقطة`, `In the store for ${nf.format(item.cost)} points`)}
                        </p>
                      </div>
                      {equipped ? (
                        <button type="button" disabled={equipM.isPending}
                          onClick={() => equipM.mutate({ slot: item.slot, itemId: null })}
                          className="flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-3 text-sm font-bold disabled:opacity-60"
                          style={{ background: "var(--good-soft)", color: "var(--good)" }}>
                          <Check className="h-4 w-4" /> {L(lang, "لابسه — اخلع", "Worn — remove")}
                        </button>
                      ) : unlocked ? (
                        <button type="button" disabled={equipM.isPending}
                          onClick={() => equipM.mutate({ slot: item.slot, itemId: item.id })}
                          className="min-h-11 shrink-0 rounded-xl bg-accent px-3.5 text-sm font-bold text-white disabled:opacity-60">
                          {L(lang, "لبّس", "Equip")}
                        </button>
                      ) : (
                        <button type="button" disabled={buyM.isPending || !afford}
                          onClick={() => buyM.mutate(item.id)}
                          className="flex min-h-11 shrink-0 items-center gap-1 rounded-xl px-3 text-sm font-bold text-white disabled:opacity-50"
                          style={{ background: "var(--gold)" }}>
                          <ShoppingBag className="h-4 w-4" /> {nf.format(item.cost)}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
          <p className="mt-4 text-xs leading-relaxed text-dim">
            {L(lang, `رفيقك دلوقتي في مرحلة «${t(lang, STAGE_NAME_KEYS[stage]!)}» — اللبس بيبان عليه هنا وفي الرئيسية.`, `Your companion is in the “${t(lang, STAGE_NAME_KEYS[stage]!)}” stage — its outfit shows here and on Home.`)}
          </p>
        </>
      )}
    </main>
  );
}
