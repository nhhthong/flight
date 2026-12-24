import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { DotSea, Studio, View, slab, smooth, still, usePointer } from '../../shared/gl.jsx'
import { COLOURS } from './colours.js'

/*
 * The N9 in 3D, facing +z. It is invented, but every proportion is taken from phones on sale: the body is
 * that of a 6.7-inch Galaxy S25+ (75.8 by 158.4 mm, so one unit is 50.5 mm), and the full-width metal
 * camera bar, the aerial strips and the keys follow the iPhone 17 Pro. No maker's mark is copied.
 */
const PI = Math.PI
const W = 1.5
const H = 3.135
const T = 0.15 // 7.6 mm
const R = 0.235

const LIGHTS = [
  [-5, 2, 3, 2, 10, '#e6f1ff', 17],
  [5, 1, 2.5, 1.2, 10, '#7cc4f2', 16],
  [0, 7, 1, 8, 2.6, '#ffffff', 11],
  [-3, 1, -5, 2, 9, '#ffffff', 13],
  [4, -1, -5, 1.6, 9, '#9fd6ff', 11],
  [0, -6, 2, 9, 2, '#27406e', 4],
  // wide dim cards in front, so that metal facing the reader has something to mirror
  [-3, 4, 8, 7, 4, '#dfeaff', 2.4],
  [4, -2, 8, 5, 5, '#6f9fd8', 1],
]
// white light for the colour picker, so that sand looks like sand
const NEUTRAL = LIGHTS.map(([x, y, z, w, h, , p]) => [x, y, z, w, h, '#fff6ea', p * 0.8])

/* ------------------------------------------------------------- textures */

const canvas = (w, h, draw) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  const run = () => {
    draw(c.getContext('2d'), w, h)
    t.needsUpdate = true
  }
  run()
  document.fonts.ready.then(run) // again once Mona Sans has arrived
  return t
}
const FONT = "'Mona Sans Variable', sans-serif"

function drawScreen(x, w, h) {
  x.fillStyle = '#04060d'
  x.fillRect(0, 0, w, h)
  // a sunrise over ridges of dots, the page's own dot field seen on the glass
  let g = x.createRadialGradient(w * 0.5, h * 0.74, 0, w * 0.5, h * 0.74, h * 0.62)
  g.addColorStop(0, '#d9f1ff')
  g.addColorStop(0.16, '#7cc8f5')
  g.addColorStop(0.42, '#2a63c4')
  g.addColorStop(0.75, '#0f1f55')
  g.addColorStop(1, '#04060d')
  x.fillStyle = g
  x.fillRect(0, 0, w, h)
  for (let k = 0; k < 5; k++) {
    const y0 = h * (0.66 + k * 0.075)
    const f = (px) => y0 + Math.sin(px * 0.006 + k * 1.7) * 44 + Math.sin(px * 0.015 + k * 3) * 16
    x.beginPath()
    x.moveTo(0, h)
    for (let px = 0; px <= w; px += 8) x.lineTo(px, f(px))
    x.lineTo(w, h)
    g = x.createLinearGradient(0, y0 - 60, 0, y0 + 260)
    g.addColorStop(0, ['#2b62b5', '#1f4a98', '#163a7d', '#0e2759', '#081737'][k])
    g.addColorStop(1, '#040816')
    x.fillStyle = g
    x.fill()
    x.fillStyle = `rgba(190,228,255,${0.5 - k * 0.07})`
    for (let px = 6; px < w; px += 15)
      for (let r = 0; r < 5; r++) {
        x.beginPath()
        x.arc(px, f(px) + 12 + r * 14, 2.5 - r * 0.42, 0, 7)
        x.fill()
      }
  }
  x.textAlign = 'center'
  x.fillStyle = '#fff'
  x.globalAlpha = 0.85
  x.font = `500 30px ${FONT}`
  x.fillText('Tuesday 14 October', w / 2, 222)
  x.globalAlpha = 1
  x.font = `300 186px ${FONT}`
  x.fillText('21:08', w / 2, 398)
  x.fillStyle = 'rgba(255,255,255,.14)'
  x.beginPath()
  x.roundRect(44, h - 226, w - 88, 128, 34)
  x.fill()
  x.textAlign = 'left'
  x.fillStyle = '#fff'
  x.font = `600 28px ${FONT}`
  x.fillText('Battery 84%', 82, h - 170)
  x.globalAlpha = 0.75
  x.font = `400 25px ${FONT}`
  x.fillText('About 1 day 9 hours left', 82, h - 130)
  x.globalAlpha = 1
  x.fillRect(w / 2 - 90, h - 44, 180, 7)
  // status bar: signal, network, battery
  x.font = `600 23px ${FONT}`
  x.fillText('Orvo', 62, 55)
  for (let i = 0; i < 4; i++) x.fillRect(w - 168 + i * 9, 53 - 6 - i * 4, 6, 8 + i * 4)
  x.fillText('5G', w - 124, 55)
  x.lineWidth = 2.5
  x.strokeStyle = 'rgba(255,255,255,.6)'
  x.beginPath()
  x.roundRect(w - 86, 37, 34, 18, 5)
  x.stroke()
  x.fillRect(w - 82, 41, 21, 10)
  x.fillStyle = '#000'
  x.beginPath()
  x.arc(w / 2, 46, 17, 0, 7)
  x.fill()
}

