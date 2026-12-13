import type { CSSProperties } from "react"
import { experiences } from "../../data/experience"
import { projects } from "../../data/projects"

interface WorkItem {
  name: string
  company: string
  summary: string
  highlights: string[]
  tech: string[]
  url?: string
}

const items: WorkItem[] = [
  ...experiences.flatMap((exp) =>
    exp.projects.map((project) => ({
      name: project.name,
      company: exp.company,
      summary: project.highlights[0],
      highlights: project.highlights,
      tech: project.tech,
    })),
  ),
  ...projects.map((project) => ({
    name: project.title,
    company: project.type === "personal" ? "Open source" : "Independent",
    summary: project.description,
    highlights: [],
    tech: project.tech,
    url: project.url,
  })),
]

export default function Work() {
  return (
    <section id="work" className="section">
      <div className="shell">
        <div className="section-head">
          <div>
            <p className="mono" data-reveal>
              Selected work · 2021 — 2026
            </p>
            <h2 data-reveal style={{ "--reveal-delay": "60ms" } as CSSProperties}>
              Nine things <em>shipped</em>
            </h2>
          </div>
          <p className="mono">Expand a row for detail</p>
        </div>

        <div className="work-grid">
          {items.map((item, index) => (
            <details
              key={`${item.company}-${item.name}`}
              className="work-item"
              data-reveal
              style={{ "--reveal-delay": `${index * 89}ms` } as CSSProperties}
            >
              <summary>
                <span className="work-index">{String(index + 1).padStart(2, "0")}</span>
                <span className="work-name">{item.name}</span>
                <span className="work-meta">{item.company}</span>
                <span className="work-plus" aria-hidden="true">
                  +
                </span>
              </summary>
              <div className="work-body">
                <p>{item.summary}</p>
                {item.highlights.length > 1 && (
                  <ul className="work-highlights">
                    {item.highlights.slice(1).map((highlight) => (
                      <li key={highlight}>{highlight}</li>
                    ))}
                  </ul>
                )}
                <div className="work-tags">
                  {item.tech.map((tech) => (
                    <span key={tech} className="work-tag">
                      {tech}
                    </span>
                  ))}
                </div>
                {item.url && (
                  <a className="work-more" href={item.url} target="_blank" rel="noopener noreferrer">
                    View repository <span aria-hidden="true">↗</span>
                  </a>
                )}
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
