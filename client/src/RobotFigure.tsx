// شكل الروبوت — the assistant robot's rendered figure.
//
// One component draws the robot everywhere it floats (studio preview,
// chat widget, assistant screen) with everything the student equipped:
//   • the outfit artwork (or the classic waving portrait),
//   • the glow-color tint (or the animated rainbow filter),
//   • the signature whole-body motion — OR an articulated DANCE,
//   • a hat and an accessory drawn as SVG over the portrait,
//   • a particle effect floating around it.
//
// THE DANCES move the ROBOT ITSELF — never drawn stickers. The
// portrait is stacked in clipped copies of itself, one per body
// part: torso/head, BOTH arms as two-segment limbs (upper arm on the
// shoulder pivot, forearm + the robot's OWN hand nested inside it on
// the elbow pivot) and each leg on its hip. Every layer animates
// with the jt-* joint keyframes in theme.css, so the robot dances
// with its real arms on its real body. The clip polygons trace the
// waving pose that the classic robot and every outfit artwork
// share, and the layers share the portrait's own drop-shadow via
// one wrapper filter, so the copies read as a single robot.

import type { CSSProperties } from "react";
import type { RobotDance } from "./robotCustom";

/* ---------------- dance rig geometry (waving pose) ----------------
   Percentages of the portrait box, MEASURED on the artwork (alpha
   scans of robot-wave.webp; every outfit shares the same pose).
   Head x 42–75% (centre ≈58%), eyes y ≈12.3%, mouth y ≈15.5%,
   chin y ≈19%, chest light (57.5%, 25.5%), belly (57%, 38%).
   Raised arm (viewer-left): hand x 2–20% / y 2–16%, elbow disc
   ≈(22%, 30%), shoulder ≈(33%, 27%). Hanging arm (viewer-right):
   shoulder ≈(79%, 27%), elbow ≈(85%, 41%), hand x 80–94% /
   y 52–63%, hanging clear of the torso below y ≈33%. Each arm is
   split at its elbow: the upper-arm layer rotates on the shoulder,
   the forearm layer (nested inside it) rotates on the elbow, so
   the robot's own hand travels on a two-joint arm. The base
   polygon is the complement of BOTH arms above the hip line
   (56%): on the right it traces the hanging arm's TOP edge, dips
   to the armpit (78%, 29%) and runs down the arm's INNER edge
   (x 78–83%) to the hip line — tracing the OUTER edge instead
   would enclose the whole arm inside the base, so the arm would
   stay painted at the side AND move as a layer (the duplicate-arm
   bug the owner photographed). A small shoulder cap stays in the
   base so the joint never opens a hole. The left leg polygon
   likewise stops at x 78.5–81.5% below the hip line, so it never
   carries a copy of the hanging hand (x 80–94%, y 56–63%) while
   still covering the shoe (out to x ≈81% at the toe). The base
   also wraps AROUND the hanging arm in one outer strip (down the
   frame's right edge, under the hand, up the arm's outer edge):
   the cape outfits (royal / superhero / knight) flow there, and
   the strip keeps them rendered without ever enclosing the arm
   or hand inside the base. Every clip was verified by rasterized
   point-in-polygon tests against the alpha scans of all thirteen
   artworks: each body pixel belongs to exactly one moving layer
   (≥99.8% coverage on the classic robot, no hand/arm pixel shared
   between the base and a moving layer beyond a small shoulder
   cap that anchors the joint). */
const BASE_CLIP = "polygon(26% 0%, 100% 0%, 100% 100%, 82.5% 100%, 81.5% 80%, 79.5% 66%, 93% 65%, 96.5% 50%, 96% 30%, 94% 20%, 88% 23%, 78% 29%, 82% 39%, 83% 47%, 80% 55%, 76% 56%, 0% 56%, 0% 20%, 7% 22%, 18% 34%, 31% 35%, 38% 31%, 37% 23%, 25% 9%)";
const UPPER_R_CLIP = "polygon(25% 9%, 37% 23%, 38% 31%, 31% 35%, 22% 35%, 24% 30%, 26% 19%)";
const FORE_R_CLIP = "polygon(0% 0%, 26% 0%, 25% 9%, 26% 19%, 24% 30%, 22% 35%, 18% 34%, 7% 22%, 0% 20%)";
const UPPER_L_CLIP = "polygon(74% 20%, 90% 21%, 94% 30%, 95% 40%, 94% 45%, 82% 44%, 79% 34%, 74% 27%)";
const FORE_L_CLIP = "polygon(81% 38%, 95% 38%, 96% 47%, 95% 55%, 92% 64%, 79% 64%, 80% 52%, 82% 44%)";
const LEG_R_CLIP = "polygon(0% 56%, 54% 56%, 54% 100%, 0% 100%)";
const LEG_L_CLIP = "polygon(54% 56%, 78.5% 56%, 80% 75%, 81.5% 92%, 81.5% 100%, 54% 100%)";

