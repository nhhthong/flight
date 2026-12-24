import { useEffect, useRef, useState } from 'react'
import { motion, useInView, useReducedMotion, animate } from 'motion/react'

const EASE = [0.22, 1, 0.36, 1]

/** Fades a block up once, the first time it enters the viewport. */
export function Reveal({ children, delay = 0, y = 28, className = '', as = 'div', ...rest }) {
  const reduce = useReducedMotion()
  const Tag = motion[as] ?? motion.div
  if (reduce) {
    const Plain = as
    return (
      <Plain className={className} {...rest}>
        {children}
      </Plain>
    )
  }
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -12% 0px' }}
      transition={{ duration: 0.8, delay, ease: EASE }}
      {...rest}
    >
      {children}
    </Tag>
  )
}

/** Splits a headline into words that rise out of a mask. */
export function RiseText({ text, className = '', delay = 0, stagger = 0.045, once = true }) {
  const reduce = useReducedMotion()
  const words = text.split(' ')
  if (reduce) return <span className={className}>{text}</span>
  return (
    <span className={className} aria-label={text}>
      {words.map((w, i) => (
        <span key={i} aria-hidden="true" className="inline-block overflow-hidden pb-[0.14em] -mb-[0.14em] align-bottom">
          <motion.span
            className="inline-block"
            initial={{ y: '110%' }}
            whileInView={{ y: 0 }}
            viewport={{ once }}
            transition={{ duration: 0.9, delay: delay + i * stagger, ease: EASE }}
          >
            {w}
            {i < words.length - 1 ? ' ' : ''}
          </motion.span>
        </span>
      ))}
    </span>
  )
}

/** Counts up to `to` when it scrolls into view. */
export function Counter({ to, decimals = 0, duration = 1.6, prefix = '', suffix = '', className = '' }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '0px 0px -10% 0px' })
  const reduce = useReducedMotion()
  const fmt = (v) =>
    prefix + v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix
  const [val, setVal] = useState(fmt(reduce ? to : 0))
  useEffect(() => {
    if (!inView || reduce) return
    const controls = animate(0, to, { duration, ease: EASE, onUpdate: (v) => setVal(fmt(v)) })
    return () => controls.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, to])
  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {val}
    </span>
  )
}

/** State for a contact form that only simulates sending. Nothing leaves the browser. */
export function useMockForm() {
  const [state, setState] = useState('idle') // idle | sending | sent
  const [ticket, setTicket] = useState('')
  const onSubmit = (e) => {
    e.preventDefault()
    if (state !== 'idle') return
    setState('sending')
    setTimeout(() => {
      setTicket(String(Math.floor(10000 + Math.random() * 89999)))
      setState('sent')
    }, 1300)
  }
  const reset = () => setState('idle')
  return { state, ticket, onSubmit, reset }
}

/** Endless horizontal strip. Pauses on hover and under reduced motion. */
export function Marquee({ children, speed = 40, reverse = false, className = '' }) {
  return (
    <div className={`mq overflow-hidden ${className}`}>
      <div
        className="mq-track flex w-max"
        style={{ animationDuration: `${speed}s`, animationDirection: reverse ? 'reverse' : 'normal' }}
      >
        <div className="flex shrink-0 items-center">{children}</div>
        <div className="flex shrink-0 items-center" aria-hidden="true">
          {children}
        </div>
      </div>
    </div>
  )
}

const SITES = [
  { id: 'nortiq', name: 'Nortiq', kind: 'Software outsourcing', dot: '#2a3fd0' },
  { id: 'orvo', name: 'Orvo', kind: 'Smartphones', dot: '#7cc4f2' },
  { id: 'gravon', name: 'Gravon', kind: 'Industrial robots', dot: '#eef3fb' },
  { id: 'hinoma', name: 'Hinoma', kind: 'Ceramics, EN / JP', dot: '#c9a27c' },
  { id: 'sootfox', name: 'Sootfox', kind: 'Game studio', dot: '#e0218a' },
  { id: 'corsara', name: 'Corsara', kind: 'Supercars', dot: '#f2d34a' },
  { id: 'shiosai', name: 'Shiosai', kind: 'Japanese dining', dot: '#d9502f' },
  { id: 'sekitei', name: 'Sekitei', kind: 'Dry gardens', dot: '#5f8a57' },
  { id: 'zenkai', name: 'Zenkai', kind: 'RC cars, drivable', dot: '#ff5a1f' },
]
export { SITES }

/**
 * Menu button and drop-down for narrow screens. Goes inside a fixed or sticky header, which the
 * panel hangs from. `className` says when to hide it; `panelClassName` and `linkClassName` style it.
 */
export function MobileMenu({ links, label = 'Menu', className = 'md:hidden', panelClassName = '', linkClassName = '' }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const close = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [open])
  return (
    <div className={className}>
      <button type="button" className="grid h-[42px] w-[42px] place-items-center" aria-expanded={open} aria-label={label} onClick={() => setOpen((o) => !o)}>
        <svg width="22" height="22" viewBox="0 0 22 22" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d={open ? 'M4 4l14 14M18 4L4 18' : 'M2 7h18M2 15h18'} />
        </svg>
      </button>
      {open && (
        <nav aria-label={label} className={`absolute inset-x-0 top-full border-y py-3 shadow-xl ${panelClassName}`}>
          <div className="wrap grid gap-1">
            {links.map(([h, l]) => (
              <a key={h} href={h} onClick={() => setOpen(false)} className={`py-2.5 text-[1.5rem] ${linkClassName}`}>
                {l}
              </a>
            ))}
          </div>
        </nav>
      )}
    </div>
  )
}

