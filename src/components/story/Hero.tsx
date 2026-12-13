import { profile } from "../../data/site"

function Arrow({ down = false }: { down?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d={down ? "M8 2v12M3 9l5 5 5-5" : "M3 13L13 3M5 3h8v8"}
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default function Hero() {
  return (
    <section id="top" className="hero">
      <div className="shell hero-grid">
        <div>
          <p className="hero-eyebrow">
            <span className="dot" aria-hidden="true" />
            <span className="hide-sm">Portfolio — 2026</span>{" "}
            <span className="hide-sm" aria-hidden="true">
              ·
            </span>{" "}
            <span className="avail">{profile.relocation}</span>
          </p>

          <h1 className="hero-name">
            Sham
            <br />
            Karthik <em>S</em>
          </h1>

          <p className="hero-role">
            <span>{profile.role}</span>
            <span>Tiger Analytics</span>
            <span>{profile.location}</span>
          </p>

          <p className="hero-summary">{profile.summary}</p>

          <div className="hero-actions">
            <a className="btn btn-primary" href={profile.resume} download>
              Download CV <Arrow down />
            </a>
            <a className="btn" href={`mailto:${profile.email}`}>
              Email <Arrow />
            </a>
            <a className="btn" href={profile.linkedin} target="_blank" rel="noopener noreferrer">
              LinkedIn <Arrow />
            </a>
          </div>

          <dl className="hero-metrics">
            {profile.metrics.map((metric) => (
              <div key={metric.label}>
                <dt>{metric.value}</dt>
                <dd>{metric.label}</dd>
              </div>
            ))}
          </dl>
        </div>

        <figure className="hero-portrait">
          <div className="portrait-plate">
            <span className="portrait-ring" aria-hidden="true" />
            <span className="portrait-beam" aria-hidden="true" />
            <picture>
              <source
                type="image/webp"
                srcSet="/photo-full.webp 380w, /photo-full-2x.webp 760w"
                sizes="(min-width: 960px) 260px, 60vw"
              />
              <img
                src="/photo-full.png"
                width={380}
                height={615}
                alt="Portrait of Sham Karthik S"
                fetchPriority="high"
                decoding="async"
              />
            </picture>
          </div>
          <figcaption className="portrait-caption">
            <span>Sham Karthik S · AI/ML</span>
            <span>13.08° N, 80.27° E</span>
          </figcaption>
        </figure>
      </div>

      <div className="shell hero-foot" aria-hidden="true">
        <span>Scroll to trace the signal</span>
        <span className="scroll-line" />
        <span>Five chapters</span>
      </div>
    </section>
  )
}
