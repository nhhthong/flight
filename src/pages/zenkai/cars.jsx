import { Suspense, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { roundRect, slab, smooth } from '../../shared/gl.jsx'
import { useModel } from '../../shared/models.jsx'
import url from '../../shared/models/car.glb?url'

/*
 * The three cars, in the proportions of real 1/10 and 1/8 models. A shell is a moulded skin over a carbon
 * chassis: curves along the car (u from nose to tail) set its floor, shoulder, roof and widths.
 * The Kite wears the concept car from src/shared/models; its curves stand in until that has loaded.
 */
const curve = (...pts) => (u) => {
  let i = 0
  while (i < pts.length - 2 && u > pts[i + 1][0]) i++
  const [a, b] = [pts[i], pts[i + 1]]
  const t = Math.min(1, Math.max(0, (u - a[0]) / (b[0] - a[0])))
  return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t)
}

export const SHELLS = {
  kite: {
    len: 1.62, z: 0.03, r: 0.143, track: 0.355, base: 0.52, tyre: 0.115, rim: 'mesh',
    floor: curve([0, 0.08], [1, 0.1]), belt: curve([0, 0.2], [0.3, 0.29], [1, 0.34]), half: curve([0, 0.3], [0.15, 0.4], [1, 0.39]),
    top: curve([0, 0.21], [0.28, 0.32], [0.48, 0.42], [0.62, 0.42], [1, 0.35]), roof: curve([0, 0.24], [0.3, 0.3], [0.5, 0.24], [1, 0.3]),
    glass: [0.29, 0.47, 0.64, 0.86],
  },
  // open-wheel buggy: a slim cab over long arms, knobbly tyres, a tall wing
  burro: {
    len: 1.34, z: -0.02, r: 0.205, track: 0.45, base: 0.6, tyre: 0.19, rim: 'dish', slim: true,
    floor: curve([0, 0.2], [0.2, 0.15], [1, 0.19]), belt: curve([0, 0.25], [0.35, 0.31], [0.7, 0.34], [1, 0.36]), half: curve([0, 0.055], [0.25, 0.13], [0.5, 0.2], [0.72, 0.19], [1, 0.1]),
    top: curve([0, 0.26], [0.3, 0.37], [0.5, 0.52], [0.63, 0.52], [0.85, 0.42], [1, 0.4]), roof: curve([0, 0.04], [0.35, 0.1], [0.5, 0.12], [0.7, 0.11], [1, 0.07]),
    glass: [0.31, 0.47, 0.64, 0.8],
  },
  // drift saloon on the lines of a late-nineties rally car
  yoko: {
    len: 1.76, z: 0.02, r: 0.15, track: 0.365, base: 0.54, tyre: 0.125, rim: 'five',
    floor: curve([0, 0.09], [0.08, 0.07], [0.92, 0.07], [1, 0.12]), belt: curve([0, 0.27], [0.06, 0.32], [0.3, 0.385], [0.75, 0.42], [1, 0.42]), half: curve([0, 0.31], [0.07, 0.375], [0.2, 0.405], [0.5, 0.385], [0.8, 0.41], [0.95, 0.385], [1, 0.35]),
    top: curve([0, 0.29], [0.05, 0.345], [0.31, 0.415], [0.44, 0.6], [0.52, 0.622], [0.64, 0.612], [0.79, 0.45], [0.97, 0.445], [1, 0.43]), roof: curve([0, 0.27], [0.3, 0.33], [0.44, 0.27], [0.64, 0.265], [0.8, 0.33], [1, 0.31]),
    glass: [0.315, 0.435, 0.65, 0.775],
  },
}

/* ---------------------------------------------------------------- shells */

const NU = 132
const V = { flank: 14, side: 9, roof: 10 } // rows from sill to shoulder, to the roof's edge, to the middle

