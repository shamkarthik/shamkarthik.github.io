import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { HashRouter } from "react-router-dom"
import App from "./App"
import "./index.css"

document.documentElement.classList.add("js")

// Reloads always start at the hero, not at the restored scroll position.
if ("scrollRestoration" in window.history) {
  window.history.scrollRestoration = "manual"
}
window.scrollTo(0, 0)

createRoot(document.getElementById("app")!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)
