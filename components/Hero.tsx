import Image from "next/image";
import { dict } from "@/lib/i18n";
import type { Lang } from "@/lib/site";
import { tagline } from "@/lib/menu";
import { Num } from "./Num";

export function Hero({ lang }: { lang: Lang }) {
  const d = dict[lang].hero;
  return (
    <section id="top" className="grain relative isolate flex min-h-[100svh] items-end overflow-hidden bg-night text-cream">
      {/* PLACEHOLDER: replace /public/images/hero/skyline.webp with a real night photo from the café. */}
      <Image
        src="/images/hero/skyline.webp"
        alt={lang === "ar" ? "إطلالة ليلية على أفق الرياض من الطابق ٢٦" : "Night view over the Riyadh skyline from the 26th floor"}
        fill
        priority
        sizes="100vw"
        className="-z-20 object-cover object-[38%_50%] md:object-center"
      />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(18_12_9/0.55)_0%,rgb(18_12_9/0.15)_35%,rgb(18_12_9/0.55)_65%,rgb(18_12_9/0.97)_100%)]" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_100%,rgb(247_144_108/0.22),transparent_70%)]" />

      <div className="container-x relative pb-24 pt-32 md:pb-28">
        <p className="animate-fade-up kicker !text-gold-300 [animation-delay:100ms]">{d.eyebrow}</p>

        <h1 className="h-display mt-5 flex animate-fade-up flex-wrap items-baseline gap-x-4 [animation-delay:200ms]">
          <span className="text-[3.4rem] leading-none sm:text-7xl md:text-8xl">{d.title1}</span>
          <span className="bg-gradient-to-b from-gold-300 via-gold to-salmon bg-clip-text text-[6.5rem] leading-[0.9] text-transparent sm:text-[8rem] md:text-[11rem]">
            <Num v={26} />
          </span>
        </h1>

        <p className="mt-2 animate-fade-up font-display text-2xl text-cream/90 [animation-delay:300ms] md:text-3xl">{d.sub}</p>
        <p className="mt-5 max-w-xl animate-fade-up text-base leading-relaxed text-cream/75 [animation-delay:400ms] md:text-lg">
          {lang === "ar" ? tagline.ar : tagline.en}
        </p>

        <div className="mt-9 flex animate-fade-up flex-col gap-3 [animation-delay:500ms] sm:flex-row">
          <a href="#reserve" className="btn btn-primary text-base sm:min-w-48">{d.cta1}</a>
          <a href="#menu" className="btn btn-ghost text-base sm:min-w-48">{d.cta2}</a>
        </div>
      </div>

      <a href="#experience" className="absolute bottom-6 start-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-xs tracking-widest text-cream/50 md:flex rtl:translate-x-1/2" aria-label={d.scroll}>
        <span>{d.scroll}</span>
        <span className="h-10 w-px animate-pulse bg-gradient-to-b from-cream/60 to-transparent" />
      </a>
    </section>
  );
}
