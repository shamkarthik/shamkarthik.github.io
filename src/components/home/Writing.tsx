import type { CSSProperties } from "react"
import { useEffect, useState } from "react"
import { profile } from "../../data/site"

interface Article {
  title: string
  link: string
  pubDate: string
}

export default function Writing() {
  const [articles, setArticles] = useState<Article[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()

    const load = () => {
      fetch(
        "https://api.rss2json.com/v1/api.json?rss_url=https://medium.com/feed/@shamkarthik88",
        { signal: controller.signal },
      )
        .then((response) => response.json())
        .then((data) => {
          if (cancelled) return
          if (Array.isArray(data.items) && data.items.length > 0) {
            setArticles(
              data.items.slice(0, 3).map((item: Article) => ({
                title: item.title,
                link: item.link,
                pubDate: item.pubDate,
              })),
            )
          } else {
            setFailed(true)
          }
        })
        .catch(() => {
          if (!cancelled) setFailed(true)
        })
    }

    const supportsIdle = typeof window.requestIdleCallback === "function"
    const idle = supportsIdle
      ? window.requestIdleCallback(load, { timeout: 3000 })
      : window.setTimeout(load, 1500)

    return () => {
      cancelled = true
      controller.abort()
      if (supportsIdle && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idle)
      } else {
        window.clearTimeout(idle)
      }
    }
  }, [])

  return (
    <section id="writing" className="section">
      <div className="shell">
        <div className="section-head">
          <div>
            <p className="mono" data-reveal>
              Writing
            </p>
            <h2 data-reveal style={{ "--reveal-delay": "60ms" } as CSSProperties}>
              Notes on <em>building</em>
            </h2>
          </div>
          <a className="mono" href={profile.medium} target="_blank" rel="noopener noreferrer">
            Medium ↗
          </a>
        </div>

        <div className="writing-list" style={{ minHeight: 190 }}>
          {articles === null && !failed && (
            <p className="mono" style={{ paddingBlock: 24 }}>
              Loading the latest posts…
            </p>
          )}

          {articles?.map((article) => (
            <a
              key={article.link}
              className="writing-item"
              href={article.link}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="writing-date">
                {new Date(article.pubDate).toLocaleDateString("en-GB", {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
              </span>
              <span className="writing-title">{article.title}</span>
              <span className="writing-arrow" aria-hidden="true">
                ↗
              </span>
            </a>
          ))}

          {failed && (
            <a
              className="writing-item"
              href={profile.medium}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="writing-date">Medium</span>
              <span className="writing-title">Read the writing on Medium</span>
              <span className="writing-arrow" aria-hidden="true">
                ↗
              </span>
            </a>
          )}
        </div>
      </div>
    </section>
  )
}
