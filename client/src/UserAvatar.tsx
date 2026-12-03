// Profile-picture rendering shared by the header chip, Settings, linked
// students, the admin panel and the leaderboards.
//
// An account's picture is one of:
// - a built-in avatar (id in AVATAR_PRESETS) — flat illustrated characters
//   generated for the platform and bundled as owned assets;
// - "custom" — a photo the user picked from their device gallery, stored
//   server-side as a blob; the server hands its display URL as avatarUrl;
// - null — the default look: the first letter of the name on the accent.

import avatarOwl from "./assets/avatars/avatar-owl.webp";
import avatarFox from "./assets/avatars/avatar-fox.webp";
import avatarPanda from "./assets/avatars/avatar-panda.webp";
import avatarLion from "./assets/avatars/avatar-lion.webp";
import avatarCat from "./assets/avatars/avatar-cat.webp";
import avatarRabbit from "./assets/avatars/avatar-rabbit.webp";
import avatarPenguin from "./assets/avatars/avatar-penguin.webp";
import avatarKoala from "./assets/avatars/avatar-koala.webp";
import type { DictKey } from "./i18n";

export interface AvatarPreset {
  id: string;
  img: string;
  labelKey: DictKey;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  { id: "owl", img: avatarOwl, labelKey: "avatarOwl" },
  { id: "fox", img: avatarFox, labelKey: "avatarFox" },
  { id: "panda", img: avatarPanda, labelKey: "avatarPanda" },
  { id: "lion", img: avatarLion, labelKey: "avatarLion" },
  { id: "cat", img: avatarCat, labelKey: "avatarCat" },
  { id: "rabbit", img: avatarRabbit, labelKey: "avatarRabbit" },
  { id: "penguin", img: avatarPenguin, labelKey: "avatarPenguin" },
  { id: "koala", img: avatarKoala, labelKey: "avatarKoala" },
];

const PRESET_IMG = new Map(AVATAR_PRESETS.map((p) => [p.id, p.img]));

/** Bundled image for a built-in avatar id; null for "custom"/default/unknown. */
export function presetImage(preset: string | null | undefined): string | null {
  if (!preset) return null;
  return PRESET_IMG.get(preset) ?? null;
}

export interface AvatarSource {
  name: string;
  avatarPreset: string | null;
  avatarUrl: string | null;
}

export function UserAvatar({
  source,
  size,
  className = "",
}: {
  source: AvatarSource;
  size: number;
  className?: string;
}) {
  const img =
    source.avatarPreset === "custom"
      ? source.avatarUrl
      : presetImage(source.avatarPreset);
  const picture = img ? (
    <img
      src={img}
      alt=""
      width={size}
      height={size}
      className="shrink-0 rounded-full object-cover ring-1 ring-black/10"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full bg-accent font-display font-bold text-white"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.45) }}
    >
      {source.name.trim().charAt(0) || "؟"}
    </span>
  );
  return <span className={`inline-flex shrink-0 ${className}`}>{picture}</span>;
}
