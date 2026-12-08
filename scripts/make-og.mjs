// Renders app/opengraph-image.png (1200x630) from the live hero. Usage: node scripts/make-og.mjs http://localhost:3000
import { chromium } from "playwright";
const base = process.argv[2] || "http://localhost:3000";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.goto(base + "/", { waitUntil: "networkidle" });
await p.evaluate(() => document.fonts.ready);
await p.addStyleTag({ content: `header nav, header button, header a[hreflang], header .btn, body > a.fixed, body > button.fixed, #top a.btn, #top > a { display: none !important; }
  #top { min-height: 630px !important; } #top .container-x { padding-bottom: 70px !important; }` });
await p.waitForTimeout(1500);
await p.screenshot({ path: "app/opengraph-image.png" });
await b.close();
console.log("og written");
