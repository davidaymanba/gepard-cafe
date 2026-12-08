import Image from "next/image";
import { dict } from "@/lib/i18n";
import { site, type Lang } from "@/lib/site";

async function year() {
  "use cache";
  return new Date().getFullYear();
}

export async function Footer({ lang }: { lang: Lang }) {
  const d = dict[lang];
  return (
    <footer className="bg-night pb-28 pt-16 text-cream/70 md:pb-16">
      <div className="container-x">
        <div className="flex flex-col items-start justify-between gap-10 md:flex-row md:items-center">
          <div>
            <Image src="/images/brand/logo-cream.webp" alt={site.name[lang]} width={228} height={100} className="h-12 w-auto" />
            <p className="mt-4 max-w-sm text-sm leading-relaxed">{site.address[lang]}</p>
          </div>
          <nav aria-label={lang === "ar" ? "روابط" : "Links"} className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
            <a className="inline-flex min-h-11 items-center hover:text-cream" href="#menu">{d.nav.menu}</a>
            <a className="inline-flex min-h-11 items-center hover:text-cream" href="#reserve">{d.nav.reserve}</a>
            <a className="inline-flex min-h-11 items-center hover:text-cream" href="#boxes">{d.nav.boxes}</a>
            <a className="inline-flex min-h-11 items-center hover:text-cream" href={site.instagram} target="_blank" rel="noopener noreferrer">Instagram</a>
            <a className="inline-flex min-h-11 items-center hover:text-cream" href={site.menuSource} target="_blank" rel="noopener noreferrer">{d.footer.menuSource}</a>
          </nav>
        </div>
        <div className="mt-12 flex flex-col-reverse items-start justify-between gap-4 border-t border-white/10 pt-6 text-xs sm:flex-row sm:items-center">
          <p>© {await year()} {site.name[lang]}. {d.footer.rights}.</p>
          <p className="inline-flex items-center gap-2" title={d.footer.demoNote}>
            <span className="shrink-0 whitespace-nowrap rounded-full border border-gold/40 bg-gold/10 px-3 py-1 font-semibold tracking-wide text-gold-300">{d.footer.demo}</span>
            <span className="text-cream/60">{d.footer.demoNote}</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
