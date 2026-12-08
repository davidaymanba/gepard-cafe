"use client";
import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { dict, type Dict } from "@/lib/i18n";
import type { Lang } from "@/lib/site";
import { num as fnum, price as fprice, type Numerals } from "@/lib/format";

type Ctx = {
  lang: Lang;
  d: Dict;
  numerals: Numerals;
  setNumerals: (n: Numerals) => void;
  n: (v: number | string) => string;
  p: (v: number | null) => string;
};
const PrefsCtx = createContext<Ctx | null>(null);

// The Arabic/Latin numerals choice lives in localStorage and is read as an external store.
const NUM_KEY = "gepard:numerals";
const NUM_EVENT = "gepard:numerals";
function readNumerals(): Numerals {
  try { return localStorage.getItem(NUM_KEY) === "latn" ? "latn" : "arab"; } catch { return "arab"; }
}
function subscribeNumerals(cb: () => void) {
  window.addEventListener(NUM_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(NUM_EVENT, cb); window.removeEventListener("storage", cb); };
}

export function PrefsProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  const numerals = useSyncExternalStore(subscribeNumerals, readNumerals, () => "arab" as Numerals);
  const setNumerals = (v: Numerals) => {
    localStorage.setItem(NUM_KEY, v);
    window.dispatchEvent(new Event(NUM_EVENT));
  };
  const value: Ctx = {
    lang, d: dict[lang], numerals, setNumerals,
    n: (v) => fnum(v, lang, numerals),
    p: (v) => fprice(v, lang, numerals),
  };
  return <PrefsCtx.Provider value={value}>{children}</PrefsCtx.Provider>;
}

export function usePrefs() {
  const c = useContext(PrefsCtx);
  if (!c) throw new Error("usePrefs outside PrefsProvider");
  return c;
}
