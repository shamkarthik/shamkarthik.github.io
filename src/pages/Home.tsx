import { useEffect } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import Hero from "../components/story/Hero"
import Story from "../components/story/Story"
import Work from "../components/home/Work"
import Experience from "../components/home/Experience"
import Skills from "../components/home/Skills"
import Writing from "../components/home/Writing"
import ContactSection from "../components/home/ContactSection"
import { useReveal } from "../story/useReveal"

export default function Home() {
  useReveal()
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    const target = (location.state as { scrollTo?: string } | null)?.scrollTo
    if (!target) return
    document.getElementById(target)?.scrollIntoView({ block: "start" })
    // The state is only for this one in-app jump. Clearing it keeps a reload
    // from replaying the jump and landing away from the hero.
    navigate(location.pathname, { replace: true, state: null })
  }, [location.state, location.pathname, navigate])

  return (
    <>
      <Hero />
      <Story />
      <Work />
      <Experience />
      <Skills />
      <Writing />
      <ContactSection />
    </>
  )
}
