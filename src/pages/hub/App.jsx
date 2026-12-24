import { useEffect, useRef, useState } from 'react'
import { motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import DotField from '../../shared/dots.jsx'

// `mark` is set in the company's own headline face, cut down to these letters by scripts/wordmarks.py.
// `size` is the type size that makes the mark about 82% of the page wide, in vw.
const SITES = [
  { id: 'nortiq', mark: 'Nortiq', size: 27, kind: 'Software outsourcing', how: 'Swiss poster grid, a block for each engineer, a live rate calculator', bg: 'oklch(97.5% 0.005 90)', fg: 'oklch(19% 0.022 266)' },
  { id: 'orvo', mark: 'orvo', size: 32, kind: 'Smartphones', how: 'A three.js phone that turns, zooms and comes apart as you scroll', bg: 'oklch(14% 0.048 264)', fg: 'oklch(95% 0.016 250)' },
  { id: 'gravon', mark: 'GRAVON', size: 21, kind: 'Industrial robots', how: 'A blueprint that turns into the machine, an arm that follows your pointer', bg: 'oklch(35% 0.105 256)', fg: 'oklch(97% 0.012 240)' },
  { id: 'hinoma', mark: 'Hinoma', size: 25, kind: 'Ceramics, English and Japanese', how: 'three.js pottery: a jar to glaze, a bowl thrown and fired on scroll', bg: 'oklch(94.5% 0.01 76)', fg: 'oklch(19% 0.024 52)' },
  { id: 'sootfox', mark: 'Sootfox', size: 18, kind: 'Game studio', how: 'Stickers you can drag, a playable round, a vinyl fox that watches you', bg: 'oklch(87.6% 0.179 119)', fg: 'oklch(21% 0.011 81)' },
  { id: 'corsara', mark: 'CORSARA', size: 14.5, kind: 'Supercars', how: 'A car that rises out of its own laser scan, a showroom you walk through sideways', bg: 'oklch(15% 0.004 285)', fg: 'oklch(94% 0.012 85)' },
  { id: 'shiosai', mark: 'Shiosai', size: 28, kind: 'Japanese restaurant', how: 'An eight-seat counter whose whole page turns with the season', bg: 'oklch(17.5% 0.012 55)', fg: 'oklch(93% 0.018 82)' },
  { id: 'sekitei', mark: 'sekitei', size: 25, kind: 'Karesansui gardens', how: 'A bed of lit gravel that you rake with the pointer', bg: 'oklch(92.5% 0.008 90)', fg: 'oklch(26% 0.008 150)' },
  { id: 'zenkai', mark: 'zenkai', size: 25, kind: 'Radio-controlled cars', how: 'Take the wheel, set a lap time, then take the car apart', bg: 'oklch(68% 0.215 41)', fg: 'oklch(21% 0.012 265)' },
]

function Shot({ id, sizes, eager = false, className = '' }) {
  const set = (ext) => [480, 960, 1440].map((w) => `./previews/${id}-${w}.${ext} ${w}w`).join(', ')
  return (
    <picture className={`block ${className}`}>
      <source type="image/avif" srcSet={set('avif')} sizes={sizes} />
      <source type="image/webp" srcSet={set('webp')} sizes={sizes} />
      <img src={`./previews/${id}-960.webp`} alt="" width="1440" height="810" loading={eager ? 'eager' : 'lazy'} decoding="async" className="block h-auto w-full" />
    </picture>
  )
}

/** Three slow columns made of the nine first screens, leaning back behind the headline. */
function Wall() {
  const cols = [0, 1, 2].map((c) => SITES.filter((_, i) => i % 3 === c))
  return (
    <div className="wall" aria-hidden="true">
      <div className="wall-in">
        {cols.map((col, c) => (
          <div key={c} className="wall-col" style={{ '--t': `${[64, 82, 72][c]}s`, '--dir': c === 1 ? 'reverse' : 'normal' }}>
            {[...col, ...col].map((s, i) => (
              <Shot key={i} id={s.id} eager={i < 3} sizes="(min-width: 768px) 34vw, 60vw" className="wall-shot" />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function Hero({ onStart }) {
  return (
    <header className="relative flex min-h-[100svh] flex-col justify-end overflow-hidden">
      <Wall />
      <div className="wrap relative pb-[clamp(2.5rem,6vw,5rem)]">
        <h1 className="text-[clamp(2.6rem,10.2vw,10rem)] font-semibold leading-[0.9] tracking-[-0.05em]">
          <span className="line"><span>Nine companies,</span></span>
          <span className="line"><span style={{ animationDelay: '0.09s' }}>nine interfaces</span></span>
        </h1>
        <div className="mt-8 flex flex-wrap items-end justify-between gap-6">
          <p className="max-w-[44ch] text-[1.1rem] text-ink/80">Landing pages for nine invented companies. Each one has its own type, colour, layout and way of moving.</p>
          <button type="button" onClick={onStart} className="start">
            See the first
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M9 3v12M3 9l6 6 6-6" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  )
}

// Each company's panel has its own movement in the dots: rows, rings, drifts, a sea.
const FIELDS = [
  (u, v, t) => 0.5 + 0.5 * Math.sin(u * 14 - t),
  (u, v, t) => 0.5 + 0.5 * Math.sin(v * 9 + Math.sin(u * 6 + t * 0.6) * 1.4 - t),
  (u, v) => (Math.round(u * 60) % 4 === 0 || Math.round(v * 34) % 4 === 0 ? 0.9 : 0.25),
  (u, v, t) => 0.5 + 0.5 * Math.sin(Math.hypot(u - 0.5, v - 1) * 24 - t),
  (u, v, t) => 0.5 + 0.5 * Math.sin((u + v) * 12 + t),
  (u, v, t) => 0.5 + 0.5 * Math.sin(u * 5 + t * 1.6 + Math.sin(v * 9)),
  (u, v, t) => v * (0.6 + 0.5 * Math.sin(u * 9 + v * 14 - t * 1.2)),
  (u, v, t) => 0.5 + 0.5 * Math.sin(Math.hypot((u - 0.72) * 1.8, v - 0.4) * 34 - t * 0.6),
  (u, v, t) => 0.5 + 0.5 * Math.sin((u - v) * 16 - t * 2.4),
]

function Panel({ s, i, pos, on, onFocus, onOpen }) {
  const reduce = useReducedMotion()
  const [mx, my] = [useMotionValue(0), useMotionValue(0)]
  const tilt = { stiffness: 120, damping: 18 }
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-7, 7]), tilt)
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [5, -5]), tilt)
  const lean = (e) => {
    if (e.pointerType !== 'mouse') return
    mx.set(e.clientX / innerWidth - 0.5)
    my.set(e.clientY / innerHeight - 0.5)
  }
  // `pos` counts panels: i - 1 when this one starts to rise, i when it fills the screen, i + 1 when it is covered.
  const scale = useTransform(pos, [i, i + 1], [1, i === SITES.length - 1 ? 1 : 0.93])
  const shade = useTransform(pos, [i, i + 1], [0, i === SITES.length - 1 ? 0 : 0.55])
  const shotY = useTransform(pos, [i - 0.8, i + 0.15], ['34%', '0%'])
  const markX = useTransform(pos, [i - 1, i], ['7%', '0%'])
  return (
    <li className="sticky top-0 h-[100svh] overflow-hidden bg-ground">
      <motion.div className="h-full" style={reduce ? undefined : { scale }}>
        <a href={`./${s.id}/`} className="panel" style={{ '--bg': s.bg, '--fg': s.fg }} aria-label={`${s.mark}: ${s.kind}. ${s.how}`} onFocus={onFocus} onPointerMove={reduce ? undefined : lean} onClick={(e) => onOpen(e, s)}>
          {on && <DotField size={(u, v, t, near) => 0.25 + 0.5 * FIELDS[i](u, v, t) + near * 0.9} colors={[`color-mix(in oklab, ${s.fg} 17%, ${s.bg})`]} gap={24} max={0.2} reach={240} className="absolute inset-0 h-full w-full" />}
          <div className="wrap flex items-start justify-between gap-6 pt-[clamp(1.25rem,3svh,2rem)] text-[clamp(0.95rem,1.1vw,1.1rem)]">
            <p className="font-semibold">{s.kind}</p>
            <p className="max-w-[34ch] text-right opacity-75 max-md:hidden">{s.how}</p>
          </div>
          <motion.p className="mark" style={{ fontFamily: `wm-${s.id}`, fontSize: `min(${s.size}vw, ${s.size * 1.55}svh)`, ...(reduce ? {} : { x: markX }) }}>
            {s.mark}
          </motion.p>
          <motion.div className="screen" style={reduce ? undefined : { y: shotY, rotateX, rotateY, transformPerspective: 1300 }}>
            <Shot id={s.id} sizes="(min-width: 768px) 66vw, 90vw" />
          </motion.div>
          <span className="open">
            Open the site
            <svg width="20" height="20" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true">
              <path d="M4 14h19M16 6l8 8-8 8" />
            </svg>
          </span>
        </a>
      </motion.div>
      <motion.div className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: reduce ? 0 : shade }} aria-hidden="true" />
    </li>
  )
}

export default function App() {
  const list = useRef(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: list, offset: ['start start', 'end end'] })
  const { scrollY } = useScroll()
  // Runs from -1, one screen above the list, so that the first panel gets its entrance too.
  const pos = useTransform(() => {
    const p = scrollYProgress.get()
    const y = scrollY.get() // read on every run, or the transform stops following it
    if (p > 0 || !list.current) return p * (SITES.length - 1)
    return Math.max(-1, (y - list.current.offsetTop) / window.innerHeight)
  })
  const [now, setNow] = useState(-1)
  useMotionValueEvent(pos, 'change', (v) => setNow(v < -0.5 ? -1 : Math.round(v)))
  const [curtain, setCurtain] = useState(null)

  // Panels are sticky, so a plain #anchor would not find them once they are stacked.
  const goTo = (i, smooth = true) => {
    const h = list.current.offsetHeight / SITES.length
    window.scrollTo({ top: list.current.offsetTop + i * h, behavior: smooth && !reduce ? 'smooth' : 'instant' })
  }
  // The company's colour floods the screen, then its page opens on the same colour.
  const open = (e, s) => {
    if (reduce || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return
    e.preventDefault()
    const { href } = e.currentTarget
    const key = !e.clientX && !e.clientY // opened from the keyboard
    setCurtain({ bg: s.bg, x: key ? innerWidth / 2 : e.clientX, y: key ? innerHeight / 2 : e.clientY })
    setTimeout(() => (window.location.href = href), 480)
  }
  useEffect(() => {
    const back = (e) => e.persisted && setCurtain(null)
    window.addEventListener('pageshow', back)
    return () => window.removeEventListener('pageshow', back)
  }, [])

  return (
    <>
      <Hero onStart={() => goTo(0)} />
      <main>
        <ol ref={list} className="relative">
          {SITES.map((s, i) => (
            <Panel key={s.id} s={s} i={i} pos={pos} on={Math.abs(i - now) < 2} onFocus={(e) => e.currentTarget.matches(':focus-visible') && goTo(i, false)} onOpen={open} />
          ))}
        </ol>
      </main>
      <nav aria-label="Companies" className={`rail ${now < 0 ? 'rail-off' : ''}`} style={{ color: SITES[Math.max(0, now)].fg }} inert={now < 0}>
        {SITES.map((s, i) => (
          <button key={s.id} type="button" onClick={() => goTo(i)} aria-current={i === now ? 'true' : undefined} aria-label={s.mark}>
            <span className="rail-name">{s.mark}</span>
            <span className="rail-tick" />
          </button>
        ))}
      </nav>
      <footer className="relative bg-ground">
        <div className="wrap py-14 text-[0.9rem] text-muted">
          <p className="max-w-[70ch]">Every company, person, product and figure on these pages is fictional. The contact forms are simulations and send nothing. Photographs come from Wikimedia Commons under open licences and are credited on each page.</p>
        </div>
      </footer>
      {curtain && <div className="curtain" style={{ background: curtain.bg, '--x': `${curtain.x}px`, '--y': `${curtain.y}px` }} aria-hidden="true" />}
    </>
  )
}
