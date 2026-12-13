import { useEffect } from "react"
import { useLocation } from "react-router-dom"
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

  useEffect(() => {
    const target = (location.state as { scrollTo?: string } | null)?.scrollTo
    if (!target) return
    const frame = requestAnimationFrame(() => {
      document.getElementById(target)?.scrollIntoView({ block: "start" })
    })
    return () => cancelAnimationFrame(frame)
  }, [location.state])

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
