"use client";
import { usePrefs } from "./Prefs";
/** A number that follows the user's Arabic/Latin numeral preference. */
export function Num({ v }: { v: number | string }) {
  const { n } = usePrefs();
  return <>{n(v)}</>;
}
export function Price({ v }: { v: number | null }) {
  const { p } = usePrefs();
  return <>{p(v)}</>;
}
