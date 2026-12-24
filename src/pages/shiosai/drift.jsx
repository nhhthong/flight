import { useEffect, useRef } from 'react'

const R = (a, b) => a + Math.random() * (b - a)

// How each season moves: count at 1440 px wide, fall and sway speed in px/s, size in px.
const KINDS = {
  spring: { n: 46, fall: [26, 62], sway: 34, size: [6, 13], colors: ['#f7d3dc', '#fbe6ea', '#efb6c5'] },
  summer: { n: 30, fall: [-9, 9], sway: 26, size: [2, 4], colors: ['#d8f27a'] },
  autumn: { n: 26, fall: [38, 82], sway: 52, size: [10, 19], colors: ['#c2411f', '#de7a24', '#a52a1c', '#d9a02f'] },
  winter: { n: 120, fall: [22, 74], sway: 16, size: [1.2, 3.6], colors: ['#ffffff'] },
}

const petal = new Path2D('M0 -1C.75 -.7 .8 .35 0 1C-.8 .35 -.75 -.7 0 -1Z')
// A maple leaf, five pointed lobes and a stem.
const leaf = new Path2D('M0 -1L.2 -.5L.55 -.68L.48 -.28L.98 -.2L.58 .1L.7 .42L.2 .34L.05 .5L.05 1L-.05 1L-.05 .5L-.2 .34L-.7 .42L-.58 .1L-.98 -.2L-.48 -.28L-.55 -.68L-.2 -.5Z')

/** What is in the air: blossom, fireflies, maple leaves or snow. Runs only while it is on screen. */
export default function Drift({ season }) {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current
    const x = c.getContext('2d')
    const k = KINDS[season]
    let W, H, raf, last
    let dots = []
    const make = (anywhere) => ({
      x: R(-0.05, 1.05) * W,
      y: anywhere ? R(0, H) : -30,
      v: R(...k.fall),
      s: R(...k.size),
      p: R(0, 7),
      w: R(0.4, 1.2),
      spin: R(-1.4, 1.4),
      c: k.colors[Math.floor(Math.random() * k.colors.length)],
    })
    const fit = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      W = c.clientWidth
      H = c.clientHeight
      c.width = W * dpr
      c.height = H * dpr
      x.setTransform(dpr, 0, 0, dpr, 0, 0)
      dots = Array.from({ length: Math.round(k.n * Math.min(1.3, Math.max(0.45, W / 1440))) }, () => make(true))
    }
    const draw = (now) => {
      raf = requestAnimationFrame(draw)
      const dt = Math.min(0.05, (now - (last ?? now)) / 1000)
      last = now
      const t = now / 1000
      x.clearRect(0, 0, W, H)
      dots.forEach((d, i) => {
        d.y += d.v * dt
        d.x += Math.sin(t * d.w + d.p) * k.sway * dt - (season === 'summer' ? 0 : 9 * dt)
        if (d.y > H + 30 || d.y < -40 || d.x < -40) dots[i] = make(season === 'summer')
        x.fillStyle = d.c
        if (season === 'summer') {
          const glow = Math.max(0, Math.sin(t * d.w * 1.6 + d.p)) ** 2
          x.globalAlpha = glow * 0.16
          x.beginPath()
          x.arc(d.x, d.y, d.s * 6, 0, 7)
          x.fill()
          x.globalAlpha = glow
          x.beginPath()
          x.arc(d.x, d.y, d.s * 0.8, 0, 7)
          x.fill()
        } else if (season === 'winter') {
          x.globalAlpha = 0.35 + (d.s / 3.6) * 0.5
          x.beginPath()
          x.arc(d.x, d.y, d.s, 0, 7)
          x.fill()
        } else {
          x.globalAlpha = 0.92
          x.save()
          x.translate(d.x, d.y)
          x.rotate(t * d.spin + d.p)
          x.scale(d.s * (0.35 + 0.65 * Math.abs(Math.cos(t * d.w + d.p))), d.s) // turning over as it falls
          x.fill(season === 'spring' ? petal : leaf)
          x.restore()
        }
      })
      x.globalAlpha = 1
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(c)
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf)
      last = undefined
      if (e.isIntersecting) raf = requestAnimationFrame(draw)
    })
    io.observe(c)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
    }
  }, [season])
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />
}