export function DancingRobot({ src, dance, filter, className }: {
  src: string;
  dance: RobotDance;
  filter?: string;
  className?: string;
}) {
  const layer = (clip: string, extra: string, key: string) => (
    <img key={key} src={src} alt="" draggable={false} aria-hidden={key !== "base"}
      className={`dance-layer ${extra}`}
      style={{ clipPath: clip, WebkitClipPath: clip }} />
  );
  // One arm of the rig: the upper-arm layer turns on the shoulder
  // pivot, and the forearm layer nested inside it (the robot's own
  // forearm and hand) turns on the elbow pivot — a real two-joint
  // arm, still attached to the body at the shoulder.
  const arm = (side: "r" | "l", upper: string, fore: string) => (
    <span className={`dance-arm dance-arm--${side}`} aria-hidden="true">
      {layer(upper, "", `upper${side}`)}
      <span className={`dance-fore dance-fore--${side}`}>
        {layer(fore, "", `fore${side}`)}
      </span>
    </span>
  );
  return (
    <span className={`dance-stage dance-${dance} ${className ?? ""}`} style={filter ? { filter } : undefined}>
      {layer(BASE_CLIP, "dance-layer--base", "base")}
      {layer(LEG_R_CLIP, "dance-layer--leg-r", "legr")}
      {layer(LEG_L_CLIP, "dance-layer--leg-l", "legl")}
      {arm("l", UPPER_L_CLIP, FORE_L_CLIP)}
      {arm("r", UPPER_R_CLIP, FORE_R_CLIP)}
    </span>
  );
}

/* ---------------- hats & accessories (SVG drawings) ----------------
   Positioned for the waving pose with MEASURED landmarks (alpha
   scans of the artwork): head dome x 42–75% (centre ≈58%), head top
   y ≈1.5%, eyes y ≈12.3%, mouth y ≈15.5%, chin y ≈19%, neck
   y 19–24%, chest light centre (57.5%, 25.5%). Every hat and
   accessory has its OWN box below, sized and seated per drawing —
   one shared box put every hat in the same wrong place. */