const label = (big, small, bg, fg) => (x, w, h) => {
  x.fillStyle = bg
  x.fillRect(0, 0, w, h)
  x.fillStyle = fg
  x.font = `600 ${h * 0.19}px ${FONT}`
  x.fillText(big, w * 0.1, h * 0.46)
  x.globalAlpha = 0.65
  x.font = `500 ${h * 0.12}px ${FONT}`
  x.fillText(small, w * 0.1, h * 0.66)
  x.globalAlpha = 1
  x.beginPath()
  x.arc(w * 0.88, h * 0.16, h * 0.035, 0, 7)
  x.fill()
}

/* ------------------------------------------------------- shared geometry */

/** An outline whose corners ease into the sides, as on a real handset, where a plain arc would show a seam. */
function soft(w, h, r, Kind = THREE.Shape) {
  const pts = []
  const k = Math.min(r * 1.28, w / 2, h / 2)
  const n = 2.45
  for (const [sx, sy, from] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 0], [1, -1, 1]])
    for (let i = 0; i <= 22; i++) {
      const a = ((from ? 22 - i : i) / 22) * (PI / 2)
      pts.push(new THREE.Vector2(sx * (w / 2 - k + k * Math.cos(a) ** (2 / n)), sy * (h / 2 - k + k * Math.sin(a) ** (2 / n))))
    }
  return new Kind(pts)
}

const lathe = (pts, n = 72) => {
  const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n)
  g.rotateX(PI / 2) // the axis points out of the phone
  return smooth(g, 0.5)
}

const flatUV = (g, w, h) => {
  const { position: p, uv } = g.attributes
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5)
  return g
}

