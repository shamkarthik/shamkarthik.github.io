import type { CSSProperties } from "react"
import type { Chapter } from "../../data/chapters"

interface Props {
  chapter: Chapter
}

export default function Act({ chapter }: Props) {
  return (
    <section
      id={chapter.id}
      data-act={chapter.id}
      className="act-track"
      aria-labelledby={`${chapter.id}-title`}
    >
      <div className="act-sticky">
        <div className="act-inner">
          <div className="act-copy">
            <p className="act-kicker">
              <span className="k-number">{chapter.number}</span>
              <span className="k-rule" aria-hidden="true" />
              <span className="k-label">{chapter.label}</span>
            </p>

            <h2 id={`${chapter.id}-title`} className="act-title" data-reveal>
              {chapter.headline.pre}
              <em>{chapter.headline.em}</em>
              {chapter.headline.post}
            </h2>

            <p className="act-body" data-reveal style={{ "--reveal-delay": "80ms" } as CSSProperties}>
              {chapter.body}
            </p>

            <dl className="act-stats" data-reveal style={{ "--reveal-delay": "140ms" } as CSSProperties}>
              {chapter.stats.map((stat) => (
                <div key={stat.label}>
                  <dt>{stat.value}</dt>
                  <dd>{stat.label}</dd>
                </div>
              ))}
            </dl>

            <ul className="act-projects">
              {chapter.projects.map((project, i) => (
                <li
                  key={project.name}
                  className="act-project"
                  data-reveal
                  style={{ "--reveal-delay": `${200 + i * 60}ms` } as CSSProperties}
                >
                  <p className="act-project-name">
                    <span>{project.name}</span>
                  </p>
                  <p>{project.summary}</p>
                  <p className="act-project-tags">{project.tags.join(" · ")}</p>
                </li>
              ))}
            </ul>
          </div>

          <p className="act-note" aria-hidden="true">
            {chapter.note}
          </p>
        </div>
      </div>
    </section>
  )
}
