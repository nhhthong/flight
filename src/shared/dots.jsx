import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'motion/react'

/**
 * A grid of dots on a 2D canvas. `size(u, v, t, near)` gives each dot's radius from 0 to 1, and may
 * return [radius, colourIndex]. u and v run 0..1 across the box, t is seconds, and `near` is 0..1 by
 * the pointer. `gap` is the spacing in px, unless `cols` and `rows` fix the count. It draws only while
 * on screen, and holds one still frame under reduced motion.
 */
export default function DotField({ size, colors = ['currentColor'], gap = 22, cols = 0, rows = 0, max = 0.5, reach = 170, className = '' }) {
  const ref = useRef(null)
  const fn = useRef(size)
  fn.current = size
  const reduce = useReducedMotion()
  const key = colors.join()
  useEffect(() => {
    const c = ref.current
    const x = c.getContext('2d')
    const ink = colors.map((v) => (v === 'currentColor' ? getComputedStyle(c).color : v.startsWith('--') ? getComputedStyle(c).getPropertyValue(v) : v))
    const m = { x: -9999, y: -9999, tx: -9999, ty: -9999 }
    let W, H, nx, ny, raf = 0, on = false
    const fit = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      W = c.clientWidth
      H = c.clientHeight
      c.width = W * dpr
      c.height = H * dpr
      x.setTransform(dpr, 0, 0, dpr, 0, 0)
      nx = cols || Math.max(2, Math.round(W / gap))
      ny = rows || Math.max(2, Math.round(H / gap))
      if (!on || reduce) draw(0)
    }
    const draw = (t) => {
      x.clearRect(0, 0, W, H)
      m.x += (m.tx - m.x) * 0.14
      m.y += (m.ty - m.y) * 0.14
      const paths = ink.map(() => new Path2D())
      const sx = W / nx
      const sy = H / ny
      const r0 = Math.min(sx, sy) * max
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
          const px = (i + 0.5) * sx
          const py = (j + 0.5) * sy
          const d = Math.hypot(px - m.x, py - m.y) / reach
          const out = fn.current((i + 0.5) / nx, (j + 0.5) / ny, t, d < 1 ? (1 - d * d) ** 2 : 0)
          const [v, k] = Array.isArray(out) ? out : [out, 0]
          const r = Math.min(1.25, v) * r0
          if (r < 0.25) continue
          paths[k].moveTo(px + r, py)
          paths[k].arc(px, py, r, 0, 7)
        }
      paths.forEach((p, i) => {
        x.fillStyle = ink[i]
        x.fill(p)
      })
    }
    const loop = (now) => {
      raf = requestAnimationFrame(loop)
      draw(now / 1000)
    }
    const move = (e) => {
      if (e.pointerType !== 'mouse') return
      const b = c.getBoundingClientRect()
      m.tx = e.clientX - b.left
      m.ty = e.clientY - b.top
      if (m.x < -999) [m.x, m.y] = [m.tx, m.ty]
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(c)
    const io = new IntersectionObserver(([e]) => {
      on = e.isIntersecting
      cancelAnimationFrame(raf)
      if (on && !reduce) raf = requestAnimationFrame(loop)
    })
    io.observe(c)
    if (!reduce) window.addEventListener('pointermove', move, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      window.removeEventListener('pointermove', move)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, gap, cols, rows, max, reach, reduce])
  return <canvas ref={ref} className={`pointer-events-none ${className}`} aria-hidden="true" />
}
