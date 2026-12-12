import { useState } from "react"

const languages = [
  { label: "TypeScript", value: 42 },
  { label: "Python", value: 22 },
  { label: "C++", value: 14 },
  { label: "Kotlin", value: 10 },
  { label: "Dart", value: 7 },
  { label: "Other", value: 5 },
]

const stats = [
  { label: "Total repos", value: "26", note: "Public repositories" },
  { label: "Stars earned", value: "8", note: "Across all repos" },
  { label: "Followers", value: "6", note: "GitHub community" },
  { label: "Following", value: "5", note: "Developers" },
]

const activity = [
  { repo: "portfolio", desc: "Portfolio website — React 19 + Vite", date: "Now", type: "push" },
  { repo: "connect.me", desc: "Forked from Arunkumarvallal/connect.me", date: "27 days ago", type: "fork" },
  { repo: "shamkarthik", desc: "Updated profile README", date: "28 days ago", type: "push" },
  {
    repo: "perplexity-web-wrapper",
    desc: "Forked from saiteja-madha/perplexity-web-wrapper",
    date: "Feb 2026",
    type: "fork",
  },
  { repo: "extension", desc: "Browser extension development", date: "Jan 2026", type: "push" },
]

export default function Contributions() {
  const [graphFailed, setGraphFailed] = useState(false)

  return (
    <div className="page">
      <div className="shell">
        <p className="mono">GitHub</p>
        <h1 className="page-title" style={{ marginTop: 16 }}>
          Open <em>work</em>
        </h1>
        <p className="mt-4 mb-12 text-[17px] text-paper-dim">
          84 contributions in the last year · 26 repositories
        </p>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {stats.map((stat) => (
            <div key={stat.label} className="card p-5">
              <p className="font-display text-3xl text-paper">{stat.value}</p>
              <p className="mono mt-2">{stat.label}</p>
              <p className="mt-1 text-[12.5px] text-paper-faint">{stat.note}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          <div className="card p-5">
            <h2 className="mono mb-5">Language distribution</h2>
            <div className="grid gap-3">
              {languages.map((language) => (
                <div key={language.label}>
                  <div className="mb-1 flex justify-between text-[12.5px] text-paper-dim">
                    <span>{language.label}</span>
                    <span>{language.value}%</span>
                  </div>
                  <div className="h-[2px] w-full bg-white/5">
                    <div className="h-full bg-copper" style={{ width: `${language.value}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card overflow-hidden p-5 lg:col-span-2">
            <h2 className="mono mb-5">Contribution graph · last year</h2>
            {graphFailed ? (
              <a
                className="flex min-h-[180px] items-center justify-center border border-line text-[13.5px] text-paper-faint transition-colors hover:text-copper"
                href="https://github.com/shamkarthik"
                target="_blank"
                rel="noopener noreferrer"
              >
                Graph unavailable — view the profile on GitHub ↗
              </a>
            ) : (
              <img
                src="https://ghchart.rshah.org/shamkarthik"
                alt="GitHub contribution chart for shamkarthik"
                className="w-full max-w-2xl opacity-80 mix-blend-lighten"
                loading="lazy"
                onError={() => setGraphFailed(true)}
              />
            )}
            <div className="mt-3 flex items-center gap-1 text-[11.5px] text-paper-faint">
              <span className="mr-1">Less</span>
              {["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"].map((color, index) => (
                <span
                  key={color}
                  className="h-3 w-3 rounded-sm"
                  style={{ background: color, opacity: 0.2 + index * 0.2 }}
                />
              ))}
              <span className="ml-1">More</span>
            </div>
          </div>
        </div>

        <div className="card mt-8 p-6">
          <h2 className="mono mb-4">Recent activity</h2>
          <div className="grid gap-2">
            {activity.map((item) => (
              <div
                key={item.repo}
                className="flex items-center justify-between gap-3 rounded-sm bg-ink px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[12.5px] text-copper" aria-hidden="true">
                    {item.type === "fork" ? "↪" : "↑"}
                  </span>
                  <div>
                    <p className="text-[15.5px] text-paper">{item.repo}</p>
                    <p className="text-[12.5px] text-paper-faint">{item.desc}</p>
                  </div>
                </div>
                <span className="mono whitespace-nowrap">{item.date}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
