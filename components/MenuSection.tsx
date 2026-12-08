"use client";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, LazyMotion, domAnimation, m } from "framer-motion";
import type { Category, MenuItem } from "@/lib/menu";
import { norm } from "@/lib/norm";
import { usePrefs } from "./Prefs";
import { openChat } from "./chat-bus";

export function MenuSection({ categories, items }: { categories: Category[]; items: MenuItem[] }) {
  const { d, lang, p, n } = usePrefs();
  const [cat, setCat] = useState<string>("all");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<MenuItem | null>(null);
  const L = (x: { ar: string; en: string }) => (lang === "ar" ? x.ar : x.en || x.ar);

  const filtered = useMemo(() => {
    const nq = norm(q);
    return items.filter(
      (i) =>
        (cat === "all" || i.categoryId === cat) &&
        (!nq || norm(i.name.ar).includes(nq) || norm(i.name.en).includes(nq) || norm(i.description.ar).includes(nq) || norm(i.description.en).includes(nq)),
    );
  }, [items, cat, q]);

  const groups = categories
    .map((c) => ({ c, list: filtered.filter((i) => i.categoryId === c.id) }))
    .filter((g) => g.list.length);

  const top = useRef<HTMLDivElement>(null);
  const pick = (id: string) => {
    setCat(id);
    const y = (top.current?.getBoundingClientRect().top ?? 0) + window.scrollY - 70;
    if (window.scrollY > y) window.scrollTo({ top: y, behavior: "smooth" });
  };

  return (
    <section id="menu" className="relative bg-linen py-24 md:py-32" aria-labelledby="menu-title">
      <div className="container-x">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="kicker">{d.menu.kicker}</p>
            <h2 id="menu-title" className="h-display mt-4 text-4xl text-espresso md:text-5xl">{d.menu.title}</h2>
          </div>
          <label className="relative block w-full md:w-80">
            <span className="sr-only">{d.menu.search}</span>
            <svg className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-mocha" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={d.menu.search}
              className="field !rounded-full !ps-11"
            />
          </label>
        </div>
      </div>

      {/* sticky category tabs */}
      <div ref={top} className="sticky top-16 z-30 mt-8 border-y border-coffee/10 bg-linen/90 backdrop-blur-xl md:top-20">
        <div className="container-x">
          <div role="tablist" aria-label={d.menu.kicker} className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-3">
            {[{ id: "all", label: d.menu.all }, ...categories.map((c) => ({ id: c.id, label: L(c.name) }))].map((t) => (
              <button key={t.id} role="tab" aria-selected={cat === t.id} onClick={() => pick(t.id)} className="chip shrink-0">
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="container-x mt-10 min-h-[40vh]">
        {groups.length === 0 && <p className="py-20 text-center text-muted">{d.menu.empty}</p>}
        {groups.map(({ c, list }) => (
          <div key={c.id} className="mb-14 last:mb-0">
            <div className="mb-5 flex items-baseline justify-between gap-4">
              <h3 className="h-display text-2xl text-espresso md:text-3xl">{L(c.name)}</h3>
              <span className="text-sm text-muted">{n(list.length)} {lang === "ar" ? "أصناف" : "items"}</span>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
              {list.map((i) => (
                <li key={i.id}>
                  <button
                    type="button"
                    onClick={() => setSel(i)}
                    className="group flex w-full items-stretch gap-4 rounded-3xl bg-white p-2.5 text-start shadow-soft ring-1 ring-coffee/5 transition hover:-translate-y-0.5 hover:shadow-lift lg:flex-col lg:p-3"
                  >
                    <div className="relative aspect-square w-28 shrink-0 overflow-hidden rounded-2xl bg-sand lg:aspect-[16/11] lg:w-full">
                      {i.image && (
                        <Image src={i.image} alt={L(i.name)} fill sizes="(min-width:1024px) 30vw, 112px" className="object-cover transition duration-700 group-hover:scale-105" />
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col py-1 pe-2 lg:px-2 lg:pb-2">
                      <div className="flex items-start justify-between gap-3">
                        <h4 className="font-semibold leading-snug text-ink">{L(i.name)}</h4>
                        <span className="shrink-0 whitespace-nowrap font-semibold text-coffee">{p(i.price)}</span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted">{L(i.description)}</p>
                      {i.placeholder && <span className="mt-2 text-xs text-salmon-700">⚠︎ placeholder</span>}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="mt-10 text-center text-xs text-muted">{d.menu.source}</p>
      </div>

      <ItemSheet item={sel} onClose={() => setSel(null)} />
    </section>
  );
}

function ItemSheet({ item, onClose }: { item: MenuItem | null; onClose: () => void }) {
  const { d, lang, p } = usePrefs();
  const closeRef = useRef<HTMLButtonElement>(null);
  const L = (x: { ar: string; en: string }) => (lang === "ar" ? x.ar : x.en || x.ar);

  useEffect(() => {
    if (!item) return;
    const prev = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      prev?.focus();
    };
  }, [item, onClose]);

  return (
    <LazyMotion features={domAnimation} strict>
      <AnimatePresence>
        {item && (
          <div className="fixed inset-0 z-[60] flex items-end justify-center md:items-center md:p-6">
            <m.div className="absolute inset-0 bg-night/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
            <m.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="sheet-title"
              className="relative max-h-[92svh] w-full overflow-y-auto rounded-t-[2rem] bg-linen pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-lift md:max-w-lg md:rounded-[2rem]"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 32, stiffness: 320 }}
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.5 }}
              onDragEnd={(_, info) => info.offset.y > 120 && onClose()}
            >
              <div className="absolute inset-x-0 top-2 z-10 mx-auto h-1.5 w-12 rounded-full bg-white/70 md:hidden" aria-hidden />
              <div className="relative aspect-[16/11] w-full bg-sand">
                {item.image && <Image src={item.image} alt={L(item.name)} fill sizes="(min-width:768px) 512px, 100vw" className="object-cover md:rounded-t-[2rem]" />}
                <button
                  ref={closeRef}
                  onClick={onClose}
                  className="absolute end-4 top-4 inline-flex size-11 items-center justify-center rounded-full bg-night/50 text-cream backdrop-blur"
                  aria-label={d.menu.close}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </div>
              <div className="px-6 pt-6">
                <div className="flex items-start justify-between gap-4">
                  <h3 id="sheet-title" className="h-display text-3xl text-espresso">{L(item.name)}</h3>
                  <span className="mt-1 shrink-0 rounded-full bg-sand px-4 py-1.5 text-lg font-semibold text-coffee">{p(item.price)}</span>
                </div>
                {lang === "ar" && item.name.en && <p className="mt-1 text-right text-sm text-muted" lang="en" dir="ltr">{item.name.en}</p>}
                {lang === "en" && <p className="mt-1 text-left text-sm text-muted" lang="ar" dir="rtl">{item.name.ar}</p>}
                <p className="mt-4 leading-loose text-ink/80">{L(item.description)}</p>
                <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                  <button
                    className="btn btn-dark flex-1"
                    onClick={() => {
                      onClose();
                      openChat(lang === "ar" ? `وش تنصحني آخذ مع ${item.name.ar}؟` : `What goes well with the ${item.name.en}?`);
                    }}
                  >
                    {d.menu.askAI}
                  </button>
                  <a href="#reserve" onClick={onClose} className="btn btn-outline flex-1">{d.nav.book}</a>
                </div>
              </div>
            </m.div>
          </div>
        )}
      </AnimatePresence>
    </LazyMotion>
  );
}