/** The skin as two meshes that share their edges: painted panels and windows. */
function mould(m) {
  const rows = V.flank + V.side + V.roof
  const point = (u, j) => {
    const [f, b, h, t] = [m.floor(u), m.belt(u), m.half(u), m.top(u)]
    const rw = Math.min(m.roof(u), h * 0.96)
    const edge = Math.max(b, t - 0.022)
    if (j <= V.flank) {
      const q = j / V.flank
      // tucked in at the sill, a crease at two thirds, then in again to the shoulder
      return [h * (0.93 + 0.075 * Math.sin(q * 2.35) - 0.012 * THREE.MathUtils.smoothstep(q, 0.66, 0.72)), f + (b - f) * q]
    }
    if (j <= V.flank + V.side) {
      const q = (j - V.flank) / V.side
      return [h * 0.982 + (rw - h * 0.982) * q ** 0.92, b + (edge - b) * q]
    }
    const q = (j - V.flank - V.side) / V.roof
    return [rw * Math.cos((q * Math.PI) / 2) ** 0.86, edge + (t - edge) * Math.sin((q * Math.PI) / 2)]
  }
  const pos = []
  const uv = []
  const across = rows * 2
  for (let i = 0; i <= NU; i++) {
    const u = i / NU
    // the ends round off towards the bumpers
    const end = 1 - 0.075 * Math.exp(-u * 34) - 0.05 * Math.exp(-(1 - u) * 34)
    for (let k = 0; k <= across; k++) {
      const side = k <= rows ? 1 : -1
      const j = k <= rows ? k : across - k
      const [x, y] = point(u, j)
      pos.push(side * x * end, y, m.z + (0.5 - u) * m.len)
      uv.push(side > 0 ? u : 1 - u, (j / rows) * 0.5 + (side > 0 ? 0.5 : 0))
    }
  }
  const paint = []
  const glass = []
  const [w0, w1, r0, r1] = m.glass
  const w = across + 1
  for (let i = 0; i < NU; i++)
    for (let k = 0; k < across; k++) {
      const j = Math.min(k, across - 1 - k)
      const u = (i + 0.5) / NU
      const screens = j >= V.flank + V.side && ((u > w0 && u < w1) || (u > r0 + 0.01 && u < r1))
      const a = i * w + k
      ;(screens ? glass : paint).push(a, a + 1, a + w, a + 1, a + w + 1, a + w)
    }
  const all = new THREE.BufferGeometry()
  all.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  all.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  all.setIndex([...paint, ...glass])
  all.computeVertexNormals()
  const part = (idx) => {
    const g = new THREE.BufferGeometry()
    for (const n of ['position', 'uv', 'normal']) g.setAttribute(n, all.attributes[n])
    return g.setIndex(idx)
  }
  // flat panels close the nose and the tail; they have their own points, so that the edge stays crisp
  const cap = (i) => {
    const ends = []
    for (let k = 1; k < w - 2; k++) for (const n of [0, k, k + 1]) ends.push(...pos.slice((i * w + n) * 3, (i * w + n) * 3 + 3))
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(ends, 3))
    const at = []
    for (let k = 0; k < ends.length; k += 3) at.push(0.5 + (i ? -1 : 1) * ends[k] / 0.84, ends[k + 1] / 0.5)
    g.setAttribute('uv', new THREE.Float32BufferAttribute(at, 2))
    g.computeVertexNormals()
    return g
  }
  return { paint: part(paint), glass: part(glass), nose: cap(0), tail: cap(NU) }
}

