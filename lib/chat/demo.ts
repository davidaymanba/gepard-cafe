/**
 * Scripted assistant used when ANTHROPIC_API_KEY is not set, so the demo never breaks.
 * Pattern-matches menu / hours / location questions and runs guided booking + box flows
 * against the same booking logic the website forms use.
 */
import { availability, slotsForDate } from "../booking";
import { boxes, categories, findItem, items, norm, t } from "../menu";
import { dateLabel, normalizePhone, timeLabel, todayRiyadh, weekdayOf, num } from "../format";
import { site, type Lang, type Occasion, type Seating } from "../site";
import { runTool, type Card } from "./tools";

export type DemoState = {
  flow: null | "booking" | "box";
  step: string;
  data: Record<string, string | number>;
  options?: Record<string, string>; // chip label -> value for the current step
};
export type DemoReply = { text: string; chips?: string[]; card?: Card; state: DemoState };

const empty = (): DemoState => ({ flow: null, step: "", data: {} });
const isAr = (s: string) => /[؀-ۿ]/.test(s);
const toLatin = (s: string) => s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
const has = (s: string, re: RegExp) => re.test(norm(s)) || re.test(s.toLowerCase());

const RX = {
  complaint: /شكوي|شكوى|اشتكي|مشكله|زعلان|سيء|سيئه|سييء|تاخر|تأخر|غلط|خايس|بارد مره|ما عجبني|استرجاع|complain|terrible|awful|bad service|refund|rude|disappointed/,
  cancel: /^(الغاء|إلغاء|الغ|كنسل|cancel|stop|reset|ابدا من جديد)$/,
  book: /احجز|حجز|طاوله|طاولة|book|reserv|table/,
  box: /بوكس|بوكسات|box/,
  menu: /منيو|المنيو|قائمه|القائمة|menu/,
  recommend: /تنصح|انصح|نصيحه|اقترح|اقتراح|وش اخذ|وش آخذ|ايش اخذ|recommend|suggest|what should i|best|افضل|أفضل/,
  hours: /ساعات|دوام|متي تفتح|متى تفتح|يفتح|تفتحون|تسكرون|تقفلون|مفتوح|hours|open|close/,
  location: /موقع|وين|لوكيشن|عنوان|مكانكم|الطابق|location|where|address|map|directions|floor|parking|مواقف/,
  hello: /^(السلام|سلام|هلا|اهلا|أهلا|مرحبا|hi|hello|hey|صباح|مساء)/,
  yes: /^(نعم|ايه|إيه|اي|أيوه|ايوه|ايوا|اكيد|أكيد|تمام|اوكي|أوكي|طيب|اكد|أكد|موافق|yes|yeah|yep|ok|okay|sure|confirm|go ahead)/,
  no: /^(لا|لأ|no|nope|غير|عدل|تعديل|change)/,
  thanks: /شكرا|شكراً|مشكور|يعطيك العافيه|thank|thanks/,
};

/* ───────── helpers ───────── */

