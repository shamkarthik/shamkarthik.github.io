import { useEffect } from "react"

/**
 * One IntersectionObserver for every element marked `data-reveal`.
 * Adds `.is-in` once, so the CSS transition never re-runs on scroll back.
 */
export function useReveal() {
  useEffect(() => {
    document.documentElement.classList.add("js")
    const selector = "[data-reveal]"
    const elements = Array.from(document.querySelectorAll<HTMLElement>(selector))

    if (!("IntersectionObserver" in window)) {
      elements.forEach((el) => el.classList.add("is-in"))
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in")
            observer.unobserve(entry.target)
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    )

    let frame = requestAnimationFrame(() => {
      elements.forEach((el) => observer.observe(el))
    })

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [])
}
