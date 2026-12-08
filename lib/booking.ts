import { z } from "zod";
import { site, type Lang, type Seating } from "./site";
import { read, write, newId, newCode, type Reservation, type BoxOrder } from "./db";
import { boxes } from "./menu";
import { normalizePhone, todayRiyadh, weekdayOf } from "./format";

/* ───────────── availability ───────────── */

export type SlotInfo = {
  time: string;
  open: boolean; // inside opening hours and not in the past
  free: { total: number; window: number; indoor: number; private: number };
};

const toMin = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };

/** Slots that fall inside the opening hours for that weekday. */
export function slotsForDate(date: string): string[] {
  const rule = site.hours.find((h) => (h.days as readonly number[]).includes(weekdayOf(date)));
  if (!rule) return [];
  const open = toMin(rule.open);
  let close = toMin(rule.close);
  if (close <= open) close += 24 * 60;
  return site.booking.slots.filter((s) => toMin(s) >= open && toMin(s) + 60 <= close);
}

/** Deterministic "existing bookings" so the demo looks like a busy, real café. */
function demoLoad(date: string, time: string) {
  let h = 0;
  for (const ch of date + time) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const r = (h % 1000) / 1000;
  const hour = +time.slice(0, 2);
  const wd = weekdayOf(date);
  const weekend = wd === 4 || wd === 5; // Thu/Fri nights are the busiest
  const peak = hour >= 19 && hour <= 22;
  const tables = peak ? 4 + Math.floor(r * (weekend ? 5 : 3)) : hour >= 16 ? 1 + Math.floor(r * 3) : Math.floor(r * 2);
  const window = peak ? Math.min(site.booking.windowTablesPerSlot, 2 + Math.floor(r * (weekend ? 3 : 2))) : Math.floor(r * 2);
  const priv = peak && r > 0.55 ? 1 : 0;
  return { tables, window, priv };
}