function parseDate(s: string): string | null {
  const x = toLatin(norm(s));
  if (/^\d{4}-\d{2}-\d{2}$/.test(s.trim())) return s.trim();
  if (/بعد بكره|بعد بكرا|day after tomorrow/.test(x)) return todayRiyadh(2);
  if (/اليوم|الليله|today|tonight/.test(x)) return todayRiyadh(0);
  if (/بكره|بكرا|غدا|غدًا|bukra|tomorrow/.test(x)) return todayRiyadh(1);
  const wd: [RegExp, number][] = [
    [/الاحد|sunday|sun\b/, 0], [/الاثنين|الإثنين|monday|mon\b/, 1], [/الثلاثاء|tuesday|tue/, 2], [/الاربعاء|الأربعاء|wednesday|wed/, 3],
    [/الخميس|thursday|thu/, 4], [/الجمعه|الجمعة|friday|fri\b/, 5], [/السبت|saturday|sat\b/, 6],
  ];
  for (const [re, d] of wd) if (re.test(x)) for (let i = 0; i < 8; i++) if (weekdayOf(todayRiyadh(i)) === d) return todayRiyadh(i);
  const m = x.match(/(\d{1,2})\s*[/.-]\s*(\d{1,2})/);
  if (m) {
    const y = todayRiyadh().slice(0, 4);
    const iso = `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    return iso >= todayRiyadh() ? iso : `${+y + 1}${iso.slice(4)}`;
  }
  return null;
}

function parseGuests(s: string): number | null {
  const x = toLatin(norm(s));
  const words: [RegExp, number][] = [
    [/لحالي|بروحي|شخص واحد|واحد|just me|alone|one/, 1], [/شخصين|اثنين|اثنان|زوجي|two|couple/, 2], [/ثلاث|three/, 3], [/اربع|أربع|four/, 4],
    [/خمس|five/, 5], [/ست|six/, 6], [/سبع|seven/, 7], [/ثمان|eight/, 8], [/تسع|nine/, 9], [/عشر|ten/, 10],
  ];
  const d = x.match(/\d+/);
  if (d) return +d[0];
  for (const [re, n] of words) if (re.test(x)) return n;
  return null;
}

function parseSeating(s: string): Seating | null {
  const x = norm(s);
  if (/نافذه|نافذة|شباك|اطلاله|إطلالة|الاطلاله|view|window/.test(x)) return "window";
  if (/خاص|مناسبه|private|occasion/.test(x)) return "private";
  if (/داخل|عادي|indoor|inside|any|اي شي|أي شي/.test(x)) return "indoor";
  return null;
}

function parseOccasion(s: string): Occasion | null {
  const x = norm(s);
  if (/ميلاد|birthday|bday/.test(x)) return "birthday";
  if (/عمل|اجتماع|business|meeting|work/.test(x)) return "business";
  if (/عادي|لا|زياره|normal|none|no|regular|just/.test(x)) return "normal";
  return null;
}

function parseTime(s: string, allowed: string[]): string | null {
  const x = toLatin(s.toLowerCase());
  const m = x.match(/(\d{1,2})(?::(\d{2}))?/);
  if (!m) return null;
  let h = +m[1];
  const pm = /م\b|مساء|مسا|بالليل|الليل|العصر|عصر|pm|evening|night/.test(x);
  const am = /ص\b|صباح|الصبح|am|morning/.test(x);
  if (pm && h < 12) h += 12;
  else if (!am && h >= 1 && h <= 8) h += 12; // "٩" alone likely means 9 pm in a café context? keep 9-11 as given
  const hhmm = `${String(h % 24).padStart(2, "0")}:00`;
  if (allowed.includes(hhmm)) return hhmm;
  if (!am && !pm && h <= 11 && allowed.includes(`${h + 12}:00`)) return `${h + 12}:00`;
  return allowed.includes(hhmm) ? hhmm : null;
}

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);
const seatName = (s: Seating, lang: Lang) => ({ window: L(lang, "بجانب النافذة", "by the window"), indoor: L(lang, "داخلية", "indoor"), private: L(lang, "مناسبة خاصة", "private occasion") })[s];
const occName = (o: Occasion, lang: Lang) => ({ normal: L(lang, "زيارة عادية", "regular visit"), birthday: L(lang, "عيد ميلاد", "birthday"), business: L(lang, "اجتماع عمل", "business meeting") })[o];
const price = (n: number, lang: Lang) => (lang === "ar" ? `${num(n, "ar")} ر.س` : `SAR ${n}`);
const mainChips = (lang: Lang) => (lang === "ar" ? ["احجز طاولة", "المنيو", "بوكسات جيبارد", "الموقع"] : ["Book a table", "Menu", "Gepard Boxes", "Location"]);

function dateOptions(lang: Lang, days = 5) {
  const opts: Record<string, string> = {};
  for (let i = 0; i < days; i++) {
    const iso = todayRiyadh(i);
    const label = i === 0 ? L(lang, "اليوم", "Today") : i === 1 ? L(lang, "بكرة", "Tomorrow") : dateLabel(iso, lang, "arab", { weekday: "long", day: "numeric", month: "short" });
    opts[label] = iso;
  }
  return opts;
}

/* ───────── flows ───────── */

async function bookingStep(st: DemoState, msg: string, lang: Lang): Promise<DemoReply> {
  const d = st.data;
  const opt = st.options?.[msg.trim()];

  // Absorb the answer for the current step
  if (msg) {
    switch (st.step) {
      case "date": {
        const v = opt ?? parseDate(msg);
        if (!v || v < todayRiyadh() || v > todayRiyadh(site.booking.daysAhead)) return ask(st, lang, "date", L(lang, "ما ضبط معي التاريخ 🙏 اختر يوم من الخيارات أو اكتب مثل: بكرة، الخميس، ١٥/١٢", "Sorry, I didn't catch the date. Pick one below or type e.g. tomorrow, Thursday, 15/12"));
        if (slotsForDate(v).length === 0) return ask(st, lang, "date", L(lang, "هذا اليوم ما فيه مواعيد متاحة، اختر يوم ثاني", "No slots that day, please pick another"));
        d.date = v; break;
      }
      case "guests": {
        const g = parseGuests(opt ?? msg);
        if (!g || g < 1) return ask(st, lang, "guests", L(lang, "كم عدد الضيوف؟ اكتب رقم مثل ٢ أو ٤", "How many guests? e.g. 2 or 4"));
        if (g > site.booking.maxGuests) {
          const r = await runTool("handoff_to_human", { reason: L(lang, `حجز مجموعة كبيرة (${g} أشخاص) بتاريخ ${d.date}`, `Large group booking (${g} people) on ${d.date}`) }, lang);
          return { text: L(lang, `حياكم الله 🌟 للمجموعات أكثر من ${num(site.booking.maxGuests, "ar")} أشخاص يرتب لكم فريقنا الجلسة مباشرة. تواصل معهم واتساب:`, `Lovely! For groups over ${site.booking.maxGuests}, our team arranges the seating directly. Message them on WhatsApp:`), card: r.card, chips: mainChips(lang), state: empty() };
        }
        d.guests = g; break;
      }
      case "seating": {
        const s = parseSeating(opt ?? msg);
        if (!s) return ask(st, lang, "seating", L(lang, "تفضّل الجلسة بجانب النافذة، داخلية، ولا مناسبة خاصة؟", "Window, indoor, or private occasion?"));
        d.seating = s; break;
      }
      case "time": {
        const allowed = Object.values(st.options ?? {});
        const v = opt ?? parseTime(msg, allowed);
        if (!v) return ask(st, lang, "time", L(lang, "اختر وقت من المواعيد المتاحة 👇", "Please pick one of the available times 👇"));
        d.time = v; break;
      }
      case "occasion": {
        const o = parseOccasion(opt ?? msg);
        if (!o) return ask(st, lang, "occasion", L(lang, "فيه مناسبة؟ عيد ميلاد، اجتماع عمل، ولا زيارة عادية؟", "Any occasion? Birthday, business meeting, or a regular visit?"));
        d.occasion = o; break;
      }
      case "name": {
        if (msg.trim().length < 2) return ask(st, lang, "name", L(lang, "باسم مين الحجز؟", "What name should the booking be under?"));
        d.name = msg.trim().slice(0, 60); break;
      }
      case "phone": {
        const p = normalizePhone(msg);
        if (!p) return ask(st, lang, "phone", L(lang, "الرقم ما ضبط 🙏 اكتبه بالشكل 05XXXXXXXX", "That number doesn't look right. Please use 05XXXXXXXX"));
        d.phone = p; break;
      }
      case "confirm": {
        if (has(msg, RX.yes)) {
          const r = await runTool("create_reservation", { name: d.name, phone: d.phone, date: d.date, time: d.time, guests: d.guests, seating: d.seating, occasion: d.occasion, notes: "" }, lang);
          if (r.card?.kind === "reservation") {
            return {
              text: L(lang, `أبشر، تم الحجز ✨ رقم حجزك ${r.card.data.code}. ننتظرك في الطابق ٢٦! تقدر تضيفه للتقويم أو تأكده واتساب من الأزرار تحت.`, `Done! ✨ Your booking reference is ${r.card.data.code}. See you on the 26th floor! Add it to your calendar or confirm on WhatsApp below.`),
              card: r.card, chips: mainChips(lang), state: empty(),
            };
          }
          const res = r.result as { error_text?: string };
          d.time = ""; st.step = "time";
          return bookingStep({ ...st, step: "", data: d }, "", lang).then((x) => ({ ...x, text: `${res.error_text ?? ""}. ${x.text}` }));
        }
        if (has(msg, RX.no)) return { text: L(lang, "تامر أمر، نبدأ من جديد. أي يوم يناسبك؟", "No problem, let's start over. Which day suits you?"), ...withOptions({ flow: "booking", step: "date", data: {} }, dateOptions(lang)) };
        return ask(st, lang, "confirm", L(lang, "أأكد لك الحجز؟ (نعم / لا)", "Shall I confirm it? (yes / no)"));
      }
    }
  }

  // Ask for the next missing field
  if (!d.date) return ask({ ...st, data: d }, lang, "date", L(lang, "حيّاك! أي يوم تحب تشرّفنا؟", "Lovely! Which day would you like to visit?"));
  if (!d.guests) return ask({ ...st, data: d }, lang, "guests", L(lang, `ممتاز، ${dateLabel(String(d.date), lang)}. كم عدد الضيوف؟`, `Great, ${dateLabel(String(d.date), lang)}. How many guests?`));
  if (!d.seating) return ask({ ...st, data: d }, lang, "seating", L(lang, "وش تفضّل الجلسة؟ طاولات النافذة على الإطلالة محدودة 🌆", "Which seating do you prefer? Window tables with the view are limited 🌆"));
  if (!d.time) {
    const slots = (await availability(String(d.date))).filter((s) => s.open && s.free[d.seating as Seating] > 0);
    if (!slots.length) {
      d.seating = "";
      return ask({ ...st, data: d }, lang, "seating", L(lang, `للأسف جلسات "${seatName(st.data.seating as Seating, lang)}" ممتلئة هذا اليوم. تحب نوع جلسة ثاني؟`, "Sorry, that seating is full that day. Would another seating work?"));
    }
    const opts: Record<string, string> = {};
    for (const s of slots) opts[timeLabel(s.time, lang)] = s.time;
    return { text: L(lang, `المواعيد المتاحة ${seatName(d.seating as Seating, lang)} 👇`, `Available times (${seatName(d.seating as Seating, lang)}) 👇`), ...withOptions({ ...st, data: d, step: "time" }, opts) };
  }
  if (!d.occasion) return ask({ ...st, data: d }, lang, "occasion", L(lang, "فيه مناسبة نجهّز لها؟", "Is there an occasion we should prepare for?"));
  if (!d.name) return ask({ ...st, data: d }, lang, "name", L(lang, "باسم مين الحجز؟", "What name should the booking be under?"));
  if (!d.phone) return ask({ ...st, data: d }, lang, "phone", L(lang, "ورقم جوالك؟ (05XXXXXXXX)", "And your mobile number? (05XXXXXXXX)"));

  const summary = L(
    lang,
    `تمام، هذا ملخص حجزك:\n- ${dateLabel(String(d.date), "ar")} الساعة ${timeLabel(String(d.time), "ar")}\n- ${num(Number(d.guests), "ar")} ضيوف · ${seatName(d.seating as Seating, "ar")}\n- ${occName(d.occasion as Occasion, "ar")}\n- ${d.name} · ${d.phone}\nأأكد لك الحجز؟`,
    `Here's your booking:\n- ${dateLabel(String(d.date), "en")} at ${timeLabel(String(d.time), "en")}\n- ${d.guests} guests · ${seatName(d.seating as Seating, "en")}\n- ${occName(d.occasion as Occasion, "en")}\n- ${d.name} · ${d.phone}\nShall I confirm?`,
  );
  return { text: summary, ...withOptions({ ...st, data: d, step: "confirm" }, lang === "ar" ? { "نعم، أكّد": "yes", "لا، عدّل": "no" } : { "Yes, confirm": "yes", "No, change": "no" }) };
}