/** Fine grain, for blasted metal and etched glass. */
function grain() {
  const n = 256
  const c = document.createElement('canvas')
  c.width = c.height = n
  const x = c.getContext('2d')
  const d = x.createImageData(n, n)
  for (let i = 0; i < n * n; i++) {
    const v = 150 + Math.random() * 105
    d.data.set([v, v, v, 255], i * 4)
  }
  x.putImageData(d, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(5, 5)
  t.anisotropy = 8
  return t
}

/** A circuit board: solder mask, buses of parallel traces, vias, pads and print. */
function drawBoard(x, w, h) {
  let seed = 11
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  x.fillStyle = '#0a2a22'
  x.fillRect(0, 0, w, h)
  x.lineCap = x.lineJoin = 'round'
  for (let b = 0; b < 46; b++) {
    const [sx, sy] = [r() * w, r() * h]
    const n = 3 + Math.floor(r() * 7)
    const [l1, l2] = [60 + r() * 220, 40 + r() * 200]
    const flip = r() < 0.5
    const s = r() < 0.5 ? 1 : -1
    x.strokeStyle = r() < 0.75 ? '#15523f' : '#1c6a50'
    x.lineWidth = 2.4
    for (let i = 0; i < n; i++) {
      const o = i * 6.5
      x.beginPath()
      if (flip) {
        x.moveTo(sx, sy + o)
        x.lineTo(sx + l1 - o * 0.4 * s, sy + o)
        x.lineTo(sx + l1 + 40 - o * 0.4 * s, sy + o + 40 * s)
        x.lineTo(sx + l1 + 40 - o * 0.4 * s, sy + o + (40 + l2) * s)
      } else {
        x.moveTo(sx + o, sy)
        x.lineTo(sx + o, sy + l1 - o * 0.4 * s)
        x.lineTo(sx + o + 40 * s, sy + l1 + 40 - o * 0.4 * s)
        x.lineTo(sx + o + (40 + l2) * s, sy + l1 + 40 - o * 0.4 * s)
      }
      x.stroke()
    }
  }
  for (let i = 0; i < 520; i++) {
    const [a, b] = [r() * w, r() * h]
    x.fillStyle = '#c8a45a'
    x.beginPath()
    x.arc(a, b, 3, 0, 7)
    x.fill()
    x.fillStyle = '#06120f'
    x.beginPath()
    x.arc(a, b, 1.3, 0, 7)
    x.fill()
  }
  x.fillStyle = '#d9b468'
  for (let k = 0; k < 26; k++) {
    const [a, b] = [r() * w, r() * h]
    const m = 4 + Math.floor(r() * 8)
    for (let i = 0; i < m; i++) x.fillRect(a + i * 9, b, 5, 13)
  }
  x.fillStyle = 'rgba(230,240,235,.7)'
  x.font = `500 15px ${FONT}`
  for (let k = 0; k < 40; k++) x.fillText(`${'CRUL'[k % 4]}${100 + k * 7}`, r() * w, r() * h)
}

/** What you see down a lens: rings of coated glass, one behind the other, and two reflected softboxes. */
const drawLens = (hue) => (x, w) => {
  const c = w / 2
  const disc = (r, a, b, ox = 0, oy = 0) => {
    const g = x.createRadialGradient(c + ox, c + oy, 0, c, c, r)
    g.addColorStop(0, a)
    g.addColorStop(1, b)
    x.fillStyle = g
    x.beginPath()
    x.arc(c, c, r, 0, 7)
    x.fill()
  }
  x.clearRect(0, 0, w, w)
  disc(c, '#0b0d12', '#050608')
  for (let i = 0; i < 9; i++) {
    x.strokeStyle = i % 2 ? 'rgba(120,132,150,.24)' : 'rgba(0,0,0,.9)'
    x.lineWidth = 3
    x.beginPath()
    x.arc(c, c, c * (0.97 - i * 0.032), 0, 7)
    x.stroke()
  }
  disc(c * 0.7, `hsl(${hue} 70% 32%)`, '#04050a', -c * 0.2, -c * 0.24)
  disc(c * 0.52, `hsl(${hue + 46} 62% 38%)`, `hsl(${hue - 10} 80% 12%)`, c * 0.18, c * 0.2)
  disc(c * 0.34, `hsl(${hue + 90} 40% 16%)`, '#020308', -c * 0.06, -c * 0.1)
  disc(c * 0.17, '#000', '#010103')
  x.globalCompositeOperation = 'screen'
  const glow = (ox, oy, r, col) => {
    const g = x.createRadialGradient(c + ox, c + oy, 0, c + ox, c + oy, r)
    g.addColorStop(0, col)
    g.addColorStop(1, 'transparent')
    x.fillStyle = g
    x.fillRect(0, 0, w, w)
  }
  glow(-c * 0.3, -c * 0.36, c * 0.26, `hsl(${hue + 20} 90% 78% / .95)`)
  glow(c * 0.28, c * 0.34, c * 0.2, `hsl(${hue + 120} 70% 60% / .6)`)
  glow(c * 0.08, c * 0.12, c * 0.1, `hsl(${hue + 60} 90% 70% / .5)`)
  x.globalCompositeOperation = 'source-over'
}

let kit
function getKit() {
  if (kit) return kit
  const ring = soft(W, H, R)
  ring.holes.push(soft(W - 0.07, H - 0.07, R - 0.03, THREE.Path))
  const seal = soft(W - 0.13, H - 0.13, R - 0.06)
  seal.holes.push(soft(W - 0.18, H - 0.18, R - 0.085, THREE.Path))
  const board = new THREE.Shape([[-0.64, 0], [-0.64, 1.36], [0.64, 1.36], [0.64, 0.52], [0.12, 0.52], [0.12, 0]].map(([a, b]) => new THREE.Vector2(a, b)))
  const grainy = grain()
  kit = {
    grain: grainy,
    frame: slab(ring, T, 0.034, 8),
    front: slab(soft(W - 0.05, H - 0.05, R - 0.022), 0.03, 0.013, 6),
    back: slab(soft(W - 0.05, H - 0.05, R - 0.022), 0.036, 0.018, 7),
    seal: slab(seal, 0.02),
    screen: flatUV(new THREE.ShapeGeometry(soft(W - 0.115, H - 0.115, R - 0.055), 1), W - 0.115, H - 0.115),
    glass: new THREE.ShapeGeometry(soft(W - 0.062, H - 0.062, R - 0.028), 1),
    vapour: slab(soft(1.08, 1.55, 0.12), 0.026, 0.008),
    battery: slab(soft(0.98, 1.5, 0.06), 0.085, 0.025, 6),
    board: flatUV(slab(board, 0.022), 1.28, 2.72),
    can: slab(soft(1, 1, 0.07), 0.05, 0.012),
    box: slab(soft(1, 1, 0.1), 1, 0),
    small: new THREE.BoxGeometry(1, 1, 1),
    coil: new THREE.TorusGeometry(1, 0.0085, 6, 120),
    // camera bar: a raised block with a long soft shoulder, milled from the same metal as the frame
    bar: slab(soft(W - 0.13, 0.86, 0.25), 0.1, 0.04, 10),
    barrel: lathe([[0.186, 0], [0.186, 0.026], [0.183, 0.034], [0.176, 0.0385], [0.17, 0.0385], [0.1655, 0.034], [0.1645, 0.024]]),
    lens: new THREE.CircleGeometry(0.166, 64),
    dome: lathe([[0, 0.022], [0.02, 0.0214], [0.04, 0.0195], [0.058, 0.016], [0.074, 0.011], [0.086, 0.005], [0.092, 0]], 56),
    prism: new THREE.ShapeGeometry(soft(0.15, 0.15, 0.022), 1),
    key: (h) => slab(soft(0.062, h, 0.031), 0.026, 0.009, 5),
    port: new THREE.ShapeGeometry(soft(0.18, 0.052, 0.026), 1),
    tongue: new THREE.ShapeGeometry(soft(0.13, 0.014, 0.006), 1),
    hole: new THREE.CircleGeometry(0.0135, 20),
    tex: {
      screen: canvas(1080, 2257, (x, w, h) => {
        x.save()
        x.scale(1.5, 1.5)
        drawScreen(x, w / 1.5, h / 1.5)
        x.restore()
      }),
      lensA: canvas(256, 256, drawLens(222)),
      lensB: canvas(256, 256, drawLens(196)),
      lensC: canvas(256, 256, drawLens(262)),
      board: canvas(1024, 2176, drawBoard),
      logo: canvas(512, 160, (x, w, h) => {
        x.clearRect(0, 0, w, h)
        x.fillStyle = '#fff'
        x.textAlign = 'center'
        x.font = `500 96px ${FONT}`
        x.fillText('orvo', w / 2, 108)
      }),
      chip: canvas(256, 256, label('Helio X4', '3 nm', '#14171d', '#c9d2dd')),
      ram: canvas(256, 256, label('16 GB', 'LPDDR', '#0e1116', '#8fa3b8')),
      cell: canvas(512, 780, (x, w, h) => {
        x.fillStyle = '#101216'
        x.fillRect(0, 0, w, h)
        x.fillStyle = '#e8eef6'
        x.font = `300 104px ${FONT}`
        x.fillText('5,600', 46, 190)
        x.font = `500 34px ${FONT}`
        x.fillText('mAh, two cells', 50, 244)
        x.globalAlpha = 0.55
        x.font = `400 20px ${FONT}`
        ;['Li-ion polymer  3.89 V  21.8 Wh', 'Do not puncture, bend or heat', 'Pull the two tabs to release'].forEach((t, i) => x.fillText(t, 50, h - 160 + i * 34))
        for (let i = 0; i < 44; i++) x.fillRect(50 + i * 7, h - 236, i % 3 ? 2 : 4, 40)
        x.globalAlpha = 1
      }),
    },
  }
  kit.keys = { long: kit.key(0.4), short: kit.key(0.22), flush: kit.key(0.34) }
  return kit
}

/* ------------------------------------------------------------- the phone */

/** Blasted aluminium. Eight plastic strips cross it, where the aerials need a gap in the metal. */
function bands(shader) {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;')
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nfloat band(){vec2 q=abs(vAt.xy);float a=step(abs(q.y-1.215),.0095)*step(.6,q.x);float b=step(abs(q.x-.43),.0095)*step(1.4,q.y);return max(a,b);}')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.55,band());')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.0,band());diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.34,band());')
}

