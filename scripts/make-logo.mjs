// Builds transparent brand logos (brown + cream) from the full oddmenu logo image.
import { chromium } from "playwright";
import fs from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const run = promisify(execFile);
const src = process.argv[2] || "public/images/menu/988df937-a5db-44f2-a363-33cf133be1c7.webp";
const b64 = (await fs.readFile(src)).toString("base64");
const browser = await chromium.launch();
const page = await browser.newPage();
const out = await page.evaluate(async (data) => {
  const img = new Image(); img.src = data; await img.decode();
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
  const g = c.getContext("2d"); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height); const px = d.data;
  const bg = [px[0], px[1], px[2]];
  let minX = 1e9, minY = 1e9, maxX = 0, maxY = 0;
  const make = (rgb) => {
    const o = new ImageData(c.width, c.height);
    for (let i = 0; i < px.length; i += 4) {
      const lum = (px[i] + px[i + 1] + px[i + 2]) / 3, bgl = (bg[0] + bg[1] + bg[2]) / 3;
      const a = Math.max(0, Math.min(255, ((bgl - lum) / (bgl - 95)) * 255));
      o.data[i] = rgb[0]; o.data[i + 1] = rgb[1]; o.data[i + 2] = rgb[2]; o.data[i + 3] = a;
      if (a > 40) { const p = i / 4, x = p % c.width, y = (p / c.width) | 0; minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    }
    return o;
  };
  const res = {};
  for (const [name, rgb] of [["brown", [111, 63, 29]], ["cream", [246, 236, 222]]]) {
    const o = make(rgb);
    const pad = 8, w = maxX - minX + pad * 2, h = maxY - minY + pad * 2;
    const c2 = document.createElement("canvas"); c2.width = w; c2.height = h;
    c2.getContext("2d").putImageData(o, -minX + pad, -minY + pad);
    res[name] = c2.toDataURL("image/png");
  }
  // sample the real brown from the darkest pixels
  let r = 0, gg = 0, bb = 0, n = 0;
  for (let i = 0; i < px.length; i += 4) { if ((px[i] + px[i + 1] + px[i + 2]) / 3 < 110) { r += px[i]; gg += px[i + 1]; bb += px[i + 2]; n++; } }
  res.brown = res.brown; res.sample = [r / n, gg / n, bb / n].map(Math.round); res.bg = bg;
  return res;
}, `data:image/webp;base64,${b64}`);
await browser.close();
for (const k of ["brown", "cream"]) {
  const png = `public/images/brand/logo-${k}.png`;
  await fs.writeFile(png, Buffer.from(out[k].split(",")[1], "base64"));
  await run("cwebp", ["-quiet", "-q", "90", "-alpha_q", "100", png, "-o", png.replace(".png", ".webp")]);
}
console.log("logo brown sample", out.sample, "bg", out.bg);
