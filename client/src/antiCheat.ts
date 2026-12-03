// Anti-cheat exam guard (وضع الامتحان ضد الغش), shared by the standard
// exam screen and the interactive exam screen. While a real EXAM is
// running (mode "exam" — practice is never guarded), the hook watches
// for the student leaving the exam screen:
//
// - the document becoming hidden (switching apps on the phone, switching
//   browser tabs, minimizing) → kind "tab_switch";
// - the window losing focus without being hidden (switching to another
//   window/app on a desktop) → kind "window_blur".
//
// One continuous absence is ONE episode: whichever signal fires first
// opens the episode (and decides its kind) and reports it immediately
// through `onViolation` (the screens wire that to the server's
// `reportCheatAttempt`, so the attempt is recorded even if the student
// then quits the exam); further signals while still away are ignored.
// When the student comes back (document visible / window focused), the
// episode closes and `warning` turns true so the screen can show the
// recorded-attempt warning the student must acknowledge.

import { useEffect, useRef, useState } from "react";

export type CheatKind = "tab_switch" | "window_blur";

export function useAntiCheatGuard(
  active: boolean,
  onViolation: (kind: CheatKind) => void,
): { count: number; warning: boolean; dismissWarning: () => void } {
  const [count, setCount] = useState(0);
  const [warning, setWarning] = useState(false);
  const awayRef = useRef(false);
  // The screens pass a fresh closure on every render; keep the latest in
  // a ref so the listeners bind once per activation, not per render.
  const violationRef = useRef(onViolation);
  violationRef.current = onViolation;

  useEffect(() => {
    if (!active) return;
    const startEpisode = (kind: CheatKind) => {
      if (awayRef.current) return;
      awayRef.current = true;
      setCount((c) => c + 1);
      violationRef.current(kind);
    };
    const endEpisode = () => {
      if (!awayRef.current) return;
      awayRef.current = false;
      setWarning(true);
    };
    const onVisibility = () => {
      if (document.hidden) startEpisode("tab_switch");
      else endEpisode();
    };
    const onBlur = () => startEpisode("window_blur");
    const onFocus = () => {
      if (!document.hidden) endEpisode();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
    };
  }, [active]);

  return { count, warning, dismissWarning: () => setWarning(false) };
}