/** Cuts the wheel openings out of the flanks. The holes are round, so a mesh would need far more points. */
const arches = (m) => (shader) => {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;')
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif(abs(vAt.x)>.2&&distance(vec2(abs(vAt.z),vAt.y),vec2(${m.base.toFixed(3)},${m.r.toFixed(3)}))<${(m.r + 0.022).toFixed(3)})discard;`)
}

/** Paint, stickers and panel gaps, on a sheet that wraps the shell: one half for each flank, up to the roof's middle. */
function livery(m, model) {
  const c = document.createElement('canvas')
  c.width = 2048
  c.height = 1024
  const x = c.getContext('2d')
  const rows = V.flank + V.side + V.roof
  const belt = V.flank / rows
  const edge = (V.flank + V.side) / rows
  const draw = () => {
    for (const side of [1, 0]) {
      x.save()
      // each half runs from sill (bottom) to roof middle (top); u runs so that words read the right way round
      x.beginPath()
      x.rect(0, side ? 0 : 512, 2048, 512)
      x.clip()
      x.translate(0, side ? 512 : 1024)
      const X = (u) => (side ? u : 1 - u) * 2048
      const Y = (v) => -v * 512
      x.fillStyle = model.body
      x.fillRect(0, -512, 2048, 512)
      // second colour sweeps up the flank to the tail
      const sweep = (u0, v0, u1, v1, wide, col) => {
        x.fillStyle = col
        x.beginPath()
        x.moveTo(X(u0), Y(v0))
        x.bezierCurveTo(X(u0 + 0.2), Y(v0), X(u1 - 0.25), Y(v1), X(u1), Y(v1))
        x.lineTo(X(u1), Y(v1 + wide))
        x.bezierCurveTo(X(u1 - 0.25), Y(v1 + wide * 0.8), X(u0 + 0.2), Y(v0 + wide * 0.5), X(u0), Y(v0 + 0.012))
        x.fill()
      }
      sweep(0.02, 0.05, 1, 0.16, 0.2, model.trim)
      sweep(0.05, 0.09, 1, 0.385, 0.03, '#f6f3ec')
      // twin stripes over bonnet, roof and boot
      x.fillStyle = '#f6f3ec'
      x.fillRect(0, Y(0.965), 2048, 512 * 0.03)
      x.fillRect(0, Y(0.915), 2048, 512 * 0.012)
      // side windows, with a slim post between the doors
      const [w0, w1, r0, r1] = m.glass
      const post = (w1 + r0) / 2 + 0.012
      const low = belt + 0.012
      const high = edge - 0.035
      x.fillStyle = '#080a0e'
      x.lineJoin = 'round'
      x.lineWidth = 14
      x.strokeStyle = '#080a0e'
      for (const pts of [
        [[w0 + 0.05, low], [w1 + 0.03, high], [post - 0.012, high], [post - 0.012, low]],
        [[post + 0.012, low], [post + 0.012, high], [r0 - 0.012, high], [r1 - 0.05, low]],
      ]) {
        x.beginPath()
        pts.forEach(([u, v]) => x.lineTo(X(u), Y(v + (v === low ? 0.014 : -0.014))))
        x.closePath()
        x.stroke()
        x.fill()
      }
      // number on the door
      const [cx, cy] = [X((m.glass[1] + m.glass[2]) / 2 - 0.02), Y(belt * 0.55)]
      x.fillStyle = '#f6f3ec'
      x.beginPath()
      x.ellipse(cx, cy, 74, 62, 0, 0, 7)
      x.fill()
      x.fillStyle = '#14161a'
      x.textAlign = 'center'
      x.textBaseline = 'middle'
      x.font = "900 92px 'Red Hat Display Variable', sans-serif"
      x.fillText({ kite: '10', burro: '8', yoko: '27' }[model.id], cx, cy + 6)
      x.fillStyle = '#f6f3ec'
      x.font = "800 52px 'Red Hat Display Variable', sans-serif"
      x.fillText('zenkai', X(0.79), Y(belt * 0.3))
      x.font = "700 24px 'Red Hat Display Variable', sans-serif"
      x.fillText(model.name, X(0.24), Y(belt * 0.86))
      if (!m.slim) {
        // panel gaps: door, bonnet, boot, filler cap
        x.strokeStyle = 'rgba(0,0,0,.62)'
        x.lineWidth = 3.5
        const [d0, d1] = [m.glass[0] + 0.05, (m.glass[1] + m.glass[2]) / 2 + 0.012]
        x.beginPath()
        x.moveTo(X(d0), Y(belt))
        x.lineTo(X(d0), Y(belt * 0.2))
        x.quadraticCurveTo(X(d0), Y(belt * 0.12), X(d0 + 0.015), Y(belt * 0.12))
        x.lineTo(X(d1 - 0.01), Y(belt * 0.12))
        x.lineTo(X(d1), Y(belt * 0.3))
        x.lineTo(X(d1), Y(belt))
        x.stroke()
        for (const u of [0.05, m.glass[0] - 0.012, m.glass[3] + 0.012, 0.972]) {
          x.beginPath()
          x.moveTo(X(u), Y(edge * 0.94))
          x.lineTo(X(u), Y(1))
          x.stroke()
        }
        x.beginPath()
        x.arc(X(0.76), Y(belt * 0.82), 17, 0, 7)
        x.stroke()
        x.fillStyle = '#14161a'
        x.fillRect(X(d1 - 0.035) - 17, Y(belt * 0.84), 34, 9)
      }
      x.restore()
    }
  }
  draw()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  document.fonts.ready.then(() => {
    draw()
    t.needsUpdate = true
  })
  return t
}

/** Lamps, grille and bumper as the printed sheet that comes with a real shell. One unit of the sheet is 0.84 by 0.5. */
function face(m, model, front) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 610
  const x = c.getContext('2d')
  x.fillStyle = model.body
  x.fillRect(0, 0, 1024, 610)
  if (!m.slim) {
    const Y = (y) => 610 - (y / 0.5) * 610
    const panel = (cx, y0, y1, w, r, fill) => {
      x.fillStyle = fill
      x.beginPath()
      x.roundRect(cx - w / 2, Y(y1), w, Y(y0) - Y(y1), r)
      x.fill()
    }
    const bulb = (cx, y, r, a, b) => {
      const g = x.createRadialGradient(cx, Y(y), 1, cx, Y(y), r)
      g.addColorStop(0, '#fff')
      g.addColorStop(0.35, a)
      g.addColorStop(1, b)
      x.fillStyle = g
      x.beginPath()
      x.arc(cx, Y(y), r, 0, 7)
      x.fill()
    }
    if (front) {
      panel(512, 0.2, 0.262, 330, 10, '#0c0d10')
      x.fillStyle = '#2b2e34'
      for (let i = 0; i < 4; i++) x.fillRect(356, Y(0.253 - i * 0.014), 312, 4)
      panel(512, 0.095, 0.165, 400, 16, '#0c0d10')
      x.strokeStyle = '#30343b'
      x.lineWidth = 2
      for (let i = 0; i < 25; i++) {
        x.beginPath()
        x.moveTo(320 + i * 16, Y(0.165))
        x.lineTo(320 + i * 16, Y(0.095))
        x.stroke()
      }
      for (const k of [-1, 1]) {
        panel(512 + k * 258, 0.2, 0.266, 168, 14, '#0f1115')
        bulb(512 + k * 296, 0.233, 33, '#fff1cf', '#8d8a80')
        bulb(512 + k * 222, 0.233, 30, '#f3f6ff', '#7c828c')
        panel(512 + k * 290, 0.1, 0.155, 96, 12, '#0c0d10')
        bulb(512 + k * 290, 0.128, 24, '#ffe9a8', '#8a7a4a')
      }
    } else {
      panel(512, 0.32, 0.395, 300, 8, model.trim)
      for (const k of [-1, 1]) {
        panel(512 + k * 280, 0.32, 0.395, 220, 12, '#0f1115')
        panel(512 + k * 322, 0.327, 0.388, 118, 8, '#d4111a')
        panel(512 + k * 222, 0.327, 0.388, 62, 8, '#ff9a2a')
      }
      panel(512, 0.215, 0.27, 190, 6, '#f3f1ea')
      x.fillStyle = '#14161a'
      x.textAlign = 'center'
      x.font = "900 50px 'Red Hat Display Variable', sans-serif"
      x.fillText('YOKO D', 512, Y(0.225))
      panel(512, 0.12, 0.17, 700, 10, '#121418')
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

const Dark = (p) => <meshStandardMaterial color="#121418" roughness={0.5} metalness={0.3} {...p} />
const Lamp = ({ color, glow = 1.6 }) => <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glow} roughness={0.2} />

function Moulded({ m, model }) {
  const geo = useMemo(() => mould(m), [m])
  const map = useMemo(() => livery(m, model), [m, model])
  const faces = useMemo(() => ({ nose: face(m, model, true), tail: face(m, model, false) }), [m, model])
  useEffect(() => () => (faces.nose.dispose(), faces.tail.dispose()), [faces])
  const cut = useMemo(() => (m.slim ? undefined : arches(m)), [m])
  useEffect(() => () => Object.values(geo).forEach((g) => g.dispose()), [geo])
  useEffect(() => () => map.dispose(), [map])
  const nose = m.z + m.len / 2
  const tail = m.z - m.len / 2
  const lamps = !m.slim
  return (
    <>
      <mesh geometry={geo.paint} castShadow>
        <meshPhysicalMaterial key={model.id} map={map} side={THREE.DoubleSide} roughness={0.34} metalness={0} clearcoat={1} clearcoatRoughness={0.04} onBeforeCompile={cut} customProgramCacheKey={() => `shell-${model.id}`} />
      </mesh>
      {['nose', 'tail'].map((end) => (
        <mesh key={end} geometry={geo[end]}>
          <meshPhysicalMaterial map={faces[end]} emissiveMap={faces[end]} emissive="#fff" emissiveIntensity={0.12} side={THREE.DoubleSide} roughness={0.3} clearcoat={1} clearcoatRoughness={0.04} />
        </mesh>
      ))}
      <mesh geometry={geo.glass} castShadow>
        <meshPhysicalMaterial color="#080a0e" side={THREE.DoubleSide} roughness={0.06} metalness={0.2} clearcoat={1} envMapIntensity={1.4} />
      </mesh>
      {lamps &&
        [-1, 1].map((k) => (
          <group key={k}>
            {/* mirror and side skirt */}
            <mesh position={[k * 0.425, 0.435, 0.24]} scale={[0.055, 0.032, 0.03]} castShadow>
              <sphereGeometry args={[1, 20, 14]} />
              <meshPhysicalMaterial color={model.body} roughness={0.3} clearcoat={1} />
            </mesh>
            <mesh position={[k * 0.39, 0.078, 0]} castShadow>
              <boxGeometry args={[0.05, 0.022, m.base * 2 - m.r * 2 - 0.08]} />
              <Dark />
            </mesh>
          </group>
        ))}
      {lamps && (
        <>
          <mesh position={[0, 0.078, nose - 0.03]} castShadow>
            <boxGeometry args={[0.68, 0.014, 0.16]} />
            <Dark />
          </mesh>
          {[-0.2, -0.1, 0, 0.1, 0.2].map((x) => (
            <mesh key={x} position={[x, 0.1, tail + 0.03]}>
              <boxGeometry args={[0.01, 0.07, 0.13]} />
              <Dark />
            </mesh>
          ))}
        </>
      )}
    </>
  )
}

/** The concept car's skin, without its cabin and wheels, melted down to one mesh per material. */
function useSkin() {
  const { scene } = useModel(url)
  return useMemo(() => {
    scene.updateMatrixWorld(true)
    const sets = {}
    const k = 0.3714 // from metres to this car's wheelbase
    const place = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.086))
    const kind = (n) => ({ Glass: 'glass', Headlight: 'front', Brakelight: 'rear', Signallight: 'amber' })[n] ?? (n?.startsWith('Paint 1') ? 'paint' : n?.startsWith('Paint 2') ? 'trim' : 'dark')
    scene.traverse((o) => {
      if (!o.isMesh || /^(Interior|Wheel|Engine|Axles|mesh)/.test(o.name) || /^Wheel/.test(o.parent?.name ?? '')) return
      const g = new THREE.BufferGeometry()
      const m = new THREE.Matrix4().multiplyMatrices(place, o.matrixWorld)
      const nm = new THREE.Matrix3().getNormalMatrix(m)
      const v = new THREE.Vector3()
      for (const [name, fix] of [['position', (a) => a.applyMatrix4(m)], ['normal', (a) => a.applyMatrix3(nm).normalize()]]) {
        const src = o.geometry.attributes[name]
        const out = new Float32Array(src.count * 3)
        for (let i = 0; i < src.count; i++) fix(v.fromBufferAttribute(src, i)).toArray(out, i * 3)
        g.setAttribute(name, new THREE.BufferAttribute(out, 3))
      }
      g.setIndex(o.geometry.index)
      ;(sets[kind(o.material.name)] ??= []).push(g)
    })
    return Object.fromEntries(Object.entries(sets).map(([n, l]) => [n, mergeGeometries(l)]))
  }, [scene])
}

function Skin({ model }) {
  const g = useSkin()
  return (
    <>
      <mesh geometry={g.paint} castShadow>
        <meshPhysicalMaterial color={model.body} side={THREE.DoubleSide} roughness={0.3} metalness={0.1} clearcoat={1} clearcoatRoughness={0.03} />
      </mesh>
      <mesh geometry={g.trim} castShadow>
        <meshPhysicalMaterial color={model.trim} side={THREE.DoubleSide} roughness={0.35} clearcoat={0.7} />
      </mesh>
      <mesh geometry={g.dark} castShadow>
        <Dark side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={g.glass}>
        <meshPhysicalMaterial color="#080a0e" side={THREE.DoubleSide} roughness={0.05} metalness={0.2} clearcoat={1} envMapIntensity={1.5} />
      </mesh>
      <mesh geometry={g.front}>
        <Lamp color="#fff3d6" glow={2.4} />
      </mesh>
      <mesh geometry={g.rear}>
        <Lamp color="#e0121c" />
      </mesh>
      <mesh geometry={g.amber}>
        <Lamp color="#ff9a2a" glow={0.6} />
      </mesh>
    </>
  )
}

/* ---------------------------------------------------------------- wheels */

const bare = (g) => {
  const f = g.index ? g.toNonIndexed() : g
  const o = new THREE.BufferGeometry()
  o.setAttribute('position', f.attributes.position)
  o.setAttribute('normal', f.attributes.normal)
  return o
}
const turned = (pts, n = 56) => {
  const g = smooth(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), 0.5)
  g.rotateZ(-Math.PI / 2) // the axle lies along x, outside towards +x
  return g
}

const wheelKit = {}
/** Tyre and rim for one car, built once. */
function wheelGeo(m) {
  const key = `${m.rim}${m.r}`
  if (wheelKit[key]) return wheelKit[key]
  const [r, h, q] = [m.r, m.tyre / 2, m.r * (m.slim ? 0.6 : 0.72)]
  const tyre = [bare(turned([[q, -h * 0.86], [q + (r - q) * 0.45, -h], [r - 0.012, -h * 0.9], [r - 0.002, -h * 0.7], [r, 0], [r - 0.002, h * 0.7], [r - 0.012, h * 0.9], [q + (r - q) * 0.45, h], [q, h * 0.86]], 72))]
  if (m.slim) {
    // rows of rubber pins, every other row shifted by half a step
    const pin = new THREE.BoxGeometry(0.03, 0.024, 0.026)
    for (let row = 0; row < 5; row++)
      for (let i = 0; i < 30; i++) {
        const a = ((i + (row % 2) / 2) / 30) * Math.PI * 2
        const g = pin.clone()
        g.translate((row - 2) * h * 0.4, r + 0.006, 0)
        g.rotateX(a)
        tyre.push(bare(g))
      }
  } else {
    // two bands round the sidewall
    for (const k of [0.35, 0.62]) {
      const g = new THREE.TorusGeometry(q + (r - q) * k, 0.0018, 6, 72)
      g.rotateY(Math.PI / 2)
      g.translate(h * 0.985, 0, 0)
      tyre.push(bare(g))
    }
  }
  const barrel = turned([[q - 0.008, -h * 0.84], [q + 0.004, -h * 0.9], [q - 0.004, -h * 0.7], [q - 0.02, -h * 0.2], [q - 0.016, h * 0.6], [q + 0.004, h * 0.93], [q - 0.004, h * 0.98], [q - 0.012, h * 0.92], [q - 0.022, h * 0.55]])
  const rim = [bare(barrel)]
  const spoke = (a, w0, w1, z) => {
    const s = new THREE.Shape([new THREE.Vector2(-w0, 0.014), new THREE.Vector2(w0, 0.014), new THREE.Vector2(w1, q - 0.012), new THREE.Vector2(-w1, q - 0.012)])
    const g = slab(s, 0.016, 0.004, 3)
    // spokes sit deeper at the hub than at the edge
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + z + ((p.getY(i) / q) ** 2) * h * 0.22)
    g.rotateY(Math.PI / 2)
    g.rotateX(a)
    rim.push(bare(g))
  }
  if (m.rim === 'five') for (let i = 0; i < 5; i++) for (const d of [-0.13, 0.13]) spoke((i / 5) * Math.PI * 2 + d, 0.006, 0.0085, h * 0.55)
  if (m.rim === 'mesh') for (let i = 0; i < 10; i++) for (const d of [-0.09, 0.09]) spoke((i / 10) * Math.PI * 2 + d, 0.004, 0.0045, h * 0.55)
  if (m.rim === 'dish') {
    rim.push(bare(turned([[0.02, h * 0.42], [q * 0.4, h * 0.4], [q * 0.72, h * 0.5], [q - 0.006, h * 0.86]])))
    for (let i = 0; i < 6; i++) spoke((i / 6) * Math.PI * 2, 0.012, 0.007, h * 0.5)
  }
  const hub = turned([[0, h * 0.86], [0.012, h * 0.86], [0.014, h * 0.8], [0.0145, h * 0.62], [0.022, h * 0.6], [0.024, h * 0.4]], 6)
  const disc = new THREE.CylinderGeometry(q * 0.74, q * 0.74, 0.008, 48)
  disc.rotateZ(Math.PI / 2)
  return (wheelKit[key] = { tyre: mergeGeometries(tyre), rim: mergeGeometries(rim), hub, disc })
}

function Wheel({ m, model, side }) {
  const g = wheelGeo(m)
  const shade = { kite: '#d3d8de', burro: '#ffcf1f', yoko: '#b5814a' }[model.id]
  return (
    <group rotation-y={side > 0 ? 0 : Math.PI}>
      <mesh geometry={g.tyre} castShadow>
        <meshStandardMaterial color="#141517" roughness={0.88} />
      </mesh>
      <mesh geometry={g.rim}>
        <meshStandardMaterial color={shade} roughness={model.id === 'burro' ? 0.45 : 0.24} metalness={model.id === 'burro' ? 0 : 0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={g.disc}>
        <meshStandardMaterial color="#7c828a" roughness={0.35} metalness={1} />
      </mesh>
      <mesh geometry={g.hub}>
        <meshStandardMaterial color="#2c6bff" roughness={0.3} metalness={0.9} />
      </mesh>
    </group>
  )
}

/* --------------------------------------------------------------- chassis */

let weave
/** Twill carbon: two directions of tow, each catching the light in turn. */
function carbon() {
  if (weave) return weave
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const x = c.getContext('2d')
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      const warp = (i + j) % 4 < 2
      const g = x.createLinearGradient(i * 8, j * 8, i * 8 + (warp ? 8 : 0), j * 8 + (warp ? 0 : 8))
      g.addColorStop(0, warp ? '#25282d' : '#101215')
      g.addColorStop(0.5, warp ? '#3b3f46' : '#1d2024')
      g.addColorStop(1, warp ? '#25282d' : '#101215')
      x.fillStyle = g
      x.fillRect(i * 8, j * 8, 8, 8)
    }
  weave = new THREE.CanvasTexture(c)
  weave.colorSpace = THREE.SRGBColorSpace
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping
  weave.repeat.set(12, 12)
  weave.anisotropy = 8
  return weave
}
export const Carbon = () => <meshPhysicalMaterial map={carbon()} roughness={0.4} metalness={0.2} clearcoat={0.8} clearcoatRoughness={0.15} />

/** A round bar between two points. */
export function Bar({ a, b, r = 0.009, color = '#1a1c20', metal = 0.4 }) {
  const [mid, turn, len] = useMemo(() => {
    const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
    const d = q.clone().sub(p)
    return [p.clone().add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), d.length()]
  }, [a, b])
  return (
    <mesh position={mid} quaternion={turn} castShadow>
      <cylinderGeometry args={[r, r, len, 12]} />
      <meshStandardMaterial color={color} roughness={0.4} metalness={metal} />
    </mesh>
  )
}

class Coil extends THREE.Curve {
  constructor(r, h, turns) {
    super()
    Object.assign(this, { r, h, turns })
  }
  getPoint(t, v = new THREE.Vector3()) {
    const a = t * Math.PI * 2 * this.turns
    return v.set(Math.cos(a) * this.r, (t - 0.5) * this.h, Math.sin(a) * this.r)
  }
}

/** An oil-filled coil-over, `h` long, standing on y. */
export function Shock({ h = 0.26, spring = '#ff5a1f' }) {
  const coil = useMemo(() => new THREE.TubeGeometry(new Coil(0.034, h * 0.62, 6), 150, 0.0055, 8), [h])
  useEffect(() => () => coil.dispose(), [coil])
  const cyl = (y, r, l, color, rough = 0.25, metal = 1) => (
    <mesh position-y={y} castShadow>
      <cylinderGeometry args={[r, r, l, 24]} />
      <meshStandardMaterial color={color} roughness={rough} metalness={metal} />
    </mesh>
  )
  return (
    <>
      {cyl(h * 0.2, 0.023, h * 0.5, '#2c6bff')}
      {cyl(h * 0.33, 0.038, 0.012, '#c9ced6')}
      {cyl(h * 0.47, 0.026, 0.02, '#c9ced6')}
      {cyl(-h * 0.2, 0.007, h * 0.45, '#e8ebef', 0.1)}
      {cyl(-h * 0.33, 0.036, 0.01, '#17191d', 0.5, 0.3)}
      <mesh geometry={coil} castShadow>
        <meshStandardMaterial color={spring} roughness={0.32} metalness={0.35} />
      </mesh>
    </>
  )
}

const plates = {}
function plate(m) {
  const k = `${m.base}${m.slim}`
  if (!plates[k]) {
    const g = slab(roundRect(m.slim ? 0.26 : 0.36, m.base * 2 + 0.34, 0.07), 0.016, 0.003, 3)
    g.rotateX(-Math.PI / 2)
    plates[k] = g
  }
  return plates[k]
}

function Chassis({ m }) {
  const y = m.r * 0.72
  const inX = m.slim ? 0.07 : 0.11
  const outX = m.track - m.tyre / 2 - 0.02
  return (
    <>
      <mesh geometry={plate(m)} position-y={y - 0.03} castShadow>
        <Carbon />
      </mesh>
      {[1, -1].map((e) => (
        <group key={e}>
          {/* gearbox and the tower that the shocks hang from */}
          <mesh position={[0, y + 0.045, e * m.base]} castShadow>
            <boxGeometry args={[0.12, 0.11, 0.15]} />
            <Dark />
          </mesh>
          <mesh position={[0, y + (m.slim ? 0.18 : 0.1), e * (m.base + (m.slim ? 0.07 : 0.03))]} castShadow>
            <boxGeometry args={[m.slim ? 0.3 : 0.4, m.slim ? 0.16 : 0.06, 0.014]} />
            <Carbon />
          </mesh>
          {[-1, 1].map((k) => (
            <group key={k}>
              <Bar a={[k * inX, y - 0.01, e * (m.base - 0.09)]} b={[k * outX, m.r * 0.72, e * m.base]} r={0.012} />
              <Bar a={[k * inX, y - 0.01, e * (m.base + 0.09)]} b={[k * outX, m.r * 0.72, e * m.base]} r={0.012} />
              <Bar a={[k * inX, y + 0.09, e * m.base]} b={[k * outX, m.r * 1.3, e * m.base]} r={0.007} color="#c9ced6" metal={1} />
              <Bar a={[k * 0.05, m.r + 0.01, e * m.base]} b={[k * outX, m.r, e * m.base]} r={0.01} color="#c9ced6" metal={1} />
              <mesh position={[k * (outX + 0.004), m.r, e * m.base]}>
                <boxGeometry args={[0.03, m.r * 0.72, 0.06]} />
                <Dark />
              </mesh>
              {m.slim && (
                <group position={[k * 0.21, m.r + 0.12, e * (m.base + 0.05)]} rotation-z={k * 0.62}>
                  <Shock h={0.34} />
                </group>
              )}
            </group>
          ))}
        </group>
      ))}
    </>
  )
}

function Wing({ m, model }) {
  // height, distance behind the middle, span, chord
  const [y, z, w, c] = { kite: [0.5, -0.71, 0.7, 0.15], burro: [0.62, -0.78, 0.62, 0.24], yoko: [0.62, -0.78, 0.74, 0.15] }[model.id]
  const blade = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(c / 2, 0)
    s.bezierCurveTo(c / 2, 0.02, c * 0.1, 0.022, -c / 2, 0.034)
    s.bezierCurveTo(-c * 0.1, 0.006, c * 0.3, -0.008, c / 2, 0)
    const g = slab(s, w, 0.002, 2)
    g.rotateY(-Math.PI / 2)
    return g
  }, [c, w])
  useEffect(() => () => blade.dispose(), [blade])
  const low = m.top(0.93)
  return (
    <group>
      <mesh geometry={blade} position={[0, y, z]} castShadow>
        <Carbon />
      </mesh>
      {[-1, 1].map((k) => (
        <group key={k}>
          <mesh position={[(k * w) / 2, y - 0.012, z - 0.005]} castShadow>
            <boxGeometry args={[0.009, 0.1, c * 1.2]} />
            <meshPhysicalMaterial color={model.body} roughness={0.35} clearcoat={1} />
          </mesh>
          <Bar a={[k * (m.slim ? 0.06 : 0.17), low - 0.03, z + 0.1]} b={[k * (m.slim ? 0.06 : 0.17), y + 0.005, z]} r={0.009} />
        </group>
      ))}
    </group>
  )
}

/** Posts through the shell, each held by a bent wire clip, and the aerial in its tube. */
function Pins({ m }) {
  const at = m.slim ? [[0, 0.24], [0, 0.88]] : [[-0.2, 0.17], [0.2, 0.17], [-0.24, 0.9], [0.24, 0.9]]
  return (
    <>
      {at.map(([x, u]) => {
        const y = m.top(u) + 0.012
        const z = m.z + (0.5 - u) * m.len
        return (
          <group key={`${x}${u}`} position={[x, y, z]}>
            <mesh>
              <cylinderGeometry args={[0.009, 0.009, 0.06, 12]} />
              <Dark />
            </mesh>
            <mesh rotation-x={Math.PI / 2} position={[0, 0.016, 0.018]}>
              <torusGeometry args={[0.018, 0.0028, 8, 24]} />
              <meshStandardMaterial color="#d9dde2" roughness={0.2} metalness={1} />
            </mesh>
          </group>
        )
      })}
      <Bar a={[m.slim ? 0.08 : 0.2, 0.36, -0.42]} b={[m.slim ? 0.1 : 0.225, 0.98, -0.5]} r={0.0045} color="#e9ecef" metal={0} />
      <mesh position={[m.slim ? 0.1 : 0.225, 0.985, -0.5]}>
        <sphereGeometry args={[0.011, 14, 10]} />
        <meshStandardMaterial color="#ff5a1f" roughness={0.4} />
      </mesh>
    </>
  )
}

export function Car({ carRef, bodyRef, wheels, model }) {
  const m = SHELLS[model.id] ?? SHELLS.kite
  return (
    <group ref={carRef}>
      <Chassis m={m} />
      <group ref={bodyRef}>
        {model.id === 'kite' ? (
          <Suspense fallback={<Moulded m={m} model={model} />}>
            <Skin model={model} />
          </Suspense>
        ) : (
          <Moulded m={m} model={model} />
        )}
        <Wing m={m} model={model} />
        <Pins m={m} />
        {m.slim &&
          // roll cage over the cab
          [-1, 1].map((k) => (
            <group key={k}>
              <Bar a={[k * 0.13, 0.36, 0.2]} b={[k * 0.12, 0.545, 0]} color="#e9ecef" metal={0} />
              <Bar a={[k * 0.12, 0.545, 0]} b={[k * 0.12, 0.545, -0.2]} color="#e9ecef" metal={0} />
              <Bar a={[k * 0.12, 0.545, -0.2]} b={[k * 0.12, 0.4, -0.46]} color="#e9ecef" metal={0} />
              {k > 0 && [0, -0.2].map((z) => <Bar key={z} a={[-0.12, 0.545, z]} b={[0.12, 0.545, z]} color="#e9ecef" metal={0} />)}
            </group>
          ))}
      </group>
      {[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z], i) => (
        <group key={i} position={[x * m.track, m.r, z * m.base]} ref={(el) => (wheels.current[i] = el)}>
          <Wheel m={m} model={model} side={x} />
        </group>
      ))}
    </group>
  )
}
