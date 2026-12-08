import { z } from "zod";
import { checkAvailability, createBoxOrder, createReservation, errorText, waLink, resolveBox } from "../booking";
import { boxes } from "../menu";
import { site, type Lang } from "../site";
import type { BoxOrder, Reservation } from "../db";

/** UI cards the chat widget can render under an assistant message. */
export type Card =
  | { kind: "reservation"; data: Reservation; ics: string; wa: string }
  | { kind: "order"; data: BoxOrder; wa: string }
  | { kind: "handoff"; url: string; reason: string };

/* ── schemas (validated server-side before any tool runs) ── */
export const schemas = {
  check_availability: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    time: z.string().regex(/^\d{2}:\d{2}$/),
    guests: z.number().int().min(1).max(50),
    seating: z.enum(["window", "indoor", "private"]),
  }),
  create_reservation: z.object({
    name: z.string().min(1),
    phone: z.string().min(5),
    date: z.string(),
    time: z.string(),
    guests: z.number().int(),
    seating: z.enum(["window", "indoor", "private"]),
    occasion: z.enum(["normal", "birthday", "business"]),
    notes: z.string(),
  }),
  create_box_order: z.object({
    box_type: z.string().min(1),
    quantity: z.number().int().min(1),
    pickup_datetime: z.string().regex(/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/),
    gift_message: z.string(),
    name: z.string().min(1),
    phone: z.string().min(5),
  }),
  handoff_to_human: z.object({ reason: z.string().min(1) }),
};
export type ToolName = keyof typeof schemas;

/** JSON-schema definitions sent to Claude. */
export const toolDefs = [
  {
    name: "check_availability",
    description:
      "Check whether a table is free at Gepard for a given date, time slot, party size and seating type. Returns available=true/false and a list of alternative free times that day. Call this before proposing or confirming a slot. Slots are on the hour (e.g. 20:00).",
    input_schema: {
      type: "object",
      properties: {
        date: { type: "string", description: "Date in YYYY-MM-DD (Riyadh time)" },
        time: { type: "string", description: "24h slot time HH:MM, on the hour, e.g. 21:00" },
        guests: { type: "integer", description: "Number of guests" },
        seating: { type: "string", enum: ["window", "indoor", "private"], description: "window = by the view (limited), indoor, private = private occasion corner" },
      },
      required: ["date", "time", "guests", "seating"],
      additionalProperties: false,
    },
  },
  {
    name: "create_reservation",
    description:
      "Create a table reservation. Only call AFTER you have every field AND the guest has explicitly confirmed the full summary (date, time, guests, seating, occasion, name, phone). Returns the booking reference.",
    input_schema: {
      type: "object",
      properties: {
        name: { type: "string" },
        phone: { type: "string", description: "Saudi mobile, e.g. 05XXXXXXXX" },
        date: { type: "string", description: "YYYY-MM-DD" },
        time: { type: "string", description: "HH:MM (24h)" },
        guests: { type: "integer" },
        seating: { type: "string", enum: ["window", "indoor", "private"] },
        occasion: { type: "string", enum: ["normal", "birthday", "business"] },
        notes: { type: "string", description: "Special requests, or empty string" },
      },
      required: ["name", "phone", "date", "time", "guests", "seating", "occasion", "notes"],
      additionalProperties: false,
    },
  },
  {
    name: "create_box_order",
    description:
      "Place a pre-order for a Gepard Box (coffee-of-the-day box to share) for pickup. Only call AFTER collecting every field AND the guest has explicitly confirmed the summary including the total price.",
    input_schema: {
      type: "object",
      properties: {
        box_type: { type: "string", description: `One of: ${boxes.map((b) => `"${b.name.en}"`).join(", ")}` },
        quantity: { type: "integer" },
        pickup_datetime: { type: "string", description: "YYYY-MM-DDTHH:MM in Riyadh time" },
        gift_message: { type: "string", description: "Gift card message, or empty string" },
        name: { type: "string" },
        phone: { type: "string", description: "Saudi mobile, e.g. 05XXXXXXXX" },
      },
      required: ["box_type", "quantity", "pickup_datetime", "gift_message", "name", "phone"],
      additionalProperties: false,
    },
  },
  {
    name: "handoff_to_human",
    description:
      "Hand the conversation to the café team on WhatsApp. Use for complaints, refunds, large groups/events, allergies you cannot verify, or anything you cannot answer from the provided information. Returns a WhatsApp link with a prefilled summary to give to the guest.",
    input_schema: {
      type: "object",
      properties: { reason: { type: "string", description: "Short summary of the guest's issue/request, in the guest's language, to prefill the WhatsApp message" } },
      required: ["reason"],
      additionalProperties: false,
    },
  },
] as const;

