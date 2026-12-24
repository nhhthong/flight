import { useEffect, useRef, useState } from 'react'
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'motion/react'

// `mark` is set in the company's own headline face, cut down to these letters by scripts/wordmarks.py.
// `size` is the type size that makes the mark about 82% of the page wide, in vw.
const SITES = [
  { id: 'nortiq', mark: 'Nortiq', size: 27, kind: 'Software outsourcing', how: 'Swiss poster grid, type as the picture, a live rate calculator', bg: 'oklch(97.5% 0.005 90)', fg: 'oklch(19% 0.022 266)' },
  { id: 'orvo', mark: 'orvo', size: 32, kind: 'Smartphones', how: 'Scroll-driven scenes: a phone that turns, a 10x zoom, a sideways tour', bg: 'oklch(14% 0.048 264)', fg: 'oklch(95% 0.016 250)' },
  { id: 'gravon', mark: 'GRAVON', size: 21, kind: 'Industrial robots', how: 'A blueprint sheet with a robot arm that moves as you scroll', bg: 'oklch(35% 0.105 256)', fg: 'oklch(97% 0.012 240)' },
  { id: 'hinoma', mark: 'Hinoma', size: 25, kind: 'Ceramics, English and Japanese', how: 'three.js pottery: a jar to glaze, a bowl thrown and fired on scroll', bg: 'oklch(94.5% 0.01 76)', fg: 'oklch(19% 0.024 52)' },
  { id: 'sootfox', mark: 'Sootfox', size: 18, kind: 'Game studio', how: 'Die-cut stickers you can drag, a playable round, the crew as a party', bg: 'oklch(87.6% 0.179 119)', fg: 'oklch(21% 0.011 81)' },
  { id: 'corsara', mark: 'CORSARA', size: 14.5, kind: 'Supercars', how: 'A showroom you walk through sideways, a head-to-head and a finance calculator', bg: 'oklch(15% 0.004 285)', fg: 'oklch(94% 0.012 85)' },
  { id: 'shiosai', mark: 'Shiosai', size: 28, kind: 'Japanese restaurant', how: 'An eight-seat counter whose whole page turns with the season', bg: 'oklch(17.5% 0.012 55)', fg: 'oklch(93% 0.018 82)' },
  { id: 'sekitei', mark: 'sekitei', size: 25, kind: 'Karesansui gardens', how: 'A bed of lit gravel that you rake with the pointer', bg: 'oklch(92.5% 0.008 90)', fg: 'oklch(26% 0.008 150)' },
  { id: 'zenkai', mark: 'zenkai', size: 25, kind: 'Radio-controlled cars', how: 'three.js: take the wheel and set a lap time', bg: 'oklch(68% 0.215 41)', fg: 'oklch(21% 0.012 265)' },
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

function Panel({ s, i, pos, onFocus, onOpen }) {
  const reduce = useReducedMotion()
  // `pos` counts panels: i - 1 when this one starts to rise, i when it fills the screen, i + 1 when it is covered.
  const scale = useTransform(pos, [i, i + 1], [1, i === SITES.length - 1 ? 1 : 0.93])
  const shade = useTransform(pos, [i, i + 1], [0, i === SITES.length - 1 ? 0 : 0.55])
  const shotY = useTransform(pos, [i - 0.8, i + 0.15], ['34%', '0%'])
  const markX = useTransform(pos, [i - 1, i], ['7%', '0%'])
  return (
    <li className="sticky top-0 h-[100svh] overflow-hidden bg-ground">
      <motion.div className="h-full" style={reduce ? undefined : { scale }}>
        <a href={`./${s.id}/`} className="panel" style={{ '--bg': s.bg, '--fg': s.fg }} aria-label={`${s.mark}: ${s.kind}. ${s.how}`} onFocus={onFocus} onClick={(e) => onOpen(e, s)}>
          <div className="wrap flex items-start justify-between gap-6 pt-[clamp(1.25rem,3svh,2rem)] text-[clamp(0.95rem,1.1vw,1.1rem)]">
            <p className="font-semibold">{s.kind}</p>
            <p className="max-w-[34ch] text-right opacity-75 max-md:hidden">{s.how}</p>
          </div>
          <motion.p className="mark" style={{ fontFamily: `wm-${s.id}`, fontSize: `min(${s.size}vw, ${s.size * 1.55}svh)`, ...(reduce ? {} : { x: markX }) }}>
            {s.mark}
          </motion.p>
          <motion.div className="screen" style={reduce ? undefined : { y: shotY }}>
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
            <Panel key={s.id} s={s} i={i} pos={pos} onFocus={(e) => e.currentTarget.matches(':focus-visible') && goTo(i, false)} onOpen={open} />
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
