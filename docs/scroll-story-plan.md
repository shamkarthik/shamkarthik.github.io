# Portfolio Revamp — "The Signal Line"

Branch: `feat/scroll-story` · Started 2026-12-12 · Status: implementing

## Goal

A complete design revamp of shamkarthik.github.io for European recruiters: one continuous
scroll story that explains the work, all existing facts preserved, no heavy animation
library, and a Gemini Live voice assistant behind an explicit click.

## Non-negotiables

- Dark only. No theme toggle, no light palette.
- No wllama, no on-device chat, no shipped WASM. Voice replaces it.
- No Three.js / GSAP / Framer Motion / Lenis. Motion is hand-rolled 2D canvas + CSS.
- Every fact from the old site and `llms.txt` kept: 9 projects, all timeline bullets,
  8 skill groups, certifications, languages, résumé, blog, contributions.
- Native scrolling. No scroll-jacking. Readable with JS disabled.

## Reference technique (potlakai.github.io/nus)

Vanilla JS, per-section scripts, one fixed 2D canvas, plain scroll. Progress is
`clamp((scrollY - from) / (to - from))`, rAF coalesced, style writes cached, canvas gated
by IntersectionObserver, DPR capped at 1.5, blank canvas hidden, reduced-motion static.
That is the whole trick. We copy the technique, not the brand.

## Animation stack decision

| Option | Cost (bundlephobia, 2026-12-12) | Verdict |
|---|---|---|
| 2D canvas + CSS sticky | ~12 KB own code | chosen |
| Three.js | 185 KB gzip | rejected: first-load and mobile GPU |
| OGL | 34 KB gzip | optional single hero flourish only |
| GSAP + ScrollTrigger | 27 KB gzip | rejected |
| Lenis | 6.3 KB gzip | rejected, breaks native feel |

## Story

One copper filament is the developer's signal path; scroll draws it.

| # | Act | Filament becomes | Evidence |
|---|---|---|---|
| 1 | SENSE | camera frame → scanlines | PepIris 95% accuracy, panorama stitching, 20% perf; AIGronomist camera + FFI |
| 2 | THINK | inference graph lighting up | AIGronomist 100% cloud removed, 95%; Mobile R&D ExecuTorch/MLC, 35% throughput, RAG on Turso; TLDR-ON 70% reading time saved |
| 3 | BUILD | phone wireframe drawing itself | Flutter BLoC/FFI, RN TurboModules, App Templates 30%, Incrementality 5+ markets + SSO 15%, PayFinder 1,000+ data points |
| 4 | SHIP | pipeline + infra blocks | RapidX 4 microservices, JWT 40%, CI/CD, JMeter 30%; Automaton 70+ bugs, SSO 15%, RPA 20% |
| 5 | NOW | filament closes into the monogram | Tiger Analytics 2023–, Hexaware 2021–23, certs, languages, contact |

Below the story, plain and scannable for recruiters: hero → story → all work → experience
timeline → skills matrix → credentials → writing → contact.

## EU recruiter structure

- Fold: name, role, location + relocation line, 5+ years, 9 projects, three proof metrics,
  Download CV primary, email + LinkedIn/GitHub secondary.
- Metrics in display type, one claim per line, no adjective padding.
- `/contact` redirects to `/#/` contact section; `/blog` and `/contributions` stay.
- Blog preview on home loads after idle, with a static fallback link.
- Contact uses mailto + copy first; form keeps a consent note.
- Mobile mic never auto-starts; voice is opt-in and muted by default.

## Voice assistant — Gemini Live via Firebase AI Logic

Adapted from `T:\mvp\leetvoice` (read only; env untouched):

- `getAI(app, { backend: new GoogleAIBackend() })`, `getLiveGenerativeModel`, `connect()`.
- `responseModalities: [AUDIO]`, pinned prebuilt voice `Kore`, input + output
  transcriptions for captions, sliding-window compression.
- Hand-rolled audio graph: 16 kHz capture worklet → PCM16 base64 → `sendAudioRealtime`;
  24 kHz playback worklet with ~100 ms prebuffer and interrupt flushing; local RMS
  barge-in.
- Model from env, default `gemini-3.8-live`, one retry on an unavailable model.
- App Check: reCAPTCHA Enterprise site key in production, debug token on localhost.
  Do not enforce App Check on AI Logic itself — the SDK cannot send the header over the
  Live WebSocket handshake (note from leetvoice AGENTS.md).
