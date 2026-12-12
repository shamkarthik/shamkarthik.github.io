import type { CSSProperties } from "react"
import { certifications, languages, skills } from "../../data/skills"
import { features } from "../../data/features"

export default function Skills() {
  return (
    <section id="skills" className="section">
      <div className="shell">
        <div className="section-head">
          <div>
            <p className="mono" data-reveal>
              Toolkit
            </p>
            <h2 data-reveal style={{ "--reveal-delay": "60ms" } as CSSProperties}>
              From silicon <em>to screen</em>
            </h2>
          </div>
          <p className="mono">8 groups · 2 certifications</p>
        </div>

        <div className="skills-grid">
          {Object.entries(skills).map(([group, list], index) => (
            <div
              key={group}
              className="skill-group"
              data-reveal
              style={{ "--reveal-delay": `${index * 40}ms` } as CSSProperties}
            >
              <h3>{group}</h3>
              <div className="skill-list">
                {list.map((skill) => (
                  <span key={skill} className="skill-chip">
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="credentials">
          <div data-reveal>
            <h3>Certifications</h3>
            {certifications.map((cert) => (
              <div className="credential-item" key={cert.title}>
                <p>{cert.title}</p>
                <p>{cert.issuer}</p>
              </div>
            ))}
          </div>
          <div data-reveal style={{ "--reveal-delay": "80ms" } as CSSProperties}>
            <h3>Languages</h3>
            {languages.map((language) => (
              <div className="lang-row" key={language.name}>
                <span>{language.name}</span>
                <span>{language.level}</span>
              </div>
            ))}
          </div>
        </div>

        <details className="capabilities" data-reveal>
          <summary>
            <span className="mono">12 core capabilities</span>
            <span className="cap-plus" aria-hidden="true">
              +
            </span>
          </summary>
          <div className="cap-grid">
            {features.map((feature) => (
              <div className="cap-item" key={feature.id}>
                <p className="cap-title">{feature.title}</p>
                <p className="cap-desc">{feature.description}</p>
                <p className="cap-cat">{feature.category}</p>
              </div>
            ))}
          </div>
        </details>
      </div>
    </section>
  )
}
