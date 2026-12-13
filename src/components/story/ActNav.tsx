import { chapters } from "../../data/chapters"

interface Props {
  active: number
}

export default function ActNav({ active }: Props) {
  return (
    <nav className="act-nav" aria-label="Chapters">
      {chapters.map((chapter, index) => (
        <button
          key={chapter.id}
          type="button"
          className={index === active ? "is-active" : ""}
          aria-current={index === active ? "true" : undefined}
          aria-label={`Chapter ${chapter.number}: ${chapter.label}`}
          onClick={() => {
            const el = document.getElementById(chapter.id)
            if (!el) return
            const top = el.getBoundingClientRect().top + window.scrollY
            const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
            window.scrollTo({ top, behavior: reduced ? "auto" : "smooth" })
          }}
        >
          <span className="an-label">{chapter.label}</span>
          <span className="an-dot" aria-hidden="true" />
        </button>
      ))}
    </nav>
  )
}
