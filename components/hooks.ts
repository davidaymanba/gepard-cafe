"use client";
import { useSyncExternalStore } from "react";
import { todayRiyadh } from "@/lib/format";
import { site } from "@/lib/site";

const noop = () => () => {};

/** Today's date in Riyadh on the client; null during prerender (keeps pages static and hydration-safe). */
export function useToday(offset = 0): string | null {
  return useSyncExternalStore(noop, () => todayRiyadh(offset), () => null);
}

/** Today's weekday (0 = Sunday) in Riyadh on the client; -1 during prerender. */
export function useRiyadhWeekday(): number {
  return useSyncExternalStore(
    noop,
    () => new Date(new Date().toLocaleString("en-US", { timeZone: site.timezone })).getDay(),
    () => -1,
  );
}
