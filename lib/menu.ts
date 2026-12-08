import raw from "@/data/menu.json";
import type { Lang } from "./site";
import { norm } from "./norm";
export { norm };

export type L10n = { ar: string; en: string };
export type MenuItem = {
  id: string;
  categoryId: string;
  name: L10n;
  description: L10n;
  price: number | null;
  oldPrice: number | null;
  currency: string;
  available: boolean;
  image: string | null;
  placeholder?: boolean;
};
export type Category = {
  id: string;
  group: { id?: string; ar?: string; en?: string };
  name: L10n;
  description: L10n;
  image: string | null;
};

type MenuFile = {
  place: { tagline: L10n; logo: string | null; cover: string | null; instagram: string | null };
  categories: Category[];
  items: MenuItem[];
  missing: string[];
};

const data = raw as unknown as MenuFile;

/** The oddmenu English data mixes ALL CAPS and lower case; present it consistently. */
export function tidyEn(s: string): string {
  if (!s) return s;
  const keepUpper = new Set(["V60"]);
  return s
    .split(/(\s+|-)/)
    .map((w) => {
      if (keepUpper.has(w.toUpperCase())) return w.toUpperCase();
      if (/^[A-Za-z][A-Za-z']*$/.test(w)) return w[0].toUpperCase() + w.slice(1).toLowerCase();
      return w;
    })
    .join("")
    .replace(/Coffe\b/, "Coffee")
    .replace(/Flatwhite/i, "Flat White");
}

export const categories: Category[] = data.categories.map((c) => ({
  ...c,
  name: { ar: c.name.ar, en: tidyEn(c.name.en) },
}));
export const items: MenuItem[] = data.items.map((i) => ({
  ...i,
  name: { ar: i.name.ar, en: tidyEn(i.name.en) },
}));
export const menuMissing = data.missing;
export const tagline = data.place.tagline;

export const BOX_CATEGORY_ID = categories.find((c) => /BOX/i.test(c.name.en))?.id ?? "";
export const boxes = items.filter((i) => i.categoryId === BOX_CATEGORY_ID);

export const t = (l: L10n, lang: Lang) => (lang === "ar" ? l.ar : l.en || l.ar);

export function findItem(q: string): MenuItem | undefined {
  const n = norm(q);
  const exact = items.find((i) => norm(i.name.ar) === n || norm(i.name.en) === n);
  if (exact || n.length < 3) return exact;
  // Prefer the longest item name mentioned in the query ("سبانيش لاتيه" over "لاتيه").
  const mentioned = items
    .map((i) => ({ i, len: Math.max(n.includes(norm(i.name.ar)) ? norm(i.name.ar).length : 0, n.includes(norm(i.name.en)) ? norm(i.name.en).length : 0) }))
    .filter((x) => x.len > 2)
    .sort((a, b) => b.len - a.len);
  if (mentioned.length) return mentioned[0].i;
  // Otherwise the shortest name that contains the query.
  return items.filter((i) => norm(i.name.ar).includes(n) || norm(i.name.en).includes(n)).sort((a, b) => a.name.en.length - b.name.en.length)[0];
}

/** Compact plain-text menu for the AI system prompt. */
export function menuForPrompt(): string {
  return categories
    .map((c) => {
      const rows = items
        .filter((i) => i.categoryId === c.id)
        .map((i) => `- ${i.name.ar} / ${i.name.en}: ${i.price ?? "?"} SAR. ${i.description.en || i.description.ar}`)
        .join("\n");
      return `## ${c.name.ar} / ${c.name.en}\n${rows}`;
    })
    .join("\n\n");
}