export function handoffUrl(reason: string, lang: Lang) {
  const intro = lang === "ar" ? "السلام عليكم، تحويل من مساعد جيبارد بالموقع:" : "Hello, transferred from the Gepard website assistant:";
  return waLink(`${intro}\n${reason}`);
}

export function reservationWa(r: Reservation, lang: Lang) {
  const seat = { window: ["بجانب النافذة", "Window"], indoor: ["داخلية", "Indoor"], private: ["مناسبة خاصة", "Private occasion"] }[r.seating];
  return waLink(
    lang === "ar"
      ? `السلام عليكم، أبغى أأكد حجزي في جيبارد كوفي\nرقم الحجز: ${r.code}\nالاسم: ${r.name}\nالموعد: ${r.date} الساعة ${r.time}\nعدد الضيوف: ${r.guests}\nالجلسة: ${seat[0]}`
      : `Hello, I'd like to confirm my Gepard Coffee booking\nRef: ${r.code}\nName: ${r.name}\nWhen: ${r.date} at ${r.time}\nGuests: ${r.guests}\nSeating: ${seat[1]}`,
  );
}

export function orderWa(o: BoxOrder, lang: Lang) {
  return waLink(
    lang === "ar"
      ? `السلام عليكم، طلبت بوكس من مساعد جيبارد\nرقم الطلب: ${o.code}\n${o.quantity} × ${o.boxName.ar}\nالاستلام: ${o.pickupDate} ${o.pickupTime}`
      : `Hello, I ordered a box via the Gepard assistant\nRef: ${o.code}\n${o.quantity} × ${o.boxName.en}\nPickup: ${o.pickupDate} ${o.pickupTime}`,
  );
}

/** Runs a tool against the same booking logic and DB the website forms use. */
export async function runTool(name: string, input: unknown, lang: Lang): Promise<{ result: unknown; isError?: boolean; card?: Card }> {
  if (!(name in schemas)) return { result: { error: `unknown tool ${name}` }, isError: true };
  const parsed = schemas[name as ToolName].safeParse(input);
  if (!parsed.success) return { result: { error: "INVALID_INPUT", issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }, isError: true };
  const v = parsed.data as Record<string, unknown>;

  switch (name as ToolName) {
    case "check_availability": {
      const a = v as z.infer<typeof schemas.check_availability>;
      const r = await checkAvailability(a.date, a.time, a.guests, a.seating);
      return { result: { ...r, reason_text: r.reason ? errorText(r.reason, lang) : null } };
    }
    case "create_reservation": {
      const a = v as z.infer<typeof schemas.create_reservation>;
      const r = await createReservation(a, "chat");
      if (!r.ok) return { result: { ok: false, error: r.error, error_text: errorText(r.error, lang), alternatives: r.alternatives ?? [] }, isError: true };
      return {
        result: { ok: true, reference: r.data.code, ...r.data },
        card: { kind: "reservation", data: r.data, ics: `/api/reservations/${r.data.id}/ics`, wa: reservationWa(r.data, lang) },
      };
    }
    case "create_box_order": {
      const a = v as z.infer<typeof schemas.create_box_order>;
      const box = resolveBox(a.box_type);
      const [date, time] = a.pickup_datetime.split(/[T ]/);
      const r = await createBoxOrder(
        { boxId: box?.id ?? a.box_type, quantity: a.quantity, pickupDate: date, pickupTime: time.slice(0, 5), giftMessage: a.gift_message, name: a.name, phone: a.phone },
        "chat",
      );
      if (!r.ok) return { result: { ok: false, error: r.error, error_text: errorText(r.error, lang), valid_box_types: boxes.map((b) => b.name.en) }, isError: true };
      return { result: { ok: true, reference: r.data.code, ...r.data }, card: { kind: "order", data: r.data, wa: orderWa(r.data, lang) } };
    }
    case "handoff_to_human": {
      const a = v as z.infer<typeof schemas.handoff_to_human>;
      const url = handoffUrl(a.reason, lang);
      return { result: { whatsapp_url: url, phone: site.phoneLocal, note: "The link is shown to the guest as a button automatically; don't paste the raw URL." }, card: { kind: "handoff", url, reason: a.reason } };
    }
  }
}