function HatArt({ art }: { art: string }) {
  const common = { fill: "none" } as const;
  switch (art) {
    case "party":
      return (
        <svg viewBox="0 0 100 80" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M50 6 L78 66 Q50 76 22 66 Z" fill="#f2528f" />
          <path d="M38 34 L66 40 M33 50 L70 55" stroke="#ffd93d" strokeWidth="5" strokeLinecap="round" />
          <circle cx="50" cy="8" r="8" fill="#ffd93d" />
          <circle cx="42" cy="46" r="4" fill="#4d96ff" /><circle cx="60" cy="30" r="4" fill="#6bcb77" />
        </svg>
      );
    case "cap":
      return (
        <svg viewBox="0 0 100 60" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M14 44 Q16 16 50 14 Q84 16 86 44 Q50 34 14 44 Z" fill="#2f7fd0" />
          <path d="M50 36 Q78 30 98 40 Q80 50 52 46 Z" fill="#1f5c99" />
          <circle cx="50" cy="14" r="5" fill="#ffd93d" />
        </svg>
      );
    case "grad":
      return (
        <svg viewBox="0 0 100 70" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M50 12 L98 30 L50 48 L2 30 Z" fill="#23272e" />
          <path d="M26 40 L26 56 Q50 66 74 56 L74 40 L50 50 Z" fill="#31363f" />
          <path d="M86 32 L86 56" stroke="#e0a83a" strokeWidth="4" strokeLinecap="round" />
          <circle cx="86" cy="60" r="5" fill="#e0a83a" />
        </svg>
      );
    case "wizard":
      return (
        <svg viewBox="0 0 100 90" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M50 2 Q58 26 74 62 Q50 70 24 62 Q40 28 50 2 Z" fill="#4b3a9e" />
          <ellipse cx="49" cy="66" rx="34" ry="7" fill="#3a2c80" />
          <path d="M47 22 l2.2 4.6 5 .7 -3.6 3.5 .9 5 -4.5 -2.4 -4.5 2.4 .9 -5 -3.6 -3.5 5 -.7 Z" fill="#ffd93d" />
          <circle cx="56" cy="46" r="3" fill="#ffd93d" />
        </svg>
      );
    case "crown":
      return (
        <svg viewBox="0 0 100 64" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M12 52 L8 16 L32 34 L50 8 L68 34 L92 16 L88 52 Z" fill="#f2b824" stroke="#c98f0a" strokeWidth="2" />
          <rect x="10" y="50" width="80" height="9" rx="3" fill="#e0a83a" />
          <circle cx="50" cy="40" r="5.5" fill="#d92b3a" /><circle cx="26" cy="44" r="4" fill="#2f7fd0" /><circle cx="74" cy="44" r="4" fill="#178a50" />
        </svg>
      );
    case "flower":
      return (
        <svg viewBox="0 0 100 44" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M4 30 Q50 6 96 30" stroke="#3f9e4d" strokeWidth="5" fill="none" strokeLinecap="round" />
          {[
            { x: 18, c: "#f2528f" }, { x: 38, c: "#ffd93d" }, { x: 58, c: "#ff8fab" }, { x: 78, c: "#b78bff" },
          ].map((f) => (
            <g key={f.x}>
              {[0, 72, 144, 216, 288].map((r) => (
                <circle key={r} cx={f.x + 7 * Math.cos((r * Math.PI) / 180)} cy={22 + 7 * Math.sin((r * Math.PI) / 180)} r="5.5" fill={f.c} />
              ))}
              <circle cx={f.x} cy={22} r="3.4" fill="#fff3b0" />
            </g>
          ))}
        </svg>
      );
    case "chef":
      return (
        <svg viewBox="0 0 100 76" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M30 34 Q12 30 16 16 Q20 2 36 6 Q42 -4 54 2 Q72 -2 74 12 Q88 16 82 30 Q78 40 66 38 L66 52 L30 52 Z" fill="#ffffff" stroke="#d8dee2" strokeWidth="2" />
          <rect x="28" y="50" width="42" height="10" rx="4" fill="#eef1f3" stroke="#d8dee2" strokeWidth="2" />
        </svg>
      );
    case "halo":
      return (
        <svg viewBox="0 0 100 34" className="h-full w-full" aria-hidden="true">
          <ellipse cx="50" cy="17" rx="40" ry="11" fill="none" stroke="#ffd93d" strokeWidth="6" opacity="0.95" />
          <ellipse cx="50" cy="17" rx="40" ry="11" fill="none" stroke="#fff3b0" strokeWidth="2.5" />
        </svg>
      );
    case "cat":
      return (
        <svg viewBox="0 0 100 52" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M14 48 L10 8 L38 26 Q24 38 14 48 Z" fill="#31363f" />
          <path d="M86 48 L90 8 L62 26 Q76 38 86 48 Z" fill="#31363f" />
          <path d="M17 38 L15 18 L30 27 Q22 33 17 38 Z" fill="#ff9ecb" />
          <path d="M83 38 L85 18 L70 27 Q78 33 83 38 Z" fill="#ff9ecb" />
        </svg>
      );
    case "bear":
      return (
        <svg viewBox="0 0 100 52" className="h-full w-full drop-shadow" aria-hidden="true">
          <circle cx="18" cy="18" r="14" fill="#a9743f" />
          <circle cx="82" cy="18" r="14" fill="#a9743f" />
          <circle cx="18" cy="18" r="7" fill="#e8b98a" />
          <circle cx="82" cy="18" r="7" fill="#e8b98a" />
          <path d="M30 44 Q50 30 70 44 L70 50 Q50 38 30 50 Z" fill="#a9743f" />
        </svg>
      );
    case "sunhat":
      return (
        <svg viewBox="0 0 100 56" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M28 34 Q30 10 50 10 Q70 10 72 34 Z" fill="#f2cf6b" />
          <ellipse cx="50" cy="38" rx="48" ry="10" fill="#eec95c" />
          <path d="M28 32 Q50 40 72 32 L72 38 Q50 46 28 38 Z" fill="#f2528f" />
        </svg>
      );
    case "police":
      return (
        <svg viewBox="0 0 100 60" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M14 42 Q16 14 50 12 Q84 14 86 42 Q50 32 14 42 Z" fill="#27354e" />
          <path d="M50 34 Q78 28 98 38 Q80 48 52 44 Z" fill="#141c2a" />
          <path d="M50 18 l3.4 2.6 4.2 -.6 -1.6 4 1.6 4 -4.2 -.6 -3.4 2.6 -3.4 -2.6 -4.2 .6 1.6 -4 -1.6 -4 4.2 .6 Z" fill="#f2b824" stroke="#c98f0a" strokeWidth="1.2" />
        </svg>
      );
    case "beanie":
      return (
        <svg viewBox="0 0 100 62" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M16 46 Q14 14 50 12 Q86 14 84 46 Q50 36 16 46 Z" fill="#d92b3a" />
          <path d="M18 30 Q50 20 82 30" stroke="#ffffff" strokeWidth="5" fill="none" opacity="0.85" />
          <rect x="12" y="42" width="76" height="10" rx="5" fill="#a31f2c" />
          <circle cx="50" cy="10" r="8" fill="#ffffff" stroke="#d8dee2" strokeWidth="1.6" />
        </svg>
      );
    case "antenna":
      return (
        <svg viewBox="0 0 100 74" className="h-full w-full" aria-hidden="true">
          <path d="M50 66 Q46 36 34 20" stroke="#8a97a3" strokeWidth="4.5" fill="none" strokeLinecap="round" />
          <circle cx="31" cy="15" r="10" fill="#ff5c5c" stroke="#d13a3a" strokeWidth="2" />
          <circle cx="27.5" cy="11.5" r="3.4" fill="#ffc9c9" />
          <path d="M14 62 Q50 52 86 62" stroke="#8a97a3" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.6" />
        </svg>
      );
    case "tophat":
      return (
        <svg viewBox="0 0 100 84" className="h-full w-full drop-shadow" aria-hidden="true">
          <rect x="28" y="6" width="44" height="52" rx="4" fill="#23272e" />
          <rect x="28" y="42" width="44" height="11" fill="#7b3ff2" />
          <ellipse cx="50" cy="62" rx="47" ry="9" fill="#31363f" />
          <path d="M34 12 L34 40" stroke="#4a5058" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
        </svg>
      );
    default:
      return <svg viewBox="0 0 100 60" {...common} aria-hidden="true" />;
  }
}

