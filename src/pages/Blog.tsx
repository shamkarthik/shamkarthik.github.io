import { useEffect, useState } from "react"

interface Article {
  title: string
  link: string
  pubDate: string
  description: string
  categories: string[]
}

export default function Blog() {
  const [articles, setArticles] = useState<Article[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    fetch(
      "https://api.rss2json.com/v1/api.json?rss_url=https://medium.com/feed/@shamkarthik88",
      { signal: controller.signal },
    )
      .then((response) => response.json())
      .then((data) => {
        if (data.items) setArticles(data.items)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
    return () => controller.abort()
  }, [])

  return (
    <div className="page">
      <div className="shell" style={{ maxWidth: 900 }}>
        <p className="mono">Writing</p>
        <h1 className="page-title" style={{ marginTop: 16 }}>
          Notes on <em>building</em>
        </h1>
        <p className="mt-4 max-w-[52ch] text-[17px] leading-relaxed text-paper-dim">
          On-device AI, mobile engineering and the gap between a demo and production.
          Published on Medium.
        </p>

        <div className="mt-12 border-t border-line">
          {loading && <p className="mono py-6">Loading articles…</p>}

          {!loading && articles.length === 0 && (
            <p className="py-6 text-[15.5px] text-paper-dim">
              No articles loaded right now.{" "}
              <a className="text-copper" href="https://medium.com/@shamkarthik88">
                Read on Medium ↗
              </a>
            </p>
          )}

          {articles.map((article) => (
            <a
              key={article.link}
              href={article.link}
              target="_blank"
              rel="noopener noreferrer"
              className="group block border-b border-line py-7"
            >
              <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="mono">
                  {new Date(article.pubDate).toLocaleDateString("en-GB", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                </span>
                {article.categories.slice(0, 3).map((category) => (
                  <span key={category} className="work-tag">
                    {category}
                  </span>
                ))}
              </div>
              <h2 className="font-display text-2xl leading-tight text-paper transition-colors group-hover:text-copper">
                {article.title}
              </h2>
              <p className="mt-2 line-clamp-2 max-w-[62ch] text-[15.5px] leading-relaxed text-paper-dim">
                {article.description.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 220)}…
              </p>
              <span className="mono mt-3 inline-block">Read on Medium ↗</span>
            </a>
          ))}
        </div>

        <a
          className="mono mt-10 inline-block hover:text-paper"
          href="https://medium.com/@shamkarthik88"
          target="_blank"
          rel="noopener noreferrer"
        >
          View all on Medium ↗
        </a>
      </div>
    </div>
  )
}
