import { useEffect, useRef } from "react"
import { ThreadRenderer } from "../../story/thread"

interface Props {
  onActChange?: (index: number) => void
}

export default function ThreadCanvas({ onActChange }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const callback = useRef(onActChange)
  callback.current = onActChange

  useEffect(() => {
    const canvas = canvasRef.current
    const story = document.getElementById("story")
    if (!canvas || !story) return
    const renderer = new ThreadRenderer(canvas, story, {
      onActChange: (index) => callback.current?.(index),
    })
    return () => renderer.destroy()
  }, [])

  return <canvas ref={canvasRef} className="story-canvas" aria-hidden="true" />
}