function AccessoryArt({ art }: { art: string }) {
  switch (art) {
    case "sunglasses":
      return (
        <svg viewBox="0 0 100 40" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M2 10 L98 6" stroke="#23272e" strokeWidth="4" strokeLinecap="round" />
          <rect x="8" y="10" width="34" height="24" rx="9" fill="#23272e" />
          <rect x="58" y="8" width="34" height="24" rx="9" fill="#23272e" />
          <path d="M42 14 Q50 10 58 12" stroke="#23272e" strokeWidth="4" fill="none" />
          <path d="M14 16 L30 16" stroke="#5ec8f2" strokeWidth="3.5" strokeLinecap="round" opacity="0.8" />
          <path d="M64 14 L80 14" stroke="#5ec8f2" strokeWidth="3.5" strokeLinecap="round" opacity="0.8" />
        </svg>
      );
    case "starglasses":
      return (
        <svg viewBox="0 0 100 48" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M25 6 l5.4 11 12.1 1.8 -8.8 8.5 2.1 12 -10.8 -5.7 -10.8 5.7 2.1 -12 -8.8 -8.5 12.1 -1.8 Z" fill="#ffd93d" stroke="#e0a83a" strokeWidth="2" />
          <path d="M75 6 l5.4 11 12.1 1.8 -8.8 8.5 2.1 12 -10.8 -5.7 -10.8 5.7 2.1 -12 -8.8 -8.5 12.1 -1.8 Z" fill="#ffd93d" stroke="#e0a83a" strokeWidth="2" />
          <path d="M44 16 Q50 12 56 16" stroke="#e0a83a" strokeWidth="4" fill="none" />
        </svg>
      );
    case "headphones":
      return (
        <svg viewBox="0 0 100 84" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M12 62 Q10 8 50 6 Q90 8 88 62" fill="none" stroke="#31363f" strokeWidth="7" />
          <rect x="2" y="54" width="17" height="28" rx="7" fill="#31363f" />
          <rect x="81" y="54" width="17" height="28" rx="7" fill="#31363f" />
          <rect x="6" y="62" width="9" height="12" rx="4" fill="#f2528f" />
          <rect x="85" y="62" width="9" height="12" rx="4" fill="#f2528f" />
        </svg>
      );
    case "bowtie":
      return (
        <svg viewBox="0 0 100 44" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M50 22 L12 6 Q6 22 12 38 Z" fill="#d92b3a" />
          <path d="M50 22 L88 6 Q94 22 88 38 Z" fill="#d92b3a" />
          <rect x="42" y="13" width="16" height="18" rx="5" fill="#a31f2c" />
        </svg>
      );
    case "scarf":
      return (
        <svg viewBox="0 0 100 64" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M6 14 Q50 30 94 14 L94 30 Q50 46 6 30 Z" fill="#2f7fd0" />
          <path d="M6 20 Q50 36 94 20" stroke="#ffd93d" strokeWidth="4" fill="none" />
          <path d="M66 34 L78 34 L76 62 L64 60 Z" fill="#2f7fd0" />
          <path d="M64 56 L76 58 M65 50 L77 52" stroke="#ffd93d" strokeWidth="3" />
        </svg>
      );
    case "medal":
      return (
        <svg viewBox="0 0 100 92" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M34 2 L50 34 L30 34 L18 2 Z" fill="#d92b3a" />
          <path d="M66 2 L50 34 L70 34 L82 2 Z" fill="#2f7fd0" />
          <circle cx="50" cy="58" r="26" fill="#f2b824" stroke="#c98f0a" strokeWidth="3" />
          <path d="M50 42 l4.7 9.6 10.6 1.5 -7.7 7.5 1.8 10.5 -9.4 -5 -9.4 5 1.8 -10.5 -7.7 -7.5 10.6 -1.5 Z" fill="#ffe066" />
        </svg>
      );
    case "mustache":
      return (
        <svg viewBox="0 0 100 34" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M50 10 Q38 0 22 6 Q4 12 8 24 Q11 32 24 28 Q40 24 50 16 Q60 24 76 28 Q89 32 92 24 Q96 12 78 6 Q62 0 50 10 Z" fill="#3a2e28" />
        </svg>
      );
    case "heartglasses":
      return (
        <svg viewBox="0 0 100 44" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M25 8 C20 2 10 4 8.5 12 C7 20 16 27 25 33 C34 27 43 20 41.5 12 C40 4 30 2 25 8 Z" fill="#f2528f" stroke="#d13a74" strokeWidth="2" />
          <path d="M75 8 C70 2 60 4 58.5 12 C57 20 66 27 75 33 C84 27 93 20 91.5 12 C90 4 80 2 75 8 Z" fill="#f2528f" stroke="#d13a74" strokeWidth="2" />
          <path d="M41 13 Q50 8 59 13" stroke="#d13a74" strokeWidth="4" fill="none" />
          <path d="M14 12 Q18 9 22 11" stroke="#ffc9dd" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M64 12 Q68 9 72 11" stroke="#ffc9dd" strokeWidth="3" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "eyepatch":
      return (
        <svg viewBox="0 0 100 52" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M0 6 L100 30" stroke="#23272e" strokeWidth="4.5" />
          <circle cx="38" cy="22" r="19" fill="#23272e" />
          <path d="M29 13 l3 3 M47 13 l-3 3 M29 31 l3 -3 M47 31 l-3 -3" stroke="#f2b824" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="38" cy="22" r="3.4" fill="#f2b824" />
        </svg>
      );
    case "chain":
      return (
        <svg viewBox="0 0 100 84" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M8 4 Q50 52 92 4" fill="none" stroke="#f2b824" strokeWidth="5" strokeDasharray="7 3.5" />
          <path d="M50 44 l4.2 8.6 9.5 1.4 -6.9 6.7 1.6 9.4 -8.4 -4.4 -8.4 4.4 1.6 -9.4 -6.9 -6.7 9.5 -1.4 Z" fill="#ffd93d" stroke="#c98f0a" strokeWidth="1.8" />
        </svg>
      );
    case "flowerpin":
      return (
        <svg viewBox="0 0 60 60" className="h-full w-full drop-shadow" aria-hidden="true">
          {[0, 72, 144, 216, 288].map((r) => (
            <circle key={r} cx={30 + 12 * Math.cos((r * Math.PI) / 180)} cy={28 + 12 * Math.sin((r * Math.PI) / 180)} r="10" fill="#ff8fab" />
          ))}
          <circle cx="30" cy="28" r="6.5" fill="#ffd93d" />
          <path d="M38 44 Q46 52 42 58" stroke="#3f9e4d" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "bow":
      return (
        <svg viewBox="0 0 100 56" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M50 28 L14 8 Q6 28 14 48 Z" fill="#f2528f" />
          <path d="M50 28 L86 8 Q94 28 86 48 Z" fill="#f2528f" />
          <path d="M50 28 L22 16 M50 28 L22 40 M50 28 L78 16 M50 28 L78 40" stroke="#d13a74" strokeWidth="2.4" />
          <circle cx="50" cy="28" r="9" fill="#d13a74" />
        </svg>
      );
    case "heromask":
      return (
        <svg viewBox="0 0 100 40" className="h-full w-full drop-shadow" aria-hidden="true">
          <path d="M2 14 Q50 2 98 14 Q96 30 78 33 Q60 36 50 28 Q40 36 22 33 Q4 30 2 14 Z" fill="#2f7fd0" />
          <ellipse cx="28" cy="18" rx="11" ry="6" fill="#eaf6ff" />
          <ellipse cx="72" cy="18" rx="11" ry="6" fill="#eaf6ff" />
          <circle cx="28" cy="18" r="2.8" fill="#35c4f0" /><circle cx="72" cy="18" r="2.8" fill="#35c4f0" />
        </svg>
      );
    default:
      return <svg viewBox="0 0 100 40" aria-hidden="true" />;
  }
}

/* ---------------- surrounding effects ---------------- */

const FX_SPOTS: Array<{ left: string; top: string; delay: string; size: number }> = [
  { left: "4%", top: "58%", delay: "0s", size: 15 },
  { left: "86%", top: "52%", delay: "0.5s", size: 18 },
  { left: "12%", top: "30%", delay: "1s", size: 12 },
  { left: "90%", top: "24%", delay: "1.4s", size: 13 },
  { left: "2%", top: "78%", delay: "1.8s", size: 17 },
  { left: "82%", top: "76%", delay: "0.9s", size: 12 },
  { left: "20%", top: "8%", delay: "2.2s", size: 14 },
  { left: "70%", top: "4%", delay: "0.3s", size: 16 },
];

function FxGlyph({ art, size }: { art: string; size: number }) {
  const s = { width: size, height: size } as CSSProperties;
  switch (art) {
    case "hearts":
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M12 21 C6 16.5 2.5 13 2.5 9.3 C2.5 6.4 4.7 4.5 7.2 4.5 C9 4.5 10.9 5.6 12 7.2 C13.1 5.6 15 4.5 16.8 4.5 C19.3 4.5 21.5 6.4 21.5 9.3 C21.5 13 18 16.5 12 21 Z" fill="#f2528f" />
        </svg>
      );
    case "bubbles":
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <circle cx="12" cy="12" r="9" fill="rgba(140,210,250,0.28)" stroke="#7cc4f5" strokeWidth="1.6" />
          <circle cx="8.5" cy="8.5" r="2.6" fill="rgba(255,255,255,0.75)" />
        </svg>
      );
    case "music":
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M9 18.5 V5 l11 -2 v12.5" fill="none" stroke="#7b3ff2" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="6.5" cy="18.5" r="3" fill="#7b3ff2" /><circle cx="17.5" cy="15.5" r="3" fill="#f2528f" />
        </svg>
      );
    case "snow":
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M12 2 v20 M4 6 l16 12 M20 6 L4 18 M12 2 l-3 3 M12 2 l3 3 M12 22 l-3 -3 M12 22 l3 -3" stroke="#a8d8f0" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "confetti":
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <rect x="4" y="6" width="7" height="11" rx="1.5" fill="#f2528f" transform="rotate(18 7 11)" />
          <rect x="14" y="4" width="6" height="10" rx="1.5" fill="#ffd93d" transform="rotate(-14 17 9)" />
          <circle cx="17" cy="18" r="2.6" fill="#4d96ff" />
        </svg>
      );
    case "leaves":
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M20 3 C10 4 4 10 4 20 C14 20 20 13 20 3 Z" fill="#57b25e" />
          <path d="M5 19 C9 13 13 9 18 5" stroke="#2f7d3c" strokeWidth="1.7" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "petals":
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M12 2 C16 7 18 11 12 22 C6 11 8 7 12 2 Z" fill="#ff9ecb" />
          <path d="M12 5 C13.5 9 13.5 14 12 19" stroke="#f2528f" strokeWidth="1.4" fill="none" />
        </svg>
      );
    case "fireflies":
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <circle cx="12" cy="12" r="10" fill="rgba(216,247,106,0.22)" />
          <circle cx="12" cy="12" r="4.6" fill="#d8f76a" />
          <circle cx="10.4" cy="10.4" r="1.6" fill="#ffffff" opacity="0.85" />
        </svg>
      );
    case "sparks":
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M13 1 L4.5 14 H11 L9.8 23 L19 9.5 H12.4 Z" fill="#ffd93d" stroke="#e0a83a" strokeWidth="1.1" />
        </svg>
      );
    default: // sparkles
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M12 1 C13 7 14.5 10.5 23 12 C14.5 13.5 13 17 12 23 C11 17 9.5 13.5 1 12 C9.5 10.5 11 7 12 1 Z" fill="#ffd93d" />
        </svg>
      );
  }
}

