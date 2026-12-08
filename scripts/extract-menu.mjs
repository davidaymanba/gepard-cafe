#!/usr/bin/env node
/**
 * Gepard menu extractor.
 *
 * oddmenu.com is client-side rendered, so we open the real page in headless
 * Chromium (Playwright), click through the menus, and capture the JSON the page
 * itself loads (api.oddmenu.com/place/{AR|EN}/gepard). We then merge AR + EN,
 * download every image, convert it to WebP and write data/menu.json.
 *
 * Usage:  npm run extract-menu
 * Needs:  `npx playwright install chromium` and `cwebp` (brew install webp).
 *         If cwebp is missing the original JPEGs are kept instead.
 */
import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const IMG_DIR = path.join(ROOT, "public", "images", "menu");
const OUT = path.join(ROOT, "data", "menu.json");
const SLUG = "gepard";
const CDN = "https://dyj6gt4964deb.cloudfront.net/images/";

async function capture(browser, lang) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  let data = null;
  page.on("response", async (r) => {
    if (r.url().includes(`api.oddmenu.com/place/${lang.toUpperCase()}/${SLUG}`)) {
      try { data = await r.json(); } catch { /* ignore */ }
    }
  });
  await page.goto(`https://oddmenu.com/${lang}/p/${SLUG}`, { waitUntil: "networkidle", timeout: 60000 });
  // Click every top-level menu tab and scroll so lazy content would load too.
  for (const label of ["Desserts", "Drinks"]) {
    try {
      await page.getByText(label, { exact: true }).first().click({ timeout: 4000 });
      await page.waitForTimeout(1200);
      for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 1500); await page.waitForTimeout(250); }
    } catch { /* tab may not exist in this language */ }
  }
  // Brand colors as rendered on the page.
  const css = await page.evaluate(() => {
    const pick = (el) => el && getComputedStyle(el);
    const body = pick(document.body);
    const btn = [...document.querySelectorAll("button, a")].map(pick).find((s) => s && s.backgroundColor !== "rgba(0, 0, 0, 0)");
    return { bodyBg: body?.backgroundColor, bodyColor: body?.color, accentBg: btn?.backgroundColor };
  });
  await page.close();
  if (!data) throw new Error(`No API payload captured for ${lang}`);
  return { data, css };
}

