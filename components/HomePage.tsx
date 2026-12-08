import type { Lang } from "@/lib/site";
import { categories, items, boxes } from "@/lib/menu";
import { jsonLd } from "@/lib/seo";
import { Header } from "./Header";
import { Hero } from "./Hero";
import { Experience } from "./Experience";
import { MenuSection } from "./MenuSection";
import { Boxes } from "./Boxes";
import { Reservation } from "./Reservation";
import { Visit } from "./Visit";
import { Footer } from "./Footer";
import { FloatingActions } from "./FloatingActions";

export function HomePage({ lang }: { lang: Lang }) {
  return (
    <>
      <a href="#menu" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-salmon focus:px-5 focus:py-3 focus:text-espresso">
        {lang === "ar" ? "تخطَّ إلى المنيو" : "Skip to menu"}
      </a>
      <Header />
      <main>
        <Hero lang={lang} />
        <Experience lang={lang} />
        <MenuSection categories={categories} items={items} />
        <Boxes boxes={boxes} />
        <Reservation />
        <Visit />
      </main>
      <Footer lang={lang} />
      <FloatingActions />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(lang)).replace(/</g, "\\u003c") }} />
    </>
  );
}
