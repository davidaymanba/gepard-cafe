"use client";
import Image from "next/image";
import { useEffect, useState } from "react";
import { usePrefs } from "./Prefs";

export function Header() {
  const { d, lang, numerals, setNumerals } = usePrefs();
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const on = () => setSolid(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const links = [
    ["#experience", d.nav.experience],
    ["#menu", d.nav.menu],
    ["#boxes", d.nav.boxes],
    ["#reserve", d.nav.reserve],
    ["#visit", d.nav.visit],
  ] as const;
  const other = lang === "ar" ? "/en" : "/";

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-all duration-500 ${
        solid || open ? "bg-night/85 shadow-[0_1px_0_rgb(255_255_255/0.06)] backdrop-blur-xl" : "bg-transparent"
      }`}
    >
      <div className="container-x flex h-16 items-center justify-between gap-3 md:h-20">
        <a href="#top" className="flex shrink-0 items-center" aria-label={lang === "ar" ? "جيبارد كوفي: الرئيسية" : "Gepard Coffee: home"}>
          <Image src="/images/brand/logo-cream.webp" alt="" width={228} height={100} priority className="h-9 w-auto md:h-11" />
        </a>

        <nav aria-label={lang === "ar" ? "التنقل الرئيسي" : "Main"} className="hidden items-center gap-1 lg:flex">
          {links.map(([href, label]) => (
            <a key={href} href={href} className="rounded-full px-4 py-2 text-[0.95rem] text-cream/80 transition hover:bg-white/5 hover:text-cream">
              {label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {lang === "ar" && (
            <button
              type="button"
              onClick={() => setNumerals(numerals === "arab" ? "latn" : "arab")}
              className="hidden h-11 min-w-11 items-center justify-center rounded-full px-3 text-sm text-cream/80 transition hover:bg-white/10 hover:text-cream sm:inline-flex"
              aria-label={numerals === "arab" ? "استخدم الأرقام 123" : "استخدم الأرقام ١٢٣"}
              title={d.nav.numerals}
            >
              {numerals === "arab" ? "123" : "١٢٣"}
            </button>
          )}
          <a
            href={other}
            hrefLang={lang === "ar" ? "en" : "ar"}
            lang={lang === "ar" ? "en" : "ar"}
            className="inline-flex h-11 items-center rounded-full px-3 text-sm font-medium text-cream/90 transition hover:bg-white/10 hover:text-cream"
          >
            {d.nav.langSwitch}
          </a>
          <a href="#reserve" className="btn btn-primary hidden !min-h-11 !px-5 text-sm sm:inline-flex">
            {d.nav.book}
          </a>
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-full text-cream transition hover:bg-white/10 lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? (lang === "ar" ? "إغلاق القائمة" : "Close menu") : lang === "ar" ? "فتح القائمة" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8h16M4 16h16" />}
            </svg>
          </button>
        </div>
      </div>

      <nav
        id="mobile-nav"
        aria-label={lang === "ar" ? "التنقل" : "Navigation"}
        className={`overflow-hidden transition-[max-height,opacity] duration-500 lg:hidden ${open ? "max-h-[28rem] opacity-100" : "max-h-0 opacity-0"}`}
      >
        <div className="container-x flex flex-col gap-1 pb-6 pt-2">
          {links.map(([href, label]) => (
            <a key={href} href={href} onClick={() => setOpen(false)} className="flex min-h-12 items-center border-b border-white/5 text-lg text-cream/90">
              {label}
            </a>
          ))}
          <div className="mt-4 flex items-center gap-3">
            <a href="#reserve" onClick={() => setOpen(false)} className="btn btn-primary flex-1">{d.nav.book}</a>
            {lang === "ar" && (
              <button
                type="button"
                onClick={() => setNumerals(numerals === "arab" ? "latn" : "arab")}
                className="btn btn-ghost !px-4"
                aria-label={numerals === "arab" ? "استخدم الأرقام 123" : "استخدم الأرقام ١٢٣"}
              >
                {numerals === "arab" ? "123" : "١٢٣"}
              </button>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}
