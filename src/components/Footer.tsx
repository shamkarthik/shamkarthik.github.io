import { Link } from "react-router-dom"
import { profile } from "../data/site"

export default function Footer() {
  return (
    <footer className="footer">
      <div className="shell footer-inner">
        <span>© {new Date().getFullYear()} Sham Karthik S</span>
        <div className="footer-links">
          <Link to="/blog">Blog</Link>
          <Link to="/contributions">Contributions</Link>
          <a href={profile.github} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
          <a href={profile.linkedin} target="_blank" rel="noopener noreferrer">
            LinkedIn
          </a>
          <a href={`mailto:${profile.email}`}>Email</a>
        </div>
        <span>React · 2D canvas · no animation library</span>
      </div>
    </footer>
  )
}
