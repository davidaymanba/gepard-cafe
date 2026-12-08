"use client";
import { site } from "@/lib/site";
import { timeLabel } from "@/lib/format";
import { usePrefs } from "./Prefs";
import { Reveal } from "./Reveal";
import { useRiyadhWeekday } from "./hooks";

export function Visit() {
  const { d, lang, numerals, n } = usePrefs();
  const v = d.visit;
  const today = useRiyadhWeekday();
  const order = lang === "ar" ? [6, 0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
  const ruleFor = (day: number) => site.hours.find((h) => (h.days as readonly number[]).includes(day));
  const mapSrc = `https://www.google.com/maps?q=${site.geo.lat},${site.geo.lng}&z=15&hl=${lang}&output=embed`;

  return (
    <section id="visit" className="bg-cream py-24 md:py-32" aria-labelledby="visit-title">
      <div className="container-x">
        <Reveal className="max-w-2xl">
          <p className="kicker">{v.kicker}</p>
          <h2 id="visit-title" className="h-display mt-4 text-4xl text-espresso md:text-5xl">{v.title}</h2>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-[1.25fr_1fr] lg:gap-8">
          <div className="relative min-h-[22rem] overflow-hidden rounded-[2rem] bg-sand shadow-soft ring-1 ring-coffee/10 lg:min-h-full">
            {/* PLACEHOLDER: set site.geo in lib/site.ts to the café's exact coordinates */}
            <iframe
              src={mapSrc}
              title={lang === "ar" ? "خريطة موقع جيبارد كوفي" : "Map of Gepard Coffee"}
              className="absolute inset-0 h-full w-full grayscale-[35%] sepia-[15%]"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
            <a href={site.googleMaps} target="_blank" rel="noopener noreferrer" className="btn btn-dark absolute bottom-4 start-4 !min-h-11 text-sm shadow-lift">
              {v.directions}
            </a>
          </div>

          <div className="grid gap-6">
            <div className="card p-6 sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <h3 className="h-display text-2xl text-espresso">{v.hours}</h3>
                {site.hoursArePlaceholder && (
                  <span className="rounded-full bg-salmon/15 px-3 py-1 text-xs font-semibold text-salmon-700">{v.placeholder}</span>
                )}
              </div>
              <dl className="mt-5 divide-y divide-coffee/10">
                {order.map((day) => {
                  const r = ruleFor(day);
                  return (
                    <div key={day} className={`flex items-center justify-between py-2.5 text-[0.95rem] ${day === today ? "font-semibold text-espresso" : "text-ink/80"}`}>
                      <dt className="flex items-center gap-2">
                        {day === today && <span className="size-1.5 rounded-full bg-salmon" aria-hidden />}
                        {v.days[day]}
                      </dt>
                      <dd>{r ? `${timeLabel(r.open, lang, numerals)} – ${timeLabel(r.close, lang, numerals)}` : "—"}</dd>
                    </div>
                  );
                })}
              </dl>
            </div>

            <div className="card p-6 sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <h3 className="h-display text-2xl text-espresso">{v.howTitle}</h3>
                <span className="rounded-full bg-salmon/15 px-3 py-1 text-xs font-semibold text-salmon-700">{v.placeholder}</span>
              </div>
              <ol className="mt-4 space-y-3">
                {v.how.map((s, i) => (
                  <li key={i} className="flex gap-3 text-[0.95rem] leading-relaxed text-ink/80">
                    <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-espresso text-xs text-cream">{n(i + 1)}</span>
                    {s}
                  </li>
                ))}
              </ol>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[
                { href: site.instagram, label: v.instagram, icon: <path d="M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm5 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm5.5-1.5h.01" /> },
                { href: site.googleReviews, label: v.reviews, icon: <path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z" /> },
                { href: `tel:${site.phoneIntl}`, label: v.call, icon: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /> },
              ].map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  target={l.href.startsWith("http") ? "_blank" : undefined}
                  rel="noopener noreferrer"
                  className="card flex min-h-24 flex-col items-center justify-center gap-2 p-3 text-center text-sm font-medium text-espresso transition hover:-translate-y-0.5 hover:shadow-lift"
                >
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="text-coffee" aria-hidden>{l.icon}</svg>
                  {l.label}
                </a>
              ))}
            </div>
            <p className="text-center text-sm text-muted">
              {/* phone numbers stay in Latin digits: Arabic-Indic digit groups get reordered by the bidi algorithm */}
              <a href={`tel:${site.phoneIntl}`} className="ltr-nums font-semibold tracking-wide text-coffee" dir="ltr">055 898 2721</a>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
