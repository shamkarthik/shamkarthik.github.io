import { useEffect, useRef, useState } from "react"
import { isVoiceConfigured } from "./config"
import type { VoiceTurn } from "./liveVoice"

type Status = "idle" | "connecting" | "live" | "ended" | "error"

const statusLabel: Record<Status, string> = {
  idle: "Ready",
  connecting: "Connecting",
  live: "Live · mic on",
  ended: "Session ended",
  error: "Unavailable",
}

function scrollToSection(section: string) {
  if (section === "top") {
    window.scrollTo({ top: 0, behavior: "smooth" })
    return
  }
  const el = document.getElementById(section)
  if (!el) return
  window.scrollTo({
    top: el.getBoundingClientRect().top + window.scrollY - 20,
    behavior: "smooth",
  })
}

export default function VoiceLauncher() {
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<Status>("idle")
  const [turns, setTurns] = useState<VoiceTurn[]>([])
  const [error, setError] = useState("")
  const voiceRef = useRef<{ stop: () => Promise<void> } | null>(null)

  useEffect(() => {
    if (isVoiceConfigured()) void import("./liveVoice")
  }, [])

  useEffect(() => {
    if (!isVoiceConfigured()) return
    if (sessionStorage.getItem("voice-nudge") === "off") return
    const timer = window.setTimeout(() => setOpen(true), 2500)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    return () => {
      void voiceRef.current?.stop()
      voiceRef.current = null
    }
  }, [])

  if (!isVoiceConfigured()) return null

  const close = () => {
    sessionStorage.setItem("voice-nudge", "off")
    setOpen(false)
  }

  const start = async () => {
    if (voiceRef.current) {
      setOpen(true)
      return
    }
    setOpen(true)
    setError("")
    setTurns([])
    setStatus("connecting")
    try {
      const { PortfolioVoice } = await import("./liveVoice")
      const voice = new PortfolioVoice({
        onStatus: (next) => setStatus(next),
        onTurn: (turn) => setTurns((previous) => [...previous.slice(-9), turn]),
        onError: (message) => setError(message),
        onNavigate: scrollToSection,
      })
      voiceRef.current = voice
      await voice.start()
    } catch (caught) {
      voiceRef.current = null
      setStatus("error")
      setError(caught instanceof Error ? caught.message : "Could not start the voice session.")
    }
  }

  const stop = async () => {
    await voiceRef.current?.stop()
    voiceRef.current = null
    setStatus("idle")
    setOpen(false)
  }

  return (
    <>
      <button
        className="voice-trigger"
        type="button"
        onClick={() => (status === "live" || status === "connecting" ? setOpen((value) => !value) : start())}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <span className="voice-dot" aria-hidden="true" />
        <span className="voice-label">Ask out loud</span>
      </button>

      {open && (
        <div className="voice-panel" role="dialog" aria-label="Voice assistant">
          <div className="voice-head">
            <span className="voice-title">
              <span className="voice-dot" aria-hidden="true" />
              Ask out loud
            </span>
            <span className="voice-controls">
              <span className="voice-state">{statusLabel[status]}</span>
              <button className="voice-close" type="button" onClick={close} aria-label="Hide voice panel">
                ×
              </button>
            </span>
          </div>

          <div className="voice-body" aria-live="polite">
            {turns.length === 0 && !error && (
              <p className="voice-hint">
                {status === "live"
                  ? "I'm listening. Ask about on-device AI, a specific project, the stack, or availability."
                  : "I'm Sham's voice guide. Start the intro and I'll explain what he does, then answer anything about his work — and scroll the page to the right section as we talk."}
              </p>
            )}
            {turns.map((turn, index) => (
              <div key={`${turn.model}-${index}`}>
                {turn.user && <p className="voice-line is-user">{turn.user}</p>}
                {turn.model && <p className="voice-line">{turn.model}</p>}
              </div>
            ))}
            {error && (
              <p className="voice-hint" style={{ color: "var(--color-copper)" }}>
                {error}
              </p>
            )}
          </div>

          <div className="voice-foot">
            <span className="voice-hint">
              {status === "live"
                ? "Speak normally. Talk over me to interrupt."
                : "The microphone only starts after you press start."}
            </span>
            {status === "live" || status === "connecting" ? (
              <button className="btn" type="button" onClick={stop}>
                End
              </button>
            ) : (
              <button className="btn btn-primary" type="button" onClick={start}>
                Start voice intro
              </button>
            )}
          </div>
        </div>
      )}
    </>
  )
}