function Metal({ inner, rough = 0.42, strips = false }) {
  const k = getKit()
  return <meshStandardMaterial ref={inner} roughness={rough} metalness={1} roughnessMap={k.grain} bumpMap={k.grain} bumpScale={0.12} onBeforeCompile={strips ? bands : undefined} />
}

function Lens({ x, y, map, tele = false }) {
  const k = getKit()
  return (
    <group position={[x, y, 0.05]}>
      <mesh geometry={k.barrel}>
        <meshStandardMaterial color="#b9bec6" roughness={0.16} metalness={1} />
      </mesh>
      <mesh geometry={k.lens} position-z={0.012}>
        <meshStandardMaterial color="#07080a" roughness={0.45} metalness={0.4} />
      </mesh>
      {tele ? (
        <>
          {/* a periscope looks in through a square window at a mirror set at 45 degrees */}
          <mesh geometry={k.prism} position-z={0.014}>
            <meshStandardMaterial color="#6f7a8c" roughness={0.3} metalness={1} />
          </mesh>
          <mesh geometry={k.prism} position-z={0.016} scale={0.9}>
            <meshPhysicalMaterial color="#1b2c5e" roughness={0.06} metalness={0.92} iridescence={1} iridescenceIOR={1.7} envMapIntensity={1.7} />
          </mesh>
          <mesh geometry={k.prism} position={[0, 0.012, 0.018]} scale={[0.62, 0.3, 1]}>
            <meshBasicMaterial color="#05070d" transparent opacity={0.75} />
          </mesh>
        </>
      ) : (
        <>
          <mesh position-z={0.014}>
            <circleGeometry args={[0.112, 56]} />
            <meshBasicMaterial map={map} />
          </mesh>
          <mesh geometry={k.dome} position-z={0.0145}>
            <meshPhysicalMaterial color="#1c2f78" transparent opacity={0.34} roughness={0.03} metalness={0.4} iridescence={1} iridescenceIOR={1.8} envMapIntensity={1.8} depthWrite={false} />
          </mesh>
        </>
      )}
      {/* flat sapphire over the top */}
      <mesh geometry={k.lens} position-z={0.0345}>
        <meshPhysicalMaterial color="#9db4d8" transparent opacity={0.09} roughness={0.01} metalness={0.2} clearcoat={1} envMapIntensity={2.6} depthWrite={false} />
      </mesh>
    </group>
  )
}

