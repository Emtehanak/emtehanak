// تخصيص الروبوت — robot customization catalog (client mirror).
//
// The AI-assistant robot can wear a luxurious outfit, glow in a
// different color, move with a signature motion or DANCE, wear a hat
// and an accessory drawn over its portrait, and float inside a
// particle effect. Each item is unlocked free at a player level or
// bought once in the points store (ownership in store_purchases,
// enforced server-side by equipRobot); what is worn is stored on the
// account (users.robot_outfit / robot_color / robot_anim / robot_hat /
// robot_accessory / robot_effect). This module mirrors ROBOT_ITEMS +
// STORE_ITEMS in server/src/actions.ts — keep both in sync.
//
// Outfits are full-body artworks of the platform's own robot (drawn
// for this platform, backgrounds removed at build time so they float
// as cut-outs exactly like the classic moods). An equipped outfit
// replaces the robot's picture in every mood; the mood animations
// still play over it. Colors are CSS filter tints over the robot's
// own artwork (its white/black body barely shifts; the glowing blue
// lights take the new color). Motions are the anim-bot-* classes in
// theme.css. DANCES are different: the portrait is stacked in
// clipped copies of itself — torso, BOTH arms as two-segment limbs
// (upper arm on the shoulder pivot, forearm + the robot's own hand
// nested on the elbow pivot) and each leg on its hip — so the robot
// ITSELF dances with its real arms, hands, legs and torso; no hand
// or body part is ever drawn over it (see RobotFigure.tsx + the
// jt-* joint keyframes in theme.css). Hats and accessories are
// small SVG drawings laid over the portrait at the head/neck/chest
// spots of the waving pose; effects are animated particles around
// it.

import robotOutfitTux from "./assets/robot-outfit-tux.webp";
import robotOutfitPharaoh from "./assets/robot-outfit-pharaoh.webp";
import robotOutfitKnight from "./assets/robot-outfit-knight.webp";
import robotOutfitRoyal from "./assets/robot-outfit-royal.webp";
import robotOutfitAstronaut from "./assets/robot-outfit-astronaut.webp";
import robotOutfitSuperhero from "./assets/robot-outfit-superhero.webp";
import robotOutfitScientist from "./assets/robot-outfit-scientist.webp";
import robotOutfitPirate from "./assets/robot-outfit-pirate.webp";
import robotOutfitDoctor from "./assets/robot-outfit-doctor.webp";
import robotOutfitFirefighter from "./assets/robot-outfit-firefighter.webp";
import robotOutfitFootballer from "./assets/robot-outfit-footballer.webp";
import robotOutfitNinja from "./assets/robot-outfit-ninja.webp";

export type RobotSlot = "outfit" | "color" | "anim" | "hat" | "accessory" | "effect";

/**
 * The articulated dances: each name is a dance-* class family in
 * theme.css. Only the original four dances remain (groove, moonwalk,
 * twist, breakdance) — the robot dances with its own arms, legs and
 * torso. See RobotFigure.tsx.
 */
export type RobotDance =
  | "groove" | "moonwalk" | "twist" | "breakdance";

export interface RobotItem {
  id: string;
  slot: RobotSlot;
  cost: number;
  freeLevel: number | null;
  nameAr: string;
  nameEn: string;
  /** Outfits only: the full-body artwork shown instead of the classic robot. */
  img?: string;
  /** Colors only: the CSS filter tint applied over the robot artwork. */
  filter?: string;
  /** Colors only: an animation class that replaces the static filter (rainbow). */
  filterAnim?: string;
  /** Colors only: swatch gradient for the catalog tile. */
  swatch?: string;
  /** Motions only: the theme.css animation class. */
  animClass?: string;
  /** Dance motions only: which articulated dance the portrait performs. */
  dance?: RobotDance;
  /** Hats / accessories / effects only: the drawing key RobotFigure renders. */
  art?: string;
}

