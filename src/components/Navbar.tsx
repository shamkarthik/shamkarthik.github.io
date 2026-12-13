import { useEffect, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { navSections, profile } from "../data/site"
import VoiceLauncher from "../voice/VoiceAssistant"

export default function Navbar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    setOpen(false)
  }, [pathname])

  const go = (id: string) => {
    setOpen(false)
    if (pathname !== "/") {
      navigate("/", { state: { scrollTo: id } })
      return
    }
    const el = document.getElementById(id)
    if (!el) return
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (id === "top") window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" })
    else
      window.scrollTo({
        top: el.getBoundingClientRect().top + window.scrollY - 20,
        behavior: reduced ? "auto" : "smooth",
      })
  }

  return (
    <nav className={`nav ${scrolled ? "is-scrolled" : ""}`} aria-label="Primary">
      <div className="shell nav-inner">
        <button className="nav-brand" type="button" onClick={() => go("top")} aria-label="Back to top">
          <span className="brand-dot" aria-hidden="true" />
          Sham Karthik S
        </button>

        <div className="nav-links">
          {navSections.map((section) => (
            <button
              key={section.id}
              type="button"
              className="nav-link"
              onClick={() => go(section.id)}
            >
              {section.label}
            </button>
          ))}
          <Link className={`nav-link ${pathname === "/blog" ? "is-active" : ""}`} to="/blog">
            Blog
          </Link>
        </div>

        <div className="nav-actions">
          <VoiceLauncher />
          <a className="btn nav-cv" href={profile.resume} download>
            CV
          </a>
          <button
            className="nav-menu"
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              {open ? (
                <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.4" />
              ) : (
                <path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="1.4" />
              )}
            </svg>
          </button>
        </div>
      </div>

      <div id="mobile-menu" className={`nav-mobile ${open ? "is-open" : ""}`}>
        {navSections.map((section) => (
          <button key={section.id} type="button" onClick={() => go(section.id)}>
            {section.label}
          </button>
        ))}
        <Link to="/blog">Blog</Link>
        <Link to="/contributions">Contributions</Link>
        <a href={profile.resume} download>
          Download CV
        </a>
      </div>
    </nav>
  )
}