function EffectLayer({ art }: { art: string }) {
  if (art === "aura") {
    return (
      <span aria-hidden="true" className="anim-fx-aura"
        style={{
          position: "absolute", left: "50%", top: "46%", width: "118%", aspectRatio: "1",
          transform: "translate(-50%, -50%)", borderRadius: "9999px", zIndex: 0,
          background: "conic-gradient(from 0deg, #ff6b6b, #ffd93d, #6bcb77, #4d96ff, #9b5de5, #ff6b6b)",
          filter: "blur(16px)", opacity: 0.6,
        }} />
    );
  }
  const animClass = art === "hearts" || art === "bubbles" || art === "music"
    ? "anim-fx-rise"
    : art === "confetti" || art === "snow" || art === "leaves" || art === "petals"
      ? "anim-fx-fall"
      : "anim-fx-twinkle";
  return (
    <span className="fx-layer" aria-hidden="true" style={{ zIndex: 3 }}>
      {FX_SPOTS.map((p, i) => (
        <span key={i} className={`fx-p ${animClass}`}
          style={{ left: p.left, top: p.top, animationDelay: p.delay }}>
          <FxGlyph art={art} size={p.size} />
        </span>
      ))}
    </span>
  );
}

/* ---------------- the full figure ----------------
   Layout boxes for the overlays, each one calibrated per drawing to
   the measured landmarks above: hats are centred on the head centre
   (x ≈58%) with their seat/brim/band landing on the dome (top
   y ≈1.5%, dome sides 42–75%); glasses sit on the eyes (y ≈12.3%,
   eye centres x ≈50.5% / 63.5%); neck items wrap the neck
   (y 19–24%); chest items hang on the chest light (57.5%, 25.5%). */