- New `src/voice/`: `config.ts`, `firebase.ts`, `audio.ts`, `liveVoice.ts`, `profile.ts`,
  `VoiceAssistant.tsx` (lazy).
- Feature flag: entry point hidden when `VITE_FIREBASE_*` is absent. Env file untouched.

Env the user will add later:

```
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_APPCHECK_SITE_KEY=
VITE_GEMINI_LIVE_MODEL=gemini-3.8-live
VITE_GEMINI_VOICE=Kore
```

## Performance plan

Baseline measured: 1.03 MB JS (333 KB gzip), 41 KB CSS, 20 MB wllama WASM in `public/`.

- Remove wllama deps, `ChatPopup`, both WASM files, `wllama.js`, COOP/COEP headers.
- Remove Framer Motion from all components: CSS reveals + one IO hook.
- Lazy routes and lazy voice/Firebase chunk.
- Self-host 3 subset WOFF2 faces, preload display + body.
- Portrait (new 2 MB PNG from `main`) → 480/960 WebP + PNG fallback, explicit dimensions.
- Canvas: DPR ≤ 1.5, gated, paused when hidden, static SVG fallback for reduced motion
  or low-end mobile.

Budget: initial JS ≤ 170 KB gzip, CSS ≤ 12 KB gzip, first load ≤ 1 MB, Lighthouse mobile
≥ 92, LCP ≤ 2.0 s, CLS ≤ 0.02, TBT ≤ 200 ms, no long task > 50 ms on scroll.

## Files

New: `src/story/{thread.ts,useChapterProgress.ts,useReveal.ts}`,
`src/components/story/{ThreadCanvas.tsx,Act.tsx,ActNav.tsx,Hero.tsx}`,
`src/components/home/{Work.tsx,Experience.tsx,Skills.tsx,ContactSection.tsx}`,
`src/data/chapters.ts`, `src/styles/story.css`, `src/voice/*`.

Rewrite: `pages/Home.tsx`, `index.css`, `Navbar.tsx`, `Footer.tsx`, `index.html`,
`public/llms.txt`, `vite.config.ts`, `Blog.tsx`/`Contributions.tsx` token pass.

Delete: `Hero.tsx`, `ServiceCards.tsx`, `Timeline.tsx`, `BarChart.tsx`, `SkillBars.tsx`,
`SkillsSection.tsx`, `AnimatedCounter.tsx`, `ParticleBackground.tsx`, `ThemeToggle.tsx`,
`ThemeContext.tsx`, `ChatPopup.tsx`, `MarkdownMessage.tsx`, `ThemeContext` usage.

Deps: `-framer-motion -@wllama/wllama -@wllama/wllama-compat`, `+firebase` (dynamic import).

## Design system

Ink `#08090C`, surface `#0C0E13`, paper `#EDE7DA`, paper-dim `#A9A49A`, faint `#6E6A62`,
copper `#C87B4A`, live green `#7EE0A8` (voice only), hairline `rgba(237,231,218,.1)`.
Instrument Serif display, Inter body, JetBrains Mono labels. 8 pt spacing, thin rules,
no glows, no gradient text.

## Phases

0. Sync `origin/master` (new photo), baseline, fix mojibake.
1. Tokens, fonts, shell (nav/footer).
2. Story engine: canvas, progress, gate.
3. Five acts, hero, all content sections.
4. Voice module + lazy UI + feature flag.
5. Cleanup, bundle gate, cross-browser QA, deploy.

## Acceptance

- Story reads with JS off; every chapter reachable and all text in the DOM.
- Reduced motion: static layout, no canvas.
- Initial JS ≤ 170 KB gzip; `@wllama` and `firebase` absent from initial chunk.
- 60 fps scroll, one rAF per frame, no long tasks > 50 ms.
- Voice hidden when unconfigured; mic only after a click; tracks released on end.
- Lighthouse mobile ≥ 92 / a11y ≥ 95 / SEO 100; CLS ≤ 0.02.
- No mojibake (`grep "�"` returns nothing).
- `npm run typecheck` and `npm run build` clean.

## Open questions (won't block implementation)

- Exact EU relocation / work-authorisation wording.
- Target role emphasis and countries.
- Voice persona: first or third person.
