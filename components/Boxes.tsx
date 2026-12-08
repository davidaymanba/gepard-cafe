"use client";
import Image from "next/image";
import { useMemo, useState } from "react";
import type { MenuItem } from "@/lib/menu";
import type { BoxOrder } from "@/lib/db";
import { site } from "@/lib/site";
import { dateLabel, timeLabel, todayRiyadh, weekdayOf } from "@/lib/format";
import { usePrefs } from "./Prefs";
import { DateChips, Spinner, Stepper, TextField } from "./form-bits";
import { Reveal } from "./Reveal";
import { useToday } from "./hooks";
import { WaIcon } from "./Reservation";

/** 30-minute pickup times inside opening hours (and at least 1h from now if today). */
function pickupTimes(date: string): string[] {
  const rule = site.hours.find((h) => (h.days as readonly number[]).includes(weekdayOf(date)));
  if (!rule) return [];
  const toMin = (s: string) => +s.slice(0, 2) * 60 + +s.slice(3);
  const open = toMin(rule.open);
  let close = toMin(rule.close);
  if (close <= open) close += 1440;
  close = Math.min(close, 24 * 60 - 30); // keep pickups on the same calendar day
  const nowParts = new Intl.DateTimeFormat("en-GB", { timeZone: site.timezone, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
  const earliest = date === todayRiyadh() ? toMin(nowParts) + 60 : 0;
  const out: string[] = [];
  for (let t = Math.ceil(Math.max(open, earliest) / 30) * 30; t <= close - 30; t += 30) {
    out.push(`${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`);
  }
  return out;
}

export function Boxes({ boxes }: { boxes: MenuItem[] }) {
  const { d, lang, numerals, p, n } = usePrefs();
  const L = (x: { ar: string; en: string }) => (lang === "ar" ? x.ar : x.en || x.ar);
  const [boxId, setBoxId] = useState(boxes[0]?.id ?? "");
  const [qty, setQty] = useState(1);
  const tomorrow = useToday(1);
  const [picked, setDate] = useState("");
  const date = picked || tomorrow || "";
  const [time, setTime] = useState("");
  const [gift, setGift] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<BoxOrder | null>(null);

  const times = useMemo(() => (date ? pickupTimes(date) : []), [date]);
  const box = boxes.find((b) => b.id === boxId);
  const phoneOk = /^(05\d{8}|\+?9665\d{8}|5\d{8})$/.test(phone.replace(/[\s-]/g, "").replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c))));
  const valid = !!box && !!time && times.includes(time) && name.trim().length >= 2 && phoneOk;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!valid) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ boxId, quantity: qty, pickupDate: date, pickupTime: time, giftMessage: gift, name, phone }),
      });
      const j = await r.json();
      if (j.ok) setDone(j.data);
      else setErr(lang === "ar" ? "تعذّر إرسال الطلب، تأكد من البيانات." : "Couldn't place the order. Please check the details.");
    } catch {
      setErr(d.chat.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="boxes" className="relative bg-sand/60 py-24 md:py-32" aria-labelledby="boxes-title">
      <div className="container-x">
        <Reveal className="max-w-2xl">
          <p className="kicker">{d.boxes.kicker}</p>
          <h2 id="boxes-title" className="h-display mt-4 text-4xl text-espresso md:text-5xl">{d.boxes.title}</h2>
          <p className="mt-4 leading-relaxed text-muted">{d.boxes.body}</p>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_1.1fr] lg:gap-12">
          {/* box picker */}
          <div role="radiogroup" aria-label={d.boxes.type} className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
            {boxes.map((b) => {
              const on = b.id === boxId;
              return (
                <button
                  key={b.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setBoxId(b.id)}
                  className={`group flex flex-col overflow-hidden rounded-[1.75rem] bg-white text-start shadow-soft transition lg:flex-row ${on ? "ring-2 ring-salmon" : "ring-1 ring-coffee/10 hover:ring-coffee/30"}`}
                >
                  <div className="relative aspect-[16/10] w-full shrink-0 bg-sand lg:aspect-auto lg:w-56">
                    {b.image && <Image src={b.image} alt={L(b.name)} fill sizes="(min-width:1024px) 224px, (min-width:640px) 50vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="h-display text-xl text-espresso">{L(b.name)}</h3>
                      <span className={`mt-1 inline-flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-salmon bg-salmon" : "border-coffee/25"}`} aria-hidden>
                        {on && <span className="size-2 rounded-full bg-white" />}
                      </span>
                    </div>
                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted">{L(b.description)}</p>
                    <p className="mt-auto pt-3 text-lg font-semibold text-coffee">{p(b.price)}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* order form */}
          <div className="min-w-0 rounded-[2rem] bg-linen p-5 shadow-lift ring-1 ring-coffee/5 sm:p-8">
            {done ? (
              <div className="py-4 text-center" role="status" aria-live="polite">
                <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-salmon/15 text-salmon-700">
                  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                </div>
                <h3 className="h-display mt-5 text-3xl text-espresso">{d.boxes.done}</h3>
                <p className="mt-2 text-muted">
                  {n(done.quantity)} × {L(done.boxName)} · {p(done.total)}
                </p>
                <p className="mt-1 text-muted">
                  {d.boxes.pickup}: {dateLabel(done.pickupDate, lang, numerals)} · {timeLabel(done.pickupTime, lang, numerals)}
                </p>
                <p className="mt-5 text-sm text-muted">{d.boxes.doneBody}</p>
                <p className="mt-1 font-mono text-2xl font-semibold tracking-widest text-coffee" dir="ltr">{done.code}</p>
                <a
                  className="btn mt-7 bg-[#1f8f4e] text-white hover:bg-[#187a41]"
                  target="_blank"
                  rel="noopener noreferrer"
                  href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent(
                    lang === "ar"
                      ? `السلام عليكم، طلبت بوكس من الموقع\nرقم الطلب: ${done.code}\n${done.quantity} × ${done.boxName.ar}\nالاستلام: ${done.pickupDate} ${done.pickupTime}`
                      : `Hello, I placed a box order on the website\nRef: ${done.code}\n${done.quantity} × ${done.boxName.en}\nPickup: ${done.pickupDate} ${done.pickupTime}`,
                  )}`}
                >
                  <WaIcon /> {d.res.wa}
                </a>
                <div>
                  <button type="button" onClick={() => { setDone(null); setTouched(false); setTime(""); }} className="mt-5 min-h-11 text-sm text-coffee underline underline-offset-4">
                    {d.boxes.another}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} noValidate className="space-y-7">
                <h3 className="h-display text-2xl text-espresso">{d.boxes.orderTitle}</h3>
                <Stepper value={qty} onChange={setQty} min={1} max={20} label={d.boxes.qty} />
                <DateChips value={date} onChange={(v) => { setDate(v); setTime(""); }} days={10} label={d.boxes.date} />
                <div>
                  <label htmlFor="pickup-time" className="field-label">{d.boxes.time}</label>
                  <select
                    id="pickup-time"
                    className="field appearance-none"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    aria-invalid={touched && !time ? true : undefined}
                  >
                    <option value="">{lang === "ar" ? "اختر الوقت" : "Select a time"}</option>
                    {times.map((t) => <option key={t} value={t}>{timeLabel(t, lang, numerals)}</option>)}
                  </select>
                  {touched && !time && <p className="mt-1.5 text-sm text-[#b4400f]">{d.form.required}</p>}
                </div>
                <TextField label={d.boxes.gift} value={gift} onChange={setGift} placeholder={d.boxes.giftPh} textarea maxLength={200} />
                <div className="grid gap-5 sm:grid-cols-2">
                  <TextField label={d.form.name} value={name} onChange={setName} autoComplete="name" required invalid={touched && name.trim().length < 2} error={touched && name.trim().length < 2 ? d.form.required : undefined} />
                  <TextField
                    label={d.form.phone} value={phone} onChange={setPhone} type="tel" inputMode="tel" autoComplete="tel" dir="ltr" placeholder={d.form.phonePh} required
                    invalid={touched && !phoneOk} error={touched && !phoneOk ? (lang === "ar" ? "أدخل رقم جوال سعودي صحيح" : "Enter a valid Saudi mobile number") : undefined}
                  />
                </div>
                <div className="flex items-center justify-between rounded-2xl bg-sand/70 px-5 py-4">
                  <span className="text-muted">{d.boxes.total}</span>
                  <span className="text-2xl font-semibold text-espresso">{p((box?.price ?? 0) * qty)}</span>
                </div>
                {err && <p role="alert" className="rounded-xl bg-[#fdeee7] p-3 text-sm text-[#9a3412]">{err}</p>}
                <button type="submit" className="btn btn-primary w-full text-base" disabled={busy}>
                  {busy ? <><Spinner /> {d.form.sending}</> : d.boxes.submit}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