const HAT_BOX: Record<string, CSSProperties> = {
  party: { left: "45.5%", top: "-4.5%", width: "26%", zIndex: 2 },
  cap: { left: "41.5%", top: "-0.5%", width: "34%", zIndex: 2 },
  grad: { left: "38.5%", top: "-4%", width: "40%", zIndex: 2 },
  wizard: { left: "42%", top: "-5%", width: "34%", zIndex: 2 },
  crown: { left: "43.5%", top: "-3.5%", width: "30%", zIndex: 2 },
  flower: { left: "40.5%", top: "0.5%", width: "36%", zIndex: 2 },
  chef: { left: "43%", top: "0%", width: "32%", zIndex: 2 },
  halo: { left: "43.5%", top: "-3.5%", width: "30%", zIndex: 2 },
  cat: { left: "41%", top: "-2%", width: "34%", zIndex: 2 },
  bear: { left: "40.5%", top: "-2.5%", width: "36%", zIndex: 2 },
  sunhat: { left: "37.5%", top: "-1%", width: "42%", zIndex: 2 },
  police: { left: "41.5%", top: "-0.5%", width: "34%", zIndex: 2 },
  beanie: { left: "41%", top: "0.5%", width: "35%", zIndex: 2 },
  antenna: { left: "42%", top: "-4.5%", width: "26%", zIndex: 2 },
  tophat: { left: "41.5%", top: "-5%", width: "34%", zIndex: 2 },
};
const ACC_BOX: Record<string, CSSProperties> = {
  sunglasses: { left: "40.5%", top: "8.8%", width: "33%", zIndex: 2 },
  starglasses: { left: "43%", top: "9%", width: "30%", zIndex: 2 },
  headphones: { left: "36.5%", top: "-1.5%", width: "43%", zIndex: 2 },
  bowtie: { left: "48%", top: "19.5%", width: "20%", zIndex: 2 },
  scarf: { left: "41%", top: "16.5%", width: "34%", zIndex: 2 },
  medal: { left: "48.5%", top: "21.5%", width: "19%", zIndex: 2 },
  mustache: { left: "48.5%", top: "14.3%", width: "19%", zIndex: 2 },
  heartglasses: { left: "43%", top: "9.5%", width: "31%", zIndex: 2 },
  eyepatch: { left: "50.5%", top: "8.5%", width: "34%", zIndex: 2 },
  heromask: { left: "41.5%", top: "9.5%", width: "33%", zIndex: 2 },
  chain: { left: "40%", top: "19%", width: "36%", zIndex: 2 },
  flowerpin: { left: "66%", top: "23.5%", width: "10%", zIndex: 2 },
  bow: { left: "58.5%", top: "1.5%", width: "19%", zIndex: 2 },
};