export const ROBOT_CATALOG: RobotItem[] = [
  // ---- luxurious outfits (ملابس فخمة) ----
  { id: "robot_outfit_tux", slot: "outfit", cost: 500, freeLevel: 8, img: robotOutfitTux, nameAr: "بدلة السهرة الفاخرة", nameEn: "Luxury tuxedo" },
  { id: "robot_outfit_pharaoh", slot: "outfit", cost: 700, freeLevel: 12, img: robotOutfitPharaoh, nameAr: "زي الفرعون الذهبي", nameEn: "Golden pharaoh" },
  { id: "robot_outfit_knight", slot: "outfit", cost: 850, freeLevel: 20, img: robotOutfitKnight, nameAr: "درع الفارس الذهبي", nameEn: "Golden knight armor" },
  { id: "robot_outfit_royal", slot: "outfit", cost: 1000, freeLevel: null, img: robotOutfitRoyal, nameAr: "الزي الملكي الفاخر", nameEn: "Royal regalia" },
  { id: "robot_outfit_astronaut", slot: "outfit", cost: 900, freeLevel: 16, img: robotOutfitAstronaut, nameAr: "بدلة رائد الفضاء", nameEn: "Astronaut suit" },
  { id: "robot_outfit_superhero", slot: "outfit", cost: 800, freeLevel: 14, img: robotOutfitSuperhero, nameAr: "عباءة البطل الخارق", nameEn: "Superhero cape" },
  { id: "robot_outfit_scientist", slot: "outfit", cost: 650, freeLevel: 10, img: robotOutfitScientist, nameAr: "معطف العالم العبقري", nameEn: "Genius scientist coat" },
  { id: "robot_outfit_pirate", slot: "outfit", cost: 750, freeLevel: null, img: robotOutfitPirate, nameAr: "زي قبطان القراصنة", nameEn: "Pirate captain" },
  // ---- wave 3 outfits (ملابس الموجة الثالثة) ----
  { id: "robot_outfit_doctor", slot: "outfit", cost: 600, freeLevel: 9, img: robotOutfitDoctor, nameAr: "معطف الطبيب والسماعة", nameEn: "Doctor coat & stethoscope" },
  { id: "robot_outfit_firefighter", slot: "outfit", cost: 800, freeLevel: 15, img: robotOutfitFirefighter, nameAr: "زي رجل الإطفاء الشجاع", nameEn: "Brave firefighter" },
  { id: "robot_outfit_footballer", slot: "outfit", cost: 550, freeLevel: 6, img: robotOutfitFootballer, nameAr: "زي نجم كرة القدم", nameEn: "Football star kit" },
  { id: "robot_outfit_ninja", slot: "outfit", cost: 950, freeLevel: null, img: robotOutfitNinja, nameAr: "زي النينجا الأحمر", nameEn: "Red ninja" },
  // ---- glow colors (ألوان التوهج) — hue turns from the classic blue ----
  { id: "robot_color_emerald", slot: "color", cost: 150, freeLevel: 4, filter: "hue-rotate(-55deg)", swatch: "linear-gradient(135deg,#37e08b,#0e9f6e)", nameAr: "توهج زمردي", nameEn: "Emerald glow" },
  { id: "robot_color_violet", slot: "color", cost: 200, freeLevel: 7, filter: "hue-rotate(65deg)", swatch: "linear-gradient(135deg,#b78bff,#7b3ff2)", nameAr: "توهج بنفسجي ملكي", nameEn: "Royal violet glow" },
  { id: "robot_color_gold", slot: "color", cost: 250, freeLevel: 11, filter: "hue-rotate(-160deg) saturate(1.25)", swatch: "linear-gradient(135deg,#ffd968,#e0a83a)", nameAr: "توهج ذهبي", nameEn: "Golden glow" },
  { id: "robot_color_rose", slot: "color", cost: 300, freeLevel: null, filter: "hue-rotate(125deg)", swatch: "linear-gradient(135deg,#ff9ecb,#f2528f)", nameAr: "توهج وردي", nameEn: "Rose glow" },
  { id: "robot_color_ruby", slot: "color", cost: 180, freeLevel: 6, filter: "hue-rotate(150deg) saturate(1.2)", swatch: "linear-gradient(135deg,#ff7a6e,#d92b3a)", nameAr: "توهج ياقوتي أحمر", nameEn: "Ruby glow" },
  { id: "robot_color_ice", slot: "color", cost: 160, freeLevel: 3, filter: "hue-rotate(-18deg) saturate(0.75) brightness(1.12)", swatch: "linear-gradient(135deg,#bdeaff,#5ec8f2)", nameAr: "توهج جليدي", nameEn: "Ice glow" },
  { id: "robot_color_sunset", slot: "color", cost: 220, freeLevel: 9, filter: "hue-rotate(168deg) saturate(1.3)", swatch: "linear-gradient(135deg,#ffb35c,#f26430)", nameAr: "توهج الغروب البرتقالي", nameEn: "Sunset glow" },
  { id: "robot_color_lime", slot: "color", cost: 190, freeLevel: null, filter: "hue-rotate(-95deg) saturate(1.2)", swatch: "linear-gradient(135deg,#d8f76a,#8fce2e)", nameAr: "توهج ليموني", nameEn: "Lime glow" },
  { id: "robot_color_silver", slot: "color", cost: 260, freeLevel: 15, filter: "saturate(0.1) brightness(1.1)", swatch: "linear-gradient(135deg,#f2f5f7,#aebbc2)", nameAr: "توهج فضي", nameEn: "Silver glow" },
  { id: "robot_color_rainbow", slot: "color", cost: 400, freeLevel: null, filterAnim: "anim-bot-rainbow", swatch: "linear-gradient(135deg,#ff6b6b,#ffd93d,#6bcb77,#4d96ff,#9b5de5)", nameAr: "توهج قوس قزح المتحرك", nameEn: "Animated rainbow glow" },
  { id: "robot_color_mint", slot: "color", cost: 140, freeLevel: 2, filter: "hue-rotate(-75deg) brightness(1.06)", swatch: "linear-gradient(135deg,#a7f3d0,#34d399)", nameAr: "توهج النعناع المنعش", nameEn: "Fresh mint glow" },
  { id: "robot_color_ocean", slot: "color", cost: 170, freeLevel: 5, filter: "hue-rotate(28deg) saturate(1.25) brightness(0.94)", swatch: "linear-gradient(135deg,#38bdf8,#1d4ed8)", nameAr: "توهج المحيط العميق", nameEn: "Deep ocean glow" },
  { id: "robot_color_bronze", slot: "color", cost: 320, freeLevel: null, filter: "hue-rotate(-148deg) sepia(0.45) saturate(1.5)", swatch: "linear-gradient(135deg,#f0b27a,#b06a2c)", nameAr: "توهج برونزي عتيق", nameEn: "Antique bronze glow" },
  { id: "robot_color_galaxy", slot: "color", cost: 450, freeLevel: null, filterAnim: "anim-bot-galaxy", swatch: "linear-gradient(135deg,#0ea5e9,#9b5de5,#f2528f,#ffd93d)", nameAr: "توهج المجرة النابض", nameEn: "Pulsing galaxy glow" },
  // ---- signature motions & dances (حركات ورقصات) ----
  // The dances move the robot's OWN arms (shoulder + elbow joints),
  // legs and torso: every body part is a clipped layer of the
  // portrait itself (RobotFigure).
  { id: "robot_anim_dance", slot: "anim", cost: 200, freeLevel: 5, dance: "groove", nameAr: "رقصة الإيقاع — يد ورجلين", nameEn: "Groove dance — hands & feet" },
  { id: "robot_anim_moonwalk", slot: "anim", cost: 320, freeLevel: 17, dance: "moonwalk", nameAr: "مشية القمر المنزلقة", nameEn: "Moonwalk glide" },
  { id: "robot_anim_twist", slot: "anim", cost: 280, freeLevel: 12, dance: "twist", nameAr: "رقصة الالتواء", nameEn: "Twist dance" },
  { id: "robot_anim_breakdance", slot: "anim", cost: 450, freeLevel: null, dance: "breakdance", nameAr: "بريك دانس الأبطال", nameEn: "Hero breakdance" },
  { id: "robot_anim_spin", slot: "anim", cost: 250, freeLevel: 9, animClass: "anim-bot-spin", nameAr: "دوران النجوم", nameEn: "Star spin" },
  { id: "robot_anim_rocket", slot: "anim", cost: 300, freeLevel: 13, animClass: "anim-bot-rocket", nameAr: "طيران الصاروخ", nameEn: "Rocket float" },
  { id: "robot_anim_wave", slot: "anim", cost: 350, freeLevel: null, animClass: "anim-bot-wave2", nameAr: "تلويح الأبطال", nameEn: "Hero wave" },
  { id: "robot_anim_pulse", slot: "anim", cost: 150, freeLevel: 4, animClass: "anim-bot-pulse", nameAr: "نبض القلب", nameEn: "Heartbeat pulse" },
  { id: "robot_anim_pendulum", slot: "anim", cost: 170, freeLevel: 6, animClass: "anim-bot-pendulum", nameAr: "تأرجح البندول", nameEn: "Pendulum swing" },
  { id: "robot_anim_hop", slot: "anim", cost: 230, freeLevel: 8, animClass: "anim-bot-hop", nameAr: "قفزات الفرحة", nameEn: "Joy hops" },
  { id: "robot_anim_meditate", slot: "anim", cost: 270, freeLevel: 18, animClass: "anim-bot-meditate", nameAr: "طفو التأمل الهادئ", nameEn: "Calm meditation float" },
  { id: "robot_anim_dizzy", slot: "anim", cost: 220, freeLevel: 9, animClass: "anim-bot-dizzy", nameAr: "دوخة وتمايل", nameEn: "Dizzy wobble" },
  { id: "robot_anim_sneak", slot: "anim", cost: 280, freeLevel: 12, animClass: "anim-bot-sneak", nameAr: "مشية التسلل على أطرافه", nameEn: "Tiptoe sneak" },
  { id: "robot_anim_flip", slot: "anim", cost: 420, freeLevel: null, animClass: "anim-bot-flip", nameAr: "شقلبة كاملة في الهواء", nameEn: "Full air flip" },
  // ---- hats (قبعات) — SVG drawings over the head ----
  { id: "robot_hat_party", slot: "hat", cost: 90, freeLevel: 2, art: "party", nameAr: "قبعة الحفلة الملوّنة", nameEn: "Party hat" },
  { id: "robot_hat_cap", slot: "hat", cost: 110, freeLevel: 3, art: "cap", nameAr: "كاب رياضي", nameEn: "Sport cap" },
  { id: "robot_hat_grad", slot: "hat", cost: 200, freeLevel: 7, art: "grad", nameAr: "قبعة التخرج", nameEn: "Graduation cap" },
  { id: "robot_hat_wizard", slot: "hat", cost: 260, freeLevel: 11, art: "wizard", nameAr: "قبعة الساحر النجمية", nameEn: "Wizard hat" },
  { id: "robot_hat_crown", slot: "hat", cost: 380, freeLevel: null, art: "crown", nameAr: "التاج الذهبي المرصّع", nameEn: "Jeweled golden crown" },
  { id: "robot_hat_flower", slot: "hat", cost: 140, freeLevel: 5, art: "flower", nameAr: "إكليل الورد", nameEn: "Flower crown" },
  { id: "robot_hat_chef", slot: "hat", cost: 170, freeLevel: null, art: "chef", nameAr: "قبعة الشيف", nameEn: "Chef hat" },
  { id: "robot_hat_halo", slot: "hat", cost: 300, freeLevel: 14, art: "halo", nameAr: "هالة النور", nameEn: "Glowing halo" },
  { id: "robot_hat_cat", slot: "hat", cost: 210, freeLevel: 9, art: "cat", nameAr: "أذنا القطة", nameEn: "Cat ears" },
  { id: "robot_hat_bear", slot: "hat", cost: 180, freeLevel: 6, art: "bear", nameAr: "أذنا الدب البني", nameEn: "Brown bear ears" },
  { id: "robot_hat_sunhat", slot: "hat", cost: 150, freeLevel: 4, art: "sunhat", nameAr: "قبعة الشمس الصيفية", nameEn: "Summer sun hat" },
  { id: "robot_hat_police", slot: "hat", cost: 230, freeLevel: 10, art: "police", nameAr: "كاب الضابط النجمة", nameEn: "Officer star cap" },
  { id: "robot_hat_beanie", slot: "hat", cost: 130, freeLevel: 3, art: "beanie", nameAr: "طاقية الشتاء بكرة بيضاء", nameEn: "Winter beanie with pompom" },
  { id: "robot_hat_antenna", slot: "hat", cost: 270, freeLevel: null, art: "antenna", nameAr: "هوائي الاستقبال الأحمر", nameEn: "Red signal antenna" },
  { id: "robot_hat_tophat", slot: "hat", cost: 290, freeLevel: 13, art: "tophat", nameAr: "قبعة الساحر الطويلة", nameEn: "Magician top hat" },
  // ---- accessories (إكسسوارات) — SVG drawings over face/neck/chest ----
  { id: "robot_acc_sunglasses", slot: "accessory", cost: 120, freeLevel: 4, art: "sunglasses", nameAr: "نظارة شمسية عصرية", nameEn: "Cool sunglasses" },
  { id: "robot_acc_starglasses", slot: "accessory", cost: 160, freeLevel: 8, art: "starglasses", nameAr: "نظارة النجوم", nameEn: "Star glasses" },
  { id: "robot_acc_headphones", slot: "accessory", cost: 190, freeLevel: 10, art: "headphones", nameAr: "سماعات الموسيقى", nameEn: "Music headphones" },
  { id: "robot_acc_bowtie", slot: "accessory", cost: 100, freeLevel: 3, art: "bowtie", nameAr: "ربطة فراشة أنيقة", nameEn: "Elegant bow tie" },
  { id: "robot_acc_scarf", slot: "accessory", cost: 150, freeLevel: null, art: "scarf", nameAr: "وشاح الشتاء الدافئ", nameEn: "Warm winter scarf" },
  { id: "robot_acc_medal", slot: "accessory", cost: 240, freeLevel: 13, art: "medal", nameAr: "ميدالية البطل الذهبية", nameEn: "Champion gold medal" },
  { id: "robot_acc_mustache", slot: "accessory", cost: 130, freeLevel: 6, art: "mustache", nameAr: "الشارب المضحك", nameEn: "Funny mustache" },
  { id: "robot_acc_heartglasses", slot: "accessory", cost: 170, freeLevel: 7, art: "heartglasses", nameAr: "نظارة القلوب الوردية", nameEn: "Pink heart glasses" },
  { id: "robot_acc_eyepatch", slot: "accessory", cost: 140, freeLevel: 5, art: "eyepatch", nameAr: "غطاء عين القرصان", nameEn: "Pirate eye patch" },
  { id: "robot_acc_chain", slot: "accessory", cost: 260, freeLevel: 12, art: "chain", nameAr: "سلسلة النجمة الذهبية", nameEn: "Golden star chain" },
  { id: "robot_acc_flowerpin", slot: "accessory", cost: 110, freeLevel: 2, art: "flowerpin", nameAr: "وردة على الصدر", nameEn: "Chest flower pin" },
  { id: "robot_acc_bow", slot: "accessory", cost: 120, freeLevel: 4, art: "bow", nameAr: "فيونكة وردية على الرأس", nameEn: "Pink head bow" },
  { id: "robot_acc_heromask", slot: "accessory", cost: 200, freeLevel: null, art: "heromask", nameAr: "قناع البطل الأزرق", nameEn: "Blue hero mask" },
  // ---- surrounding effects (تأثيرات حول الروبوت) ----
  { id: "robot_fx_sparkles", slot: "effect", cost: 150, freeLevel: 5, art: "sparkles", nameAr: "نجوم متلألئة", nameEn: "Twinkling stars" },
  { id: "robot_fx_hearts", slot: "effect", cost: 180, freeLevel: 8, art: "hearts", nameAr: "قلوب صاعدة", nameEn: "Rising hearts" },
  { id: "robot_fx_bubbles", slot: "effect", cost: 160, freeLevel: 6, art: "bubbles", nameAr: "فقاعات صاعدة", nameEn: "Rising bubbles" },
  { id: "robot_fx_confetti", slot: "effect", cost: 220, freeLevel: 12, art: "confetti", nameAr: "قصاصات الاحتفال", nameEn: "Celebration confetti" },
  { id: "robot_fx_aura", slot: "effect", cost: 350, freeLevel: null, art: "aura", nameAr: "هالة قوس قزح", nameEn: "Rainbow aura" },
  { id: "robot_fx_music", slot: "effect", cost: 200, freeLevel: 10, art: "music", nameAr: "نغمات موسيقية", nameEn: "Floating music notes" },
  { id: "robot_fx_snow", slot: "effect", cost: 190, freeLevel: null, art: "snow", nameEn: "Snowfall", nameAr: "ثلج يتساقط" },
  { id: "robot_fx_leaves", slot: "effect", cost: 170, freeLevel: 7, art: "leaves", nameAr: "أوراق شجر متطايرة", nameEn: "Drifting leaves" },
  { id: "robot_fx_fireflies", slot: "effect", cost: 210, freeLevel: 9, art: "fireflies", nameAr: "يراعات مضيئة", nameEn: "Glowing fireflies" },
  { id: "robot_fx_petals", slot: "effect", cost: 190, freeLevel: null, art: "petals", nameAr: "بتلات ورد تتساقط", nameEn: "Falling rose petals" },
  { id: "robot_fx_sparks", slot: "effect", cost: 240, freeLevel: 11, art: "sparks", nameAr: "شرارات برق صغيرة", nameEn: "Tiny lightning sparks" },
];