async function logoColors(browser, url) {
  // Sample the logo pixels in a canvas to get its dominant dark + light tones.
  const page = await browser.newPage();
  await page.goto("about:blank");
  const res = await page.evaluate(async (src) => {
    const img = new Image(); img.src = src;
    await img.decode();
    const c = document.createElement("canvas"); c.width = 120; c.height = 120;
    const g = c.getContext("2d"); g.drawImage(img, 0, 0, 120, 120);
    const d = g.getImageData(0, 0, 120, 120).data;
    const buckets = new Map();
    for (let i = 0; i < d.length; i += 4) {
      const k = [d[i], d[i + 1], d[i + 2]].map((v) => Math.round(v / 16) * 16).join(",");
      buckets.set(k, (buckets.get(k) || 0) + 1);
    }
    return [...buckets.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, url).catch((e) => ({ error: String(e) }));
  await page.close();
  return res;
}

const hex = (rgb) => "#" + rgb.split(",").map((v) => Math.min(255, +v).toString(16).padStart(2, "0")).join("");

async function download(file) {
  const base = file.replace(/\.(jpe?g|png)$/i, "");
  const webp = path.join(IMG_DIR, `${base}.webp`);
  try { await fs.access(webp); return `/images/menu/${base}.webp`; } catch { /* not cached */ }
  const r = await fetch(CDN + file);
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${file}`);
  const tmp = path.join(IMG_DIR, file);
  await fs.writeFile(tmp, Buffer.from(await r.arrayBuffer()));
  try {
    await run("cwebp", ["-quiet", "-q", "80", "-resize", "1000", "0", tmp, "-o", webp]);
    await fs.unlink(tmp);
    return `/images/menu/${base}.webp`;
  } catch {
    return `/images/menu/${file}`; // cwebp unavailable: keep the original
  }
}

const main = async () => {
  await fs.mkdir(IMG_DIR, { recursive: true });
  await fs.mkdir(path.dirname(OUT), { recursive: true });
  const browser = await chromium.launch();
  const ar = await capture(browser, "ar");
  const en = await capture(browser, "en");
  const place = ar.data.place;
  let logoPath = null, coverPath = null, logo = null;
  const missingEarly = [];
  try {
    logoPath = await download(place.croppedLogo || place.logo);
    const buf = await fs.readFile(path.join(ROOT, "public", logoPath));
    const mime = logoPath.endsWith(".webp") ? "image/webp" : "image/jpeg";
    logo = await logoColors(browser, `data:${mime};base64,${buf.toString("base64")}`);
  } catch (e) { missingEarly.push(`logo (${e.message})`); }
  await browser.close();

  const enById = (arr) => new Map(arr.map((x) => [x.id, x]));
  const enMenus = enById(en.data.menus), enCats = enById(en.data.menuCategories), enItems = enById(en.data.menuItems);
  const missing = [...missingEarly];

  const menus = ar.data.menus.filter((m) => m.isVisible).sort((a, b) => a.position - b.position);
  const categories = [];
  for (const c of ar.data.menuCategories.filter((c) => c.isVisible).sort((a, b) => a.position - b.position)) {
    const menu = menus.find((m) => m.id === c.menuId);
    let image = null;
    try { if (c.croppedImage || c.image) image = await download(c.croppedImage || c.image); } catch (e) { missing.push(`category image: ${c.info.name} (${e.message})`); }
    categories.push({
      id: c.id,
      group: { id: menu?.id, ar: menu?.info.name === "Desserts" ? "الحلويات" : menu?.info.name === "Drinks" ? "المشروبات" : menu?.info.name, en: enMenus.get(menu?.id)?.info.name ?? menu?.info.name },
      name: { ar: c.info.name.trim(), en: enCats.get(c.id)?.info.name?.trim() ?? c.info.name.trim() },
      description: { ar: c.info.description?.trim() || "", en: enCats.get(c.id)?.info.description?.trim() || "" },
      image,
    });
  }

  const items = [];
  for (const it of ar.data.menuItems.filter((i) => i.isVisible).sort((a, b) => a.position - b.position)) {
    const e = enItems.get(it.id);
    const entry = {
      id: it.id,
      categoryId: it.menuCategoryId,
      name: { ar: it.info.name?.trim() ?? "", en: e?.info.name?.trim() ?? "" },
      description: { ar: it.info.description?.trim() ?? "", en: e?.info.description?.trim() ?? "" },
      price: Number(it.price) || null,
      oldPrice: Number(it.oldPrice) || null,
      currency: "SAR",
      available: it.isAvailable,
      image: null,
    };
    const problems = [];
    if (!entry.price) problems.push("price");
    if (!entry.name.en) problems.push("English name");
    try { entry.image = await download(it.croppedImage || it.image); } catch (err) { problems.push(`image (${err.message})`); }
    if (problems.length) { entry.placeholder = true; missing.push(`${entry.name.ar}: missing ${problems.join(", ")}`); }
    items.push(entry);
  }

  try { if (place.bgImage) coverPath = await download(place.bgImage); } catch (e) { missing.push(`cover (${e.message})`); }

  const brand = {
    themeColor: place.themeColor,
    pageBackground: ar.css.bodyBg,
    pageText: ar.css.bodyColor,
    accentButton: ar.css.accentBg,
    logoDominant: Array.isArray(logo) ? logo.map(([k, n]) => ({ hex: hex(k), share: n })) : logo,
  };

  const out = {
    source: `https://oddmenu.com/ar/p/${SLUG}`,
    extractedAt: new Date().toISOString(),
    place: {
      name: { ar: "جيبارد كوفي", en: "Gepard Coffee" },
      phone: place.phone,
      city: { ar: place.info.city, en: en.data.place.info.city },
      tagline: { ar: place.info.description.trim(), en: en.data.place.info.description?.trim() || "" },
      instagram: place.socialMedia?.instagram?.split("?")[0] ?? null,
      googleMaps: place.googleMapsLink,
      googleReviews: place.googleReviewsLink,
      logo: logoPath,
      cover: coverPath,
    },
    brand,
    menus: menus.map((m) => ({ id: m.id, name: { ar: m.info.name, en: enMenus.get(m.id)?.info.name ?? m.info.name } })),
    categories,
    items,
    missing,
  };
  await fs.writeFile(OUT, JSON.stringify(out, null, 2) + "\n");

  console.log("\nGepard menu extracted ->", path.relative(ROOT, OUT));
  for (const c of categories) console.log(`  ${c.name.ar} / ${c.name.en}: ${items.filter((i) => i.categoryId === c.id).length} items`);
  console.log(`  total: ${items.length} items`);
  console.log("  brand:", JSON.stringify(brand));
  console.log(missing.length ? `  MISSING (${missing.length}):\n   - ${missing.join("\n   - ")}` : "  nothing missing");
};

main().catch((e) => { console.error(e); process.exit(1); });
