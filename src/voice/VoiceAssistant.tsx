import { useEffect, useRef, useState } from "react"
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
  const voiceRef = useRef<VoiceHandle | null>(null)

  useEffect(() => {
    if (configured) void import("./liveVoice")
  }, [configured])

  useEffect(() => {
    if (!configured) return
    if (localStorage.getItem(VOICE_OFF_KEY) === "1") return
    if (sessionStorage.getItem("voice-nudge") === "off") return
    // Phones get the story copy, not a voice sheet pinned over it.
    if (!window.matchMedia("(min-width: 901px)").matches) return
    const timer = window.setTimeout(() => setOpen(true), 2500)
    return () => window.clearTimeout(timer)
  }, [configured])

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
    } catch {
      setMicOn(false)
      setError("Microphone access was blocked. Allow the microphone in your browser, then tap Enable mic again.")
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
        className={`voice-trigger ${live ? "is-live" : ""}`}
        type="button"
        onClick={() => (live ? setOpen((value) => !value) : start())}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Open the voice guide"
      >
        <VoiceIcon />
        <span className="voice-label">Voice guide</span>
      </button>

      {open &&
        createPortal(
          <div className="voice-panel" role="dialog" aria-label="Voice assistant">
            <div className="voice-head">
              <span className="voice-title">
                <span className={`voice-avatar ${live ? "is-live" : ""}`}>
                  <VoiceIcon size={24} />
                </span>
                <span className="voice-name">
                  Voice guide
                  <span className="voice-sub">{configured ? "Gemini Live" : "Not configured"}</span>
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
                  The live voice guide is offline in this build. Add the Firebase keys from{" "}
                  <code>.env.example</code> to switch it on.
                </p>
              )}
              {configured && turns.length === 0 && !error && (
                <p className="voice-hint">
                  {live
                    ? micOn
                      ? "Listening. Ask about on-device AI, a project, the stack or availability — in any language."
                      : "I'm speaking now and the microphone is still off. Tap Enable mic when you want to reply."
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
                      ? "Intro playing. Enable the mic only when you want to talk."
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
