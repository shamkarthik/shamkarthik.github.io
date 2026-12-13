import { lazy, Suspense } from "react"
import { Routes, Route, Navigate } from "react-router-dom"
import Navbar from "./components/Navbar"
import Footer from "./components/Footer"
import ScrollToTop from "./components/ScrollToTop"
import VoiceLauncher from "./voice/VoiceAssistant"
import Home from "./pages/Home"

const Blog = lazy(() => import("./pages/Blog"))
const Contributions = lazy(() => import("./pages/Contributions"))

export default function App() {
  return (
    <div className="relative min-h-screen">
      <Navbar />
      <main>
        <Suspense fallback={<div className="page" aria-busy="true" />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/contact" element={<Navigate to="/" replace />} />
            <Route path="/contributions" element={<Contributions />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
      <ScrollToTop />
      <VoiceLauncher />
      <Footer />
    </div>
  )
}
