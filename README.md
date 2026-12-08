# جيبارد كوفي · Gepard Coffee: موقع تجريبي

موقع تجريبي لمقهى جيبارد في الرياض (الطابق ٢٦). يتضمن المنيو الحقيقي، وحجز الطاولات، وطلب البوكسات، ومساعدًا ذكيًا اسمه «مساعد جيبارد»، ولوحة إدارة.

> **English version below ↓**

---

## العربية

### التشغيل محليًا

```bash
npm install
cp .env.example .env.local      # عدّل القيم (اختياري)
npm run dev                     # http://localhost:3000  و  /en للإنجليزية
```

النسخة الإنتاجية: `npm run build && npm start`

### متغيرات البيئة

| المتغير | الوصف |
|---|---|
| `ANTHROPIC_API_KEY` | مفتاح Claude. إذا تُرك فارغًا يعمل المساعد في **الوضع التجريبي** بردود مبرمجة، فلا يتعطل العرض أبدًا. |
| `ANTHROPIC_MODEL` | اختياري. الافتراضي `claude-opus-5-5`. |
| `ADMIN_PASSWORD` | كلمة مرور `/admin`. إلزامي على السيرفر؛ محليًا الافتراضي `gepard-demo`. |
| `NEXT_PUBLIC_SITE_URL` | رابط الموقع النهائي، ويُستخدم في الروابط وصورة المشاركة والـ sitemap. |
| `ALLOW_INDEXING` | اتركه `false`: الموقع مخفي عن محركات البحث (`noindex`) حتى الإطلاق. |
| `DATA_DIR` | اختياري. مجلد قاعدة البيانات (JSON). |

### المساعد الذكي

- **مع مفتاح:** يتحدث باللهجة السعودية، أو بالإنجليزية إذا كتب العميل بها. يعرف المنيو كاملًا، ويتحقق من التوفر، وينشئ الحجوزات وطلبات البوكسات فعليًا. الشكاوى تُحوَّل إلى واتساب.
- **بدون مفتاح:** سيناريو مبرمج يغطي الحجز وطلب البوكس وأسئلة المنيو والموقع والأوقات والشكاوى.
- إذا تعطل الاتصال بـ Claude يتحول المساعد تلقائيًا إلى الوضع التجريبي.

### تعديل المحتوى

| ماذا | أين |
|---|---|
| **المنيو** (الأسماء والأسعار والأوصاف) | `data/menu.json`. أو أعد السحب من oddmenu: `npx playwright install chromium && npm run extract-menu` |
| **أوقات العمل** | `lib/site.ts` ← `hours` (ثم غيّر `hoursArePlaceholder` إلى `false` لإخفاء شارة «مؤقتة») |
| **العنوان وموقع الخريطة** | `lib/site.ts` ← `address`, `geo`, `mapEmbedQuery`, `googleMaps`, `googleReviews` |
| **طريقة الوصول** (خطوات الطابق ٢٦) | `lib/i18n.ts` ← `visit.how` |
| **سعة الحجز** (١٠ طاولات، ٤ عند النافذة) | `lib/site.ts` ← `booking` |
| **النصوص** عربي وإنجليزي | `lib/i18n.ts` |
| **صورة الواجهة** | استبدل `public/images/hero/skyline.webp` بصورة حقيقية للإطلالة (بنفس الاسم، ويُفضّل ٢٤٠٠×١٦٠٠) |
| **صور قسم التجربة** | `components/Experience.tsx` |
| **صور المنيو** | `public/images/menu/` (الأسماء مرتبطة بـ `menu.json`) |
| **صورة المشاركة (OG)** | بعد تغيير صورة الواجهة: شغّل الموقع ثم `npm run make-og` |
| **الشعار والأيقونات** | `public/images/brand/`, `app/icon.png`, `app/apple-icon.png` |

### لوحة الإدارة

افتح `/admin` وأدخل `ADMIN_PASSWORD`. تعرض حجوزات اليوم والقادمة وطلبات البوكسات، ويمكنك تغيير الحالة (جديد / مؤكد / ملغي). اللوحة تتحدث تلقائيًا كل ١٥ ثانية.

### البيانات

تُحفظ الحجوزات والطلبات في `.data/db.json`، وتبدأ ببيانات تجريبية. لتصفيرها: `npm run reset-db`.
**على Vercel** تُحفظ في `/tmp` وهي **مؤقتة**: تُمسح عند إعادة تشغيل السيرفر. هذا يكفي للعرض، لكن للتشغيل الفعلي يلزم ربط قاعدة بيانات مستضافة (مثل Postgres أو Turso).

### أوامر مفيدة

| الأمر | الوظيفة |
|---|---|
| `npm run extract-menu` | سحب المنيو والصور من oddmenu |
| `npm run screenshots -- http://localhost:3000 screenshots` | لقطات لكل قسم (٣٩٠ و١٤٤٠، عربي وإنجليزي) |
| `npm run test-chat -- http://localhost:3000` | اختبار محادثات المساعد |
| `npm run make-og -- http://localhost:3000` | توليد صورة المشاركة |
| `npm run reset-db` | تصفير قاعدة البيانات |

---

## English

A demo website for Gepard Coffee, a café on the 26th floor in Riyadh. It is Arabic-first (RTL) with English at `/en`. It includes the real menu (55 items extracted from oddmenu), table reservations, Gepard Box pre-orders, an AI booking assistant, and an admin dashboard.

