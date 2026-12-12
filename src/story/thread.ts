const TAU = Math.PI * 2
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const smooth = (t: number) => t * t * (3 - 2 * t)

type RGB = string
const COPPER: RGB = "209,138,86"
const PAPER: RGB = "241,236,226"

interface Track {
  el: HTMLElement
  start: number
  end: number
}

interface RendererOptions {
  onActChange?: (index: number) => void
}

function rgba(rgb: RGB, a: number) {
  return `rgba(${rgb},${a})`
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

/**
 * One fixed canvas, one rAF loop, one continuous signal line.
 *
 * The five chapter scenes sit as stations on a single vertical thread. Scroll
 * pans a virtual "camera" down that thread, so the line and the scenes move
 * together instead of fading in and out independently. Everything is gated:
 * no work while off-screen, no work while the tab is hidden, one static frame
 * for reduced motion.
 */
export class ThreadRenderer {
  private ctx: CanvasRenderingContext2D
  private dpr = 1
  private w = 0
  private h = 0
  private tracks: Track[] = []
  private progresses: number[] = []
  private camera = 0
  private targetCamera = 0
  private alpha = 0
  private targetAlpha = 0
  private scrollY = 0
  private raf = 0
  private last = 0
  private time = 0
  private reduced = false
  private mobile = false
  private inView = false
  private io: IntersectionObserver | null = null
  private resizeObserver: ResizeObserver | null = null
  private onActChange?: (index: number) => void
  private lastReported = -1

  private canvas: HTMLCanvasElement
  private story: HTMLElement

  constructor(canvas: HTMLCanvasElement, story: HTMLElement, options: RendererOptions = {}) {
    this.canvas = canvas
    this.story = story
    const ctx = canvas.getContext("2d", { alpha: true })
    if (!ctx) throw new Error("Canvas 2D is not available")
    this.ctx = ctx
    this.onActChange = options.onActChange
    this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    this.measure()
    this.resize()
    this.io = new IntersectionObserver(
      (entries) => {
        this.inView = entries.some((e) => e.isIntersecting)
        this.inView ? this.play() : this.pause()
      },
      { rootMargin: "240px 0px" },
    )
    this.io.observe(story)
    this.resizeObserver = new ResizeObserver(() => this.measure())
    this.resizeObserver.observe(story)
    window.addEventListener("resize", this.onResize)
    window.addEventListener("scroll", this.onScroll, { passive: true })
    document.addEventListener("visibilitychange", this.onVisibility)
    if (document.fonts?.ready) document.fonts.ready.then(() => this.measure())
    this.renderStatic()
  }

  destroy() {
    this.pause()
    this.io?.disconnect()
    this.resizeObserver?.disconnect()
    window.removeEventListener("resize", this.onResize)
    window.removeEventListener("scroll", this.onScroll)
    document.removeEventListener("visibilitychange", this.onVisibility)
  }

  private onResize = () => {
    this.measure()
    this.resize()
    this.renderStatic()
  }

  private onScroll = () => {
    if (!this.inView) return
    this.scrollY = window.scrollY
    if (this.reduced) {
      this.compute()
      this.camera = this.targetCamera
      this.alpha = this.targetAlpha
      this.draw(true)
      return
    }
    if (!this.raf) this.raf = requestAnimationFrame(this.frame)
  }

  private onVisibility = () => {
    if (document.hidden) this.pause()
    else if (this.inView) this.play()
  }

  private measure() {
    const tracks = Array.from(this.story.querySelectorAll<HTMLElement>("[data-act]"))
    const vh = window.innerHeight
    this.tracks = tracks.map((el) => {
      const rect = el.getBoundingClientRect()
      const top = rect.top + window.scrollY
      return { el, start: top, end: top + rect.height - vh }
    })
    this.scrollY = window.scrollY
  }

  private resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    this.w = window.innerWidth
    this.h = window.innerHeight
    this.mobile = this.w < 900
    this.canvas.width = Math.round(this.w * this.dpr)
    this.canvas.height = Math.round(this.h * this.dpr)
    this.canvas.style.width = `${this.w}px`
    this.canvas.style.height = `${this.h}px`
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
  }

  private play() {
    if (!this.inView || document.hidden) return
    this.time = performance.now() / 1000
    if (!this.raf) this.raf = requestAnimationFrame(this.frame)
  }

  private pause() {
    if (this.raf) cancelAnimationFrame(this.raf)
    this.raf = 0
  }

  private frame = (ts: number) => {
    this.raf = 0
    if (!this.inView || document.hidden) return
    const now = ts / 1000
    const dt = this.last ? Math.min(now - this.last, 0.08) : 0.016
    this.last = now
    this.time += dt
    this.scrollY = window.scrollY
    this.compute()
    const cameraEase = 1 - Math.exp(-dt * 15)
    const alphaEase = 1 - Math.exp(-dt * 11)
    this.camera += (this.targetCamera - this.camera) * cameraEase
    this.alpha += (this.targetAlpha - this.alpha) * alphaEase
    this.draw()
    if (!this.reduced) this.raf = requestAnimationFrame(this.frame)
  }

  private compute() {
    const y = this.scrollY
    const vh = this.h
    const tracks = this.tracks
    const n = tracks.length

    this.progresses = tracks.map((track) =>
      clamp01((y - track.start) / Math.max(1, track.end - track.start)),
    )

    if (n === 0) {
      this.targetAlpha = 0
      this.targetCamera = 0
      return
    }

    const first = tracks[0].start
    const lastEnd = tracks[n - 1].end
    const span = Math.max(1, lastEnd - first)

    const fadeIn = clamp01((y - (first - vh * 0.9)) / (vh * 0.9))
    const fadeOut = clamp01((lastEnd + vh * 0.45 - y) / (vh * 0.45))
    this.targetAlpha = fadeIn * fadeOut

    const g = clamp01((y - first) / span)
    if (n === 1) {
      this.targetCamera = 0
    } else {
      const centers = tracks.map((track) => ((track.start + track.end) / 2 - first) / span)
      let camera = 0
      if (g >= centers[n - 1]) {
        camera = n - 1
      } else if (g > centers[0]) {
        let i = 0
        while (i < n - 2 && g > centers[i + 1]) i++
        const f = (g - centers[i]) / Math.max(1e-4, centers[i + 1] - centers[i])
        camera = i + smooth(clamp01(f))
      }
      this.targetCamera = camera
    }

    const idx = Math.round(this.targetCamera)
    if (idx !== this.lastReported && this.targetAlpha > 0.2) {
      this.lastReported = idx
      this.onActChange?.(idx)
    }
  }

  private renderStatic() {
    this.compute()
    this.camera = this.targetCamera
    this.alpha = this.targetAlpha
    this.draw(true)
  }

  private draw(staticFrame = false) {
    const { ctx, w, h } = this
    ctx.clearRect(0, 0, w, h)
    if (this.alpha < 0.012 || this.tracks.length === 0) return

    const n = this.tracks.length
    const mobile = this.mobile
    const spacing = h * (mobile ? 0.5 : 0.66)
    const cx = mobile ? w * 0.5 : w * 0.72
    const anchorY = mobile ? h * 0.34 : h * 0.5
    const amp = mobile ? w * 0.06 : w * 0.038
    const t = staticFrame ? 0 : this.time
    const base = this.alpha
    const camera = this.camera
    const pathX = (u: number) => cx + Math.sin(u * 1.55) * amp
    const pathY = (u: number) => anchorY + (u - camera) * spacing

    /* ambient dust — cheap parallax depth */
    ctx.save()
    for (let i = 0; i < 12; i++) {
      const seed = i * 127.1
      const x = (Math.sin(seed) * 0.5 + 0.5) * w
      const drift = (((i * 137 + camera * spacing * 0.28) % (h + 160)) + h + 160) % (h + 160)
      const y = drift - 80
      const a = (0.028 + ((i * 37) % 10) / 340) * base
      ctx.fillStyle = rgba(PAPER, a)
      ctx.fillRect(x, y, 1.3, 1.3)
    }
    ctx.restore()

    /* the thread: untravelled path first, then the copper signal behind the head */
    const uTop = camera - anchorY / spacing - 0.8
    const uBottom = camera + (h - anchorY) / spacing + 0.8
    const step = 0.05

    ctx.save()
    ctx.strokeStyle = rgba(PAPER, 0.1 * base)
    ctx.lineWidth = 1
    ctx.beginPath()
    let firstPoint = true
    for (let u = uTop; u <= uBottom; u += step) {
      const x = pathX(u)
      const y = pathY(u)
      if (firstPoint) {
        ctx.moveTo(x, y)
        firstPoint = false
      } else {
        ctx.lineTo(x, y)
      }
    }
    ctx.stroke()
    ctx.restore()

    const copper = ctx.createLinearGradient(0, Math.max(0, anchorY - spacing * 2.8), 0, anchorY)
    copper.addColorStop(0, rgba(COPPER, 0.04))
    copper.addColorStop(0.55, rgba(COPPER, 0.34))
    copper.addColorStop(1, rgba(COPPER, 0.95))

    /* a live wire: the travelled path crackles, the rest stays quiet */
    const flicker = staticFrame ? 1 : 0.84 + 0.16 * Math.sin(t * 2.7)
    const crackle = (u: number) => {
      const gate = Math.max(0, 1 - Math.abs(u - camera) / 1.9)
      return Math.sin(u * 41 + t * 8.6) * 1.5 * gate * gate
    }
    const wireOffset = staticFrame ? () => 0 : crackle
    const trace = (from: number, to: number) => {
      ctx.beginPath()
      let first = true
      for (let u = from; u <= to; u += step) {
        const x = pathX(u) + wireOffset(u)
        const y = pathY(u)
        if (first) {
          ctx.moveTo(x, y)
          first = false
        } else {
          ctx.lineTo(x, y)
        }
      }
      ctx.stroke()
    }

    ctx.save()
    ctx.globalAlpha = base * flicker
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.strokeStyle = rgba(COPPER, 0.07)
    ctx.lineWidth = 5
    trace(uTop, camera)
    ctx.strokeStyle = rgba(COPPER, 0.22)
    ctx.lineWidth = 2.4
    trace(uTop, camera)
    ctx.strokeStyle = copper
    ctx.lineWidth = 1.3
    trace(uTop, camera)
    ctx.restore()

    /* scenes riding the thread */
    const radius = mobile
      ? Math.min(w * 0.52, h * 0.24)
      : Math.min(w * 0.185, h * 0.29)
    const sceneBase = base * (mobile ? 0.92 : 1)

    for (let i = 0; i < n; i++) {
      const dist = Math.abs(i - camera)
      const fade = smooth(clamp01(1 - dist / 1.08))
      if (fade < 0.015) continue
      const sx = pathX(i)
      const sy = pathY(i)
      const p = this.progresses[i] ?? 0
      const r = radius * (0.93 + 0.07 * fade)
      const a = sceneBase * fade

      switch (i) {
        case 0:
          this.drawSense(sx, sy, r, p, a)
          break
        case 1:
          this.drawThink(sx, sy, r, p, t, a)
          break
        case 2:
          this.drawBuild(sx, sy, r, p, a)
          break
        case 3:
          this.drawShip(sx, sy, r, p, t, a)
          break
        default:
          this.drawNow(sx, sy, r, p, t, a)
      }
    }

    /* station nodes + pulses + head */
    ctx.save()
    ctx.globalAlpha = base
    for (let i = 0; i < n; i++) {
      if (Math.abs(i - camera) > 2.5) continue
      const x = pathX(i)
      const y = pathY(i)
      const lit = camera >= i - 0.25
      ctx.strokeStyle = rgba(COPPER, lit ? 0.45 : 0.16)
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(x, y, 5.5, 0, TAU)
      ctx.stroke()
      ctx.fillStyle = rgba(lit ? COPPER : PAPER, lit ? 0.9 : 0.28)
      ctx.beginPath()
      ctx.arc(x, y, 1.7, 0, TAU)
      ctx.fill()
    }

    if (!staticFrame) {
      for (let k = 0; k < 3; k++) {
        const f = (t * 0.085 + k / 3) % 1
        const u = camera - f * 2.6
        const env = Math.sin(f * Math.PI) ** 1.4
        if (env < 0.02) continue
        const sx = pathX(u) + crackle(u)
        const sy = pathY(u)
        if (sy < -30 || sy > h + 30) continue

        /* short comet tail riding the wire */
        ctx.strokeStyle = rgba(PAPER, 0.6 * env)
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.moveTo(sx, sy)
        const u2 = u + 0.09
        ctx.lineTo(pathX(u2) + crackle(u2), pathY(u2))
        ctx.stroke()

        const sparkGlow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 11)
        sparkGlow.addColorStop(0, rgba(COPPER, 0.5 * env))
        sparkGlow.addColorStop(1, rgba(COPPER, 0))
        ctx.fillStyle = sparkGlow
        ctx.beginPath()
        ctx.arc(sx, sy, 11, 0, TAU)
        ctx.fill()
        ctx.fillStyle = rgba(PAPER, 0.9 * env)
        ctx.beginPath()
        ctx.arc(sx, sy, 1.5, 0, TAU)
        ctx.fill()
      }
    }

    const hx = pathX(camera)
    const headPulse = staticFrame ? 0 : Math.sin(t * 3.4)
    const glowR = 25 + headPulse * 4
    const glow = ctx.createRadialGradient(hx, anchorY, 0, hx, anchorY, glowR)
    glow.addColorStop(0, rgba(COPPER, 0.3))
    glow.addColorStop(0.45, rgba(COPPER, 0.1))
    glow.addColorStop(1, rgba(COPPER, 0))
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.arc(hx, anchorY, glowR, 0, TAU)
    ctx.fill()
    ctx.strokeStyle = rgba(COPPER, 0.55)
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(hx, anchorY, 5, 0, TAU)
    ctx.stroke()
    ctx.strokeStyle = rgba(COPPER, 0.18)
    ctx.beginPath()
    ctx.arc(hx, anchorY, 9 + headPulse * 1.2, 0, TAU)
    ctx.stroke()
    ctx.fillStyle = rgba(PAPER, 0.95)
    ctx.beginPath()
    ctx.arc(hx, anchorY, 1.9, 0, TAU)
    ctx.fill()
    ctx.restore()
  }

  private drawSense(cx: number, cy: number, r: number, p: number, a: number) {
    const { ctx } = this
    const fw = r * 2.1
    const fh = r * 1.5
    const x = cx - fw / 2
    const y = cy - fh / 2

    ctx.save()
    ctx.strokeStyle = rgba(PAPER, 0.16)
    ctx.lineWidth = 1
    const corner = 16
    ctx.beginPath()
    for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      const ox = x + sx * fw
      const oy = y + sy * fh
      ctx.moveTo(ox + (sx ? -corner : corner), oy)
      ctx.lineTo(ox, oy)
      ctx.lineTo(ox, oy + (sy ? -corner : corner))
    }
    ctx.globalAlpha = a * (0.16 + 0.84 * clamp01(p * 1.4))
    ctx.stroke()

    ctx.beginPath()
    ctx.rect(x, y, fw, fh)
    ctx.clip()
    ctx.strokeStyle = rgba(PAPER, 0.05)
    ctx.beginPath()
    for (let ly = y + 8; ly < y + fh; ly += 11) {
      ctx.moveTo(x, ly)
      ctx.lineTo(x + fw, ly)
    }
    ctx.stroke()

    const scan = y + fh * clamp01(p * 1.15)
    ctx.fillStyle = rgba(COPPER, 0.05)
    ctx.fillRect(x, scan - 26, fw, 26)
    ctx.fillStyle = rgba(COPPER, 0.7)
    ctx.fillRect(x, scan, fw, 1)
    ctx.restore()

    const ew = r * 1.5
    const eh = r * 0.78
    ctx.save()
    ctx.globalAlpha = a * (0.14 + 0.86 * clamp01(p * 1.2))
    ctx.strokeStyle = rgba(PAPER, 0.45)
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(cx - ew / 2, cy)
    ctx.bezierCurveTo(cx - ew * 0.22, cy - eh, cx + ew * 0.22, cy - eh, cx + ew / 2, cy)
    ctx.bezierCurveTo(cx + ew * 0.22, cy + eh, cx - ew * 0.22, cy + eh, cx - ew / 2, cy)
    ctx.stroke()

    ctx.strokeStyle = rgba(COPPER, 0.8)
    ctx.beginPath()
    ctx.arc(cx, cy, r * 0.27, 0, TAU)
    ctx.stroke()
    ctx.fillStyle = rgba(COPPER, 0.22)
    ctx.beginPath()
    ctx.arc(cx, cy, r * 0.16, 0, TAU)
    ctx.fill()
    ctx.fillStyle = rgba(PAPER, 0.7)
    ctx.beginPath()
    ctx.arc(cx, cy, r * 0.05, 0, TAU)
    ctx.fill()
    ctx.restore()
  }

  private drawThink(cx: number, cy: number, r: number, p: number, t: number, a: number) {
    const { ctx } = this
    const layers = [
      { x: -0.86, ys: [-0.45, 0, 0.45] },
      { x: -0.16, ys: [-0.55, -0.18, 0.18, 0.55] },
      { x: 0.56, ys: [-0.4, 0.05, 0.5] },
    ]
    const nodes = layers.flatMap((layer, li) =>
      layer.ys.map((ny) => ({ x: cx + layer.x * r, y: cy + ny * r, layer: li })),
    )
    const edges: [number, number][] = []
    for (let a0 = 0; a0 < 3; a0++) {
      for (let b = 0; b < 4; b++) {
        if ((a0 + b) % 2 === 0 || a0 === 0) edges.push([a0, 3 + b])
      }
    }
    for (let b = 0; b < 4; b++) {
      for (let c = 0; c < 3; c++) {
        if ((b + c) % 2 === 0 || c === 1) edges.push([3 + b, 7 + c])
      }
    }

    ctx.save()
    ctx.strokeStyle = rgba(PAPER, 0.13)
    ctx.lineWidth = 1
    ctx.beginPath()
    for (const [ea, eb] of edges) {
      ctx.moveTo(nodes[ea].x, nodes[ea].y)
      ctx.lineTo(nodes[eb].x, nodes[eb].y)
    }
    ctx.globalAlpha = a * (0.22 + 0.78 * clamp01(p * 1.6))
    ctx.stroke()

    ctx.globalAlpha = a
    const lit = p * 1.25
    nodes.forEach((node, i) => {
      const local = clamp01((lit - i / nodes.length) * 5)
      const pulse = 0.55 + 0.45 * Math.sin(t * 1.6 + i * 1.7)
      ctx.fillStyle = rgba(COPPER, 0.25 + 0.6 * local * pulse)
      ctx.beginPath()
      ctx.arc(node.x, node.y, 1.8 + local * 1.4, 0, TAU)
      ctx.fill()
      if (local > 0.5) {
        ctx.fillStyle = rgba(COPPER, 0.06 * local)
        ctx.beginPath()
        ctx.arc(node.x, node.y, 10, 0, TAU)
        ctx.fill()
      }
    })

    ctx.strokeStyle = rgba(COPPER, 0.55)
    ctx.lineWidth = 1
    for (let k = 0; k < 3; k++) {
      const edge = edges[(Math.floor(t * 0.7) + k * 7) % edges.length]
      const pos = (t * 0.42 + k * 0.31) % 1
      const ea = nodes[edge[0]]
      const eb = nodes[edge[1]]
      const px = ea.x + (eb.x - ea.x) * pos
      const py = ea.y + (eb.y - ea.y) * pos
      ctx.globalAlpha = a * Math.sin(pos * Math.PI) * 0.8
      ctx.beginPath()
      ctx.moveTo(px - (eb.x - ea.x) * 0.06, py - (eb.y - ea.y) * 0.06)
      ctx.lineTo(px, py)
      ctx.stroke()
    }
    ctx.restore()
  }

  private drawBuild(cx: number, cy: number, r: number, p: number, a: number) {
    const { ctx } = this
    const pw = r * 0.78
    const ph = pw * 1.9
    const x = cx - pw / 2
    const y = cy - ph / 2

    ctx.save()
    ctx.globalAlpha = a
    ctx.strokeStyle = rgba(PAPER, 0.16)
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(cx - r * 0.95, cy - r * 0.55)
    ctx.lineTo(cx + r * 0.95, cy - r * 0.55)
    ctx.moveTo(cx - r * 0.95, cy + r * 0.55)
    ctx.lineTo(cx + r * 0.95, cy + r * 0.55)
    ctx.stroke()
    ctx.restore()

    ctx.save()
    const reveal = 0.22 + 0.78 * clamp01(p * 1.1)
    ctx.globalAlpha = a * (0.4 + 0.6 * p)
    ctx.beginPath()
    ctx.rect(x - 2, y + ph * (1 - reveal), pw + 4, ph * reveal + 2)
    ctx.clip()
    ctx.strokeStyle = rgba(COPPER, 0.8)
    ctx.lineWidth = 1.4
    roundRect(ctx, x, y, pw, ph, pw * 0.16)
    ctx.stroke()

    const inset = pw * 0.09
    const items = [0.16, 0.42, 0.66]
    items.forEach((at, i) => {
      const local = clamp01((p * 1.5 - i * 0.18) * 2)
      ctx.globalAlpha = a * local * 0.9
      const bx = x + inset
      const by = y + ph * at
      const bw = pw - inset * 2
      ctx.fillStyle = rgba(PAPER, 0.09)
      roundRect(ctx, bx, by, bw, ph * 0.17, 3)
      ctx.fill()
      ctx.fillStyle = rgba(COPPER, i === 0 ? 0.5 : 0.22)
      roundRect(ctx, bx + 6, by + 7, bw * 0.35, 2.5, 1)
      ctx.fill()
      ctx.fillStyle = rgba(PAPER, 0.26)
      roundRect(ctx, bx + 6, by + 14, bw * 0.55, 2, 1)
      ctx.fill()
      if (i === 0) {
        ctx.fillStyle = rgba(COPPER, 0.35)
        roundRect(ctx, x + pw - inset - 22, y + ph * 0.115, 16, 6, 3)
        ctx.fill()
      }
    })
    ctx.fillStyle = rgba(PAPER, 0.2)
    roundRect(ctx, cx - pw * 0.14, y + ph - 9, pw * 0.28, 2, 1)
    ctx.fill()
    ctx.restore()
  }

  private drawShip(cx: number, cy: number, r: number, p: number, t: number, a: number) {
    const { ctx } = this
    const span = r * 1.7
    const count = 4
    const sx = cx - span / 2
    const gap = span / count

    ctx.save()
    ctx.globalAlpha = a
    ctx.strokeStyle = rgba(PAPER, 0.14)
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(sx, cy)
    ctx.lineTo(sx + span, cy)
    ctx.stroke()

    ctx.setLineDash([2, 5])
    ctx.strokeStyle = rgba(COPPER, 0.25)
    ctx.beginPath()
    ctx.moveTo(sx, cy)
    ctx.lineTo(sx + span, cy)
    ctx.stroke()
    ctx.setLineDash([])

    for (let i = 0; i <= count; i++) {
      const nx = sx + i * gap
      const local = clamp01(p * 1.6 - i * 0.12)
      ctx.fillStyle = rgba(PAPER, 0.16 + local * 0.55)
      ctx.beginPath()
      ctx.arc(nx, cy, 3.2, 0, TAU)
      ctx.fill()
      ctx.strokeStyle = rgba(COPPER, 0.18 + local * 0.4)
      ctx.beginPath()
      ctx.arc(nx, cy, 9, 0, TAU)
      ctx.stroke()
    }

    for (let k = 0; k < 3; k++) {
      const pos = (t * 0.16 + k / 3) % 1
      const px = sx + pos * span
      ctx.globalAlpha = a * Math.sin(pos * Math.PI) * 0.9
      ctx.fillStyle = rgba(COPPER, 0.9)
      ctx.beginPath()
      ctx.arc(px, cy, 1.8, 0, TAU)
      ctx.fill()
    }

    ctx.globalAlpha = a * (0.16 + 0.84 * clamp01(p * 1.3)) * 0.85
    const blocks = [0.5, 0.9, 0.7, 1.1, 0.6]
    const bw = span / (blocks.length * 1.6)
    blocks.forEach((bh, i) => {
      const bx = sx + i * (bw * 1.6) + bw * 0.3
      const height = r * 0.16 * bh
      ctx.fillStyle = rgba(PAPER, 0.05)
      ctx.strokeStyle = rgba(PAPER, 0.14)
      ctx.lineWidth = 1
      roundRect(ctx, bx, cy + r * 0.42 - height, bw, height, 2)
      ctx.fill()
      ctx.stroke()
    })
    ctx.restore()
  }

  private drawNow(cx: number, cy: number, r: number, p: number, t: number, a: number) {
    const { ctx } = this
    const s = r * 1.15
    const path = new Path2D()
    path.moveTo(cx + s * 0.3, cy - s * 0.42)
    path.bezierCurveTo(cx - s * 0.22, cy - s * 0.62, cx - s * 0.46, cy - s * 0.18, cx - s * 0.08, cy - s * 0.02)
    path.bezierCurveTo(cx + s * 0.3, cy + s * 0.12, cx + s * 0.42, cy + s * 0.42, cx - s * 0.02, cy + s * 0.5)
    path.bezierCurveTo(cx - s * 0.3, cy + s * 0.55, cx - s * 0.4, cy + s * 0.36, cx - s * 0.36, cy + s * 0.28)

    ctx.save()
    ctx.globalAlpha = a
    ctx.lineCap = "round"
    ctx.lineWidth = 1.8
    ctx.strokeStyle = rgba(COPPER, 0.9)
    ctx.setLineDash([s * 3.4, s * 3.4])
    ctx.lineDashOffset = s * 3.4 * (1 - (0.12 + 0.88 * clamp01(p * 1.15)))
    ctx.stroke(path)

    ctx.setLineDash([])
    ctx.globalAlpha = a * clamp01((p - 0.5) * 2) * 0.55
    ctx.strokeStyle = rgba(PAPER, 0.3)
    ctx.lineWidth = 1
    for (let i = 0; i < 2; i++) {
      const rr = s * (0.95 + i * 0.28)
      ctx.beginPath()
      ctx.ellipse(cx, cy, rr, rr * 0.62, -0.5 + i * 0.4, 0, TAU)
      ctx.stroke()
    }

    const angle = t * 0.35
    ctx.globalAlpha = a
    ctx.fillStyle = rgba(COPPER, 0.9)
    ctx.beginPath()
    ctx.arc(cx + Math.cos(angle) * s * 1.23, cy + Math.sin(angle) * s * 0.76, 2.6, 0, TAU)
    ctx.fill()
    ctx.restore()
  }
}
