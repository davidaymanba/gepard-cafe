// Crops the cheetah "G" mark from the logo for the chat avatar and favicons.
import { chromium } from "playwright";
import fs from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const run = promisify(execFile);
const b64 = (await fs.readFile("public/images/brand/logo-brown.png")).toString("base64");
const browser = await chromium.launch();
const page = await browser.newPage();
const out = await page.evaluate(async (data) => {
  const img = new Image(); img.src = data; await img.decode();
  // find the right edge of the "G": first mostly-empty column after x=250
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
  const g = c.getContext("2d"); g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, c.width, c.height).data;
  const filled = (x, y) => px[(y * c.width + x) * 4 + 3] > 60;
  // top of the small caps "EPARD": first filled row in the far-right columns (only letters there)
  let lettersTop = c.height;
  for (let y = 0; y < c.height && lettersTop === c.height; y++) for (let x = c.width - 200; x < c.width; x++) if (filled(x, y)) { lettersTop = y; break; }
  // end of the big "G": first column (after 200) with nothing below lettersTop
  let gEnd = 330;
  for (let x = 200; x < c.width; x++) { let any = false; for (let y = lettersTop; y < c.height; y++) if (filled(x, y)) { any = true; break; } if (!any) { gEnd = x; break; } }
  // head right edge: last filled column above lettersTop
  let headEnd = gEnd;
  for (let x = c.width - 1; x > gEnd; x--) { let any = false; for (let y = 0; y < lettersTop - 6; y++) if (filled(x, y)) { any = true; break; } if (any) { headEnd = x + 2; break; } }
  // compose: G + spots fully, head only above the letters
  const m = document.createElement("canvas"); m.width = headEnd; m.height = c.height;
  const mg = m.getContext("2d");
  mg.drawImage(c, 0, 0, gEnd, c.height, 0, 0, gEnd, c.height);
  mg.drawImage(c, gEnd, 0, headEnd - gEnd, lettersTop - 6, gEnd, 0, headEnd - gEnd, lettersTop - 6);
  const W2 = headEnd, H2 = c.height;
  const side = Math.max(W2, H2);
  const res = {};
  for (const [name, size, bg, pad] of [["mark", 256, null, 0.04], ["icon", 512, "#f7f1ec", 0.14], ["apple", 180, "#f7f1ec", 0.14]]) {
    const o = document.createElement("canvas"); o.width = o.height = size;
    const og = o.getContext("2d");
    if (bg) { og.fillStyle = bg; og.fillRect(0, 0, size, size); }
    const inner = size * (1 - pad * 2);
    const scale = inner / side;
    og.drawImage(m, 0, 0, W2, H2, size * pad + (inner - W2 * scale) / 2, size * pad + (inner - H2 * scale) / 2, W2 * scale, H2 * scale);
    res[name] = o.toDataURL("image/png");
  }
  return res;
}, `data:image/png;base64,${b64}`);
await browser.close();
const w = (p, d) => fs.writeFile(p, Buffer.from(d.split(",")[1], "base64"));
await w("public/images/brand/mark-brown.png", out.mark);
await run("cwebp", ["-quiet", "-q", "90", "-alpha_q", "100", "public/images/brand/mark-brown.png", "-o", "public/images/brand/mark-brown.webp"]);
await fs.unlink("public/images/brand/mark-brown.png");
await w("app/icon.png", out.icon);
await w("app/apple-icon.png", out.apple);
console.log("icons written");
