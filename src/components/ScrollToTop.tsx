import { useEffect, useState } from "react"
import { useLocation } from "react-router-dom"

export default function ScrollToTop() {
  const { pathname, state } = useLocation()
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    // A nav click carries `scrollTo`; Home jumps to that section on the same
    // pathname change, so scrolling to the top here would cancel it.
    if ((state as { scrollTo?: string } | null)?.scrollTo) {
      setVisible(false)
      return
    }
    window.scrollTo(0, 0)
    setVisible(false)
    // `state` is read fresh on each pathname change; reacting to it separately
    // would undo the section jump when Home clears it.
  }, [pathname])

  useEffect(() => {
    const onScroll = () => {
      const nearBottom =
        window.scrollY + window.innerHeight > document.documentElement.scrollHeight - 140
      setVisible(window.scrollY > 700 && !nearBottom)
    }
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
    }
  }, [])

  return (
    <button
      className={`to-top ${visible ? "is-visible" : ""}`}
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label="Back to top"
      tabIndex={visible ? 0 : -1}
    >
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M8 13V3M3.5 7.5L8 3l4.5 4.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  )
}
