"use client";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import type { BoxOrder, Reservation } from "@/lib/db";
import type { Status } from "@/lib/site";
import { dateLabel, timeLabel, todayRiyadh } from "@/lib/format";
import { usePrefs } from "./Prefs";

export function AdminLogin() {
  const { d } = usePrefs();
  const [pw, setPw] = useState("");
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <main className="flex min-h-dvh items-center justify-center bg-espresso p-5">
      <form
        className="w-full max-w-sm rounded-[2rem] bg-linen p-8 shadow-lift"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const r = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
          setBusy(false);
          if (r.ok) location.reload(); else setErr(true);
        }}
      >
        <Image src="/images/brand/logo-brown.webp" alt="جيبارد كوفي" width={228} height={100} className="mx-auto h-14 w-auto" />
        <h1 className="h-display mt-6 text-center text-2xl text-espresso">{d.admin.title}</h1>
        <label htmlFor="pw" className="field-label mt-6">{d.admin.password}</label>
        <input id="pw" type="password" className="field" value={pw} onChange={(e) => { setPw(e.target.value); setErr(false); }} autoFocus aria-invalid={err || undefined} />
        {err && <p role="alert" className="mt-2 text-sm text-[#b4400f]">{d.admin.wrong}</p>}
        <button className="btn btn-dark mt-6 w-full" disabled={busy || !pw}>{d.admin.login}</button>
      </form>
    </main>
  );
}

type Data = { reservations: Reservation[]; orders: BoxOrder[] };
const pill: Record<Status, string> = {
  new: "bg-salmon/15 text-[#a4431f] ring-salmon/40",
  confirmed: "bg-[#1f8f4e]/10 text-[#16653a] ring-[#1f8f4e]/30",
  cancelled: "bg-ink/5 text-muted ring-ink/10 line-through",
};

