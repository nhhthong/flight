import { lazy, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { Reveal, RiseText, Counter, SiteSwitcher, useMockForm, Photo, PhotoCredits } from '../../shared/ui.jsx'
import PHOTOS from '../../shared/photos/corsara.json'
import { Stage } from '../../shared/stage.jsx'

const ScanScene = lazy(() => import('./scan.jsx'))

const eur = (n) => '€' + Math.round(n).toLocaleString('en-US')

// Figures are the makers' published ones for each model; the years, mileages and prices are invented.
const CARS = [
  { id: 'sf90', make: 'Ferrari', model: 'SF90 Stradale', year: 2022, km: 4200, price: 489000, ps: 1000, sprint: 2.5, top: 340, engine: '4.0 V8 twin-turbo, three e-motors', note: 'Assetto Fiorano pack, one owner, full Ferrari history.' },
  { id: 'svj', make: 'Lamborghini', model: 'Aventador SVJ', year: 2020, km: 7900, price: 545000, ps: 770, sprint: 2.8, top: 350, engine: '6.5 V12, naturally aspirated', note: 'One of 900 coupés. Front lift, telemetry, new Pirellis.' },
  { id: 'p720s', make: 'McLaren', model: '720S Spider', year: 2019, km: 11800, price: 228000, ps: 720, sprint: 2.9, top: 341, engine: '4.0 V8 twin-turbo', note: 'Performance trim, sports exhaust, extended warranty to 2027.' },
  { id: 'gt3rs', make: 'Porsche', model: '911 GT3 RS', year: 2023, km: 2600, price: 312000, ps: 525, sprint: 3.2, top: 296, engine: '4.0 flat-six, naturally aspirated', note: 'Weissach package, ceramic brakes, never on a circuit.' },
  { id: 'huracan', make: 'Lamborghini', model: 'Huracán Tecnica', year: 2023, km: 5100, price: 259000, ps: 640, sprint: 3.2, top: 325, engine: '5.2 V10, naturally aspirated', note: 'Rear-wheel drive, rear-wheel steer, sport seats.' },
  { id: 'pista', make: 'Ferrari', model: '488 Pista', year: 2019, km: 9300, price: 398000, ps: 720, sprint: 2.85, top: 340, engine: '3.9 V8 twin-turbo', note: 'Racing stripe, racing seats, forged wheels.' },
]

function Mark() {
  return (
    <a href="#top" className="h text-[1.15rem] tracking-[0.02em]" aria-label="Corsara, top of page">
      Corsara
    </a>
  )
}

function Nav() {
  const [open, setOpen] = useState(false)
  const links = [['#stock', 'Stock'], ['#compare', 'Compare'], ['#inspection', 'Inspection'], ['#finance', 'Finance'], ['#visit', 'Visit']]
  return (
    <header className="fixed inset-x-0 top-0 z-50 bg-night/85 backdrop-blur-md">
      <div className="wrap flex h-16 items-center justify-between">
        <Mark />
        <nav aria-label="Main" className="hidden items-center gap-9 text-[15px] font-medium text-bone-2 md:flex">
          {links.map(([h, l]) => (
            <a key={h} href={h} className="transition-colors hover:text-flare">
              {l}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <a href="#enquire" className="btn !min-h-[42px] !px-4 text-[15px]">
            Enquire
          </a>
          <button type="button" className="grid h-[42px] w-[42px] place-items-center md:hidden" aria-expanded={open} aria-label="Menu" onClick={() => setOpen((o) => !o)}>
            <svg width="22" height="22" viewBox="0 0 22 22" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d={open ? 'M4 4l14 14M18 4L4 18' : 'M2 7h18M2 15h18'} />
            </svg>
          </button>
        </div>
      </div>
      {open && (
        <nav aria-label="Mobile" className="wrap grid gap-1 border-t border-rule py-3 md:hidden">
          {links.map(([h, l]) => (
            <a key={h} href={h} onClick={() => setOpen(false)} className="h py-2.5 text-[1.5rem]">
              {l}
            </a>
          ))}
        </nav>
      )}
    </header>
  )
}

function Hero() {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const scale = useTransform(scrollYProgress, [0, 1], [1, 1.12])
  const y = useTransform(scrollYProgress, [0, 1], ['0%', '10%'])
  return (
    <section ref={ref} className="relative flex min-h-[100svh] flex-col justify-end overflow-hidden">
      <motion.div className="absolute inset-0" style={reduce ? undefined : { scale, y }}>
        <Photo manifest={PHOTOS} name="hero" alt="A green Lamborghini Aventador SVJ on a black show floor" priority sizes="100vw" className="h-full" />
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-t from-night via-night/60 to-night/20" aria-hidden="true" />
      <div className="wrap relative pb-[clamp(2.5rem,6vw,5rem)] pt-32">
        <h1 className="h max-w-[13ch] text-[clamp(2.7rem,8.6vw,8.4rem)]">
          <RiseText text="Six cars. All of them driven first." />
        </h1>
        <div className="mt-8 grid gap-6 md:grid-cols-12 md:items-end">
          <p className="max-w-[44ch] text-[1.1rem] text-bone-2 md:col-span-5">Corsara is a small, independent dealer on the Monaco harbour. We buy few cars, drive each for a week, and list only the ones we would keep.</p>
          <div className="flex flex-wrap gap-3 md:col-span-7 md:justify-end">
            <a href="#stock" className="btn">
              See the six
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M9 3v12M3 9l6 6 6-6" />
              </svg>
            </a>
            <a href="#visit" className="btn btn-line">
              Book a viewing
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ stock */

function Spec({ k, v, unit }) {
  return (
    <div className="border-t border-rule pt-3">
      <dt className="label">{k}</dt>
      <dd className="num mt-1 text-[clamp(1.5rem,2.6vw,2.3rem)] leading-none">
        {v}
        <span className="ml-1 text-[0.5em] font-medium text-muted">{unit}</span>
      </dd>
    </div>
  )
}

/** One car as a block of its own: the layout for phones, and for anyone who asked for less motion. */
function CarBlock({ c, i, onPick }) {
  return (
    <li className="car wrap grid gap-7">
      <Reveal>
        <Photo manifest={PHOTOS} name={c.id} alt={`${c.make} ${c.model}`} sizes="92vw" className="car-photo aspect-[16/10]" />
      </Reveal>
      <Reveal delay={0.08}>
        <CarFacts c={c} i={i} onPick={onPick} />
      </Reveal>
    </li>
  )
}

function CarFacts({ c, i, onPick }) {
  return (
    <>
      <p className="label">
        {String(i + 1).padStart(2, '0')} / {c.make} / {c.year} / {c.km.toLocaleString('en-US')} km
      </p>
      <h3 className="h mt-3 text-[clamp(2rem,4.6vw,5rem)]">{c.model}</h3>
      <p className="mt-4 max-w-[38ch] text-bone-2">{c.note}</p>
      <dl className="mt-7 grid max-w-[34rem] grid-cols-3 gap-x-5">
        <Spec k="Power" v={c.ps} unit="PS" />
        <Spec k="0 to 100" v={c.sprint} unit="s" />
        <Spec k="Top speed" v={c.top} unit="km/h" />
      </dl>
      <p className="mt-4 text-[0.95rem] text-bone-2">{c.engine}</p>
      <div className="mt-7 flex max-w-[34rem] flex-wrap items-center justify-between gap-4">
        <p className="num text-[1.9rem] leading-none">{eur(c.price)}</p>
        <a href="#enquire" onClick={() => onPick(c.id)} className="btn">
          Enquire about this car
        </a>
      </div>
    </>
  )
}

/** A bay of the showroom. The photo drifts against the wall as the bay slides past. */
function Bay({ c, i, pos, onPick, onFocus }) {
  const x = useTransform(pos, [i - 1, i + 1], ['-9%', '9%'])
  const facts = useTransform(pos, [i - 0.6, i - 0.12, i + 0.12, i + 0.6], [0, 1, 1, 0])
  return (
    <li className="bay relative h-full w-screen shrink-0 overflow-hidden" onFocus={onFocus}>
      <motion.div className="absolute inset-y-0 left-[24%] right-[-10%]" style={{ x }}>
        <Photo manifest={PHOTOS} name={c.id} alt={`${c.make} ${c.model}`} sizes="90vw" className="h-full" />
      </motion.div>
      <div className="bay-shade absolute inset-0" aria-hidden="true" />
      <motion.div className="wrap relative flex h-full flex-col justify-center pb-24 pt-20" style={{ opacity: facts }}>
        <div>
          <CarFacts c={c} i={i} onPick={onPick} />
        </div>
      </motion.div>
    </li>
  )
}

/** The stock as a room walked through sideways: scrolling down moves along the wall. */
function Showroom({ onPick }) {
  const ref = useRef(null)
  const last = CARS.length - 1
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const eased = useSpring(scrollYProgress, { stiffness: 220, damping: 40, mass: 0.4 })
  const pos = useTransform(eased, (p) => p * last)
  const x = useTransform(pos, (p) => `${-p * 100}vw`)
  const [now, setNow] = useState(0)
  useMotionValueEvent(pos, 'change', (p) => setNow(Math.round(p)))
  const goTo = (i, behavior = 'smooth') => {
    const el = ref.current
    const top = el.getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: top + (i / last) * (el.offsetHeight - window.innerHeight), behavior })
  }
  return (
    <div ref={ref} style={{ height: `${CARS.length * 90}vh` }}>
      <div className="sticky top-0 h-screen overflow-hidden">
        <motion.ol className="flex h-full" style={{ x }}>
          {CARS.map((c, i) => (
            <Bay key={c.id} c={c} i={i} pos={pos} onPick={onPick} onFocus={(e) => e.target.matches(':focus-visible') && goTo(i, 'instant')} />
          ))}
        </motion.ol>
        <nav aria-label="Cars in the showroom" className="wrap absolute inset-x-0 bottom-6">
          <div className="grid grid-cols-6 gap-3 pl-[8.5rem] xl:pl-0">
            {CARS.map((c, i) => (
              <button key={c.id} type="button" onClick={() => goTo(i)} aria-current={i === now ? 'true' : undefined} className={`border-t-2 pb-2 pt-3 text-left text-[0.85rem] font-semibold transition-colors ${i === now ? 'border-flare text-bone' : 'border-bone/25 text-bone/60 hover:text-bone'}`}>
                {c.model}
              </button>
            ))}
          </div>
        </nav>
      </div>
    </div>
  )
}

function useWide() {
  const q = '(min-width: 1024px) and (min-height: 640px)'
  const [wide, setWide] = useState(() => matchMedia(q).matches)
  useEffect(() => {
    const m = matchMedia(q)
    const on = () => setWide(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return wide
}

function Stock({ onPick }) {
  const wide = useWide()
  const reduce = useReducedMotion()
  return (
    <section id="stock" className="pt-[clamp(4.5rem,10vw,9rem)]">
      <div className="wrap mb-[clamp(2.5rem,5vw,4.5rem)] flex flex-wrap items-end justify-between gap-6">
        <Reveal>
          <h2 className="h text-[clamp(2.2rem,8vw,8rem)]">In stock now</h2>
        </Reveal>
        <p className="max-w-[32ch] text-bone-2">Six cars, one room. {wide && !reduce ? 'Keep scrolling to walk along the wall.' : ''}</p>
      </div>
      {wide && !reduce ? (
        <Showroom onPick={onPick} />
      ) : (
        <ol className="grid gap-[clamp(4rem,8vw,7.5rem)]">
          {CARS.map((c, i) => (
            <CarBlock key={c.id} c={c} i={i} onPick={onPick} />
          ))}
        </ol>
      )}
    </section>
  )
}

/* ---------------------------------------------------------------- compare */

// `best` says which end wins; bars are drawn against the best of the six, so a full bar is the best in the room.
const ROWS = [
  { k: 'ps', l: 'Power', best: 'high', f: (v) => `${v} PS` },
  { k: 'sprint', l: '0 to 100 km/h', best: 'low', f: (v) => `${v} s` },
  { k: 'top', l: 'Top speed', best: 'high', f: (v) => `${v} km/h` },
  { k: 'km', l: 'On the clock', best: 'low', f: (v) => `${v.toLocaleString('en-US')} km` },
  { k: 'price', l: 'Price', best: 'low', f: eur },
]

function Side({ id, other, onChange, label }) {
  const c = CARS.find((x) => x.id === id)
  return (
    <div className="relative aspect-[4/3] overflow-hidden md:aspect-[16/10]">
      <AnimatePresence initial={false}>
        <motion.div key={id} className="absolute inset-0" initial={{ opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
          <Photo manifest={PHOTOS} name={id} alt={`${c.make} ${c.model}`} sizes="50vw" className="h-full" />
        </motion.div>
      </AnimatePresence>
      <div className="absolute inset-0 bg-gradient-to-t from-night via-night/30 to-transparent" aria-hidden="true" />
      <label className="absolute inset-x-0 bottom-0 grid p-[clamp(0.9rem,2.5vw,2.25rem)]">
        <span className="sr-only">{label}</span>
        <select className="h pick text-[clamp(1.05rem,3vw,2.9rem)]" value={id} onChange={(e) => onChange(e.target.value)}>
          {CARS.map((x) => (
            <option key={x.id} value={x.id} disabled={x.id === other}>
              {x.model}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

function Compare() {
  const [a, setA] = useState('sf90')
  const [b, setB] = useState('svj')
  const A = CARS.find((c) => c.id === a)
  const B = CARS.find((c) => c.id === b)
  const share = (r, v) => {
    const all = CARS.map((c) => c[r.k])
    return r.best === 'high' ? v / Math.max(...all) : Math.min(...all) / v
  }
  return (
    <section id="compare" className="py-[clamp(4.5rem,10vw,9rem)]" aria-labelledby="compare-h">
      <div className="wrap">
        <Reveal>
          <h2 id="compare-h" className="h text-[clamp(2.2rem,8vw,8rem)]">Head to head</h2>
        </Reveal>
      </div>
      <div className="mt-[clamp(2rem,4vw,3.5rem)] grid grid-cols-2 gap-1">
        <Side id={a} other={b} onChange={setA} label="Left car" />
        <Side id={b} other={a} onChange={setB} label="Right car" />
      </div>
      <dl className="wrap mt-8" aria-live="polite">
        {ROWS.map((r) => {
          const [va, vb] = [A[r.k], B[r.k]]
          const win = va === vb ? 0 : (r.best === 'high') === va > vb ? -1 : 1
          return (
            <div key={r.k} className="grid grid-cols-2 gap-x-1 border-t border-rule py-5 first:border-t-0">
              <dt className="label col-span-2 mb-3 text-center">{r.l}</dt>
              {[[va, -1], [vb, 1]].map(([v, side]) => (
                <dd key={side} className={`grid gap-2.5 ${side < 0 ? 'pr-3 text-right' : 'pl-3'}`}>
                  <span className={`num text-[clamp(1.2rem,2.8vw,2.4rem)] leading-none ${win === side ? 'text-flare' : ''}`}>{r.f(v)}</span>
                  <span className={`flex h-1.5 bg-night-3 ${side < 0 ? 'justify-end' : ''}`} aria-hidden="true">
                    <span className={`h-full transition-[width] duration-700 ease-out ${win === side ? 'bg-flare' : 'bg-bone-2'}`} style={{ width: `${share(r, v) * 100}%` }} />
                  </span>
                </dd>
              ))}
            </div>
          )
        })}
      </dl>
    </section>
  )
}

/* ------------------------------------------------------------- inspection */

const CHECKS = [
  ['Paint', 'Depth read on every panel. A repaint is listed, with the panel named.'],
  ['Drivetrain', 'Compression, clutch wear and gearbox adaption values, printed and filed.'],
  ['History', 'Every service stamp checked with the workshop that made it.'],
  ['Road', 'A week and at least 400 km with one of us, on the Col de Turini and in town.'],
]

const STEPS = [
  ['1 to 40', 'The body, scanned', 'Sixty thousand points, compared with the maker\'s drawing to 0.2 mm. Filler and a bent frame show up here.'],
  ['41 to 118', 'Paint and glass', 'Depth of paint on every panel, date codes on every window.'],
  ['119 to 212', 'Everything that opens', 'Hinges, seals, wiring and what sits under them. Then a week on the road.'],
]

function Inspection() {
  const ref = useRef(null)
  const [i, setI] = useState(0)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  useMotionValueEvent(scrollYProgress, 'change', (p) => setI(p < 0.36 ? 0 : p < 0.55 ? 1 : 2))
  return (
    <section id="inspection" className="bg-night-2">
      <div ref={ref} className="relative h-[340vh]">
        <div className="sticky top-0 h-[100svh] overflow-hidden">
          <Stage className="absolute inset-0" label="A sports car appearing out of its own laser scan, then opening its doors, bonnet and engine cover">
            {(live) => <ScanScene live={live} progress={scrollYProgress} />}
          </Stage>
          <div className="wrap pointer-events-none relative flex h-full items-end pb-[max(5.5rem,9svh)] md:pb-[8svh]" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={i} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.25 }} className="max-w-[30rem]">
                <p className="label">Checks {STEPS[i][0]}</p>
                <h3 className="h mt-2 text-[clamp(1.6rem,3vw,2.6rem)]">{STEPS[i][1]}</h3>
                <p className="mt-3 text-bone-2">{STEPS[i][2]}</p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
      <div className="wrap grid gap-12 py-[clamp(4.5rem,10vw,9rem)] md:grid-cols-12">
        <div className="md:col-span-6">
          <Reveal>
            <h2 className="h text-[clamp(2.1rem,5vw,4.4rem)]">We turn down four cars in five</h2>
            <p className="mt-5 max-w-[46ch] text-bone-2">A supercar can look perfect and still hide a hard life. So before a car is listed it gets 212 checks and a week on the road. Most do not pass.</p>
          </Reveal>
          <dl className="mt-10 grid grid-cols-3 gap-5">
            {[[212, '', 'checks per car'], [400, '', 'km driven by us'], [21, '%', 'of cars accepted']].map(([n, s, l]) => (
              <div key={l} className="border-t border-rule pt-4">
                <dd className="num text-[clamp(2rem,4.6vw,3.9rem)] leading-none text-flare">
                  <Counter to={n} suffix={s} />
                </dd>
                <dt className="label mt-2">{l}</dt>
              </div>
            ))}
          </dl>
          <Reveal delay={0.1}>
            <Photo manifest={PHOTOS} name="detail" alt="The tail and rear wheel of a blue McLaren 720S Spider" sizes="(min-width: 768px) 46vw, 92vw" className="mt-10 aspect-[16/9]" />
          </Reveal>
        </div>
        <ol className="md:col-span-5 md:col-start-8 md:pt-3">
          {CHECKS.map(([k, v], i) => (
            <Reveal as="li" key={k} delay={i * 0.06} className="grid grid-cols-[3rem_1fr] gap-4 border-t border-rule py-6 last:border-b">
              <p className="num text-muted">0{i + 1}</p>
              <div>
                <h3 className="h text-[1.5rem]">{k}</h3>
                <p className="mt-2 text-bone-2">{v}</p>
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------- finance */

function Finance({ pick, onPick }) {
  const car = CARS.find((c) => c.id === pick)
  const [dep, setDep] = useState(30)
  const [months, setMonths] = useState(48)
  const rate = 0.059 / 12
  const loan = car.price * (1 - dep / 100)
  const monthly = (loan * rate) / (1 - Math.pow(1 + rate, -months))
  return (
    <section id="finance" className="wrap py-[clamp(4.5rem,10vw,9rem)]">
      <div className="grid gap-12 md:grid-cols-12">
        <Reveal className="md:col-span-5">
          <h2 className="h text-[clamp(2.1rem,5vw,4.4rem)]">What it costs a month</h2>
          <p className="mt-5 max-w-[42ch] text-bone-2">A plain loan at 5.9% a year, no balloon at the end. Move the sliders. The figure is a guide, not an offer.</p>
        </Reveal>
        <div className="md:col-span-6 md:col-start-7">
          <label className="grid gap-1">
            <span className="label">Car</span>
            <select className="field" value={pick} onChange={(e) => onPick(e.target.value)}>
              {CARS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.make} {c.model}, {eur(c.price)}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-7 grid gap-1">
            <span className="flex justify-between">
              <span className="label">Deposit</span>
              <span className="num">{dep}% · {eur((car.price * dep) / 100)}</span>
            </span>
            <input type="range" min="10" max="70" step="5" value={dep} onChange={(e) => setDep(+e.target.value)} />
          </label>
          <label className="mt-5 grid gap-1">
            <span className="flex justify-between">
              <span className="label">Term</span>
              <span className="num">{months} months</span>
            </span>
            <input type="range" min="12" max="72" step="12" value={months} onChange={(e) => setMonths(+e.target.value)} />
          </label>
          <div className="mt-8 flex flex-wrap items-end justify-between gap-5 border-t border-rule pt-6" aria-live="polite">
            <p>
              <span className="label block">Monthly</span>
              <span className="num text-[clamp(2.6rem,6vw,4.6rem)] leading-none text-flare">{eur(monthly)}</span>
            </p>
            <p className="text-right text-[0.95rem] text-muted">
              Borrowed {eur(loan)}
              <br />
              Interest in total {eur(monthly * months - loan)}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ visit */

function Visit({ pick, onPick }) {
  const form = useMockForm()
  const car = CARS.find((c) => c.id === pick)
  return (
    <section id="visit" className="bg-bone text-night">
      <div className="wrap grid gap-12 py-[clamp(4.5rem,10vw,9rem)] md:grid-cols-12">
        <div className="md:col-span-5">
          <h2 className="h text-[clamp(2.1rem,5vw,4.4rem)]">Come and sit in it</h2>
          <p className="mt-5 max-w-[42ch]">The showroom holds six cars and one coffee machine. Viewings are by appointment, one client at a time, and a test drive needs a day's notice.</p>
          <dl className="mt-9 grid gap-5 text-[1.05rem]">
            {[['Where', '14 Quai des Lamparos, Port Hercule, Monaco'], ['When', 'Tuesday to Saturday, 10:00 to 18:30'], ['Phone', '+377 00 00 14 14']].map(([k, v]) => (
              <div key={k} className="grid grid-cols-[5rem_1fr] gap-4 border-t border-night/20 pt-4">
                <dt className="label !text-night/60">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div id="enquire" className="scroll-mt-24 bg-night p-[clamp(1.5rem,3.5vw,3rem)] text-bone md:col-span-6 md:col-start-7">
          {form.state === 'sent' ? (
            <div role="status">
              <p className="label">Reference {form.ticket}</p>
              <h3 className="h mt-3 text-[2rem]">We will hold the {car.model} for you</h3>
              <p className="mt-3 text-bone-2">This is a demo page, so nothing was sent. A real enquiry would get a call from us within a working day.</p>
              <button type="button" className="btn mt-7" onClick={form.reset}>
                Send another
              </button>
            </div>
          ) : (
            <form onSubmit={form.onSubmit} className="grid gap-6">
              <h3 className="h text-[1.7rem]">Enquire</h3>
              <label className="grid gap-1">
                <span className="label">Car</span>
                <select className="field" value={pick} onChange={(e) => onPick(e.target.value)}>
                  {CARS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.make} {c.model}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid gap-6 sm:grid-cols-2">
                <label className="grid gap-1">
                  <span className="label">Name</span>
                  <input className="field" name="name" autoComplete="name" required />
                </label>
                <label className="grid gap-1">
                  <span className="label">Phone or email</span>
                  <input className="field" name="contact" required />
                </label>
              </div>
              <fieldset>
                <legend className="label">I would like</legend>
                <div className="mt-3 flex flex-wrap gap-2">
                  {['A viewing', 'A test drive', 'A part-exchange value'].map((t, i) => (
                    <label key={t} className="flex min-h-[46px] cursor-pointer items-center gap-2.5 px-4 shadow-[inset_0_0_0_1.5px_var(--color-rule)] has-[:checked]:bg-bone has-[:checked]:text-night">
                      <input type="radio" name="want" defaultChecked={i === 0} className="sr-only" />
                      {t}
                    </label>
                  ))}
                </div>
              </fieldset>
              <button type="submit" className="btn mt-2" disabled={form.state === 'sending'}>
                {form.state === 'sending' ? 'Sending…' : `Ask about the ${car.model}`}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="wrap grid gap-8 pb-28 pt-14 text-[0.9rem] text-muted md:grid-cols-12">
      <p className="h text-[1.4rem] text-bone md:col-span-4">Corsara</p>
      <div className="md:col-span-7 md:col-start-6">
        <p>Corsara is an invented dealer. Its address, phone number, stock, mileages and prices are fictional and the form sends nothing. The makers and model names belong to their owners, who have no connection with this page. Each photograph shows a car of that model, not a car for sale.</p>
        <p className="mt-4">
          3D model: <a href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept" rel="noreferrer" className="underline underline-offset-2">
            Car Concept
          </a>{' '}
          by Khronos Group and Unity Fan, CC BY 4.0, recoloured and with its logos removed.
        </p>
        <PhotoCredits manifest={PHOTOS} className="mt-4" />
      </div>
    </footer>
  )
}

export default function App() {
  const [pick, setPick] = useState(CARS[0].id)
  return (
    <>
      <Nav />
      <main id="top">
        <Hero />
        <Stock onPick={setPick} />
        <Compare />
        <Inspection />
        <Finance pick={pick} onPick={setPick} />
        <Visit pick={pick} onPick={setPick} />
      </main>
      <Footer />
      <SiteSwitcher current="corsara" dark />
    </>
  )
}