export function RobotFigure({ src, filter, filterAnim, animClass, dance, hat, accessory, effect, shadow, imgClassName, className }: {
  src: string;
  filter?: string;
  filterAnim?: string | null;
  animClass?: string | null;
  dance?: RobotDance | null;
  hat?: string | null;
  accessory?: string | null;
  effect?: string | null;
  /** Drop-shadow filter for the portrait (kept outside the color tint). */
  shadow?: string;
  imgClassName?: string;
  className?: string;
}) {
  const tint = filterAnim ? undefined : filter;
  // A whole-body motion (animClass) rides on the dance STAGE when a
  // dance is equipped, so the two compose — the stage floats/sways
  // while the robot's own arms and legs dance — instead of the
  // motion being silently dropped the moment any dance is on (the
  // root of the «الأزياء توقّف الرقصات والحالات» report: with an
  // outfit equipped the widget showed the dance in every mood and
  // the laugh/think/celebration classes never reached the figure).
  //
  // The ANIMATED glow (filterAnim: rainbow / galaxy) rides on the
  // WRAPPER span below, NEVER on the figure element itself. Both
  // the glow classes and every mood/motion class (float, sway,
  // wiggle, bounce, spin…) set the single CSS `animation` property,
  // and the glow classes are defined LAST in theme.css — so on one
  // element the glow's hue-cycle silently overrode the mood
  // animation and the robot stood frozen in every mood (no laugh
  // on tap, no thinking sway, no celebration bounce) whenever an
  // animated glow was worn together with an outfit: the owner's
  // repeated «الحركات اللي في المساعد نفسه واقفة مع الزي» report.
  // On separate elements the two animations compose: the wrapper
  // cycles the glow's colors while the figure itself keeps moving.
  const body = dance ? (
    <DancingRobot src={src} dance={dance} filter={tint}
      className={`${animClass ?? ""} ${imgClassName ?? "h-full w-auto max-w-full"}`} />
  ) : (
    <img src={src} alt="" draggable={false}
      className={`${animClass ?? ""} ${imgClassName ?? "h-full w-auto max-w-full"} block select-none object-contain`}
      style={tint ? { filter: tint } : undefined} />
  );
  return (
    <span className={`relative inline-block leading-none ${className ?? ""}`} style={shadow ? { filter: shadow } : undefined}>
      {effect && <EffectLayer art={effect} />}
      <span className={`relative block h-full ${filterAnim ?? ""}`} style={{ zIndex: 1 }}>{body}</span>
      {hat && HAT_BOX[hat] && (
        <span className="pointer-events-none absolute block" style={HAT_BOX[hat]} aria-hidden="true">
          <HatArt art={hat} />
        </span>
      )}
      {accessory && ACC_BOX[accessory] && (
        <span className="pointer-events-none absolute block" style={ACC_BOX[accessory]} aria-hidden="true">
          <AccessoryArt art={accessory} />
        </span>
      )}
    </span>
  );
}