/** Parts in the order they stack, front to back, with how far each travels when the phone opens. */
const SPREAD = { glass: 1.75, display: 1.25, vapour: 0.72, board: 0.3, frame: 0, battery: -0.5, seal: -0.95, back: -1.4 }

/** Parts that only show when the phone is open, in front of and inside the frame. */
function Insides({ set }) {
  const k = getKit()
  const steel = <meshStandardMaterial color="#aeb4bb" roughness={0.34} metalness={1} roughnessMap={k.grain} />
  const black = <meshStandardMaterial color="#14161a" roughness={0.55} metalness={0.25} />
  const block = (x, y, z, w, h, d, mat) => (
    <mesh key={`${x}${y}${w}`} geometry={k.box} position={[x, y, z]} scale={[w, h, d]}>
      {mat}
    </mesh>
  )
  return (
    <>
      <group ref={set('vapour')}>
        <mesh geometry={k.vapour} position={[0, 0.2, 0]}>
          <meshStandardMaterial color="#d08a5c" roughness={0.4} metalness={1} roughnessMap={k.grain} bumpMap={k.grain} bumpScale={0.3} />
        </mesh>
        {/* dimples where the two sheets are welded */}
        {Array.from({ length: 60 }, (_, i) => (
          <mesh key={i} geometry={k.hole} position={[((i % 6) - 2.5) * 0.17, 0.2 + (Math.floor(i / 6) - 4.5) * 0.145, 0.0135]}>
            <meshStandardMaterial color="#8f5532" roughness={0.5} metalness={1} />
          </mesh>
        ))}
        <mesh position={[0, 0.2, 0.0136]}>
          <ringGeometry args={[0.2, 0.206, 48]} />
          <meshStandardMaterial color="#8f5532" roughness={0.5} metalness={1} />
        </mesh>
      </group>
      <group ref={set('board')}>
        <mesh geometry={k.board} position={[0, 0.1, 0]}>
          <meshPhysicalMaterial map={k.tex.board} roughness={0.42} metalness={0.15} clearcoat={0.5} clearcoatRoughness={0.3} />
        </mesh>
        <mesh geometry={k.can} position={[-0.29, 1, 0.034]} scale={[0.52, 0.52, 1]}>
          {steel}
        </mesh>
        <mesh position={[-0.29, 1, 0.0605]}>
          <planeGeometry args={[0.38, 0.38]} />
          <meshStandardMaterial map={k.tex.chip} roughness={0.32} metalness={0.35} />
        </mesh>
        <mesh geometry={k.can} position={[0.33, 1.02, 0.03]} scale={[0.44, 0.44, 0.8]}>
          {black}
        </mesh>
        <mesh position={[0.33, 1.02, 0.0505]}>
          <planeGeometry args={[0.4, 0.4]} />
          <meshStandardMaterial map={k.tex.ram} roughness={0.32} metalness={0.35} />
        </mesh>
        {block(-0.44, 0.52, 0.03, 0.3, 0.26, 0.036, steel)}
        {block(-0.12, 0.56, 0.028, 0.22, 0.18, 0.034, black)}
        {block(-0.42, 0.24, 0.028, 0.34, 0.16, 0.034, steel)}
        {block(-0.06, 0.28, 0.026, 0.24, 0.2, 0.03, black)}
        {Array.from({ length: 34 }, (_, i) => (
          <mesh key={i} geometry={k.small} position={[-0.58 + (i % 17) * 0.072, i < 17 ? 0.7 : 1.385, 0.02]} scale={[0.036, 0.02, 0.018]}>
            <meshStandardMaterial color={i % 4 ? '#b9a07a' : '#22252b'} roughness={0.4} metalness={i % 4 ? 0.7 : 0.2} />
          </mesh>
        ))}
        {[[-0.59, 1.41], [0.59, 1.41], [0.59, 0.67], [-0.59, 0.15]].map(([x, y]) => (
          <mesh key={`${x}${y}`} position={[x, y, 0.014]} rotation-x={PI / 2}>
            <cylinderGeometry args={[0.028, 0.028, 0.018, 24]} />
            {steel}
          </mesh>
        ))}
      </group>
      <group ref={set('battery')}>
        <mesh geometry={k.battery} position={[0.12, -0.42, 0]}>
          <meshStandardMaterial color="#15171b" roughness={0.42} metalness={0.55} roughnessMap={k.grain} />
        </mesh>
        <mesh position={[0.12, -0.42, 0.0435]}>
          <planeGeometry args={[0.86, 1.31]} />
          <meshStandardMaterial map={k.tex.cell} roughness={0.55} />
        </mesh>
        {/* flex cable to the board, vibration motor, loudspeaker */}
        {block(-0.5, 0.02, 0.02, 0.09, 0.9, 0.008, <meshStandardMaterial color="#b4632a" roughness={0.45} metalness={0.35} />)}
        {block(-0.5, 0.5, 0.026, 0.17, 0.09, 0.024, black)}
        {block(-0.36, -1.33, 0, 0.52, 0.16, 0.08, steel)}
        {block(0.3, -1.33, 0, 0.6, 0.2, 0.085, black)}
      </group>
      <group ref={set('seal')}>
        <mesh geometry={k.seal}>
          <meshStandardMaterial color="#7cc4f2" emissive="#2d86c4" emissiveIntensity={0.75} roughness={0.5} />
        </mesh>
        {/* charging coil in its ring of magnets */}
        <group position={[0, -0.14, 0]}>
          {Array.from({ length: 13 }, (_, i) => (
            <mesh key={i} geometry={k.coil} scale={[0.2 + i * 0.0175, 0.2 + i * 0.0175, 1]}>
              <meshStandardMaterial color="#d98f58" roughness={0.28} metalness={1} />
            </mesh>
          ))}
          <mesh>
            <ringGeometry args={[0.47, 0.53, 72, 1, 0.12, PI * 2 - 0.24]} />
            <meshStandardMaterial color="#8d949d" roughness={0.35} metalness={1} side={THREE.DoubleSide} />
          </mesh>
        </group>
      </group>
    </>
  )
}

