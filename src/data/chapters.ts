export interface Stat {
  value: string
  label: string
}

export interface ChapterProject {
  name: string
  summary: string
  tags: string[]
}

export interface Chapter {
  id: string
  number: string
  label: string
  headline: { pre: string; em: string; post: string }
  body: string
  stats: Stat[]
  projects: ChapterProject[]
  note: string
}

export const chapters: Chapter[] = [
  {
    id: "sense",
    number: "01",
    label: "Sense",
    headline: { pre: "Cameras in, ", em: "decisions", post: " out." },
    body:
      "Two production computer-vision systems, both running on the phone. PepIris reads document photos to catch fraud inside the transaction flow. AIGronomist reads a potato leaf and names the disease before the photo ever leaves the device.",
    stats: [
      { value: "95%", label: "detection accuracy" },
      { value: "20%", label: "faster app" },
      { value: "2", label: "CV systems shipped" },
    ],
    projects: [
      {
        name: "PepIris",
        summary:
          "Fraud photo detection using computer vision and sensor fusion, plus panorama stitching from live video.",
        tags: ["React Native", "C++ TurboModules", "ONNX", "OpenCV", "VisionCamera"],
      },
      {
        name: "AIGronomist",
        summary:
          "Patched camera internals and a custom FFI bridge for low-latency native frames — a diseased leaf diagnosed on-device.",
        tags: ["Flutter", "C++ FFI", "ONNX", "Edge inference"],
      },
    ],
    note: "camera frame → tensor",
  },
  {
    id: "think",
    number: "02",
    label: "Think",
    headline: { pre: "The model runs ", em: "on the phone", post: "." },
    body:
      "No round trip to a server. Vision models go through ONNX, language models through ExecuTorch and MLC, quantised and delegated to the NPU or GPU where the hardware allows. Once the cloud is removed, latency and privacy stop being trade-offs.",
    stats: [
      { value: "100%", label: "cloud dependency removed" },
      { value: "35%", label: "throughput gain" },
      { value: "95%", label: "accuracy on-device" },
    ],
    projects: [
      {
        name: "Mobile R&D — GenAI",
        summary:
          "On-device LLM inference SDK for Android: ExecuTorch and MLC engines, Gemma and Llama families, RAG over an embedded Turso database.",
        tags: ["Kotlin", "ExecuTorch", "MLC LLM", "Gemma", "Llama", "Turso"],
      },
      {
        name: "AIGronomist",
        summary:
          "VLM edge inference removed the cloud dependency entirely while holding 95% classification accuracy.",
        tags: ["ONNX", "VLM", "Quantisation", "NPU delegation"],
      },
      {
        name: "TLDR-ON",
        summary:
          "Browser extension that summarises LinkedIn posts and articles with the Gemini API, saving 70% of reading time.",
        tags: ["React", "Gemini API", "Extensions"],
      },
    ],
    note: "quantised graph, zero network",
  },
  {
    id: "build",
    number: "03",
    label: "Build",
    headline: { pre: "One idea, ", em: "three runtimes", post: "." },
    body:
      "Flutter with BLoC and custom FFI, React Native on the New Architecture with TurboModules, and React with TypeScript on the web. The product stays the same; only the runtime changes. Reusable templates carry the patterns between teams, and PayFinder turned public salary data into 1,000+ estimates in a cross-browser extension.",
    stats: [
      { value: "3", label: "platforms" },
      { value: "30%", label: "faster project starts" },
      { value: "5+", label: "markets shipped" },
    ],
    projects: [
      {
        name: "AIGronomist",
        summary:
          "Flutter app with BLoC state and Dart isolates for background upload, improving responsiveness by 30%. Figma MCP plus Copilot cut UI implementation time by 25%.",
        tags: ["Flutter", "BLoC", "Dart isolates", "Figma MCP"],
      },
      {
        name: "Innovation Incrementality V2",
        summary:
          "Analytics dashboard rebuilt for 5+ international markets with full i18n, 10+ configurable components, and Microsoft O365 SSO — 15% more efficient authentication.",
        tags: ["React", "TypeScript", "Ant Design", "Redux Toolkit", "SSO"],
      },
      {
        name: "App Templates",
        summary:
          "Production-ready React templates with 10+ components that work across Ant Design and MUI, accelerating new projects by 30%.",
        tags: ["React", "TypeScript", "MUI", "React Hook Form"],
      },
    ],
    note: "same feature, three runtimes",
  },
  {
    id: "ship",
    number: "04",
    label: "Ship",
    headline: { pre: "It only counts once it's ", em: "live", post: "." },
    body:
      "Before the AI work came backends and pipelines: four NestJS microservices, an SSO rewrite, a CI/CD service that generated its own YAML, and 70+ production bugs closed. Shipping is the part that makes the rest matter.",
    stats: [
      { value: "40%", label: "security & scale gain" },
      { value: "30%", label: "throughput gain" },
      { value: "70+", label: "bugs closed" },
    ],
    projects: [
      {
        name: "RapidX",
        summary:
          "Four NestJS microservices with JWT authorisation reworked for a 40% security and scalability gain, plus a CI/CD microservice that generated deployment YAML.",
        tags: ["NestJS", "TypeScript", "Azure", "MongoDB", "JMeter", "Docker"],
      },
      {
        name: "Automaton",
        summary:
          "Switchable SSO, LDAP and database login cut login time by 15%. A custom DevOps tool managed RPA scripts, and rewrites lifted RPA task efficiency by 20%.",
        tags: ["Python", "Angular", "Electron", "Pywinauto", "MariaDB"],
      },
    ],
    note: "build → test → deploy",
  },
  {
    id: "now",
    number: "05",
    label: "Now",
    headline: { pre: "Senior AI/ML ", em: "Engineer", post: "." },
    body:
      "At Tiger Analytics I joined in 2023 as a Senior Analyst, moved into ML engineering in 2024, and have led on-device AI delivery as Senior AI/ML Engineer since 2026. Before that, two years at Hexaware building backend and automation platforms. Five years, nine shipped projects, and still the same rule: the demo has to survive production.",
    stats: [
      { value: "5+", label: "years building" },
      { value: "9", label: "projects shipped" },
      { value: "2", label: "companies" },
    ],
    projects: [
      {
        name: "Tiger Analytics",
        summary:
          "Senior AI/ML Engineer · Jan 2026 – Present · Chennai — joined in 2023 as Senior Analyst, then promoted to Machine Learning Engineer in 2024 and Senior AI/ML Engineer in 2026.",
        tags: ["On-device AI", "Computer vision", "GenAI", "Flutter", "React Native"],
      },
      {
        name: "Hexaware Technologies",
        summary:
          "Software Engineer · Jan 2022 – Jan 2023 · Chennai — joined as Associate Software Engineer in 2021 and promoted within the year.",
        tags: ["NestJS", "Python", "Angular", "Azure", "RPA"],
      },
    ],
    note: "the signal ends here",
  },
]