export function AdminDashboard({ initial }: { initial: Data }) {
  const { d, lang, numerals, n, p } = usePrefs();
  const a = d.admin;
  const [data, setData] = useState<Data>(initial);
  const [tab, setTab] = useState<"res" | "orders">("res");
  const [range, setRange] = useState<"today" | "upcoming" | "all">("today");
  const today = todayRiyadh();

  const refresh = async () => {
    const r = await fetch("/api/admin/data", { cache: "no-store" });
    if (r.ok) setData(await r.json());
  };
  useEffect(() => { const t = setInterval(refresh, 15000); return () => clearInterval(t); }, []);

  const setStatus = async (kind: "reservation" | "order", id: string, status: Status) => {
    setData((prev) => ({
      reservations: kind === "reservation" ? prev.reservations.map((x) => (x.id === id ? { ...x, status } : x)) : prev.reservations,
      orders: kind === "order" ? prev.orders.map((x) => (x.id === id ? { ...x, status } : x)) : prev.orders,
    }));
    await fetch("/api/admin/status", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, id, status }) });
  };

  const inRange = (date: string) => (range === "today" ? date === today : range === "upcoming" ? date >= today : true);
  const res = useMemo(() => data.reservations.filter((r) => inRange(r.date)).sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time)), [data, range]); // eslint-disable-line react-hooks/exhaustive-deps
  const ord = useMemo(() => data.orders.filter((o) => inRange(o.pickupDate)).sort((x, y) => (x.pickupDate + x.pickupTime).localeCompare(y.pickupDate + y.pickupTime)), [data, range]); // eslint-disable-line react-hooks/exhaustive-deps

  const todays = data.reservations.filter((r) => r.date === today && r.status !== "cancelled");
  const stats = [
    { label: lang === "ar" ? "حجوزات اليوم" : "Bookings today", value: n(todays.length) },
    { label: lang === "ar" ? "ضيوف اليوم" : "Guests today", value: n(todays.reduce((s, r) => s + r.guests, 0)) },
    { label: lang === "ar" ? "بانتظار التأكيد" : "Awaiting confirmation", value: n(data.reservations.filter((r) => r.status === "new" && r.date >= today).length + data.orders.filter((o) => o.status === "new" && o.pickupDate >= today).length) },
    { label: lang === "ar" ? "مبيعات البوكسات القادمة" : "Upcoming box sales", value: p(data.orders.filter((o) => o.status !== "cancelled" && o.pickupDate >= today).reduce((s, o) => s + o.total, 0)) },
  ];

  const StatusSelect = ({ kind, id, value }: { kind: "reservation" | "order"; id: string; value: Status }) => (
    <select
      aria-label={a.cols.status}
      value={value}
      onChange={(e) => setStatus(kind, id, e.target.value as Status)}
      className={`min-h-10 cursor-pointer appearance-none rounded-full px-3.5 py-1 text-sm font-semibold ring-1 ${pill[value]}`}
    >
      {(["new", "confirmed", "cancelled"] as Status[]).map((s) => <option key={s} value={s}>{a.status[s]}</option>)}
    </select>
  );
  const when = (date: string, time: string) => `${dateLabel(date, lang, numerals, { weekday: "short", day: "numeric", month: "short" })} · ${timeLabel(time, lang, numerals)}`;

  return (
    <div className="min-h-dvh bg-cream">
      <header className="bg-espresso text-cream">
        <div className="container-x flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Image src="/images/brand/logo-cream.webp" alt="جيبارد" width={228} height={100} className="h-9 w-auto" />
            <span className="hidden text-sm text-cream/60 sm:inline">{a.title}</span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={refresh} className="inline-flex min-h-11 items-center rounded-full px-4 text-sm text-cream/80 hover:bg-white/10">{a.refresh}</button>
            <button onClick={async () => { await fetch("/api/admin/logout", { method: "POST" }); location.reload(); }} className="inline-flex min-h-11 items-center rounded-full px-4 text-sm text-cream/80 hover:bg-white/10">{a.logout}</button>
          </div>
        </div>
      </header>

      <main className="container-x py-8">
        <h1 className="h-display text-3xl text-espresso">{a.title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">{a.note}</p>

        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="card p-4">
              <p className="text-xs text-muted">{s.label}</p>
              <p className="mt-1 text-2xl font-semibold text-espresso">{s.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" className="flex gap-2">
            <button role="tab" aria-selected={tab === "res"} onClick={() => setTab("res")} className="chip">{a.reservations} <span className="opacity-60">({n(data.reservations.length)})</span></button>
            <button role="tab" aria-selected={tab === "orders"} onClick={() => setTab("orders")} className="chip">{a.orders} <span className="opacity-60">({n(data.orders.length)})</span></button>
          </div>
          <div className="flex gap-1 rounded-full bg-sand p-1">
            {(["today", "upcoming", "all"] as const).map((r) => (
              <button key={r} aria-pressed={range === r} onClick={() => setRange(r)} className={`min-h-10 rounded-full px-4 text-sm transition ${range === r ? "bg-white font-semibold text-espresso shadow-soft" : "text-muted"}`}>
                {a[r]}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 overflow-hidden rounded-3xl bg-white shadow-soft ring-1 ring-coffee/10">
          {tab === "res" ? (
            res.length === 0 ? <p className="p-10 text-center text-muted">{a.empty}</p> : (
              <>
                <table className="hidden w-full text-sm md:table">
                  <thead className="bg-sand/60 text-start text-xs text-muted">
                    <tr>{[a.cols.code, a.cols.when, a.cols.guest, a.cols.guests, a.cols.seating, a.cols.occasion, a.cols.notes, a.cols.source, a.cols.status].map((h) => <th key={h} className="px-4 py-3 text-start font-semibold">{h}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-coffee/5">
                    {res.map((r) => (
                      <tr key={r.id} className={r.status === "cancelled" ? "opacity-60" : ""}>
                        <td className="px-4 py-3 font-mono text-xs text-coffee" dir="ltr">{r.code}</td>
                        <td className="whitespace-nowrap px-4 py-3">{when(r.date, r.time)}</td>
                        <td className="px-4 py-3"><div className="font-medium">{r.name}</div><a href={`tel:${r.phone}`} className="text-xs text-muted" dir="ltr">{r.phone}</a></td>
                        <td className="px-4 py-3">{n(r.guests)}</td>
                        <td className="px-4 py-3">{d.res.seatingOpts[r.seating]}</td>
                        <td className="px-4 py-3">{d.res.occasionOpts[r.occasion]}</td>
                        <td className="max-w-48 px-4 py-3 text-xs text-muted">{r.notes || "—"}</td>
                        <td className="px-4 py-3 text-xs">{a.sources[r.source]}</td>
                        <td className="px-4 py-3"><StatusSelect kind="reservation" id={r.id} value={r.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <ul className="divide-y divide-coffee/5 md:hidden">
                  {res.map((r) => (
                    <li key={r.id} className={`p-4 ${r.status === "cancelled" ? "opacity-60" : ""}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold">{r.name}</p>
                          <p className="text-sm text-muted">{when(r.date, r.time)}</p>
                        </div>
                        <StatusSelect kind="reservation" id={r.id} value={r.status} />
                      </div>
                      <p className="mt-2 text-sm">{n(r.guests)} {lang === "ar" ? "ضيوف" : "guests"} · {d.res.seatingOpts[r.seating]} · {d.res.occasionOpts[r.occasion]}</p>
                      {r.notes && <p className="mt-1 text-xs text-muted">{r.notes}</p>}
                      <p className="mt-2 flex justify-between text-xs text-muted"><a href={`tel:${r.phone}`} dir="ltr">{r.phone}</a><span className="font-mono" dir="ltr">{r.code} · {a.sources[r.source]}</span></p>
                    </li>
                  ))}
                </ul>
              </>
            )
          ) : ord.length === 0 ? <p className="p-10 text-center text-muted">{a.empty}</p> : (
            <>
              <table className="hidden w-full text-sm md:table">
                <thead className="bg-sand/60 text-xs text-muted">
                  <tr>{[a.cols.code, a.cols.when, a.cols.guest, a.cols.box, a.cols.qty, a.cols.total, a.cols.gift, a.cols.source, a.cols.status].map((h) => <th key={h} className="px-4 py-3 text-start font-semibold">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-coffee/5">
                  {ord.map((o) => (
                    <tr key={o.id} className={o.status === "cancelled" ? "opacity-60" : ""}>
                      <td className="px-4 py-3 font-mono text-xs text-coffee" dir="ltr">{o.code}</td>
                      <td className="whitespace-nowrap px-4 py-3">{when(o.pickupDate, o.pickupTime)}</td>
                      <td className="px-4 py-3"><div className="font-medium">{o.name}</div><a href={`tel:${o.phone}`} className="text-xs text-muted" dir="ltr">{o.phone}</a></td>
                      <td className="px-4 py-3">{lang === "ar" ? o.boxName.ar : o.boxName.en}</td>
                      <td className="px-4 py-3">{n(o.quantity)}</td>
                      <td className="whitespace-nowrap px-4 py-3 font-semibold">{p(o.total)}</td>
                      <td className="max-w-48 px-4 py-3 text-xs text-muted">{o.giftMessage || "—"}</td>
                      <td className="px-4 py-3 text-xs">{a.sources[o.source]}</td>
                      <td className="px-4 py-3"><StatusSelect kind="order" id={o.id} value={o.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <ul className="divide-y divide-coffee/5 md:hidden">
                {ord.map((o) => (
                  <li key={o.id} className={`p-4 ${o.status === "cancelled" ? "opacity-60" : ""}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold">{o.name}</p>
                        <p className="text-sm text-muted">{when(o.pickupDate, o.pickupTime)}</p>
                      </div>
                      <StatusSelect kind="order" id={o.id} value={o.status} />
                    </div>
                    <p className="mt-2 text-sm">{n(o.quantity)} × {lang === "ar" ? o.boxName.ar : o.boxName.en} · <b>{p(o.total)}</b></p>
                    {o.giftMessage && <p className="mt-1 text-xs text-muted">🎁 {o.giftMessage}</p>}
                    <p className="mt-2 flex justify-between text-xs text-muted"><a href={`tel:${o.phone}`} dir="ltr">{o.phone}</a><span className="font-mono" dir="ltr">{o.code} · {a.sources[o.source]}</span></p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