/**
 * `open` is a ref from 0 (closed) to 1 (exploded); `pick` is a ref naming the part to slide out.
 * `colour` is an index into COLOURS and changes gradually.
 */
export function Phone({ open, pick, colour = 0 }) {
  const k = getKit()
  const parts = useRef({})
  const glass = useRef()
  const metal = useRef([])
  const set = (name) => (el) => (parts.current[name] = el)
  const m = (i) => (el) => (metal.current[i] = el)
  const want = useMemo(() => ({ g: new THREE.Color(), m: new THREE.Color() }), [])
  const first = useRef(true)
  const inside = !!open
  useFrame((_, dt) => {
    want.g.set(COLOURS[colour].glass)
    want.m.set(COLOURS[colour].metal)
    const e = first.current ? 1 : Math.min(1, dt * 6)
    first.current = false
    glass.current.color.lerp(want.g, e)
    metal.current.forEach((x) => x?.color.lerp(want.m, e))
    if (!open) return
    for (const [n, d] of Object.entries(SPREAD)) {
      const g = parts.current[n]
      if (!g) continue
      const out = pick?.current === n && open.current > 0.6 ? 1 : 0
      g.position.z = d * open.current
      g.position.x += (out * 0.95 - g.position.x) * Math.min(1, dt * 5)
    }
  })
  return (
    <group>
      <group ref={set('frame')}>
        <mesh geometry={k.frame}>
          <Metal inner={m(0)} strips />
        </mesh>
        {/* keys: volume and power on the right, one to assign on the left */}
        {[[1, 0.66, 'long'], [1, 0.22, 'short'], [-1, 0.8, 'short'], [1, -0.42, 'flush']].map(([side, y, key], i) => (
          <mesh key={i} geometry={k.keys[key]} position={[side * (W / 2 + (key === 'flush' ? -0.0115 : -0.002)), y, 0]} rotation-y={(side * PI) / 2}>
            <Metal inner={m(1 + i)} rough={0.34} />
          </mesh>
        ))}
        {/* bottom edge: the socket between two rows of drilled holes */}
        <group position={[0, -H / 2 - 0.0006, 0]} rotation-x={PI / 2}>
          <mesh geometry={k.port}>
            <meshBasicMaterial color="#030405" />
          </mesh>
          <mesh geometry={k.tongue} position-z={0.0004}>
            <meshStandardMaterial color="#5c6168" roughness={0.4} metalness={0.9} />
          </mesh>
          {[-1, 1].map((s) =>
            [0, 1, 2, 3, 4].map((i) => (
              <mesh key={`${s}${i}`} geometry={k.hole} position={[s * (0.19 + i * 0.043), 0, 0]}>
                <meshBasicMaterial color="#030405" />
              </mesh>
            )),
          )}
        </group>
        {inside && (
          <mesh position-z={-0.02}>
            <planeGeometry args={[W - 0.08, H - 0.1]} />
            <meshStandardMaterial color="#2a2e35" roughness={0.6} metalness={0.8} roughnessMap={k.grain} side={THREE.DoubleSide} />
          </mesh>
        )}
      </group>

      <group ref={set('display')}>
        <mesh geometry={k.front} position-z={T / 2 - 0.009}>
          <meshPhysicalMaterial color="#020304" roughness={0.12} clearcoat={1} clearcoatRoughness={0.02} envMapIntensity={0.7} />
        </mesh>
        <mesh geometry={k.screen} position-z={T / 2 + 0.0072}>
          <meshBasicMaterial map={k.tex.screen} toneMapped={false} />
        </mesh>
        {/* front camera: a speck of coated glass in the black hole the screen leaves for it */}
        <mesh position={[0, H / 2 - 0.0575 - 0.0965, T / 2 + 0.0078]}>
          <circleGeometry args={[0.014, 28]} />
          <meshPhysicalMaterial color="#16245a" roughness={0.05} metalness={0.9} iridescence={1} />
        </mesh>
      </group>
      <group ref={set('glass')}>
        <mesh geometry={k.glass} position-z={T / 2 + 0.0086}>
          <meshPhysicalMaterial color="#8fb4d8" transparent opacity={inside ? 0.14 : 0.06} roughness={0.03} metalness={0.1} clearcoat={1} clearcoatRoughness={0.01} envMapIntensity={1.9} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      </group>

      {inside && <Insides set={set} />}

      {/* the back, built facing its own +z and turned round */}
      <group ref={set('back')}>
        <group rotation-y={PI} position-z={-T / 2}>
          <mesh geometry={k.back} position-z={-0.01}>
            <meshPhysicalMaterial ref={glass} roughness={0.5} roughnessMap={k.grain} bumpMap={k.grain} bumpScale={0.05} metalness={0.2} clearcoat={0.28} clearcoatRoughness={0.38} />
          </mesh>
          <mesh position={[0, -0.42, 0.0086]}>
            <planeGeometry args={[0.56, 0.175]} />
            <meshStandardMaterial map={k.tex.logo} transparent opacity={0.6} roughness={0.2} metalness={1} depthWrite={false} />
          </mesh>
          <group position={[0, H / 2 - 0.5, 0]}>
            <mesh geometry={k.bar} position-z={0.004}>
              <Metal inner={m(5)} rough={0.4} />
            </mesh>
            <Lens x={-0.42} y={0.202} map={k.tex.lensA} />
            <Lens x={-0.42} y={-0.202} map={k.tex.lensB} />
            <Lens x={-0.045} y={0} tele />
            {/* flash behind a ribbed cover, depth sensor, microphone */}
            <group position={[0.42, 0, 0.0545]}>
              <mesh position-y={0.2}>
                <circleGeometry args={[0.062, 40]} />
                <meshPhysicalMaterial color="#fff3d2" emissive="#ffdf9a" emissiveIntensity={0.35} roughness={0.25} clearcoat={1} />
              </mesh>
              {[0.018, 0.034, 0.05].map((r) => (
                <mesh key={r} position={[0, 0.2, 0.0006]}>
                  <ringGeometry args={[r, r + 0.003, 40]} />
                  <meshBasicMaterial color="#c9ab6a" />
                </mesh>
              ))}
              <mesh position-y={-0.2}>
                <circleGeometry args={[0.062, 40]} />
                <meshPhysicalMaterial color="#0a0506" roughness={0.08} metalness={0.4} clearcoat={1} />
              </mesh>
              <mesh>
                <circleGeometry args={[0.012, 20]} />
                <meshBasicMaterial color="#050607" />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  )
}

