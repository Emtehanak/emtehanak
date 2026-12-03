// استوديو تخصيص الروبوت — robot customization studio.
//
// A full-screen overlay opened from the assistant chat: the student
// dresses the platform's AI-assistant robot in luxurious outfits,
// recolors its glow, and teaches it signature motions. Every item is
// unlocked free at a player level or bought once with points from the
// shared pool (ownership in store_purchases; buying never lowers the
// level), and what is worn is saved on the account through the
// equipRobot action, which re-checks ownership/level server-side.
// The big preview at the top shows the robot exactly as it will float
// on the student's screens — outfit artwork, color tint and motion
// all live.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
Bot, Check, ChevronLeft, ChevronRight, Crown, Glasses, GraduationCap, Palette, Shirt,
ShoppingBag, Sparkles, Star, Wand2,
} from "lucide-react";
import { api } from "./api";
import { levelOf, localToday } from "./Games";
import { t, type Lang } from "./i18n";
import {
ROBOT_CATALOG, robotItemOf, type RobotItem, type RobotSlot,
} from "./robotCustom";
import { DancingRobot, RobotFigure } from "./RobotFigure";
import robotWave from "./assets/robot-wave.webp";

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

const SLOT_META: Array<{ id: RobotSlot; labelAr: string; labelEn: string; icon: typeof Shirt }> = [
  { id: "outfit", labelAr: "الملابس الفخمة", labelEn: "Luxurious outfits", icon: Shirt },
  { id: "color", labelAr: "ألوان التوهج", labelEn: "Glow colors", icon: Palette },
  { id: "anim", labelAr: "الحركات والرقصات", labelEn: "Motions & dances", icon: Wand2 },
  { id: "hat", labelAr: "القبعات", labelEn: "Hats", icon: GraduationCap },
  { id: "accessory", labelAr: "الإكسسوارات", labelEn: "Accessories", icon: Glasses },
  { id: "effect", labelAr: "التأثيرات حول الروبوت", labelEn: "Surrounding effects", icon: Sparkles },
];

const SLOT_CHIP: Record<RobotSlot, string> = {
  outfit: "var(--gold)",
  color: "var(--accent)",
  anim: "#7b3ff2",
  hat: "#f2528f",
  accessory: "#2f7fd0",
  effect: "#e0a83a",
};

const BOT_SHADOW = "drop-shadow(0 12px 14px rgba(9, 38, 30, 0.35))";

