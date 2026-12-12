# shamkarthik.github.io

Portfolio of Sham Karthik S — Senior AI/ML Engineer. A dark editorial single page built
around one scroll-driven story: a copper signal line that turns into a camera, an inference
graph, a phone, a deployment pipeline, and finally a monogram.

React 19 · Vite · Tailwind CSS v4 · Canvas 2D · Firebase AI Logic for the opt-in voice
assistant. No animation library.

## Scripts

```bash
npm install
npm run dev        # local dev server
npm run typecheck  # tsc --noEmit
npm run build      # production build into dist/
npm run preview    # preview the build
npm run deploy     # build + gh-pages
```

## Story

Five chapters, each a sticky full-height act:

1. **Sense** — cameras and computer vision (PepIris, AIGronomist)
2. **Think** — on-device inference (ONNX, ExecuTorch, MLC, RAG, TLDR-ON)
3. **Build** — Flutter, React Native, React templates, multi-market dashboards
4. **Ship** — NestJS microservices, CI/CD, SSO, RPA
5. **Now** — Tiger Analytics, Hexaware, open source, contact

The canvas is a hand-written 2D renderer (`src/story/thread.ts`): one fixed canvas, progress
derived from `scrollY` and per-act geometry, a single rAF loop, DPR capped at 1.5, paused
when off-screen or when the tab is hidden, and a static frame under
`prefers-reduced-motion`.

## Voice assistant

`src/voice/` adapts the Gemini Live pipeline from LeetVoice: 16 kHz capture worklet →
PCM16 base64 → Firebase AI Logic `sendAudioRealtime`; 24 kHz playback worklet with a
~100 ms prebuffer and local barge-in. Audio starts only after a click, and the entry point
is hidden entirely when Firebase is not configured.

Add the following to `.env.local` (never commit real values):

```bash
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

For localhost App Check, set `VITE_APPCHECK_DEBUG_TOKEN=true` in development. Do not enforce
App Check on AI Logic itself — the SDK cannot send that header over the Live WebSocket
handshake.

## Structure

```
src/
  components/story/   Hero, Story, Act, ActNav, ThreadCanvas
  components/home/    Work, Experience, Skills, Writing, ContactSection
  components/         Navbar, Footer, ScrollToTop
  data/               chapters, site, experience, projects, skills, features
  pages/              Home, Blog, Contributions
  story/              thread renderer, reveal hook
  voice/              config, firebase, audio, liveVoice, profile, UI
  styles/story.css
```

All content text is in the DOM; the canvas is decorative (`aria-hidden`) and never the only
place a fact appears.