/* ------------------------------------------------------- the first scene */

// scroll, then the phone's [x, y, scale, rotX, rotY, rotZ]; x is in halves of the visible width.
// Hero, back, frame, display. The pairs hold each pose for a while.
const SHOTS = [
  [0, 0.52, 0.06, 0.9, 0.1, -0.5, 0.16],
  [0.06, 0.52, 0.06, 0.9, 0.1, -0.5, 0.16],
  [0.25, 0, 0, 1.0, 0.06, -PI + 0.4, 0.05],
  [0.42, 0, 0, 1.06, 0.02, -PI + 0.15, 0.02],
  [0.53, 0, 0, 1.12, 0.05, -PI / 2 - 0.16, -0.02],
  [0.67, 0, 0, 1.12, 0.03, -PI / 2 + 0.06, 0.0],
  [0.83, 0, 0, 1.08, 0, -0.16, 0],
  [1, 0, 0, 1.16, 0, 0.12, 0],
]
const ease = (t) => t * t * (3 - 2 * t)
function pose(p) {
  let i = 0
  while (i < SHOTS.length - 2 && p > SHOTS[i + 1][0]) i++
  const [a, b] = [SHOTS[i], SHOTS[i + 1]]
  const t = ease(Math.min(1, Math.max(0, (p - a[0]) / (b[0] - a[0]))))
  return a.slice(1).map((v, k) => v + (b[k + 1] - v) * t)
}