export function RobotStudio({ lang, token, user, onClose }: {
  lang: Lang;
  token: string | null;
  user: { name: string; robotOutfit: string | null; robotColor: string | null; robotAnim: string | null; robotHat: string | null; robotAccessory: string | null; robotEffect: string | null } | null;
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
  const ownedOf = (id: string) => storeQ.data?.items.find((i) => i.id === id)?.owned ?? false;
  const unlockedOf = (item: RobotItem) => ownedOf(item.id) || (item.freeLevel !== null && level >= item.freeLevel);
  const equippedOf = (item: RobotItem) =>
    item.slot === "outfit" ? user?.robotOutfit === item.id
    : item.slot === "color" ? user?.robotColor === item.id
    : item.slot === "anim" ? user?.robotAnim === item.id
    : item.slot === "hat" ? user?.robotHat === item.id
    : item.slot === "accessory" ? user?.robotAccessory === item.id
    : user?.robotEffect === item.id;

  const outfitItem = robotItemOf(user?.robotOutfit);
  const colorItem = robotItemOf(user?.robotColor);
  const animItem = robotItemOf(user?.robotAnim);
  const hatItem = robotItemOf(user?.robotHat);
  const accItem = robotItemOf(user?.robotAccessory);
  const fxItem = robotItemOf(user?.robotEffect);
  const wornItems = [outfitItem, colorItem, animItem, hatItem, accItem, fxItem].filter(Boolean) as RobotItem[];
  const previewSrc = outfitItem?.img ?? robotWave;

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["me"] });
    void queryClient.invalidateQueries({ queryKey: ["store"] });
    void queryClient.invalidateQueries({ queryKey: ["gameStats"] });
  };
  const buyM = useMutation({
    mutationFn: async (itemId: string) => await api.buyStoreItem({ token: token ?? "", itemId, today }),
    onSuccess: (res) => {
      if (res.ok) { setNotice({ ok: true, text: L(lang, "اشتريته! دلوقتي تقدر تلبّسه لروبوتك.", "Bought! Now you can put it on your robot.") }); refresh(); }
      else setNotice({ ok: false, text: res.error === "insufficient_points" ? L(lang, "نقاطك مش كفاية لسه — العب واجمع أكتر.", "Not enough points yet — play and earn more.") : L(lang, "حصلت مشكلة، حاول تاني.", "Something went wrong, try again.") });
    },
    onError: () => setNotice({ ok: false, text: L(lang, "حصلت مشكلة، حاول تاني.", "Something went wrong, try again.") }),
  });
  const equipM = useMutation({
    mutationFn: async (args: { slot: RobotSlot; itemId: string | null }) =>
      await api.equipRobot({ token: token ?? "", slot: args.slot, itemId: args.itemId }),
    onSuccess: (res) => {
      if (res.ok) refresh();
      else setNotice({ ok: false, text: L(lang, "العنصر ده مقفول لسه.", "That item is still locked.") });
    },
    onError: () => setNotice({ ok: false, text: L(lang, "حصلت مشكلة، حاول تاني.", "Something went wrong, try again.") }),
  });

  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto" style={{ background: "var(--bg)" }}
      dir={lang === "ar" ? "rtl" : "ltr"} role="dialog" aria-label={L(lang, "تخصيص الروبوت", "Robot customization")}>
      <main className="screen-in mx-auto w-full max-w-2xl px-4 pb-10 pt-safe">
        <header className="flex items-center gap-2 py-3">
          <button type="button" onClick={onClose} aria-label={t(lang, "back")}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink">
            <BackIcon className="h-5 w-5" />
          </button>
          <h1 className="flex min-w-0 flex-1 items-center gap-2 font-display text-lg font-bold">
            <Bot className="h-5 w-5 shrink-0 text-accent" />
            <span className="truncate">{L(lang, "تخصيص الروبوت المساعد", "Customize your robot")}</span>
          </h1>
        </header>

        {!token || !user ? (
          <p className="rounded-3xl border border-dashed border-line bg-surface p-5 text-center text-sm leading-relaxed text-dim">
            {L(lang, "سجّل دخولك عشان تخصّص روبوتك وتحفظ شكله في حسابك.", "Sign in to customize your robot and save its look on your account.")}
          </p>
        ) : (
          <>
            {/* Live preview: the robot exactly as it will appear */}
            <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
              <div className="flex h-80 items-end justify-center overflow-hidden px-4 pt-4"
                style={{ background: "radial-gradient(ellipse 70% 55% at 50% 88%, var(--accent-soft), transparent), var(--surface-2)" }}>
                <RobotFigure key={`${previewSrc}-${animItem?.id ?? "float"}`}
                  src={previewSrc}
                  filter={colorItem?.filter}
                  filterAnim={colorItem?.filterAnim}
                  animClass={animItem?.animClass ?? "anim-bot-float"}
                  dance={animItem?.dance}
                  hat={hatItem?.art}
                  accessory={accItem?.art}
                  effect={fxItem?.art}
                  shadow={BOT_SHADOW}
                  className="h-full"
                  imgClassName="h-full w-auto max-w-full" />
              </div>
              <div className="border-t border-line px-4 py-3">
                <p className="flex flex-wrap items-center gap-1.5">
                  {wornItems.length === 0 ? (
                    <span className="text-sm font-bold text-dim">{L(lang, "الشكل الكلاسيك الأزرق", "The classic blue look")}</span>
                  ) : (
                    wornItems.map((it) => (
                      <span key={it.id} className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold text-white"
                        style={{ background: SLOT_CHIP[it.slot] }}>
                        {it.slot === "outfit" && <Crown className="h-3 w-3" />}
                        {L(lang, it.nameAr, it.nameEn)}
                      </span>
                    ))
                  )}
                </p>
                <p className="mt-2 flex items-center gap-1.5 text-sm font-bold text-ink">
                  <Star className="h-4 w-4" style={{ color: "var(--gold)" }} />
                  {L(lang, `رصيدك القابل للصرف: ${nf.format(storeQ.data?.balance ?? 0)} نقطة · مستواك: ${nf.format(level)}`,
                    `Your spendable balance: ${nf.format(storeQ.data?.balance ?? 0)} points · Your level: ${nf.format(level)}`)}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-dim">
                  {L(lang, "كل عنصر بيتفتح مجاناً عند مستوى معين، أو تقدر تشتريه بالنقاط وتفتحه فوراً. الشراء مش بيقلل مستواك، والروبوت هيظهر بشكله الجديد في كل مكان.", "Each item unlocks free at a level, or buy it with points to open it now. Buying never lowers your level, and the robot shows its new look everywhere.")}
                </p>
              </div>
            </div>

            {notice && (
              <p className="mt-3 rounded-xl px-3.5 py-2.5 text-sm font-bold" role="status"
                style={notice.ok ? { background: "var(--good-soft)", color: "var(--good)" } : { background: "var(--bad-soft)", color: "var(--bad)" }}>
                {notice.text}
              </p>
            )}

            {SLOT_META.map((slot) => (
              <section key={slot.id} className="mt-5" aria-label={L(lang, slot.labelAr, slot.labelEn)}>
                <h2 className="mb-2 flex items-center gap-2 font-display text-base font-bold text-ink">
                  <slot.icon className="h-4.5 w-4.5 text-accent" /> {L(lang, slot.labelAr, slot.labelEn)}
                </h2>
                <div className="flex flex-col gap-2.5">
                  {ROBOT_CATALOG.filter((i) => i.slot === slot.id).map((item) => {
                    const owned = ownedOf(item.id);
                    const unlocked = unlockedOf(item);
                    const equipped = equippedOf(item);
                    const afford = (storeQ.data?.balance ?? 0) >= item.cost;
                    return (
                      <div key={item.id} className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-3.5 shadow-sm">
                        {/* Item preview tile */}
                        <span className="flex h-28 w-[4.5rem] shrink-0 items-end justify-center overflow-hidden rounded-2xl"
                          style={{ background: "var(--surface-2)" }} aria-hidden="true">
                          {item.slot === "outfit" && item.img ? (
                            <img src={item.img} alt="" className="h-full w-auto max-w-none object-contain" draggable={false} />
                          ) : item.slot === "color" ? (
                            <span className="relative block h-full w-full">
                              <img src={robotWave} alt="" className={`${item.filterAnim ?? ""} absolute inset-0 h-full w-full object-contain object-bottom`} draggable={false}
                                style={item.filter ? { filter: item.filter } : undefined} />
                              <span className="absolute bottom-1 end-1 h-4 w-4 rounded-full border-2 border-white shadow" style={{ background: item.swatch }} />
                            </span>
                          ) : item.slot === "anim" && item.dance ? (
                            <DancingRobot src={previewSrc} dance={item.dance} className="h-full w-auto" />
                          ) : item.slot === "hat" ? (
                            <RobotFigure src={previewSrc} hat={item.art} className="h-full" imgClassName="h-full w-auto max-w-none" />
                          ) : item.slot === "accessory" ? (
                            <RobotFigure src={previewSrc} accessory={item.art} className="h-full" imgClassName="h-full w-auto max-w-none" />
                          ) : item.slot === "effect" ? (
                            <RobotFigure src={previewSrc} effect={item.art} className="h-full" imgClassName="h-full w-auto max-w-none" />
                          ) : (
                            <img src={robotWave} alt="" className={`${item.animClass ?? ""} h-full w-auto max-w-none object-contain`} draggable={false} />
                          )}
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
                            <Check className="h-4 w-4" /> {L(lang, "مُفعّل — إلغاء", "On — remove")}
                          </button>
                        ) : unlocked ? (
                          <button type="button" disabled={equipM.isPending}
                            onClick={() => equipM.mutate({ slot: item.slot, itemId: item.id })}
                            className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-sm font-bold text-white disabled:opacity-60">
                            <Sparkles className="h-4 w-4" /> {L(lang, "تفعيل", "Equip")}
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
              {L(lang, "الملابس والألوان والحركات والقبعات والإكسسوارات والتأثيرات بتظهر على الروبوت العائم وجنب المحادثة وفي شاشة المساعد الذكي. وفي الرقصات الروبوت نفسه هو اللي بيتحرك: دراعيه الحقيقيين المتصلين بجسمه بيتحركوا من الكتف والكوع، ورجليه وجسمه معاهم — رقصة الإيقاع ومشية القمر ورقصة الالتواء وبريك دانس الأبطال.", "Outfits, colors, motions, hats, accessories and effects show on the floating robot, beside the chat, and on the assistant screen. In the dances the robot itself moves: its real arms, attached at the shoulder and bending at the elbow, move with its legs and torso — the groove dance, the moonwalk glide, the twist dance and the hero breakdance.")}
            </p>
          </>
        )}
      </main>
    </div>
  );
}
