/**
 * ─────────────────────────────────────────────────────────────
 *  SITE SETTINGS: edit this file to change hours, location,
 *  links and booking capacity. Everything marked PLACEHOLDER
 *  must be confirmed with the café before going live.
 * ─────────────────────────────────────────────────────────────
 */
export const site = {
  name: { ar: "جيبارد كوفي", en: "Gepard Coffee" },
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  phoneLocal: "0558982721",
  phoneIntl: "+966558982721",
  whatsapp: "966558982721", // wa.me number (no + or leading zeros)
  instagram: "https://www.instagram.com/gepardcoffee.sa",
  googleMaps: "https://maps.app.goo.gl/GYrYhPeqdajYfyQw7",
  googleReviews: "https://maps.app.goo.gl/GYrYhPeqdajYfyQw7",
  menuSource: "https://oddmenu.com/ar/p/gepard",

  // PLACEHOLDER: exact address / tower name not published on the menu page.
  address: {
    ar: "الطابق ٢٦، الرياض، المملكة العربية السعودية",
    en: "26th Floor, Riyadh, Saudi Arabia",
    city: "Riyadh",
    country: "SA",
  },
  // PLACEHOLDER: map pin. Replace with the café's real coordinates.
  geo: { lat: 24.7114, lng: 46.6744 },
  mapEmbedQuery: "Gepard Coffee Riyadh",

  // PLACEHOLDER: opening hours (24h "HH:MM"; close after midnight is fine, e.g. "01:00").
  // day: 0 = Sunday … 6 = Saturday
  hours: [
    { days: [0, 1, 2, 3, 4], open: "07:00", close: "01:00" },
    { days: [5], open: "13:00", close: "02:00" },
    { days: [6], open: "08:00", close: "02:00" },
  ],
  hoursArePlaceholder: true,

  // Reservations: one table per booking.
  booking: {
    slots: ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00", "20:00", "21:00", "22:00", "23:00"],
    tablesPerSlot: 10,
    windowTablesPerSlot: 4,
    privateTablesPerSlot: 1,
    maxGuests: 12,
    daysAhead: 30,
  },
  timezone: "Asia/Riyadh",
} as const;

export type Lang = "ar" | "en";
export type Seating = "window" | "indoor" | "private";
export type Occasion = "normal" | "birthday" | "business";
export type Status = "new" | "confirmed" | "cancelled";
