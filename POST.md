# X Post — English

---

Smallpdf charges $15/mo to merge your PDFs.

I built a free alternative in [HOURS TO VERIFY] hours. It runs 100% in your browser — your files never leave your device.

Here's PDFLocal:

→ Merge multiple PDFs into one
→ Split & extract pages you need
→ Compress PDFs (lossy JPEG re-render)
→ Rotate & delete pages

No sign-up. No upload. No server.

Your files stay on YOUR machine. Open DevTools → Network tab → see zero outbound requests.

Built with pdf-lib + PDF.js. MIT licensed. Fork it, ship it, do whatever.

[LIVE LINK]
[GITHUB LINK]

---

# X Post — Russian Translation

---

Smallpdf берёт $15/мес за объединение PDF.

Я собрал бесплатную альтернативу за [СКОЛЬКО ЧАСОВ — ПРОВЕРИТЬ] часов. Работает на 100% в браузере — файлы не покидают устройство.

Вот PDFLocal:

→ Объединение нескольких PDF в один
→ Разделение и извлечение нужных страниц
→ Сжатие PDF (lossy пережатие в JPEG)
→ Поворот и удаление страниц

Без регистрации. Без загрузки на сервер. Без бэкенда.

Файлы остаются на ВАШЕМ устройстве. Откройте DevTools → Network → ноль исходящих запросов.

Собрано на pdf-lib + PDF.js. MIT-лицензия. Форкайте, используйте, делайте что хотите.

[ССЫЛКА НА САЙТ]
[ССЫЛКА НА GITHUB]

---

# 15-Second Video Demo Script

| Frame | Seconds | What's on screen | Text overlay |
|-------|---------|------------------|--------------|
| 1 | 0–3 | Smallpdf pricing page showing "$15/mo Pro" | "Smallpdf: $15/mo" |
| 2 | 3–5 | PDFLocal landing page loads, dark theme, hero visible | "PDFLocal: $0. Forever." |
| 3 | 5–7 | Drag 3 PDF files into Merge dropzone, file cards appear | "Merge PDFs" |
| 4 | 7–8 | Click "Merge & Download" → progress bar fills → success message | "Done. Instant." |
| 5 | 8–10 | Switch to Split tab, PDF loads, page thumbnails render, select pages | "Split pages" |
| 6 | 10–12 | Switch to Compress tab, upload big PDF, click Medium → shows "42% smaller" | "Compress" |
| 7 | 12–13 | Open DevTools Network tab — show empty request list (no outbound) | "Zero uploads. Zero tracking." |
| 8 | 13–15 | Back to hero, URL bar visible, GitHub link | "Free. Open source. github.com/..." |

**Recording tip:** use screen recorder at 1080p, speed up drag-drop to keep it snappy. Add subtle zoom on key moments (file size change, Network tab).

---

# Fact-Check List

## Verified (true by design/code)

| # | Claim | Status | Evidence |
|---|-------|--------|----------|
| 1 | "runs 100% in your browser" | TRUE | All processing uses pdf-lib and PDF.js — both are client-side JS libraries. No fetch/XHR calls to any backend. |
| 2 | "files never leave your device" | TRUE | No server endpoint exists. File data stays in browser memory (ArrayBuffer). Can verify via Network tab. |
| 3 | "No sign-up" | TRUE | No auth system, no login form, no cookies for user accounts. |
| 4 | "No upload" | TRUE | File input reads to ArrayBuffer locally. No FormData, no POST requests. |
| 5 | "No server" | TRUE | Static HTML/CSS/JS only. Vercel serves files, no backend functions. |
| 6 | "MIT licensed" | TRUE | LICENSE file included. |
| 7 | "Compress PDFs (lossy JPEG re-render)" | TRUE | Honestly stated as lossy. Pages are rendered to canvas via PDF.js, exported as JPEG, re-embedded in new PDF via pdf-lib. |
| 8 | "Built with pdf-lib + PDF.js" | TRUE | Libraries loaded from CDN in index.html. |
| 9 | "Free" | TRUE | No payment system, no paywall, no limits. |

## Needs User Verification Before Posting

| # | Claim | What to check | How to verify |
|---|-------|---------------|---------------|
| 1 | "[HOURS] hours to build" | Actual time spent | Track your time from start to deploy. Be honest. |
| 2 | "Smallpdf charges $15/mo" | Current Pro monthly price | Go to smallpdf.com/pricing right now. As of Nov 2026, Pro is $15/mo (monthly billing). Note: annual billing may show ~$9/mo — specify "monthly" in post. |
| 3 | Compression actually reduces file size | Depends on input PDF | Test with 3+ real-world PDFs of different types. Scanned docs compress well; already-optimized text PDFs may not shrink much or may grow. |
| 4 | Performance / speed claims | "Instant" in video | Time the actual operations on your hardware. Merge of 3 small PDFs should be <2 sec. Large files (50+ pages) will take longer. |
| 5 | Mobile works | Responsive claims | Actually test on a real phone, not just browser DevTools mobile mode. |
| 6 | Network tab shows zero requests | Privacy claim | Open DevTools Network tab BEFORE loading any PDF. Process a file. Confirm zero outbound requests (CDN loads of pdf-lib/PDF.js at page load don't count — they happen before any file is selected). |

## Important Disclaimers (what NOT to claim)

- Do NOT claim "lossless compression" — compression re-renders pages as JPEG, which is lossy
- Do NOT claim feature parity with Smallpdf — Smallpdf has OCR, e-signatures, PDF-to-Word, etc.
- Do NOT claim "faster than Smallpdf" unless you've benchmarked both
- Do NOT claim Smallpdf sends files to servers maliciously — they process server-side, which is standard; the differentiator is that PDFLocal processes locally by design
- The free tier of Smallpdf allows 2 tasks/day — mention "$15/mo" refers to their Pro plan for unlimited use
