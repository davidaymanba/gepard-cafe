import type { Lang } from "./site";

export type Numerals = "arab" | "latn";

export function num(n: number | string, lang: Lang, numerals: Numerals = "arab"): string {
  const s = String(n);
  if (lang === "en" || numerals === "latn") return s;
  return s.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d]);
}

export function price(n: number | null, lang: Lang, numerals: Numerals = "arab"): string {
  if (n == null) return lang === "ar" ? "السعر عند الطلب" : "Ask for price";
  return lang === "ar" ? `${num(n, lang, numerals)} ر.س` : `SAR ${n}`;
}

/** "YYYY-MM-DD" for today in Riyadh. */
export function todayRiyadh(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export function dateLabel(iso: string, lang: Lang, numerals: Numerals = "arab", opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 12));
  const locale = lang === "ar" ? (numerals === "arab" ? "ar-SA-u-ca-gregory-nu-arab" : "ar-SA-u-ca-gregory-nu-latn") : "en-GB";
  return new Intl.DateTimeFormat(locale, { ...opts, timeZone: "UTC" }).format(date);
}

/** "21:00" -> "٩:٠٠ م" / "9:00 PM" */
export function timeLabel(hhmm: string, lang: Lang, numerals: Numerals = "arab"): string {
  const [h, m] = hhmm.split(":").map(Number);
  const h12 = ((h + 11) % 12) + 1;
  const s = `${h12}:${String(m).padStart(2, "0")}`;
  if (lang === "en") return `${s} ${h < 12 ? "AM" : "PM"}`;
  return `${num(s, lang, numerals)} ${h < 12 ? "ص" : "م"}`;
}

export function weekdayOf(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
}

/** Normalise Saudi mobile numbers to 05XXXXXXXX (accepts +9665…, 9665…, 5…, Arabic digits). */
export function normalizePhone(p: string): string | null {
  const digits = p.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/\D/g, "");
  let local = digits;
  if (local.startsWith("00966")) local = local.slice(5);
  else if (local.startsWith("966")) local = local.slice(3);
  if (local.startsWith("5") && local.length === 9) local = "0" + local;
  return /^05\d{8}$/.test(local) ? local : null;
}
