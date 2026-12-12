import type { CSSProperties } from "react"
import { experiences } from "../../data/experience"

export default function Experience() {
  return (
    <section id="experience" className="section">
      <div className="shell">
        <div className="section-head">
          <div>
            <p className="mono" data-reveal>
              Experience
            </p>
            <h2 data-reveal style={{ "--reveal-delay": "60ms" } as CSSProperties}>
              Five years, <em>two teams</em>
            </h2>
          </div>
          <p className="mono">Chennai, India · remote-friendly</p>
        </div>

        {experiences.map((experience) => (
          <div className="exp-row" key={experience.company} data-reveal>
            <div className="exp-role">
              <h3>{experience.role}</h3>
              <p className="exp-company">{experience.company}</p>
              <p className="exp-period">
                {experience.period} · {experience.location}
              </p>
              <ol className="exp-ladder" aria-label={`Roles at ${experience.company}`}>
                {experience.titles.map((title) => (
                  <li key={`${title.title}-${title.period}`}>
                    <span className="exp-ladder-title">{title.title}</span>
                    <span className="exp-ladder-period">{title.period}</span>
                  </li>
                ))}
              </ol>
            </div>
            <div className="exp-projects">
              {experience.projects.map((project) => (
                <div className="exp-project" key={project.name}>
                  <span>{project.name}</span>
                  <span>{project.tech.slice(0, 3).join(" · ")}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