export function robotItemOf(id: string | null | undefined): RobotItem | null {
  if (!id) return null;
  return ROBOT_CATALOG.find((i) => i.id === id) ?? null;
}

/** The outfit artwork for an equipped outfit id, or null for the classic robot. */
export function robotOutfitImage(id: string | null | undefined): string | null {
  return robotItemOf(id)?.img ?? null;
}

/** The CSS filter tint for an equipped color id, or "" for the classic blue glow. */
export function robotColorFilter(id: string | null | undefined): string {
  return robotItemOf(id)?.filter ?? "";
}

/** The animated-filter class for an equipped color id (rainbow), or null. */
export function robotColorFilterAnim(id: string | null | undefined): string | null {
  return robotItemOf(id)?.filterAnim ?? null;
}

/**
 * The whole-body animation class for an equipped motion id, or null.
 * Dances return null here on purpose: they are performed by the
 * articulated layers (robotDanceOf), not by a whole-body class.
 */
export function robotAnimClass(id: string | null | undefined): string | null {
  return robotItemOf(id)?.animClass ?? null;
}

/** The articulated dance an equipped motion performs, or null. */
export function robotDanceOf(id: string | null | undefined): RobotDance | null {
  return robotItemOf(id)?.dance ?? null;
}

/** The drawing key of an equipped hat / accessory / effect item, or null. */
export function robotArtOf(id: string | null | undefined): string | null {
  return robotItemOf(id)?.art ?? null;
}
