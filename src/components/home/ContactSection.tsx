import type { CSSProperties } from "react"
import type { FormEvent } from "react"
import { useState } from "react"
import { profile } from "../../data/site"

const links = [
  { label: "Email", value: profile.email, href: `mailto:${profile.email}` },
  { label: "LinkedIn", value: "sham-karthik-s", href: profile.linkedin },
  { label: "GitHub", value: "shamkarthik", href: profile.github },
  { label: "Medium", value: "@shamkarthik88", href: profile.medium },
  { label: "Résumé", value: "PDF · 103 KB", href: profile.resume },
]

const ACCESS_KEY = "40c684aa-1006-45aa-a507-6fba47a05ec7"

type SendState = "idle" | "sending" | "success" | "error"

export default function ContactSection() {
  const [copied, setCopied] = useState(false)
  const [sendState, setSendState] = useState<SendState>("idle")
  const [form, setForm] = useState({ name: "", email: "", message: "", consent: false })

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(profile.email)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      window.location.href = `mailto:${profile.email}`
    }
  }

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!form.consent || sendState === "sending") return
    setSendState("sending")

    const data = new FormData()
    data.append("access_key", ACCESS_KEY)
    data.append("name", form.name)
    data.append("email", form.email)
    data.append("subject", `Portfolio enquiry from ${form.name || "recruiter"}`)
    data.append("message", form.message)
    data.append("botcheck", "")

    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        body: data,
        headers: { Accept: "application/json" },
      })
      const result = (await response.json()) as { success?: boolean }
      if (!response.ok || !result.success) throw new Error("send failed")
      setSendState("success")
      setForm({ name: "", email: "", message: "", consent: false })
    } catch {
      setSendState("error")
    }
  }

  return (
    <section id="contact" className="contact">
      <div className="shell">
        <div className="contact-grid">
          <div>
            <p className="mono" data-reveal>
              Contact
            </p>
            <h2 className="contact-title" data-reveal style={{ "--reveal-delay": "60ms" } as CSSProperties}>
              Let&apos;s build something <em>that ships</em>.
            </h2>
            <p className="contact-copy" data-reveal style={{ "--reveal-delay": "120ms" } as CSSProperties}>
              I&apos;m looking for senior AI/ML and on-device engineering roles in Europe — teams taking
              models out of the notebook and into products people actually hold.
            </p>
            <button type="button" className="contact-email" onClick={copyEmail} data-reveal>
              {profile.email}
              <span className="copy-state">{copied ? "Copied" : "Click to copy"}</span>
            </button>
          </div>

          <div data-reveal style={{ "--reveal-delay": "120ms" } as CSSProperties}>
            <div className="contact-links">
              {links.map((link) => {
                const external = link.href.startsWith("http")
                return (
                  <a
                    key={link.label}
                    className="contact-link"
                    href={link.href}
                    target={external ? "_blank" : undefined}
                    rel={external ? "noopener noreferrer" : undefined}
                  >
                    <span>{link.label}</span>
                    <span>{link.value} ↗</span>
                  </a>
                )
              })}
            </div>

            <div className="contact-facts">
              <p className="contact-fact">
                <span>Based in</span>
                <span>{profile.location} · UTC+5:30</span>
              </p>
              <p className="contact-fact">
                <span>Relocation</span>
                <span>Worldwide — EU, UK, Canada, Singapore</span>
              </p>
              <p className="contact-fact">
                <span>Languages</span>
                <span>English fluent · Tamil native</span>
              </p>
              <p className="contact-fact">
                <span>Status</span>
                <span>Open to senior roles · 2026</span>
              </p>
            </div>
          </div>
        </div>

        <form className="contact-form" onSubmit={send} data-reveal>
          <p className="mono">Or send a note</p>
          <input
            type="checkbox"
            name="botcheck"
            className="form-hp"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
          />
          <div className="form-grid">
            <label className="field">
              <span>Name</span>
              <input
                required
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                autoComplete="name"
              />
            </label>
            <label className="field">
              <span>Email</span>
              <input
                required
                type="email"
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                autoComplete="email"
              />
            </label>
          </div>
          <label className="field">
            <span>Message</span>
            <textarea
              required
              rows={4}
              value={form.message}
              onChange={(event) => setForm({ ...form, message: event.target.value })}
            />
          </label>
          <label className="consent">
            <input
              type="checkbox"
              checked={form.consent}
              onChange={(event) => setForm({ ...form, consent: event.target.checked })}
            />
            <span>
              By sending this you agree to be contacted about the role. Your message is delivered to my
              inbox through Web3Forms and I&apos;ll only use it to reply.
            </span>
          </label>
          <button
            className="btn btn-primary form-submit"
            type="submit"
            disabled={!form.consent || sendState === "sending"}
          >
            {sendState === "sending" ? "Sending…" : "Send message"}
          </button>
          {sendState === "success" || sendState === "error" ? (
            <p className={`form-status ${sendState}`} role="status" aria-live="polite">
              {sendState === "success"
                ? "Thanks — your message is in my inbox. I'll reply by email."
                : "Something went wrong. Please try again, or email me directly."}
            </p>
          ) : null}
        </form>
      </div>
    </section>
  )
}
