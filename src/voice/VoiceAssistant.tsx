import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react"
import { unlockAudio } from "./unlock"
import { createPortal } from "react-dom"
import { isVoiceConfigured } from "./config"
import type { VoiceTurn } from "./liveVoice"
import { profile } from "../data/site"

type Status = "idle" | "connecting" | "live" | "ended" | "error"

interface VoiceHandle {
  stop: () => Promise<void>
  enableMicrophone: () => Promise<void>
}

const VOICE_OFF_KEY = "voice-off"
const DOCK_KEY = "voice-dock-pos"
const DOCK_SIZE = 52
const DOCK_MARGIN = 12

type Point = { x: number; y: number }

function clampDock(point: Point): Point {
  const maxX = Math.max(DOCK_MARGIN, window.innerWidth - DOCK_SIZE - DOCK_MARGIN)
  const maxY = Math.max(DOCK_MARGIN, window.innerHeight - DOCK_SIZE - DOCK_MARGIN)
  return {
    x: Math.min(Math.max(point.x, DOCK_MARGIN), maxX),
    y: Math.min(Math.max(point.y, DOCK_MARGIN), maxY),
  }
}

function initialDock(): Point {
  try {
    const raw = localStorage.getItem(DOCK_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Point
      if (Number.isFinite(parsed.x) && Number.isFinite(parsed.y)) return clampDock(parsed)
    }
  } catch {
    /* ignore malformed positions */
  }
  return clampDock({ x: window.innerWidth - DOCK_SIZE - 20, y: window.innerHeight - DOCK_SIZE - 20 })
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

function VoiceIcon({ size = 18 }: { size?: number }) {
  return (
    <span className="voice-icon" aria-hidden="true">
      <svg className="voice-mark" viewBox="0 0 24 24" width={size} height={size} fill="none">
        <circle className="mark-ring" cx="12" cy="12" r="9.4" stroke="currentColor" strokeWidth="1" strokeOpacity="0.32" />
        <path
          className="mark-wave"
          d="M5.4 12.4h2.1l1.5-3.9 2.3 7.4 1.9-5.2 1.2 1.7h2.8"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle className="mark-dot" cx="17.2" cy="12.4" r="1.5" fill="currentColor" />
      </svg>
    </span>
  )
}

export default function VoiceLauncher() {
  const configured = isVoiceConfigured()
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<Status>("idle")
  const [micOn, setMicOn] = useState(false)
  const [turns, setTurns] = useState<VoiceTurn[]>([])
  const [error, setError] = useState("")
  const [pos, setPos] = useState<Point>(() => initialDock())
  const voiceRef = useRef<VoiceHandle | null>(null)
  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    origin: Point
    moved: boolean
  } | null>(null)
  const suppressClick = useRef(false)

  useEffect(() => {
    if (configured) void import("./liveVoice")
  }, [configured])

  useEffect(() => {
    const onResize = () => setPos((current) => clampDock(current))
    window.addEventListener("resize", onResize)
    return () => window.removeEventListener("resize", onResize)
  }, [])

  useEffect(() => {
    return () => {
      void voiceRef.current?.stop()
      voiceRef.current = null
    }
  }, [])

  const close = () => {
    sessionStorage.setItem("voice-nudge", "off")
    setOpen(false)
  }

  const start = async () => {
    if (!configured) {
      setOpen(true)
      setStatus("error")
      setError("The live voice guide isn't enabled on this deployment yet. Email Sham and he'll answer directly.")
      return
    }
    if (voiceRef.current) {
      setOpen(true)
      return
    }
    localStorage.removeItem(VOICE_OFF_KEY)
    unlockAudio()
    setOpen(true)
    setError("")
    setTurns([])
    setMicOn(false)
    setStatus("connecting")
    try {
      const { PortfolioVoice } = await import("./liveVoice")
      const voice = new PortfolioVoice({
        onStatus: (next) => setStatus(next),
        onTurn: (turn) => setTurns((previous) => [...previous.slice(-9), turn]),
        onError: (message) => setError(message),
        onNavigate: scrollToSection,
        onMic: setMicOn,
      })
      voiceRef.current = voice
      await voice.start()
    } catch (caught) {
      voiceRef.current = null
      setStatus("error")
      setError(caught instanceof Error ? caught.message : "Could not start the voice session.")
    }
  }

  const enableMic = async () => {
    if (!voiceRef.current) return
    setError("")
    try {
      await voiceRef.current.enableMicrophone()
    } catch (caught) {
      setMicOn(false)
      setError(caught instanceof Error ? caught.message : "Microphone access was blocked. Allow it in your browser settings, then tap Enable mic again.")
    }
  }

  const stop = async () => {
    await voiceRef.current?.stop()
    voiceRef.current = null
    setMicOn(false)
    setStatus("idle")
    setOpen(false)
  }

  const turnOff = async () => {
    localStorage.setItem(VOICE_OFF_KEY, "1")
    await stop()
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      origin: pos,
      moved: false,
    }
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      /* synthetic or already-released pointer */
    }
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    if (!drag.moved && Math.hypot(dx, dy) > 4) drag.moved = true
    if (!drag.moved) return
    setPos(clampDock({ x: drag.origin.x + dx, y: drag.origin.y + dy }))
  }

  const onPointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    dragRef.current = null
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }
    } catch {
      /* ignore capture release errors */
    }
    if (!drag.moved) return
    suppressClick.current = true
    setPos((current) => {
      const next = clampDock(current)
      localStorage.setItem(DOCK_KEY, JSON.stringify(next))
      return next
    })
    window.setTimeout(() => {
      suppressClick.current = false
    }, 150)
  }

  const onDockClick = () => {
    if (suppressClick.current) {
      suppressClick.current = false
      return
    }
    if (status === "live") setOpen((value) => !value)
    else void start()
  }

  const live = status === "live"
  const micReady = live && micOn
  const label: Record<Status, string> = {
    idle: "Ready",
    connecting: "Connecting",
    live: micOn ? "Live · mic on" : "Live · mic off",
    ended: "Session ended",
    error: "Unavailable",
  }

  return (
    <>
      <button
        className={`voice-trigger voice-dock ${live ? "is-live" : ""} ${micOn ? "is-mic" : ""}`}
        type="button"
        style={{ left: pos.x, top: pos.y }}
        onClick={onDockClick}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Sham's assistant — tap to talk, drag to move"
      >
        <VoiceIcon />
        <span className="voice-label">Ask Sham</span>
      </button>

      {open &&
        createPortal(
          <div className="voice-panel" role="dialog" aria-label="Sham's assistant">
            <div className="voice-head">
              <span className="voice-title">
                <span className={`voice-avatar ${live ? "is-live" : ""}`}>
                  <VoiceIcon size={24} />
                </span>
                <span className="voice-name">
                  Sham's assistant
                  <span className="voice-sub">{configured ? "Live voice" : "Offline"}</span>
                </span>
              </span>
              <span className="voice-controls">
                <span className="voice-state">{label[status]}</span>
                <button className="voice-close" type="button" onClick={close} aria-label="Hide voice panel">
                  ×
                </button>
              </span>
            </div>

            <div className="voice-body" aria-live="polite">
              {!configured && !error && (
                <p className="voice-hint">
                  The assistant is offline in this build. Add the Firebase keys from{" "}
                  <code>.env.example</code> to switch it on.
                </p>
              )}
              {configured && turns.length === 0 && !error && (
                <p className="voice-hint">
                  {live
                    ? micOn
                      ? "Listening. Ask about on-device AI, a project, the stack or availability — in any language."
                      : "I'm speaking now and the microphone is still off. Tap Enable mic to reply — in any language: English, Tamil, Hindi, Telugu, Malayalam, Kannada, Bengali or European languages. I'll answer in the way you speak, mixing English naturally for Indian languages. You can switch anytime."
                    : "Press Play intro to hear a short walkthrough. No microphone needed to listen."}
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
                {!configured
                  ? "Voice needs a Firebase project key."
                  : micReady
                    ? "Speak normally, in any language. Talk over me to interrupt."
                    : live
                      ? "Intro playing. Enable the mic whenever you want to reply — any language."
                      : "Your microphone only starts when you press Enable mic."}
              </span>
              {!configured ? (
                <a className="btn btn-primary" href={`mailto:${profile.email}`}>
                  Email Sham
                </a>
              ) : status === "connecting" ? (
                <button className="btn" type="button" disabled>
                  Connecting
                </button>
              ) : live ? (
                <span className="voice-actions">
                  {!micOn && (
                    <button className="btn btn-primary" type="button" onClick={enableMic}>
                      Enable mic
                    </button>
                  )}
                  <button className="btn" type="button" onClick={stop}>
                    End
                  </button>
                </span>
              ) : (
                <button className="btn btn-primary" type="button" onClick={start}>
                  Play intro
                </button>
              )}
            </div>

            {configured && (
              <div className="voice-off-row">
                <button className="voice-off" type="button" onClick={turnOff}>
                  Turn off voice guide
                </button>
              </div>
            )}
          </div>,
          document.body,
        )}
    </>
  )
}