**Stack:** Next.js 16 (App Router, Turbopack, Cache Components), TypeScript, Tailwind CSS v4, Framer Motion, `@anthropic-ai/sdk`, and a JSON-file store.

### Run locally

```bash
npm install
cp .env.example .env.local     # optional
npm run dev                    # http://localhost:3000 (Arabic) · /en (English)
```

Production build: `npm run build && npm start`

### Environment variables

| Variable | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Claude API key. If it is **empty**, the assistant runs a scripted **demo mode**: same UI, same booking/order flows, no API needed. |
| `ANTHROPIC_MODEL` | Optional. Default `claude-opus-5-5`. |
| `ADMIN_PASSWORD` | Password for `/admin`. Required in production, where login is disabled without it. The dev fallback is `gepard-demo`. |
| `NEXT_PUBLIC_SITE_URL` | Canonical URL, used for OG, sitemap and JSON-LD. |
| `ALLOW_INDEXING` | Keep `false`: robots.txt disallows everything and pages carry `noindex`. Set `true` only at launch. |
| `DATA_DIR` | Optional. Location of the JSON database. |

For local development with a real Claude model, you can use `ant auth login` (browser sign-in, picked up automatically) or set `ANTHROPIC_API_KEY`.

### The AI assistant (`/api/chat`)

- The assistant speaks in Saudi dialect and replies in English to English messages.
- The full menu is in its system prompt. The prompt is cached.
- It has four server-side tools:
  - `check_availability`
  - `create_reservation`
  - `create_box_order`
  - `handoff_to_human` (opens WhatsApp)
- It asks one question at a time and confirms the details before it books.
- Tool inputs are validated with zod, and refusals become a WhatsApp handoff.
- If the API fails before any text has streamed, the request falls back to demo mode.

### Editing content

| What | Where |
|---|---|
| **Menu** (names, prices, descriptions) | `data/menu.json`. To re-scrape: `npx playwright install chromium && npm run extract-menu` |
| **Opening hours** | `lib/site.ts` → `hours`. Set `hoursArePlaceholder: false` to hide the "provisional" badge. |
| **Address and map pin** | `lib/site.ts` → `address`, `geo`, `mapEmbedQuery`, `googleMaps`, `googleReviews` |
| **Directions to floor 26** | `lib/i18n.ts` → `visit.how` |
| **Booking capacity** | `lib/site.ts` → `booking` (10 tables per slot, 4 window, 1 private) |
| **All copy (AR/EN)** | `lib/i18n.ts` |
| **Hero photo** | Replace `public/images/hero/skyline.webp` (same name, about 2400×1600) |
| **Experience photos** | `components/Experience.tsx` |
| **Menu photos** | `public/images/menu/` (filenames referenced from `menu.json`) |
| **OG share image** | After changing the hero, run the site and then `npm run make-og` |
| **Logo and icons** | `public/images/brand/`, `app/icon.png`, `app/apple-icon.png` |

### Admin

Go to `/admin` and enter `ADMIN_PASSWORD`. The dashboard lists today's and upcoming reservations and box orders, and you can set each one's status (new / confirmed / cancelled). It refreshes every 15 seconds.

### Data

Reservations and orders are stored in `.data/db.json`, which is seeded with sample entries. Run `npm run reset-db` to start clean.

**On Vercel** the file lives in `/tmp`, which is **ephemeral and per-instance**. That is fine for a demo; for real use, swap `lib/db.ts` for a hosted database such as Vercel Postgres, Neon or Turso.

### Deploy to Vercel

1. Push the project to a GitHub repo.
2. On vercel.com, go to **Add New → Project**, import the repo, and keep the defaults (framework: Next.js).
3. Add these under **Environment Variables**:
   - `ADMIN_PASSWORD` (required)
   - `NEXT_PUBLIC_SITE_URL` (your Vercel URL)
   - `ALLOW_INDEXING=false`
   - `ANTHROPIC_API_KEY` (optional; without it the assistant runs in demo mode)
4. Click **Deploy**.

Or deploy from the CLI:

```bash
npx vercel                 # link the project (first time)
npx vercel env add ADMIN_PASSWORD production
npx vercel env add NEXT_PUBLIC_SITE_URL production
npx vercel env add ANTHROPIC_API_KEY production   # optional
npx vercel --prod
```

### Scripts

| Command | What it does |
|---|---|
| `npm run extract-menu` | Scrapes the menu and images from oddmenu into `data/menu.json` and `public/images/menu` |
| `npm run screenshots -- <url> <outDir>` | Screenshots every section at 390 and 1440, in AR and EN |
| `npm run test-chat -- <url>` | Scripted chat conversations (booking, box order, menu, complaint) |
| `npm run make-og -- <url>` | Regenerates `app/opengraph-image.png` from the live hero |
| `npm run reset-db` | Deletes the local database (it reseeds on next request) |

### Placeholders to replace before launch

- The hero image and the "view" experience image are a generated skyline. Replace them with real photos.
- Opening hours (`lib/site.ts`)
- Exact address and map coordinates (`lib/site.ts`)
- The "how to reach floor 26" steps (`lib/i18n.ts`)
- The Google Reviews link currently points to the same Maps listing.
- Set `ALLOW_INDEXING=true` only when the café approves going live.
