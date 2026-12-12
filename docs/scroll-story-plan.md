# Scroll Story Redesign — Plan

Branch: `feat/scroll-story`
Date: 2026-12-12
Status: planning (no implementation yet)

---

## 1. What I studied (reference teardown)

Reference: `https://potlakai.github.io/nus/?aid=act-20261005-0f627fb`

**Look and feel**
- Ink-navy background (#060810 → #0a0d1a), one brass accent (#d1a75f), cream text (#f1ecdf).
- Display serif (Instrument Serif) for headlines with italic emphasis, Inter for body, JetBrains Mono for labels/metadata.
- Editorial, poster-like: huge wordmark cropped at the fold, thin hairline rules, small mono captions, lots of empty space.
- A single visual motif (a dot/strand "Knot") persists across the whole page and carries the eye between sections.

**How the scroll animation is actually built** (this is the important part — it is *not* GSAP/Framer/Three.js)
- Vanilla JS, split into ~20 tiny per-section files (1–18 KB each, total ≈ 110 KB uncompressed). No framework, no animation library.
- Navigation is ordinary scrolling. No scroll-jacking, no virtual scroll, no pinned scroll containers.
- Each section owns one small script: measure element positions (`getBoundingClientRect` + `offsetTop`), read `scrollY`, compute a normalized progress `p = clamp((y - from) / (to - from))`, then drive `opacity`/`transform` on a handful of elements.
- One shared full-viewport `<canvas>` layer (custom 2D "pen", `gl2d.js`, 5 KB) draws the strand/orb that travels between sections. The canvas is `position: fixed`, `aria-hidden`, and only painted while its own section is within an `IntersectionObserver` gate (`rootMargin: 160px`).
- rAF coalescing: `scroll` handler only marks work pending; exactly one `requestAnimationFrame(paint)` per frame.
- **Writes only when the value changes** (`put()` caches last value per element/property), so a settled page costs zero style recalculations while scrolling past.
- `devicePixelRatio` capped at **1.5**; canvas buffer resized only on `resize`.
- Blank canvas is `visibility:hidden` and skipped entirely — an idle full-screen layer still costs compositing on 2x screens.
- Heavy DOM is never faded/scaled (the spreadsheet mock would repaint every frame); instead a page-colour "veil" is painted on the canvas and lifted off, so the DOM stays fully drawn and cheap.
- Background loops (orb, knot) are paused via `IntersectionObserver` + `document.hidden` (visibilitychange); layout invalidation is batched in one rAF.
- `prefers-reduced-motion: reduce` → static layout, canvas hidden, animations never started.
- Images below the fold are decoded during `requestIdleCallback`.
- Text always lives in the DOM (SEO/accessibility intact); canvas is decorative only.
- Measured cost: ~20 screens of storytelling for ~110 KB of JS, 2 fonts, 0 image heroes.

**What to steal:** the *technique* (progress math from scroll position, one gated canvas, style-write caching, no library) — not the content or brand.

---

## 2. Where the current portfolio stands

- Stack: React 19 + Vite 8 + Tailwind v4 + Framer Motion, HashRouter, 4 routes.
- Home = Hero → ServiceCards → Timeline → Projects grid → Capabilities grid + charts → Skills. All entrance effects are `whileInView` fades; no narrative, no scroll progression.
- Build today: **1.03 MB JS (333 KB gzip)** in a single chunk, 41 KB CSS, plus 20 MB of wllama WASM served from `/public`.
- `ChatPopup.tsx` (17 KB, imports `@wllama/wllama` statically) is mounted in `App.tsx`, so the LLM runtime is inside the initial bundle graph.
- Framer Motion is imported by all 13 view components.
- Real content bugs found: mojibake in shipped copy (`"�?"`, `"A�"`) in `index.html`, `Hero.tsx`, `data/experience.ts`, `data/skills.ts`, `README.md` — the live site renders `�?` instead of `—`.

Baseline to beat (measured on the current build):

| Metric | Now | Target |
|---|---|---|
| Initial JS (gzip) | 333 KB | ≤ 170 KB |
| CSS (gzip) | 7.7 KB | ≤ 10 KB |
| Fonts | system only | ≤ 90 KB, self-hosted, 3 faces |
| Hero image | 228 KB PNG | ≤ 60 KB AVIF + WebP fallback |
| Lighthouse mobile perf | TBD (phase 0) | ≥ 92 |
| LCP (4G, Moto G) | TBD | ≤ 2.0 s |
| CLS | TBD | ≤ 0.02 |

---

## 3. Concept

**"One thread from silicon to screen."**

A single brass filament is the through-line of the page. It starts as a spark on a chip die in the hero, becomes a sensor stream, then an inference graph, then pixels on a phone screen, then a deployment pipeline, and finally settles into the contact mark. Scroll position drives exactly how much of the thread exists — the story is the thread growing.

Why this fits the profile: the work is genuinely end-to-end (ONNX/ExecuTorch on device → FFI/native modules → Flutter/React Native → NestJS/Azure CI). The thread makes that continuum literal, which no generic "AI engineer" template does.

**Visual direction**
- Ink-navy canvas, brass filament, cream type, hairline rules, mono chapter labels (`01 / SILICON`).
- Instrument Serif for chapter statements (with one italic emphasis word per headline), Inter for body, JetBrains Mono for metrics/labels.
- Editorial grid: left-aligned statements, generous whitespace, numbers as display type (100%, 95%, 35%, 30%).
- Dark-only (see decision D3).

**Chapter map** (content pulled from existing data files, rewritten as short editorial copy)

| # | Label | Story beat | Evidence (from `data/`) |
|---|---|---|---|
| 0 | Hero | Name, role, 5+ years; spark appears | Tiger Analytics, Chennai |
| 1 | SILICON | Models running on the device, not the cloud | AIGronomist: 100% cloud dependency removed, 95% detection, 30% responsiveness |
| 2 | SENSORS | Camera in, pixels out, real time | PepIris: CV + sensor fusion 95%, panorama stitching, 20% perf |
| 3 | MODELS | LLMs on Android, quantized, delegated | Mobile R&D: ExecuTorch/MLC, Gemma/Llama, RAG on Turso, 35% throughput |
| 4 | SYSTEMS | Four microservices, one pipeline | RapidX: NestJS, JWT 40%, CI/CD YAML service, JMeter 30% |
| 5 | SCREENS | The same idea, three platforms | Flutter BLoC/FFI, RN TurboModules, React + TS, 25–30% velocity |
| 6 | NOW | Where it is going | Tiger Analytics timeline, TLDR-ON, PayFinder, certifications |
| 7 | CONTACT | Thread ends in a mark | Email, LinkedIn, GitHub, Medium, résumé PDF |

Every chapter stays a normal `<section>` with real headings and text; the thread is decorative and `aria-hidden`.

---

## 4. Technical design

### 4.1 Motion engine (new, ~8 KB total, no dependencies)

- `src/story/thread.ts` — one fixed canvas, DPR capped at 1.5, draws a cubic-bezier filament between two anchor points with an animated dash offset. ~200 lines, mirrors the reference's `gl2d` pen approach but in TS.
- `src/story/useChapterProgress.ts` — `IntersectionObserver` gate + `scroll`/`resize` handlers that only flag work, one rAF per frame; returns normalized progress `0..1` and an `active` flag.
- `src/story/stage.ts` — tiny helper that caches last-written style values so a settled page writes nothing.
- Chapters are `position: sticky` panels inside tall scroll tracks (CSS only; no scroll-jacking). Progress is computed from track geometry.
- Canvas paints only while at least one story section is in the viewport (`rootMargin: 200px`), pauses on `visibilitychange`, and clears + hides when blank.
- `prefers-reduced-motion: reduce` → chapters render as a static stack, canvas never initialises.

### 4.2 Replace Framer Motion on the home story

- Delete `whileInView` usage from story components; use CSS `@keyframes` reveals driven by a `.is-in` class toggled by the same observer. Removes the library from the critical path.
- Remaining pages (Blog, Contact, Contributions) keep plain CSS transitions; then uninstall `framer-motion` (decision D2) — verify no import remains.

### 4.3 Loading performance

1. `React.lazy` all non-home routes (`Blog`, `Contact`, `Contributions`) + `<Suspense>` fallback.
2. `React.lazy` `ChatPopup`; move `@wllama/wllama` imports into `ChatPopup`'s dynamic chunk (already separate module) so initial JS never contains the runtime. Keep it mounted only after first interaction or `requestIdleCallback`.
3. Self-host subset WOFF2 fonts (Instrument Serif 400, Inter 400 + 600, JetBrains Mono 400); `<link rel="preload">` only the two used above the fold; `font-display: swap`.
4. Hero portrait: `<picture>` AVIF/WebP at 2 sizes, explicit width/height, `fetchpriority="high"`; everything else `loading="lazy"`.
5. Preload nothing else; remove `ParticleBackground` and the neon glow gradients (they cost compositing every frame).
6. Inline critical CSS for the hero (Vite handles CSS splitting; verify no render-blocking beyond one stylesheet).
7. Fix SEO/meta encoding, keep JSON-LD, add per-chapter headings for crawlers.

### 4.4 File plan

New:
```
src/story/thread.ts
src/story/stage.ts
src/story/useChapterProgress.ts
src/story/useReveal.ts
src/components/story/StoryHero.tsx
src/components/story/Chapter.tsx
src/components/story/ThreadCanvas.tsx
src/components/story/ChapterNav.tsx      // side dots + progress, anchor links
src/components/story/ContactMark.tsx
src/data/chapters.ts                     // copy + metrics, data-driven
src/styles/story.css                     // chapter/track/thread tokens
```
Rewrite: `src/pages/Home.tsx`, `src/index.css` (tokens/serif type scale), `src/components/Navbar.tsx` (thin, mono labels), `src/components/Footer.tsx`.

Retire after content migration: `Hero.tsx`, `ServiceCards.tsx`, `Timeline.tsx`, `BarChart.tsx`, `SkillBars.tsx`, `SkillsSection.tsx`, `AnimatedCounter.tsx`, `ParticleBackground.tsx`, `ThemeToggle.tsx`, `ThemeContext.tsx` (decision D3).

Keep: `Navbar`, `ScrollToTop`, `ChatPopup` (lazy), `MarkdownMessage`, all `pages/*`, `data/experience.ts`, `data/projects.ts`, `data/skills.ts` (as chapter source data).

---

## 5. Decisions to confirm

- **D1 — Narrative depth.** 7 chapters ≈ 10–12 screens vs. a shorter 5-chapter version (≈ 7 screens). Recommendation: 7, but chapters 4 and 5 can merge if it feels long.
- **D2 — Framer Motion.** Remove the dependency entirely (CSS reveals + two small hooks). Recommendation: yes; it is the single biggest JS win after wllama.
- **D3 — Theme.** Story works best in one palette (ink + brass). Recommendation: dark-only, delete the toggle. Alternative: keep light mode with a swapped palette, at the cost of a second token set and QA.
- **D4 — AI chat popup.** Keep the wllama demo but behind a deliberate click ("Ask my on-device clone"), never auto-loaded. Recommendation: yes — it is a genuine differentiator, just too heavy for the critical path.
- **D5 — Accent.** Brass/gold + cream replaces neon cyan/purple. Recommendation: yes, it reads senior/editorial rather than template.

---

## 6. Execution phases

**Phase 0 — Baseline (0.5 day)**
Build, capture Lighthouse mobile/desktop, bundle sizes, screenshots at 390/768/1440, performance trace of current scroll. Store under `docs/baseline/`. Fix mojibake in copy first (separate commit, applies to both designs).

**Phase 1 — Tokens + shell (0.5 day)**
Design tokens (colour, type scale, spacing, rules), self-hosted fonts, new Navbar/Footer, no content yet. Verify CLS = 0 and font swap behaviour.

**Phase 2 — Thread engine (1 day)**
Canvas filament + progress hook + stage cache. Isolated demo route (`/story-lab`, not linked) with three dummy chapters to tune easing, DPR and gating. Verify 60 fps and zero style writes when idle.

**Phase 3 — Chapters (1.5 days)**
Hero + chapters 1–6 + contact mark, copy written from existing data, metrics as display type. Reveal-on-enter via CSS. Static reduced-motion fallback.

**Phase 4 — Performance (1 day)**
Route splitting, lazy `ChatPopup`, image conversion, Framer Motion removal, dead component deletion, `npm uninstall framer-motion`. Re-measure against Phase 0.

**Phase 5 — QA and ship (0.5 day)**
Cross-browser (Chromium, Firefox, WebKit via Playwright), 320 px → 4K, keyboard + screen reader pass, reduced-motion pass, Lighthouse gate, deploy via existing GitHub Actions workflow on `gh-pages` branch.

Total: ~5 working days.

---

## 7. Acceptance criteria

Functional
- Story reads top-to-bottom with JS disabled (static stacked chapters, all text visible).
- Every chapter reachable by anchor link; browser back/forward and `#hash` routing unaffected.
- No scroll-jacking: native scrollbar thickness and wheel/touch behaviour unchanged.
- `prefers-reduced-motion: reduce`: no canvas, no transforms, all content visible.

Performance (mobile, throttled 4G / 4× CPU)
- Lighthouse: Perf ≥ 92, A11y ≥ 95, Best-practices ≥ 95, SEO 100.
- Initial JS ≤ 170 KB gzip; `@wllama/wllama` absent from the initial chunk (assert on build output).
- LCP ≤ 2.0 s, CLS ≤ 0.02, TBT ≤ 200 ms.
- Scroll: no long task > 50 ms; rAF count ≤ 1 per frame in a DevTools performance trace; canvas hidden when outside story sections.
- Total first-load transfer ≤ 1 MB excluding the optional model.

Quality
- Type at 16 px minimum body, 44 px touch targets, visible focus rings.
- No mojibake anywhere (`grep` for `�` returns nothing).
- `npm run typecheck` clean, `npm run build` clean, existing e2e suite green (update selectors that referenced removed sections).

---

## 8. Risks

- **Canvas cost on low-end Android** — mitigated by DPR 1.5, gating, and a hard fallback: if `innerWidth < 480 && hardwareConcurrency <= 4`, render the static thread SVG instead.
- **Serif display fonts** hurting legibility on Windows ClearType — test at 200% zoom; keep body in Inter.
- **Content rewrite churn** — copy lives in one `chapters.ts` so wording changes never touch layout.
- **HashRouter + sticky sections** — hash links must not fight ScrollToTop; add `scroll-margin-top` and test deep links.
