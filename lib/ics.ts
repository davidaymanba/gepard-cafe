import type { Reservation } from "./db";
import { site } from "./site";

/** RFC 5545 calendar file for a reservation (Riyadh is UTC+3, no DST). */
export function reservationIcs(r: Reservation): string {
  const [y, m, d] = r.date.split("-").map(Number);
  const [hh, mm] = r.time.split(":").map(Number);
  const start = new Date(Date.UTC(y, m - 1, d, hh - 3, mm));
  const end = new Date(start.getTime() + 2 * 3600 * 1000);
  const fmt = (x: Date) => x.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const esc = (s: string) => s.replace(/[\;,]/g, (c) => "\\" + c).replace(/\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Gepard Coffee//Reservations//AR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${r.id}@gepard-coffee`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${esc(`حجز جيبارد كوفي · Gepard Coffee (${r.guests})`)}`,
    `LOCATION:${esc(site.address.ar + " / " + site.address.en)}`,
    `DESCRIPTION:${esc(`رقم الحجز ${r.code}\nBooking ref ${r.code}\nWhatsApp: ${site.phoneIntl}`)}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT2H",
    "ACTION:DISPLAY",
    "DESCRIPTION:Gepard Coffee",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