/**
 * Small floating switcher that moves between the demo sites. On phones it is an icon in the right
 * corner, clear of the left-aligned buttons; `phoneLeft` is for a page that uses that corner itself.
 */
export function SiteSwitcher({ current, dark = false, phoneLeft = false }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    const close = (e) => {
      if (e.key === 'Escape' || (e.type === 'pointerdown' && !ref.current?.contains(e.target))) setOpen(false)
    }
    window.addEventListener('keydown', close)
    window.addEventListener('pointerdown', close)
    return () => {
      window.removeEventListener('keydown', close)
      window.removeEventListener('pointerdown', close)
    }
  }, [])
  const shell = dark
    ? 'bg-[#1d1e23]/95 text-white border-white/20 backdrop-blur-xl'
    : 'bg-black/80 text-white border-black/10 backdrop-blur-xl'
  return (
    <div ref={ref} className={`fixed bottom-4 z-[90] flex flex-col sm:left-4 sm:right-auto sm:items-start ${phoneLeft ? 'left-4 items-start' : 'right-4 items-end'} font-[system-ui,sans-serif] text-[13px] leading-none`}>
      {open && (
        <div className={`mb-2 max-h-[70svh] w-64 overflow-y-auto rounded-2xl border p-1.5 shadow-2xl ${shell}`}>
          <a href="../" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 hover:bg-white/10">
            <span className="grid h-2 w-2 place-items-center rounded-full bg-white" />
            All nine sites
          </a>
          {SITES.map((s) => (
            <a
              key={s.id}
              href={`../${s.id}/`}
              aria-current={s.id === current ? 'page' : undefined}
              className={`flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 hover:bg-white/10 ${
                s.id === current ? 'bg-white/10' : ''
              }`}
            >
              <span className="flex items-center gap-2.5">
                <span className="h-2 w-2 rounded-full" style={{ background: s.dot }} />
                {s.name}
              </span>
              <span className="opacity-55">{s.kind}</span>
            </a>
          ))}
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`flex h-11 w-11 items-center justify-center gap-2 rounded-full border shadow-xl sm:w-auto sm:px-4 transition-transform active:scale-95 ${shell}`}
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
          <rect width="6" height="6" rx="1.5" />
          <rect x="8" width="6" height="6" rx="1.5" opacity=".6" />
          <rect y="8" width="6" height="6" rx="1.5" opacity=".6" />
          <rect x="8" y="8" width="6" height="6" rx="1.5" opacity=".35" />
        </svg>
        <span className="sr-only sm:not-sr-only">Switch site</span>
      </button>
    </div>
  )
}

/** Tracks which section id is currently in view, for nav highlights. */
export function useActiveSection(ids) {
  const [active, setActive] = useState(ids[0])
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => e.isIntersecting && setActive(e.target.id))
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )
    ids.forEach((id) => {
      const el = document.getElementById(id)
      if (el) io.observe(el)
    })
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return active
}

/**
 * A real photograph, served small: AVIF first, WebP behind it, three widths, and the box
 * reserved before the bytes arrive so nothing shifts. `manifest` is the page's slice of photos.json.
 * Everything loads lazily except the one photo a page marks `priority` (its first screen).
 */
export function Photo({ manifest, name, alt, sizes = '100vw', priority = false, className = '', imgClassName = '', style, base = '../photos/' }) {
  const p = manifest[name]
  if (!p) return null
  const set = (ext, widths) => widths.map((w) => `${base}${p.dir}/${name}-${w}.${ext} ${w}w`).join(', ')
  const last = p.widths[p.widths.length - 1]
  return (
    <picture className={`block overflow-hidden ${className}`} style={{ backgroundColor: p.color, ...style }}>
      <source type="image/avif" srcSet={set('avif', p.widths)} sizes={sizes} />
      <source type="image/webp" srcSet={set('webp', p.webp)} sizes={sizes} />
      <img
        src={`${base}${p.dir}/${name}-${last}.webp`}
        alt={alt}
        width={p.w}
        height={p.h}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        decoding="async"
        className={`h-full w-full object-cover ${imgClassName}`}
        style={p.pos ? { objectPosition: p.pos } : undefined}
      />
    </picture>
  )
}

/** The photographers behind a page's pictures, as the licences ask. */
export function PhotoCredits({ manifest, className = '' }) {
  const seen = new Set()
  const list = Object.values(manifest).filter((p) => !seen.has(p.page) && seen.add(p.page))
  return (
    <details className={className}>
      <summary className="cursor-pointer">Photo credits ({list.length})</summary>
      <ul className="mt-3 grid gap-1.5">
        {list.map((p) => (
          <li key={p.page}>
            <a href={p.page} rel="noreferrer" className="underline underline-offset-2">
              {p.title}
            </a>{' '}
            by {p.author}, {p.license}, via Wikimedia Commons. Cropped and resized.
          </li>
        ))}
      </ul>
    </details>
  )
}
