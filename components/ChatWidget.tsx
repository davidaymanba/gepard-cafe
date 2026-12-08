"use client";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, LazyMotion, domAnimation, m } from "framer-motion";
import type { Card } from "@/lib/chat/tools";
import type { DemoState } from "@/lib/chat/demo";
import { dateLabel, num, timeLabel } from "@/lib/format";
import { usePrefs } from "./Prefs";
import { CHAT_EVENT } from "./chat-bus";
import { WaIcon } from "./Reservation";

type Msg = { id: string; role: "user" | "assistant"; text: string; card?: Card; chips?: string[]; note?: string };
const uid = () => Math.random().toString(36).slice(2);
const STORE = "gepard:chat:v1";
let restoredDemo: DemoState | null = null;

export function ChatWidget() {
  const { d, lang, numerals } = usePrefs();
  const [open, setOpen] = useState(false);
  // Restored from sessionStorage on the client. Messages only render inside the (initially closed) panel, so this is hydration-safe.
  const [msgs, setMsgs] = useState<Msg[]>(() => {
    const hello: Msg = { id: "hello", role: "assistant", text: d.chat.greeting, chips: d.chat.chips };
    if (typeof window === "undefined") return [hello];
    try {
      const s = JSON.parse(sessionStorage.getItem(STORE + lang) || "null");
      if (s?.msgs?.length) { restoredDemo = s.demoState ?? null; return s.msgs; }
    } catch {}
    return [hello];
  });
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [tool, setTool] = useState<string | null>(null);
  const [mode, setMode] = useState<"ai" | "demo" | null>(null);
  const demoState = useRef<DemoState | null>(restoredDemo);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    fetch("/api/chat").then((r) => r.json()).then((j) => setMode(j.mode)).catch(() => {});
  }, []);

  useEffect(() => {
    if (msgs.length) sessionStorage.setItem(STORE + lang, JSON.stringify({ msgs: msgs.slice(-40), demoState: demoState.current }));
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs, lang, busy, tool]);

  const send = useCallback(
    async (text: string) => {
      const t = text.trim();
      if (!t || busy) return;
      setInput("");
      const user: Msg = { id: uid(), role: "user", text: t };
      const bot: Msg = { id: uid(), role: "assistant", text: "" };
      const history = [...msgs.filter((x) => x.id !== "hello" || x.text), user];
      setMsgs((prev) => [...prev.map((x) => ({ ...x, chips: undefined })), user]);
      setBusy(true);
      setTool(null);
      let started = false;
      const upd = (fn: (m: Msg) => Msg) =>
        setMsgs((prev) => {
          if (!started) { started = true; return [...prev, fn(bot)]; }
          return prev.map((x) => (x.id === bot.id ? fn(x) : x));
        });
      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lang,
            demoState: demoState.current,
            messages: history.filter((x) => x.id !== "hello").map((x) => ({ role: x.role, content: x.text + (x.note ? `\n${x.note}` : "") })),
          }),
        });
        if (!res.ok || !res.body) throw new Error("bad response");
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.trim()) continue;
            const ev = JSON.parse(line) as { t: string; v?: unknown };
            if (ev.t === "mode") setMode(ev.v as "ai" | "demo");
            else if (ev.t === "text") { setTool(null); upd((x) => ({ ...x, text: x.text + (ev.v as string) })); }
            else if (ev.t === "tool") setTool(ev.v as string);
            else if (ev.t === "card") upd((x) => ({ ...x, card: ev.v as Card }));
            else if (ev.t === "chips") upd((x) => ({ ...x, chips: ev.v as string[] }));
            else if (ev.t === "note") upd((x) => ({ ...x, note: ev.v as string }));
            else if (ev.t === "state") demoState.current = ev.v as DemoState;
            else if (ev.t === "error") upd((x) => ({ ...x, text: x.text || d.chat.error }));
          }
        }
        if (!started) upd((x) => ({ ...x, text: d.chat.error }));
      } catch {
        upd((x) => ({ ...x, text: d.chat.error }));
      } finally {
        setBusy(false);
        setTool(null);
        setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 50);
      }
    },
    [busy, msgs, lang, d],
  );

  // open from anywhere (e.g. "Ask Gepard assistant" in the menu sheet)
  const pending = useRef<string | null>(null);
  useEffect(() => {
    const h = (e: Event) => {
      setOpen(true);
      const text = (e as CustomEvent<string | null>).detail;
      if (text) pending.current = text;
    };
    window.addEventListener(CHAT_EVENT, h);
    return () => window.removeEventListener(CHAT_EVENT, h);
  }, []);
  useEffect(() => {
    if (open && pending.current && !busy && msgs.length) { const t = pending.current; pending.current = null; send(t); }
  }, [open, busy, msgs.length, send]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); launcherRef.current?.focus(); } };
    window.addEventListener("keydown", onKey);
    const mq = window.matchMedia("(max-width: 639px)");
    if (mq.matches) document.body.style.overflow = "hidden";
    setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 250);
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open]);

  const restart = () => { demoState.current = null; setMsgs([{ id: "hello", role: "assistant", text: d.chat.greeting, chips: d.chat.chips }]); sessionStorage.removeItem(STORE + lang); };
  const toolLabel = (n: string) =>
    ({
      check_availability: lang === "ar" ? "أتحقق من المواعيد…" : "Checking availability…",
      create_reservation: lang === "ar" ? "أسجّل الحجز…" : "Creating your booking…",
      create_box_order: lang === "ar" ? "أسجّل الطلب…" : "Placing your order…",
      handoff_to_human: lang === "ar" ? "أجهّز التحويل للفريق…" : "Connecting you to the team…",
    })[n] ?? "…";

  const last = msgs[msgs.length - 1];

  return (
    <LazyMotion features={domAnimation} strict>
      <AnimatePresence>
        {!open && (
          <m.button
            ref={launcherRef}
            key="launcher"
            type="button"
            onClick={() => setOpen(true)}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.6, opacity: 0 }}
            className="group fixed bottom-5 end-5 z-50 flex h-14 items-center gap-2.5 rounded-full bg-espresso pe-5 ps-2 text-cream shadow-lift ring-1 ring-white/10 transition hover:bg-coffee-600"
            title={d.chat.open}
          >
            <span className="relative inline-flex size-10 items-center justify-center overflow-hidden rounded-full bg-cream">
              <Image src="/images/brand/mark-brown.webp" alt="" width={40} height={40} className="size-8 object-contain" />
              <span className="absolute -end-0.5 -top-0.5 size-3 rounded-full border-2 border-espresso bg-[#3ccf7a]" aria-hidden />
            </span>
            <span className="text-sm font-semibold">{d.chat.title}</span>
          </m.button>
        )}

        {open && (
          <m.div
            key="panel"
            role="dialog"
            aria-modal="false"
            aria-label={d.chat.title}
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ type: "spring", damping: 30, stiffness: 340 }}
            className="fixed inset-0 z-[70] flex flex-col overflow-hidden bg-linen sm:inset-auto sm:bottom-5 sm:end-5 sm:h-[min(42rem,calc(100dvh-2.5rem))] sm:w-[25rem] sm:rounded-[1.75rem] sm:shadow-lift sm:ring-1 sm:ring-coffee/10"
          >
            {/* header */}
            <div className="flex items-center gap-3 bg-espresso px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-cream">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-cream">
                <Image src="/images/brand/mark-brown.webp" alt="" width={40} height={40} className="size-8 object-contain" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-tight">{d.chat.title}</p>
                <p className="flex items-center gap-1.5 text-xs text-cream/60">
                  <span className={`size-1.5 rounded-full ${mode === "demo" ? "bg-gold" : "bg-[#3ccf7a]"}`} aria-hidden />
                  {mode === "demo" ? d.chat.demoStatus : d.chat.status}
                </p>
              </div>
              <button type="button" onClick={restart} className="inline-flex size-11 items-center justify-center rounded-full text-cream/70 hover:bg-white/10 hover:text-cream" aria-label={d.chat.restart} title={d.chat.restart}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4" /></svg>
              </button>
              <button type="button" onClick={() => { setOpen(false); setTimeout(() => launcherRef.current?.focus(), 50); }} className="inline-flex size-11 items-center justify-center rounded-full text-cream/70 hover:bg-white/10 hover:text-cream" aria-label={d.chat.close}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>

            {/* messages */}
            <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-5" aria-live="polite" aria-busy={busy}>
              {msgs.map((msg) => (
                <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[86%] ${msg.role === "user" ? "" : "w-full"}`}>
                    {msg.text && (
                      <div
                        dir="auto"
                        className={`whitespace-pre-line rounded-3xl px-4 py-2.5 text-[0.95rem] leading-relaxed ${
                          msg.role === "user" ? "rounded-ee-md bg-espresso text-cream" : "rounded-es-md bg-white text-ink shadow-soft ring-1 ring-coffee/5"
                        } ${msg.role === "assistant" ? "inline-block" : ""}`}
                      >
                        <Linkify text={msg.text} />
                      </div>
                    )}
                    {msg.card && <CardView card={msg.card} lang={lang} numerals={numerals} />}
                  </div>
                </div>
              ))}

              {busy && (last?.role === "user" || tool) && (
                <div className="flex justify-start" aria-label={lang === "ar" ? "يكتب…" : "typing…"}>
                  <div className="inline-flex items-center gap-2 rounded-3xl rounded-es-md bg-white px-4 py-3 shadow-soft ring-1 ring-coffee/5">
                    <span className="flex gap-1" aria-hidden>
                      {[0, 1, 2].map((i) => <span key={i} className="size-1.5 animate-bounce rounded-full bg-mocha" style={{ animationDelay: `${i * 120}ms` }} />)}
                    </span>
                    {tool && <span className="text-xs text-muted">{toolLabel(tool)}</span>}
                  </div>
                </div>
              )}

              {!busy && last?.role === "assistant" && last.chips?.length ? (
                <div className="flex flex-wrap gap-2 pt-1">
                  {last.chips.map((c) => (
                    <button key={c} type="button" onClick={() => send(c)} className="chip !min-h-10 !border-salmon/40 !bg-salmon/10 !text-espresso hover:!bg-salmon/20">
                      {c}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* input */}
            <form
              onSubmit={(e) => { e.preventDefault(); send(input); }}
              className="flex items-center gap-2 border-t border-coffee/10 bg-linen px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3"
            >
              <label htmlFor="chat-input" className="sr-only">{d.chat.placeholder}</label>
              <input
                ref={inputRef}
                id="chat-input"
                dir="auto"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={d.chat.placeholder}
                autoComplete="off"
                maxLength={1000}
                className="field !min-h-12 flex-1 !rounded-full"
              />
              <button type="submit" disabled={busy || !input.trim()} className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-salmon text-espresso transition hover:bg-[#f9a283] disabled:opacity-40" aria-label={d.chat.send}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="rtl:-scale-x-100" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              </button>
            </form>
          </m.div>
        )}
      </AnimatePresence>
    </LazyMotion>
  );
}

function Linkify({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s)]+)/g);
  return (
    <>
      {parts.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} href={p} target="_blank" rel="noopener noreferrer" className="break-all text-coffee underline underline-offset-2" dir="ltr">
            {p.replace(/^https?:\/\//, "").slice(0, 32)}…
          </a>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

function CardView({ card, lang, numerals }: { card: Card; lang: "ar" | "en"; numerals: "arab" | "latn" }) {
  const ar = lang === "ar";
  const seat = { window: ar ? "بجانب النافذة" : "Window", indoor: ar ? "داخلية" : "Indoor", private: ar ? "مناسبة خاصة" : "Private" };
  const waBtn = (href: string, label: string) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="btn !min-h-11 flex-1 bg-[#1f8f4e] !px-3 text-sm text-white hover:bg-[#187a41]">
      <WaIcon size={16} /> {label}
    </a>
  );
  if (card.kind === "handoff") {
    return <div className="mt-2 flex">{waBtn(card.url, ar ? "تواصل مع الفريق واتساب" : "Chat with the team on WhatsApp")}</div>;
  }
  if (card.kind === "reservation") {
    const r = card.data;
    return (
      <div className="mt-2 overflow-hidden rounded-3xl bg-white shadow-soft ring-1 ring-salmon/30">
        <div className="flex items-center justify-between bg-salmon/10 px-4 py-2.5">
          <span className="text-sm font-semibold text-espresso">{ar ? "تم الحجز ✓" : "Booked ✓"}</span>
          <span className="font-mono text-sm font-semibold tracking-wider text-coffee" dir="ltr">{r.code}</span>
        </div>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 px-4 py-3 text-sm">
          <dt className="text-muted">{ar ? "التاريخ" : "Date"}</dt><dd className="font-medium">{dateLabel(r.date, lang, numerals, { weekday: "short", day: "numeric", month: "short" })}</dd>
          <dt className="text-muted">{ar ? "الوقت" : "Time"}</dt><dd className="font-medium">{timeLabel(r.time, lang, numerals)}</dd>
          <dt className="text-muted">{ar ? "الضيوف" : "Guests"}</dt><dd className="font-medium">{num(r.guests, lang, numerals)}</dd>
          <dt className="text-muted">{ar ? "الجلسة" : "Seating"}</dt><dd className="font-medium">{seat[r.seating]}</dd>
        </dl>
        <div className="flex gap-2 px-3 pb-3">
          <a href={card.ics} className="btn btn-outline !min-h-11 flex-1 !px-3 text-sm">{ar ? "التقويم" : "Calendar"}</a>
          {waBtn(card.wa, ar ? "أكّد واتساب" : "WhatsApp")}
        </div>
      </div>
    );
  }
  const o = card.data;
  return (
    <div className="mt-2 overflow-hidden rounded-3xl bg-white shadow-soft ring-1 ring-salmon/30">
      <div className="flex items-center justify-between bg-salmon/10 px-4 py-2.5">
        <span className="text-sm font-semibold text-espresso">{ar ? "تم الطلب ✓" : "Ordered ✓"}</span>
        <span className="font-mono text-sm font-semibold tracking-wider text-coffee" dir="ltr">{o.code}</span>
      </div>
      <div className="px-4 py-3 text-sm">
        <p className="font-medium">{num(o.quantity, lang, numerals)} × {ar ? o.boxName.ar : o.boxName.en}</p>
        <p className="mt-1 text-muted">{dateLabel(o.pickupDate, lang, numerals, { weekday: "short", day: "numeric", month: "short" })} · {timeLabel(o.pickupTime, lang, numerals)}</p>
        <p className="mt-1 font-semibold text-coffee">{ar ? `${num(o.total, lang, numerals)} ر.س` : `SAR ${o.total}`}</p>
      </div>
      <div className="flex px-3 pb-3">{waBtn(card.wa, ar ? "أكّد واتساب" : "Confirm on WhatsApp")}</div>
    </div>
  );
}
