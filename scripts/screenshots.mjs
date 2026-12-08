// Usage: node scripts/screenshots.mjs <baseUrl> <outDir> [only=section]
import { chromium } from "playwright";
const [base = "http://localhost:3000", out = "screenshots", only] = process.argv.slice(2);
const sections = ["top", "experience", "menu", "boxes", "reserve", "visit", "footer"];
const browser = await chromium.launch();
for (const lang of ["ar", "en"]) {
  for (const width of [390, 1440]) {
    const ctx = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, deviceScaleFactor: width < 500 ? 2 : 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto(`${base}${lang === "ar" ? "/" : "/en"}`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    // trigger every scroll reveal once, then return to top
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo({ top: y, behavior: "instant" }); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo({ top: 0, behavior: "instant" }); });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/${lang}-${width}-viewport.png` });
    // hide fixed UI so it doesn't get stitched into tall element captures
    await page.addStyleTag({ content: "header.fixed, body > a.fixed, body > button.fixed { visibility: hidden !important; }" });
    for (const s of sections) {
      if (only && s !== only) continue;
      const loc = s === "footer" ? page.locator("footer") : page.locator(`#${s}`);
      await loc.scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
      await loc.screenshot({ path: `${out}/${lang}-${width}-${s}.png` });
    }
    if (errors.length) console.log(lang, width, "ERRORS:", errors.slice(0, 5));
    await ctx.close();
  }
}
await browser.close();
console.log("done");
