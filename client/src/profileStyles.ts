// Points-store profile styles (أشكال الملف): decorative nameplate themes
// a student buys with earned points in the store and equips on their
// profile. A style paints the profile card banner and the name chip on
// leaderboards with its gradient. These are profile-card themes — the
// platform has no picture frames (removed at the owner's request).

export interface ProfileStyleDef {
  id: string;
  gradient: string;
}

export const PROFILE_STYLES: Record<string, ProfileStyleDef> = {
  ocean: { id: "ocean", gradient: "linear-gradient(120deg, #0b7285, #15aabf)" },
  forest: { id: "forest", gradient: "linear-gradient(120deg, #1e7a46, #66bb6a)" },
  sunset: { id: "sunset", gradient: "linear-gradient(120deg, #e8590c, #f59f00)" },
  royal: { id: "royal", gradient: "linear-gradient(120deg, #97700a, #e0a83a)" },
  sky: { id: "sky", gradient: "linear-gradient(120deg, #0284c7, #38bdf8)" },
  lavender: { id: "lavender", gradient: "linear-gradient(120deg, #7c3aed, #c084fc)" },
  rose: { id: "rose", gradient: "linear-gradient(120deg, #e11d63, #fb7185)" },
  emerald: { id: "emerald", gradient: "linear-gradient(120deg, #047857, #34d399)" },
  crimson: { id: "crimson", gradient: "linear-gradient(120deg, #b91c1c, #ef4444)" },
  coffee: { id: "coffee", gradient: "linear-gradient(120deg, #6f4e37, #a9744f)" },
  midnight: { id: "midnight", gradient: "linear-gradient(120deg, #1e293b, #475569)" },
};

/** The style definition for a stored style key, or null for the default look. */
export function profileStyleOf(key: string | null | undefined): ProfileStyleDef | null {
  if (!key) return null;
  return PROFILE_STYLES[key] ?? null;
}