function Film({ progress }) {
  const { viewport } = useThree()
  const main = useRef()
  const twin = useRef()
  const at = useRef(null)
  const point = usePointer()
  const calm = useMemo(still, [])
  useFrame((s, dt) => {
    const p = progress.get()
    at.current = at.current === null ? p : at.current + (p - at.current) * Math.min(1, dt * 7)
    const narrow = viewport.width < 4.4
    const [x, y, k, rx, ry, rz] = pose(at.current)
    const bob = calm ? 0 : Math.sin(s.clock.elapsedTime * 0.8) * 0.035
    const hero = 1 - Math.min(1, at.current / 0.2)
    const fit = narrow ? 0.68 - 0.08 * hero : 1
    main.current.position.set(narrow ? 0.16 * hero : (x * viewport.width) / 2, y + bob + (narrow ? 0.8 * hero - 0.22 * (1 - hero) : 0), 0)
    main.current.scale.setScalar(k * fit)
    main.current.rotation.set(rx - point.y * 0.1, ry + point.x * 0.16, rz)
    // the second phone shows its back beside the first, then drops out of the shot
    const go = ease(1 - hero)
    twin.current.visible = go < 0.99
    twin.current.position.set(narrow ? -0.62 : (x * viewport.width) / 2 - 1.05, y - 0.1 - bob + (narrow ? 0.93 : 0) - go * 5, -1.1)
    twin.current.scale.setScalar(k * fit)
    twin.current.rotation.set(0.05 - point.y * 0.07, PI + 0.42 + point.x * 0.12, -0.2 - go * 0.8)
  })
  return (
    <>
      <group ref={main}>
        <Phone />
      </group>
      <group ref={twin}>
        <Phone colour={3} />
      </group>
      <DotSea low="#17335f" high="#9ad8ff" position={[0, -2.35, -3]} area={[30, 18]} step={0.17} amp={0.42} size={2.6} opacity={0.95} />
    </>
  )
}

const CAM = { position: [0, 0, 8.4], fov: 28 }

export function FilmScene({ progress, live }) {
  return (
    <View live={live} camera={CAM}>
      <Studio boxes={LIGHTS} />
      <directionalLight position={[-3, 4, 5]} intensity={2.6} />
      <Film progress={progress} />
    </View>
  )
}

/* --------------------------------------------------------- taken apart */

const PARTS = ['board', 'board', 'vapour', 'seal', 'display']

function Exploded({ progress, active }) {
  const g = useRef()
  const open = useRef(0)
  const pick = useRef(null)
  const { viewport } = useThree()
  const point = usePointer()
  useFrame((_, dt) => {
    const p = progress.get()
    const want = ease(Math.min(1, p / 0.16))
    open.current += (want - open.current) * Math.min(1, dt * 6)
    pick.current = PARTS[active]
    const narrow = viewport.width < 4.6
    const turn = p * 0.3
    g.current.rotation.set(0.32 - point.y * 0.08, -0.35 - open.current * 0.78 + turn + point.x * 0.12, 0.05 * open.current)
    g.current.position.set(narrow ? -0.02 : viewport.width * 0.2, narrow ? 0.42 : 0, 0)
    g.current.scale.setScalar(narrow ? 0.41 : 0.86)
  })
  return (
    <group ref={g}>
      <Phone open={open} pick={pick} />
    </group>
  )
}

export function ExplodedScene({ progress, active, live }) {
  return (
    <View live={live} camera={CAM}>
      <Studio boxes={LIGHTS} intensity={1.7} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[-3, 4, 6]} intensity={2} />
      <Exploded progress={progress} active={active} />
    </View>
  )
}

/* ------------------------------------------------------------- colours */

function Turntable({ colour }) {
  const g = useRef()
  const rot = useRef(PI + 0.35)
  const goal = useRef(PI + 0.35)
  const prev = useRef(colour)
  const point = usePointer()
  const calm = useMemo(still, [])
  useEffect(() => {
    if (prev.current === colour) return
    goal.current += calm ? 0 : PI * 2 * (colour > prev.current ? 1 : -1)
    prev.current = colour
  }, [colour, calm])
  const { size } = useThree()
  useFrame((s, dt) => {
    const narrow = size.width < 700 // leaves room for the bar at the top
    g.current.scale.setScalar(narrow ? 0.84 : 1)
    g.current.position.y = narrow ? -0.24 : 0
    rot.current += (goal.current - rot.current) * Math.min(1, dt * 3.4)
    g.current.rotation.set(-point.y * 0.14, rot.current + point.x * 0.3 + (calm ? 0 : Math.sin(s.clock.elapsedTime * 0.5) * 0.12), -0.06)
  })
  return (
    <group ref={g}>
      <Phone colour={colour} />
    </group>
  )
}

export function ColourScene({ colour, live }) {
  return (
    <View live={live} camera={{ position: [0, 0, 7.6], fov: 28 }}>
      <Studio boxes={NEUTRAL} intensity={1.1} />
      <directionalLight position={[-3, 3, 5]} intensity={1.8} />
      <directionalLight position={[2, 3, 6]} intensity={1.6} />
      <Turntable colour={colour} />
    </View>
  )
}
