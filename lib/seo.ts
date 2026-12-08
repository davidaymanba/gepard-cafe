import type { Metadata, Viewport } from "next";
import { dict } from "./i18n";
import { site, type Lang } from "./site";

/** Demo stays out of search engines until ALLOW_INDEXING=true is set. */
export const allowIndexing = process.env.ALLOW_INDEXING === "true";

export function buildMetadata(lang: Lang): Metadata {
  const d = dict[lang].meta;
  const path = lang === "ar" ? "/" : "/en";
  return {
    metadataBase: new URL(site.url),
    title: d.title,
    description: d.description,
    applicationName: site.name[lang],
    alternates: { canonical: path, languages: { ar: "/", en: "/en", "x-default": "/" } },
    openGraph: {
      type: "website",
      locale: lang === "ar" ? "ar_SA" : "en_US",
      alternateLocale: lang === "ar" ? ["en_US"] : ["ar_SA"],
      url: path,
      siteName: site.name[lang],
      title: d.title,
      description: d.description,
      images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: d.title }],
    },
    twitter: { card: "summary_large_image", title: d.title, description: d.description, images: ["/opengraph-image.png"] },
    robots: allowIndexing ? { index: true, follow: true } : { index: false, follow: false, googleBot: { index: false, follow: false } },
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#120c09",
  width: "device-width",
  initialScale: 1,
};

export function jsonLd(lang: Lang) {
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return {
    "@context": "https://schema.org",
    "@type": "CafeOrCoffeeShop",
    name: site.name[lang],
    alternateName: lang === "ar" ? site.name.en : site.name.ar,
    url: site.url + (lang === "ar" ? "/" : "/en"),
    image: site.url + "/opengraph-image",
    logo: site.url + "/images/brand/logo-brown.webp",
    telephone: site.phoneIntl,
    servesCuisine: ["Coffee", "Desserts"],
    priceRange: "SAR 16–69",
    currenciesAccepted: "SAR",
    hasMenu: site.url + (lang === "ar" ? "/#menu" : "/en#menu"),
    acceptsReservations: "True",
    address: {
      "@type": "PostalAddress",
      streetAddress: site.address[lang],
      addressLocality: "Riyadh",
      addressCountry: "SA",
    },
    geo: { "@type": "GeoCoordinates", latitude: site.geo.lat, longitude: site.geo.lng },
    sameAs: [site.instagram, site.googleMaps],
    openingHoursSpecification: site.hours.map((h) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: h.days.map((i) => days[i]),
      opens: h.open,
      closes: h.close,
    })),
  };
}