export async function availability(date: string): Promise<SlotInfo[]> {
  const db = await read();
  const today = todayRiyadh();
  const nowMin = toMin(new Intl.DateTimeFormat("en-GB", { timeZone: site.timezone, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()));
  const { tablesPerSlot, windowTablesPerSlot, privateTablesPerSlot } = site.booking;
  return slotsForDate(date).map((time) => {
    const booked = db.reservations.filter((r) => r.date === date && r.time === time && r.status !== "cancelled" && r.source !== "demo");
    const demo = demoLoad(date, time);
    const count = (s: Seating) => booked.filter((b) => b.seating === s).length;
    // Zones: window (4) + private (1) + indoor (the rest of the 10 tables).
    const indoorCap = tablesPerSlot - windowTablesPerSlot - privateTablesPerSlot;
    const demoIndoor = Math.max(0, demo.tables - demo.window - demo.priv);
    const isPast = date < today || (date === today && toMin(time) <= nowMin + 30);
    const window = isPast ? 0 : Math.max(0, windowTablesPerSlot - demo.window - count("window"));
    const priv = isPast ? 0 : Math.max(0, privateTablesPerSlot - demo.priv - count("private"));
    const indoor = isPast ? 0 : Math.max(0, indoorCap - demoIndoor - count("indoor"));
    return { time, open: !isPast, free: { total: window + priv + indoor, window, indoor, private: priv } };
  });
}

export async function checkAvailability(date: string, time: string, guests: number, seating: Seating) {
  const err = validateDate(date);
  if (err) return { available: false, reason: err, alternatives: [] as string[] };
  if (guests > site.booking.maxGuests) return { available: false, reason: "too_many_guests", alternatives: [] };
  const slots = await availability(date);
  const slot = slots.find((s) => s.time === time);
  const fits = (s: SlotInfo) => s.open && s.free[seating] > 0;
  const alternatives = slots.filter(fits).map((s) => s.time);
  if (!slot) return { available: false, reason: "outside_hours", alternatives };
  return { available: fits(slot), reason: fits(slot) ? null : slot.open ? "full" : "past", alternatives, freeTables: slot.free };
}

function validateDate(date: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "invalid_date";
  if (date < todayRiyadh()) return "past";
  if (date > todayRiyadh(site.booking.daysAhead)) return "too_far";
  return null;
}

/* ───────────── reservations ───────────── */

export const ReservationInput = z.object({
  name: z.string().trim().min(2).max(60),
  phone: z.string().trim().min(9).max(20),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  guests: z.coerce.number().int().min(1).max(site.booking.maxGuests),
  seating: z.enum(["window", "indoor", "private"]),
  occasion: z.enum(["normal", "birthday", "business"]).default("normal"),
  notes: z.string().trim().max(300).optional().default(""),
});

export type Result<T> = { ok: true; data: T } | { ok: false; error: string; alternatives?: string[] };

export async function createReservation(input: unknown, source: "web" | "chat"): Promise<Result<Reservation>> {
  const parsed = ReservationInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid:" + parsed.error.issues.map((i) => i.path.join(".")).join(",") };
  const v = parsed.data;
  const phone = normalizePhone(v.phone);
  if (!phone) return { ok: false, error: "invalid_phone" };
  const check = await checkAvailability(v.date, v.time, v.guests, v.seating);
  if (!check.available) return { ok: false, error: check.reason ?? "unavailable", alternatives: check.alternatives };
  const rec: Reservation = { id: newId(), code: newCode("GP"), ...v, phone, notes: v.notes ?? "", status: "new", source, createdAt: new Date().toISOString() };
  await write((db) => db.reservations.push(rec));
  return { ok: true, data: rec };
}

/* ───────────── box orders ───────────── */

export const BoxOrderInput = z.object({
  boxId: z.string().min(1),
  quantity: z.coerce.number().int().min(1).max(20),
  pickupDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  pickupTime: z.string().regex(/^\d{2}:\d{2}$/),
  giftMessage: z.string().trim().max(200).optional().default(""),
  name: z.string().trim().min(2).max(60),
  phone: z.string().trim().min(9).max(20),
});

export function resolveBox(q: string) {
  const s = q.toLowerCase();
  return boxes.find((b) => b.id === q) ??
    boxes.find((b) => /iwana|aywana|ايوانا|إيوانا|كولومب|colomb/i.test(s) && /iwana|ايوانا/i.test(b.name.en + b.name.ar)) ??
    boxes.find((b) => /rabwa|الربوة|ربوة|اثيوب|إثيوب|ethiop/i.test(s) && /rabwa|الربوة/i.test(b.name.en + b.name.ar)) ??
    boxes.find((b) => b.name.ar.includes(q) || b.name.en.toLowerCase().includes(s));
}

export async function createBoxOrder(input: unknown, source: "web" | "chat"): Promise<Result<BoxOrder>> {
  const parsed = BoxOrderInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid:" + parsed.error.issues.map((i) => i.path.join(".")).join(",") };
  const v = parsed.data;
  const box = resolveBox(v.boxId);
  if (!box || !box.price) return { ok: false, error: "unknown_box" };
  const phone = normalizePhone(v.phone);
  if (!phone) return { ok: false, error: "invalid_phone" };
  const dErr = validateDate(v.pickupDate);
  if (dErr) return { ok: false, error: dErr };
  const rule = site.hours.find((h) => (h.days as readonly number[]).includes(weekdayOf(v.pickupDate)));
  if (rule) {
    const t = toMin(v.pickupTime), o = toMin(rule.open);
    let c = toMin(rule.close); if (c <= o) c += 1440;
    const tt = t < o ? t + 1440 : t;
    if (tt < o || tt > c - 30) return { ok: false, error: "outside_hours" };
  }
  const rec: BoxOrder = {
    id: newId(), code: newCode("BX"), boxId: box.id, boxName: box.name, quantity: v.quantity, unitPrice: box.price,
    total: box.price * v.quantity, pickupDate: v.pickupDate, pickupTime: v.pickupTime, giftMessage: v.giftMessage ?? "",
    name: v.name, phone, status: "new", source, createdAt: new Date().toISOString(),
  };
  await write((db) => db.orders.push(rec));
  return { ok: true, data: rec };
}

/* ───────────── shared helpers ───────────── */

export function errorText(code: string, lang: Lang): string {
  const ar: Record<string, string> = {
    invalid_date: "التاريخ غير صحيح", past: "هذا الموعد مضى", too_far: `نستقبل الحجوزات حتى ${site.booking.daysAhead} يومًا مقدمًا`,
    too_many_guests: `للمجموعات أكثر من ${site.booking.maxGuests} أشخاص تواصل معنا واتساب`, outside_hours: "خارج أوقات العمل",
    full: "هذا الوقت ممتلئ لهذا النوع من الجلسات", invalid_phone: "رقم الجوال غير صحيح (مثال: 05XXXXXXXX)", unknown_box: "نوع البوكس غير معروف",
  };
  const en: Record<string, string> = {
    invalid_date: "Invalid date", past: "That time has already passed", too_far: `We take bookings up to ${site.booking.daysAhead} days ahead`,
    too_many_guests: `For groups over ${site.booking.maxGuests}, please contact us on WhatsApp`, outside_hours: "Outside opening hours",
    full: "That slot is full for this seating", invalid_phone: "Invalid mobile number (e.g. 05XXXXXXXX)", unknown_box: "Unknown box type",
  };
  const dict = lang === "ar" ? ar : en;
  if (code.startsWith("invalid:")) return lang === "ar" ? "بعض البيانات ناقصة أو غير صحيحة" : "Some details are missing or invalid";
  return dict[code] ?? (lang === "ar" ? "تعذّر إتمام الطلب" : "Something went wrong");
}

export function waLink(text: string) {
  return `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`;
}
