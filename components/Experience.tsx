import Image from "next/image";
import { dict } from "@/lib/i18n";
import type { Lang } from "@/lib/site";
import { items } from "@/lib/menu";
import { Reveal } from "./Reveal";
import { Num } from "./Num";

const img = (en: RegExp, fallback: string) => items.find((i) => en.test(i.name.en))?.image ?? fallback;

export function Experience({ lang }: { lang: Lang }) {
  const d = dict[lang].exp;
  const pics = [
    { src: "/images/hero/skyline.webp", pos: "object-[30%_60%]" }, // PLACEHOLDER: swap for a real photo of the view
    { src: img(/^V60 Shibam$/i, "/images/hero/skyline.webp"), pos: "object-center" },
    { src: img(/Tiramisu/i, "/images/hero/skyline.webp"), pos: "object-center" },
  ];
  return (
    <section id="experience" className="relative bg-cream py-24 md:py-32">
      <div className="container-x">
        <Reveal className="max-w-2xl">
          <p className="kicker">{d.kicker}</p>
          <h2 className="h-display mt-4 text-4xl text-espresso md:text-5xl">{d.title}</h2>
        </Reveal>

        <div className="mt-14 grid gap-6 md:mt-20 md:grid-cols-3 md:gap-8">
          {d.blocks.map((b, i) => (
            <Reveal key={b.title} delay={i * 0.12} className={i === 1 ? "md:mt-16" : ""}>
              <article className="group">
                <div className="relative aspect-[4/5] overflow-hidden rounded-[1.75rem] bg-sand shadow-soft">
                  <Image
                    src={pics[i].src}
                    alt={b.title}
                    fill
                    sizes="(min-width: 768px) 33vw, 100vw"
                    className={`object-cover ${pics[i].pos} transition duration-[1.4s] ease-out group-hover:scale-[1.04]`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-night/60 via-transparent to-transparent" />
                  <span className="absolute bottom-5 start-5 font-display text-5xl text-cream/90">
                    <Num v={`0${i + 1}`} />
                  </span>
                </div>
                <h3 className="h-display mt-6 text-2xl text-espresso">{b.title}</h3>
                <p className="mt-2 leading-relaxed text-muted">{b.body}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
