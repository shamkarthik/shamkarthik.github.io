import { useEffect, useRef, useState } from "react"
import { chapters } from "../../data/chapters"
import Act from "./Act"
import ActNav from "./ActNav"
import ThreadCanvas from "./ThreadCanvas"

export default function Story() {
  const [active, setActive] = useState(0)
  const [inStory, setInStory] = useState(false)
  const sectionRef = useRef<HTMLElement>(null)
  const chapter = chapters[active]

  useEffect(() => {
    const el = sectionRef.current
    if (!el) return

    if (typeof IntersectionObserver === "undefined") {
      setInStory(true)
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => setInStory(entry.isIntersecting),
      { rootMargin: "-8% 0px -8% 0px" },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <section id="story" ref={sectionRef} aria-label="How I build AI products">
      <ThreadCanvas onActChange={setActive} />
      <ActNav active={active} />
      {chapters.map((item) => (
        <Act key={item.id} chapter={item} />
      ))}

      {/* Mobile keeps the story copy pinned while the animation runs behind it. */}
      <div className="act-mobile" aria-hidden={!inStory}>
        {inStory && (
          <div className="act-mobile-card" key={chapter.id}>
            <div className="act-mobile-head">
              <p className="act-kicker">
                <span className="k-number">{chapter.number}</span>
                <span className="k-rule" aria-hidden="true" />
                <span className="k-label">{chapter.label}</span>
              </p>

              <h2 className="act-title">
                {chapter.headline.pre}
                <em>{chapter.headline.em}</em>
                {chapter.headline.post}
              </h2>
            </div>

            <p className="act-body">{chapter.body}</p>

            <div className="act-mobile-foot">
              <dl className="act-stats">
                {chapter.stats.map((stat) => (
                  <div key={stat.label}>
                    <dt>{stat.value}</dt>
                    <dd>{stat.label}</dd>
                  </div>
                ))}
              </dl>

              <ul className="act-mobile-projects">
                {chapter.projects.slice(0, 2).map((project) => (
                  <li key={project.name}>
                    <p className="act-project-name">{project.name}</p>
                    <p>{project.summary}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