async function boxStep(st: DemoState, msg: string, lang: Lang): Promise<DemoReply> {
  const d = st.data;
  const opt = st.options?.[msg.trim()];
  if (msg) {
    switch (st.step) {
      case "type": {
        const b = boxes.find((x) => x.id === opt) ?? boxes.find((x) => norm(msg).includes(norm(x.name.ar)) || norm(x.name.en).includes(norm(msg))) ??
          (/ايوانا|كولومب|iwana|colomb/i.test(norm(msg)) ? boxes.find((x) => /iwana/i.test(x.name.en)) : /ربوه|الربوه|اثيوب|rabwa|ethiop/i.test(norm(msg)) ? boxes.find((x) => /rabwa/i.test(x.name.en)) : undefined);
        if (!b) return askBoxType(st, lang, L(lang, "اختر نوع البوكس 👇", "Please pick a box 👇"));
        d.box = b.id; break;
      }
      case "qty": {
        const q = parseGuests(opt ?? msg);
        if (!q || q > 20) return ask(st, lang, "qty", L(lang, "كم بوكس تحتاج؟ (١–٢٠)", "How many boxes? (1–20)"));
        d.qty = q; break;
      }
      case "date": {
        const v = opt ?? parseDate(msg);
        if (!v || v < todayRiyadh()) return ask(st, lang, "date", L(lang, "أي يوم الاستلام؟", "Which day for pickup?"));
        d.date = v; break;
      }
      case "time": {
        const v = opt ?? parseTime(msg, Object.values(st.options ?? {}).concat(slotsForDate(String(d.date))));
        if (!v) return ask(st, lang, "time", L(lang, "اختر وقت الاستلام 👇", "Choose a pickup time 👇"));
        d.time = v; break;
      }
      case "gift": {
        d.gift = opt === "none" || /^(لا|بدون|no|none|skip)$/i.test(msg.trim()) ? "-" : msg.trim().slice(0, 200); break;
      }
      case "name": {
        if (msg.trim().length < 2) return ask(st, lang, "name", L(lang, "باسم مين الطلب؟", "Name for the order?"));
        d.name = msg.trim().slice(0, 60); break;
      }
      case "phone": {
        const p = normalizePhone(msg);
        if (!p) return ask(st, lang, "phone", L(lang, "الرقم ما ضبط 🙏 اكتبه بالشكل 05XXXXXXXX", "Please use the format 05XXXXXXXX"));
        d.phone = p; break;
      }
      case "confirm": {
        if (has(msg, RX.yes)) {
          const b = boxes.find((x) => x.id === d.box)!;
          const r = await runTool("create_box_order", { box_type: b.name.en, quantity: d.qty, pickup_datetime: `${d.date}T${d.time}`, gift_message: d.gift === "-" ? "" : String(d.gift), name: d.name, phone: d.phone }, lang);
          if (r.card?.kind === "order") {
            return { text: L(lang, `أبشر، تم استلام طلبك ☕️ رقم الطلب ${r.card.data.code}. بيكون جاهز وقت الاستلام.`, `Done ☕️ Your order reference is ${r.card.data.code}. It'll be ready at pickup.`), card: r.card, chips: mainChips(lang), state: empty() };
          }
          return { text: (r.result as { error_text?: string }).error_text ?? "", chips: mainChips(lang), state: empty() };
        }
        if (has(msg, RX.no)) return askBoxType({ flow: "box", step: "type", data: {} }, lang, L(lang, "تامر أمر، نبدأ من جديد. أي بوكس تحب؟", "Sure, let's start over. Which box?"));
        return ask(st, lang, "confirm", L(lang, "أأكد الطلب؟ (نعم / لا)", "Shall I place the order? (yes / no)"));
      }
    }
  }
  if (!d.box) return askBoxType({ ...st, data: d }, lang, L(lang, "بوكسات جيبارد قهوة اليوم للمشاركة مع الأكواب، مثالية للجمعات ☕️ أي واحد تحب؟", "Gepard Boxes are coffee-of-the-day boxes to share, cups included ☕️ Which one would you like?"));
  if (!d.qty) return ask({ ...st, data: d }, lang, "qty", L(lang, "كم بوكس؟", "How many boxes?"));
  if (!d.date) return ask({ ...st, data: d }, lang, "date", L(lang, "أي يوم تبي تستلم؟", "Which day for pickup?"));
  if (!d.time) {
    const opts: Record<string, string> = {};
    for (const s of slotsForDate(String(d.date))) {
      if (String(d.date) === todayRiyadh() && s <= new Intl.DateTimeFormat("en-GB", { timeZone: site.timezone, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(Date.now() + 3600e3))) continue;
      opts[timeLabel(s, lang)] = s;
    }
    if (!Object.keys(opts).length) { d.date = ""; return ask({ ...st, data: d }, lang, "date", L(lang, "ما بقى أوقات استلام اليوم، اختر يوم ثاني", "No pickup times left today, pick another day")); }
    return { text: L(lang, "وش الوقت المناسب للاستلام؟", "What time would you like to pick it up?"), ...withOptions({ ...st, data: d, step: "time" }, opts) };
  }
  if (!d.gift) return { text: L(lang, "تحب نضيف بطاقة إهداء؟ اكتب الرسالة، أو اختر بدون.", "Would you like a gift card? Type the message, or choose none."), ...withOptions({ ...st, data: d, step: "gift" }, lang === "ar" ? { "بدون بطاقة": "none" } : { "No card": "none" }) };
  if (!d.name) return ask({ ...st, data: d }, lang, "name", L(lang, "باسم مين الطلب؟", "Name for the order?"));
  if (!d.phone) return ask({ ...st, data: d }, lang, "phone", L(lang, "ورقم جوالك؟ (05XXXXXXXX)", "And your mobile number? (05XXXXXXXX)"));
  const b = boxes.find((x) => x.id === d.box)!;
  const total = (b.price ?? 0) * Number(d.qty);
  const summary = L(
    lang,
    `ملخص طلبك:\n- ${num(Number(d.qty), "ar")} × ${b.name.ar}\n- الاستلام: ${dateLabel(String(d.date), "ar")} ${timeLabel(String(d.time), "ar")}\n- البطاقة: ${d.gift === "-" ? "بدون" : d.gift}\n- ${d.name} · ${d.phone}\n- الإجمالي: ${price(total, "ar")}\nأأكد الطلب؟`,
    `Your order:\n- ${d.qty} × ${b.name.en}\n- Pickup: ${dateLabel(String(d.date), "en")} ${timeLabel(String(d.time), "en")}\n- Card: ${d.gift === "-" ? "none" : d.gift}\n- ${d.name} · ${d.phone}\n- Total: ${price(total, "en")}\nShall I place it?`,
  );
  return { text: summary, ...withOptions({ ...st, data: d, step: "confirm" }, lang === "ar" ? { "نعم، أكّد": "yes", "لا، عدّل": "no" } : { "Yes, confirm": "yes", "No, change": "no" }) };
}

function withOptions(state: DemoState, options: Record<string, string>) {
  return { chips: Object.keys(options), state: { ...state, options } };
}

function ask(st: DemoState, lang: Lang, step: string, text: string): DemoReply {
  const presets: Record<string, Record<string, string>> = {
    date: dateOptions(lang),
    guests: lang === "ar" ? { "شخص واحد": "1", "شخصين": "2", "٣ أشخاص": "3", "٤ أشخاص": "4", "٦ أشخاص": "6" } : { "1": "1", "2": "2", "3": "3", "4": "4", "6": "6" },
    seating: lang === "ar" ? { "بجانب النافذة": "window", "داخلية": "indoor", "مناسبة خاصة": "private" } : { "By the window": "window", "Indoor": "indoor", "Private occasion": "private" },
    occasion: lang === "ar" ? { "زيارة عادية": "normal", "عيد ميلاد 🎂": "birthday", "اجتماع عمل": "business" } : { "Regular visit": "normal", "Birthday 🎂": "birthday", "Business meeting": "business" },
    qty: lang === "ar" ? { "١": "1", "٢": "2", "٣": "3", "٥": "5" } : { "1": "1", "2": "2", "3": "3", "5": "5" },
  };
  const opts = presets[step];
  return opts ? { text, ...withOptions({ ...st, step }, opts) } : { text, state: { ...st, step, options: undefined } };
}

function askBoxType(st: DemoState, lang: Lang, text: string): DemoReply {
  const opts: Record<string, string> = {};
  for (const b of boxes) opts[`${t(b.name, lang)} · ${price(b.price ?? 0, lang)}`] = b.id;
  return { text, ...withOptions({ ...st, flow: "box", step: "type" }, opts) };
}

/* ───────── knowledge answers ───────── */

function hoursText(lang: Lang) {
  const days = lang === "ar" ? ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"] : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const rows = site.hours.map((h) => `- ${h.days.map((d) => days[d]).join(lang === "ar" ? "، " : ", ")}: ${timeLabel(h.open, lang)} – ${timeLabel(h.close, lang)}`).join("\n");
  return L(lang, `أوقات العمل:\n${rows}\nحيّاك في أي وقت ☕️`, `Opening hours:\n${rows}\nSee you soon ☕️`);
}

function recommend(lang: Lang, about?: string) {
  const pick = (re: RegExp) => items.find((i) => re.test(i.name.en));
  const combos = [
    [pick(/^V60 Shibam$/i), pick(/Honey Medovik/i), L(lang, "قهوة يمنية مختصة مع كيك العسل، توازن رائع", "Yemeni specialty pour-over with the honey cake: a beautiful balance")],
    [pick(/^Spanish Latte$/i), pick(/San Sebastian/i), L(lang, "سبانيش لاتيه كريمي مع تشيز كيك سان سيباستيان", "Creamy Spanish latte with the San Sebastian cheesecake")],
    [pick(/Ice V60 Guji/i), pick(/Mango Choux/i), L(lang, "للانتعاش: أيس دريب قوجي مع مانجو شو بايتس", "For something fresh: iced Guji pour-over with mango choux bites")],
  ].filter((c) => c[0] && c[1]) as [typeof items[number], typeof items[number], string][];
  const lines = combos.map(([a, b, why]) => `- ${t(a.name, lang)} (${price(a.price ?? 0, lang)}) + ${t(b.name, lang)} (${price(b.price ?? 0, lang)}): ${why}`).join("\n");
  const head = about ? L(lang, `مع ${about} أنصحك بـ:`, `With ${about}, I'd suggest:`) : L(lang, "من عيوني، هذي اقتراحاتي ✨", "Happy to help ✨ My picks:");
  return `${head}\n${lines}`;
}

/* ───────── entry ───────── */

export async function demoReply(message: string, state: DemoState | null, uiLang: Lang): Promise<DemoReply> {
  const msg = message.trim();
  const lang: Lang = msg ? (isAr(msg) ? "ar" : /[a-z]/i.test(msg) ? "en" : uiLang) : uiLang;
  const st = state ?? empty();

  if (has(msg, RX.complaint)) {
    const r = await runTool("handoff_to_human", { reason: msg }, lang);
    return { text: L(lang, "نعتذر منك جدًا على هذا 🙏 رأيك يهمنا، وبحوّلك الحين لفريق جيبارد مباشرة عشان يخدمونك بنفسهم:", "We're truly sorry about that 🙏 Your feedback matters. I'm connecting you with the Gepard team directly:"), card: r.card, chips: mainChips(lang), state: empty() };
  }
  if (RX.cancel.test(norm(msg))) return { text: L(lang, "تم، ألغيت الطلب. أقدر أخدمك بشي ثاني؟", "Done, cancelled. Anything else I can help with?"), chips: mainChips(lang), state: empty() };

  // Continue an active flow unless the guest clearly switches topic.
  const switching = st.flow && !st.options?.[msg] && (has(msg, RX.menu) || has(msg, RX.hours) || (st.flow === "booking" && has(msg, RX.box)) || (st.flow === "box" && has(msg, RX.book) && !has(msg, RX.box)));
  if (st.flow === "booking" && !switching) return bookingStep(st, msg, lang);
  if (st.flow === "box" && !switching) return boxStep(st, msg, lang);

  if (has(msg, RX.box)) return boxStep({ flow: "box", step: "", data: {} }, "", lang);
  if (has(msg, RX.book)) {
    const fresh: DemoState = { flow: "booking", step: "", data: {} };
    const dt = parseDate(msg); if (dt) fresh.data.date = dt;
    const g = msg.match(/(\d+|[٠-٩]+)\s*(اشخاص|أشخاص|شخص|ضيوف|people|guests|persons)/); if (g) fresh.data.guests = +toLatin(g[1]);
    const s = parseSeating(norm(msg).replace(/احجز طاوله|book a table/, "")); if (s) fresh.data.seating = s;
    return bookingStep(fresh, "", lang);
  }

  const item = msg.length > 2 ? findItem(msg) : undefined;
  if (has(msg, RX.recommend)) return { text: recommend(lang, item ? t(item.name, lang) : undefined), chips: mainChips(lang), state: empty() };
  if (item) {
    return {
      text: `${t(item.name, lang)}: ${price(item.price ?? 0, lang)}\n${t(item.description, lang)}`,
      chips: lang === "ar" ? ["وش تنصحني آخذ معه؟", "احجز طاولة", "المنيو"] : ["What goes well with it?", "Book a table", "Menu"],
      state: empty(),
    };
  }
  const cat = categories.find((c) => norm(msg).includes(norm(c.name.ar)) || norm(msg).includes(norm(c.name.en)) || (/حلا|حلو|dessert|sweet|كيك|cake/.test(norm(msg)) && /dessert/i.test(c.name.en)) || (/حار|ساخن|hot/.test(norm(msg)) && /hot/i.test(c.name.en)) || (/بارد|ايس|cold|iced/.test(norm(msg)) && /cold/i.test(c.name.en)) || (/كوكتيل|موهيتو|mocktail|cocktail|mojito/.test(norm(msg)) && /cocktail/i.test(c.name.en)));
  if (cat) {
    const list = items.filter((i) => i.categoryId === cat.id);
    return { text: `${t(cat.name, lang)}:\n${list.map((i) => `- ${t(i.name, lang)}: ${price(i.price ?? 0, lang)}`).join("\n")}`, chips: lang === "ar" ? ["وش تنصحني؟", "احجز طاولة"] : ["Any recommendations?", "Book a table"], state: empty() };
  }
  if (has(msg, RX.menu)) {
    return {
      text: L(lang, "منيو جيبارد فيه حلويات ومشروبات ساخنة وباردة وكوكتيلات وبوكسات. وش يهمك؟", "Our menu has desserts, hot & cold drinks, signature cocktails (mocktails) and coffee boxes. What are you in the mood for?"),
      chips: categories.map((c) => t(c.name, lang)).concat(lang === "ar" ? ["وش تنصحني؟"] : ["Recommendations"]),
      state: empty(),
    };
  }
  if (has(msg, RX.hours)) return { text: hoursText(lang), chips: mainChips(lang), state: empty() };
  if (has(msg, RX.location)) {
    return {
      text: L(lang, `موقعنا في الرياض، الطابق ٢٦ بإطلالة على المدينة 🌆\nالخريطة: ${site.googleMaps}\nللاستفسار: ${site.phoneLocal}`, `We're in Riyadh, on the 26th floor overlooking the city 🌆\nMap: ${site.googleMaps}\nCall/WhatsApp: ${site.phoneLocal}`),
      chips: lang === "ar" ? ["أوقات العمل", "احجز طاولة"] : ["Opening hours", "Book a table"],
      state: empty(),
    };
  }
  if (has(msg, RX.thanks)) return { text: L(lang, "العفو، حيّاك الله في أي وقت ☕️", "My pleasure, see you soon ☕️"), chips: mainChips(lang), state: empty() };
  if (has(msg, RX.hello) || !msg) return { text: L(lang, "يا هلا وغلا 👋 حيّاك في جيبارد. أقدر أحجز لك طاولة، أعرّفك على المنيو، أو أرتب لك بوكس قهوة.", "Hello and welcome to Gepard 👋 I can book you a table, walk you through the menu, or arrange a coffee box."), chips: mainChips(lang), state: empty() };

  const r = await runTool("handoff_to_human", { reason: msg }, lang);
  return {
    text: L(lang, "ما عندي معلومة أكيدة عن هذا 🙏 تقدر تسأل فريقنا مباشرة واتساب، أو اختر من هنا:", "I don't have a confirmed answer for that 🙏 You can ask our team on WhatsApp, or choose below:"),
    card: r.card,
    chips: mainChips(lang),
    state: empty(),
  };
}
