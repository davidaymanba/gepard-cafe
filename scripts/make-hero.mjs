// Renders a placeholder night-skyline hero (replace public/images/hero/skyline.webp with a real photo).
import { chromium } from "playwright";
import fs from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const run = promisify(execFile);
const W = 2400, H = 1600;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
const data = await page.evaluate(({ W, H }) => {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  // sky
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#07060c"); sky.addColorStop(0.45, "#1b1222"); sky.addColorStop(0.68, "#4a2a2a"); sky.addColorStop(0.8, "#a8603a"); sky.addColorStop(1, "#2a1810");
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  // stars
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,240,220,${rnd() * 0.6})`; g.beginPath(); g.arc(rnd() * W, rnd() * H * 0.5, rnd() * 1.4, 0, 7); g.fill(); }
  // moon glow
  const mg = g.createRadialGradient(W * 0.78, H * 0.2, 0, W * 0.78, H * 0.2, 260); mg.addColorStop(0, "rgba(255,230,200,.16)"); mg.addColorStop(1, "rgba(255,230,200,0)");
  g.fillStyle = mg; g.fillRect(0, 0, W, H); g.fillStyle = "#f3e3cc"; g.beginPath(); g.arc(W * 0.78, H * 0.2, 22, 0, 7); g.fill();
  const horizon = H * 0.74;
  const layer = (count, minH, maxH, col, winAlpha, wmin, wmax) => {
    let x = -50;
    while (x < W + 50) {
      const w = wmin + rnd() * (wmax - wmin), h = minH + rnd() * (maxH - minH);
      g.fillStyle = col; g.fillRect(x, horizon - h, w, h + 400);
      for (let wy = horizon - h + 10; wy < horizon + 300; wy += 14) for (let wx = x + 6; wx < x + w - 6; wx += 11)
        if (rnd() < winAlpha) { g.fillStyle = `rgba(255,${180 + rnd() * 60 | 0},${110 + rnd() * 60 | 0},${0.35 + rnd() * 0.5})`; g.fillRect(wx, wy, 4, 6); }
      x += w + rnd() * 18;
    }
  };
  layer(0, 60, 220, "#1c1420", 0.05, 60, 140);
  // landmark: Kingdom-Centre-like tower with arch opening
  const kx = W * 0.36, kw = 150, kh = 760;
  g.fillStyle = "#120d14"; g.beginPath(); g.moveTo(kx - kw / 2, horizon); g.lineTo(kx - kw / 2 + 22, horizon - kh); g.lineTo(kx + kw / 2 - 22, horizon - kh); g.lineTo(kx + kw / 2, horizon); g.closePath();
  g.moveTo(kx - 44, horizon - kh); g.lineTo(kx + 44, horizon - kh); g.lineTo(kx + 44, horizon - kh + 70); g.ellipse(kx, horizon - kh + 70, 44, 150, 0, 0, Math.PI, false); g.closePath();
  g.fill("evenodd");
  g.fillStyle = "rgba(160,190,255,.55)"; g.fillRect(kx - 46, horizon - kh + 220, 92, 3);
  // Faisaliah-like pyramid with globe
  const fx = W * 0.62; g.fillStyle = "#140e15"; g.beginPath(); g.moveTo(fx - 90, horizon); g.lineTo(fx, horizon - 560); g.lineTo(fx + 90, horizon); g.fill();
  const gg = g.createRadialGradient(fx, horizon - 430, 0, fx, horizon - 430, 40); gg.addColorStop(0, "#ffd9a0"); gg.addColorStop(1, "#b5793e"); g.fillStyle = gg; g.beginPath(); g.arc(fx, horizon - 430, 26, 0, 7); g.fill();
  layer(0, 40, 160, "#0f0b10", 0.12, 50, 120);
  // city glow + street grid lights below horizon
  const glow = g.createLinearGradient(0, horizon - 120, 0, H); glow.addColorStop(0, "rgba(247,144,108,0)"); glow.addColorStop(0.3, "rgba(247,144,108,.18)"); glow.addColorStop(1, "rgba(10,6,8,.95)");
  g.fillStyle = glow; g.fillRect(0, horizon - 120, W, H);
  for (let i = 0; i < 1600; i++) { const y = horizon + 20 + Math.pow(rnd(), 1.6) * (H - horizon); g.fillStyle = `rgba(255,${190 + rnd() * 50 | 0},120,${0.25 + rnd() * 0.6})`; g.fillRect(rnd() * W, y, 2 + rnd() * 3, 2); }
  // window frame reflection hint (floor-to-ceiling glass)
  
  return c.toDataURL("image/png");
}, { W, H });
await browser.close();
await fs.writeFile("public/images/hero/skyline.png", Buffer.from(data.split(",")[1], "base64"));
await run("cwebp", ["-quiet", "-q", "78", "public/images/hero/skyline.png", "-o", "public/images/hero/skyline.webp"]);
await fs.unlink("public/images/hero/skyline.png");
console.log("hero written");
