import { useState } from "react"
import { chapters } from "../../data/chapters"
import Act from "./Act"
import ActNav from "./ActNav"
import ThreadCanvas from "./ThreadCanvas"

export default function Story() {
  const [active, setActive] = useState(0)

  return (
    <section id="story" aria-label="How I build AI products">
      <ThreadCanvas onActChange={setActive} />
      <ActNav active={active} />
      {chapters.map((chapter) => (
        <Act key={chapter.id} chapter={chapter} />
      ))}
    </section>
  )
}
