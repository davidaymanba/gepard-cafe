import { promises as fs } from "node:fs";
import path from "node:path";
import type { Occasion, Seating, Status } from "./site";
import { todayRiyadh } from "./format";

/**
 * Tiny JSON-file store. Good enough for a demo:
 *  - locally: ./.data/db.json
 *  - on Vercel: /tmp/gepard/db.json (ephemeral: resets on cold starts)
 * Swap for a real database (Postgres/Supabase/Turso) before going live.
 */
export type Reservation = {
  id: string;
  code: string;
  name: string;
  phone: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  guests: number;
  seating: Seating;
  occasion: Occasion;
  notes: string;
  status: Status;
  source: "web" | "chat" | "demo";
  createdAt: string;
};

export type BoxOrder = {
  id: string;
  code: string;
  boxId: string;
  boxName: { ar: string; en: string };
  quantity: number;
  unitPrice: number;
  total: number;
  pickupDate: string;
  pickupTime: string;
  giftMessage: string;
  name: string;
  phone: string;
  status: Status;
  source: "web" | "chat" | "demo";
  createdAt: string;
};

type DB = { reservations: Reservation[]; orders: BoxOrder[] };

const DIR = process.env.DATA_DIR || (process.env.VERCEL ? "/tmp/gepard" : path.join(process.cwd(), ".data"));
const FILE = path.join(DIR, "db.json");

let queue: Promise<unknown> = Promise.resolve();
/** Serialise all access so concurrent requests can't clobber the file. */
function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

async function load(): Promise<DB> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as DB;
  } catch {
    const db = seed();
    await save(db);
    return db;
  }
}
async function save(db: DB) {
  await fs.mkdir(DIR, { recursive: true });
  const tmp = FILE + ".tmp";
  await fs.writeFile(tmp, JSON.stringify(db, null, 2));
  await fs.rename(tmp, FILE);
}

export const read = () => locked(load);
export function write<T>(fn: (db: DB) => T): Promise<T> {
  return locked(async () => {
    const db = await load();
    const out = fn(db);
    await save(db);
    return out;
  });
}

export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const newCode = (prefix: string) => `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;

/** A few sample rows so /admin never looks empty in the meeting. */
function seed(): DB {
  const now = new Date().toISOString();
  const d0 = todayRiyadh(0), d1 = todayRiyadh(1), d2 = todayRiyadh(2);
  const r = (name: string, phone: string, date: string, time: string, guests: number, seating: Seating, occasion: Occasion, status: Status, notes = ""): Reservation => ({
    id: newId(), code: newCode("GP"), name, phone, date, time, guests, seating, occasion, notes, status, source: "demo", createdAt: now,
  });
  return {
    reservations: [
      r("نورة العتيبي", "0551234567", d0, "20:00", 2, "window", "normal", "confirmed"),
      r("عبدالله القحطاني", "0569876543", d0, "21:00", 4, "indoor", "business", "new", "يفضّل طاولة هادئة"),
      r("Sarah Al-Harbi", "0541112233", d0, "22:00", 3, "window", "birthday", "new", "Birthday candle on the cake please"),
      r("فهد الدوسري", "0533344455", d1, "19:00", 6, "private", "birthday", "confirmed", "كيكة جيبارد سكواد"),
      r("ريم الشهري", "0507788990", d1, "17:00", 2, "window", "normal", "new"),
      r("محمد الغامدي", "0582233445", d2, "21:00", 5, "indoor", "business", "cancelled"),
    ],
    orders: [
      {
        id: newId(), code: newCode("BX"), boxId: "demo", boxName: { ar: "بوكس قهوة اليوم الربوة", en: "Al-Rabwa Coffee Day Box" },
        quantity: 2, unitPrice: 69, total: 138, pickupDate: d0, pickupTime: "16:30", giftMessage: "", name: "خالد المطيري", phone: "0555566778",
        status: "confirmed", source: "demo", createdAt: now,
      },
      {
        id: newId(), code: newCode("BX"), boxId: "demo", boxName: { ar: "بوكس قهوة اليوم ايوانا", en: "Iwana Coffee Day Box" },
        quantity: 1, unitPrice: 69, total: 69, pickupDate: d1, pickupTime: "09:30", giftMessage: "صباحك جيبارد ☕️", name: "Lama", phone: "0591122334",
        status: "new", source: "demo", createdAt: now,
      },
    ],
  };
}
