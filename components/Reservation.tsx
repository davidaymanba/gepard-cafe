"use client";
import { useEffect, useState } from "react";
import type { Occasion, Seating } from "@/lib/site";
import { site } from "@/lib/site";
import { dateLabel, timeLabel } from "@/lib/format";
import { useToday } from "./hooks";
import type { Reservation as Res } from "@/lib/db";
import type { SlotInfo } from "@/lib/booking";
import { usePrefs } from "./Prefs";
import { DateChips, Spinner, Stepper, TextField } from "./form-bits";
import { Reveal } from "./Reveal";

const SEATS: Seating[] = ["window", "indoor", "private"];
const OCCASIONS: Occasion[] = ["normal", "birthday", "business"];

const SeatIcon = ({ s }: { s: Seating }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {s === "window" && <><rect x="4" y="3" width="16" height="18" rx="1.5" /><path d="M12 3v18M4 12h16" /></>}
    {s === "indoor" && <><path d="M5 11h14M7 11v8M17 11v8M8 11V7a4 4 0 0 1 8 0v4" /></>}
    {s === "private" && <><path d="M12 3l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 15.3 7.2 17.9l.9-5.4L4.2 8.7l5.4-.8z" /></>}
  </svg>
);

export function Reservation() {
  const { d, lang, numerals, n } = usePrefs();
  const today = useToday();
  const [picked, setDate] = useState("");
  const date = picked || today || "";
  const [guests, setGuests] = useState(2);
  const [seating, setSeating] = useState<Seating>("window");
  const [chosenTime, setTime] = useState("");
  const [occasion, setOccasion] = useState<Occasion>("normal");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [loaded, setLoaded] = useState<{ key: string; slots: SlotInfo[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [done, setDone] = useState<Res | null>(null);

  useEffect(() => {
    if (!date) return;
    let live = true;
    const key = `${date}|${done?.id ?? ""}`;
    fetch(`/api/availability?date=${date}`)
      .then((r) => r.json())
      .then((j) => live && setLoaded({ key, slots: j.slots ?? [] }))
      .catch(() => live && setLoaded({ key, slots: [] }));
    return () => { live = false; };
  }, [date, done]);
  // Slots for the current date (null while loading); the chosen time only counts if still free for this seating.
  const slots = loaded?.key === `${date}|${done?.id ?? ""}` ? loaded.slots : null;
  const time = chosenTime && slots?.some((s) => s.time === chosenTime && s.open && s.free[seating] > 0) ? chosenTime : "";

  const phoneOk = /^(05\d{8}|\+?9665\d{8}|5\d{8})$/.test(phone.replace(/[\s-]/g, "").replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c))));
  const valid = !!time && name.trim().length >= 2 && phoneOk;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!valid) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, date, time, guests, seating, occasion, notes }),
      });
      const j = await r.json();
      if (j.ok) setDone(j.data);
      else setErr(lang === "ar" ? "تعذّر الحجز: هذا الموعد لم يعد متاحًا أو البيانات غير مكتملة." : "Couldn't book: the slot may have filled up, or some details are missing.");
    } catch {
      setErr(d.chat.error);
    } finally {
      setBusy(false);
    }
  }

  const summary = (r: Res) =>
    `${dateLabel(r.date, lang, numerals)} · ${timeLabel(r.time, lang, numerals)} · ${n(r.guests)} ${lang === "ar" ? "ضيوف" : "guests"} · ${d.res.seatingOpts[r.seating]}`;

  return (
    <section id="reserve" className="relative overflow-hidden bg-espresso py-24 text-cream md:py-32" aria-labelledby="res-title">
      <div aria-hidden className="pointer-events-none absolute -top-40 end-[-10rem] size-[36rem] rounded-full bg-salmon/10 blur-3xl" />
      <div className="container-x relative grid grid-cols-1 gap-12 lg:grid-cols-[1fr_1.35fr] lg:gap-16">
        <Reveal>
          <p className="kicker !text-gold-300">{d.res.kicker}</p>
          <h2 id="res-title" className="h-display mt-4 text-4xl md:text-5xl">{d.res.title}</h2>
          <p className="mt-4 max-w-md leading-relaxed text-cream/70">{d.res.body}</p>
          <ul className="mt-8 hidden space-y-3 text-sm text-cream/60 lg:block">
            <li>◦ {lang === "ar" ? `نحتفظ بالطاولة ١٥ دقيقة من موعد الحجز` : "We hold your table for 15 minutes"}</li>
            <li>◦ {lang === "ar" ? `طاولات النافذة محدودة (${n(site.booking.windowTablesPerSlot)} لكل موعد)` : `Window tables are limited (${site.booking.windowTablesPerSlot} per slot)`}</li>
            <li>◦ {lang === "ar" ? "للمجموعات الكبيرة تواصل معنا واتساب" : "For large groups, message us on WhatsApp"}</li>
          </ul>
        </Reveal>

        <div className="min-w-0 rounded-[2rem] bg-linen p-5 text-ink shadow-lift sm:p-8">
          {done ? (
            <Confirmation r={done} summary={summary(done)} onAgain={() => { setDone(null); setTime(""); setTouched(false); }} />
          ) : (
            <form onSubmit={submit} noValidate className="space-y-8">
              <DateChips value={date} onChange={setDate} label={d.res.date} />

              <div className="grid grid-cols-1 gap-8 sm:grid-cols-[auto_1fr] sm:items-start">
                <Stepper value={guests} onChange={setGuests} min={1} max={site.booking.maxGuests} label={d.res.guests} />
                <fieldset>
                  <legend className="field-label">{d.res.seating}</legend>
                  <div role="radiogroup" className="grid grid-cols-3 gap-2">
                    {SEATS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        role="radio"
                        aria-checked={seating === s}
                        onClick={() => setSeating(s)}
                        className={`flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-2xl border p-2 text-center transition ${
                          seating === s ? "border-salmon bg-salmon/10 text-espresso ring-2 ring-salmon/40" : "border-coffee/15 bg-white text-ink hover:border-coffee/40"
                        }`}
                      >
                        <SeatIcon s={s} />
                        <span className="text-[0.85rem] font-semibold leading-tight">{d.res.seatingOpts[s]}</span>
                        <span className="hidden text-[0.7rem] leading-tight text-muted sm:block">{d.res.seatingHints[s]}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>

              <fieldset>
                <legend className="field-label">{d.res.pickTime}</legend>
                {!slots ? (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{Array.from({ length: 10 }).map((_, i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-sand" />)}</div>
                ) : slots.filter((s) => s.open).length === 0 ? (
                  <p className="rounded-xl bg-sand/60 p-4 text-sm text-muted">{d.res.noSlots}</p>
                ) : (
                  <div role="radiogroup" className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {slots.filter((s) => s.open).map((s) => {
                      const free = s.free[seating];
                      const on = time === s.time;
                      return (
                        <button
                          key={s.time}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          disabled={free <= 0}
                          onClick={() => setTime(s.time)}
                          className={`flex min-h-14 flex-col items-center justify-center rounded-xl border px-1 py-1.5 text-sm transition disabled:cursor-not-allowed disabled:opacity-45 ${
                            on ? "border-espresso bg-espresso text-cream" : "border-coffee/15 bg-white hover:border-coffee/50"
                          }`}
                        >
                          <span className="font-semibold">{timeLabel(s.time, lang, numerals)}</span>
                          <span className={`text-[0.7rem] ${on ? "text-cream/70" : free <= 0 ? "text-muted" : free <= 2 ? "text-salmon-700" : "text-muted"}`}>
                            {free <= 0 ? d.res.full : `${d.res.left} ${n(free)}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {touched && !time && <p className="mt-2 text-sm text-[#b4400f]">{d.form.required}</p>}
              </fieldset>

              <fieldset>
                <legend className="field-label">{d.res.occasion}</legend>
                <div role="radiogroup" className="flex flex-wrap gap-2">
                  {OCCASIONS.map((o) => (
                    <button key={o} type="button" role="radio" aria-checked={occasion === o} onClick={() => setOccasion(o)} className="chip">
                      {d.res.occasionOpts[o]}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="grid gap-5 sm:grid-cols-2">
                <TextField label={d.form.name} value={name} onChange={setName} autoComplete="name" required invalid={touched && name.trim().length < 2} error={touched && name.trim().length < 2 ? d.form.required : undefined} />
                <TextField
                  label={d.form.phone} value={phone} onChange={setPhone} type="tel" inputMode="tel" autoComplete="tel" dir="ltr" placeholder={d.form.phonePh} required
                  invalid={touched && !phoneOk} error={touched && !phoneOk ? (lang === "ar" ? "أدخل رقم جوال سعودي صحيح" : "Enter a valid Saudi mobile number") : undefined}
                />
              </div>
              <TextField label={d.res.notes} value={notes} onChange={setNotes} placeholder={d.res.notesPh} textarea maxLength={300} />

              {err && <p role="alert" className="rounded-xl bg-[#fdeee7] p-3 text-sm text-[#9a3412]">{err}</p>}

              <button type="submit" className="btn btn-primary w-full text-base" disabled={busy}>
                {busy ? <><Spinner /> {d.form.sending}</> : d.res.submit}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

function Confirmation({ r, summary, onAgain }: { r: Res; summary: string; onAgain: () => void }) {
  const { d, lang } = usePrefs();
  const msg =
    lang === "ar"
      ? `السلام عليكم، أبغى أأكد حجزي في جيبارد كوفي\nرقم الحجز: ${r.code}\nالاسم: ${r.name}\nالموعد: ${dateLabel(r.date, "ar", "latn")} الساعة ${timeLabel(r.time, "ar", "latn")}\nعدد الضيوف: ${r.guests}\nالجلسة: ${d.res.seatingOpts[r.seating]}`
      : `Hello, I'd like to confirm my booking at Gepard Coffee\nRef: ${r.code}\nName: ${r.name}\nWhen: ${dateLabel(r.date, "en")} at ${timeLabel(r.time, "en")}\nGuests: ${r.guests}\nSeating: ${d.res.seatingOpts[r.seating]}`;
  return (
    <div className="py-4 text-center" role="status" aria-live="polite">
      <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-salmon/15 text-salmon-700">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      </div>
      <h3 className="h-display mt-5 text-3xl text-espresso">{d.res.done}</h3>
      <p className="mt-2 text-muted">{summary}</p>
      <p className="mt-5 text-sm text-muted">{d.res.doneBody}</p>
      <p className="mt-1 font-mono text-2xl font-semibold tracking-widest text-coffee" dir="ltr">{r.code}</p>
      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        <a href={`/api/reservations/${r.id}/ics`} className="btn btn-outline">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
          {d.res.ics}
        </a>
        <a href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener noreferrer" className="btn bg-[#1f8f4e] text-white hover:bg-[#187a41]">
          <WaIcon /> {d.res.wa}
        </a>
      </div>
      <button type="button" onClick={onAgain} className="mt-6 min-h-11 text-sm text-coffee underline underline-offset-4">{d.res.another}</button>
    </div>
  );
}

export function WaIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.9-4.45 9.9-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm0 18.15h-.01a8.23 8.23 0 0 1-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 2.2 0 4.27.86 5.83 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.23 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.17.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.51.11-.11.25-.29.37-.43.12-.15.17-.25.25-.42.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.28Z" />
    </svg>
  );
}
