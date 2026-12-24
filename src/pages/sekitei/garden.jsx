import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { View, still, usePointer } from '../../shared/gl.jsx'

const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646

/** Where the stones stand: in groups of three, two and so on, each group round its own centre. */
function plan(n, w, d) {
  const r = rng(4021)
  const homes = [[-0.27, -0.1], [0.24, 0.16], [0.05, -0.27], [-0.12, 0.27], [0.36, -0.22]]
  return Array.from({ length: n }, (_, i) => {
    const [hx, hz] = homes[Math.floor(i / 3)]
    const k = i % 3
    const a = k === 1 ? 0.35 + r() * 0.5 : 2.5 + r() * 0.6 // to the front of the main stone, one each side
    const size = [0.36, 0.26, 0.19][k] * (0.85 + r() * 0.35)
    const off = k ? 0.58 + r() * 0.1 : 0
    return { x: hx * w + Math.cos(a) * off, z: hz * d + Math.sin(a) * off * 0.8, s: size, tall: k ? 0.75 + r() * 0.3 : 1.25 + r() * 0.6, a: r() * 6, id: i }
  })
}

const hash = (x, y, z) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453
  return n - Math.floor(n)
}
/** Smooth value noise, -1 to 1, and the same added up over octaves. */
function noise(x, y, z) {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)]
  const f = (t) => t * t * (3 - 2 * t)
  const [u, v, w] = [f(x - i), f(y - j), f(z - k)]
  const mix = (a, b, t) => a + (b - a) * t
  const row = (dy, dz) => mix(hash(i, j + dy, k + dz), hash(i + 1, j + dy, k + dz), u)
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w) * 2 - 1
}
const fbm = (x, y, z, n = 4) => {
  let [s, a, f] = [0, 0.5, 1]
  for (let i = 0; i < n; i++, a *= 0.5, f *= 2.07) s += a * noise(x * f, y * f, z * f)
  return s
}

/** A boulder: flat breaks from splitting, bedding lines, a rough skin, and lichen where rain sits. */
function rockGeo(seed) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 26).deleteAttribute('normal').deleteAttribute('uv'))
  const p = g.attributes.position
  const r = rng(seed * 977 + 11)
  const cuts = Array.from({ length: 11 }, () => new THREE.Vector4(r() * 2 - 1, r() * 1.6 - 0.5, r() * 2 - 1, 0.6 + r() * 0.26))
  cuts.forEach((c) => {
    const l = Math.hypot(c.x, c.y, c.z)
    c.set(c.x / l, c.y / l, c.z / l, c.w)
  })
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    v.multiplyScalar(1 + 0.16 * fbm(v.x * 1.3 + seed * 7, v.y * 1.3, v.z * 1.3, 2))
    for (const c of cuts) {
      const o = v.x * c.x + v.y * c.y + v.z * c.z - c.w
      if (o > 0) v.set(v.x - c.x * o * 0.94, v.y - c.y * o * 0.94, v.z - c.z * o * 0.94)
    }
    const bed = Math.abs(noise(v.x * 1.1 + seed, v.y * 5.5 + v.x * 1.6, v.z * 1.1)) // thin layers, tilted
    v.multiplyScalar(1 + 0.055 * fbm(v.x * 4 + seed, v.y * 4, v.z * 4, 5) - 0.03 * (1 - Math.min(1, bed * 5)))
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  const n = g.attributes.normal
  const col = new Float32Array(p.count * 3)
  const [base, pale, rust, lichen, wet] = ['#62635f', '#8a8981', '#6f5f4e', '#7f8a62', '#33362f'].map((h) => new THREE.Color(h))
  const c = new THREE.Color()
  const step = THREE.MathUtils.smoothstep
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
    c.copy(base)
      .lerp(pale, step(fbm(x * 2 + seed, y * 6, z * 2), -0.1, 0.45) * 0.7)
      .lerp(rust, step(fbm(x * 1.6, y * 1.6 + seed, z * 1.6), 0.08, 0.4) * 0.5)
      .lerp(lichen, step(n.getY(i) + fbm(x * 5, y * 5, z * 5 + seed) * 0.9, 0.62, 0.95) * 0.75)
      .lerp(wet, (1 - step(y, -0.55, -0.1)) * 0.7)
      .multiplyScalar(0.86 + 0.28 * hash(x * 91, y * 87, z * 83))
    c.toArray(col, i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return g
}

/** The raked bed as a texture: straight lines, and rings where a stone stands. */
function rake(c, w, d, stones, moss) {
  const k = 1024 / Math.max(w, d)
  c.width = w * k
  c.height = d * k
  const x = c.getContext('2d')
  x.fillStyle = '#d9d4c8'
  x.fillRect(0, 0, c.width, c.height)
  x.lineWidth = Math.max(1.2, 0.028 * k)
  const line = (draw) => {
    x.strokeStyle = 'rgba(96,90,78,.55)'
    x.beginPath()
    draw(0)
    x.stroke()
    x.strokeStyle = 'rgba(255,253,246,.8)'
    x.beginPath()
    draw(0.028 * k)
    x.stroke()
  }
  for (let y = 0.05; y < d; y += 0.085) line((o) => (x.moveTo(0, y * k + o), x.lineTo(c.width, y * k + o)))
  const mains = stones.filter((s) => s.id % 3 === 0)
  for (const s of mains) {
    const [cx, cy] = [(s.x + w / 2) * k, (s.z + d / 2) * k]
    x.fillStyle = '#d9d4c8'
    x.beginPath()
    x.ellipse(cx, cy, 1.02 * k, 0.88 * k, 0, 0, 7)
    x.fill()
    for (let r = 0.55; r < 1.02; r += 0.085) line((o) => x.ellipse(cx + o * 0.7, cy + o * 0.7, r * k, r * 0.86 * k, 0, 0, 7))
    if (!moss) continue
    x.fillStyle = '#4f6d42'
    x.beginPath()
    for (let a = 0; a <= 6.3; a += 0.12) {
      const q = 0.55 + Math.sin(a * 3 + s.id) * 0.05 + Math.sin(a * 5) * 0.03
      x.lineTo(cx + Math.cos(a) * q * k, cy + Math.sin(a) * q * 0.86 * k)
    }
    x.fill()
  }
}

/** The roof of the wall: a pitched bed, half-round tiles down both sides with their end discs, and a ridge. */
function Tiles({ w, y }) {
  const n = Math.round(w / 0.115)
  const tube = useRef()
  const disc = useRef()
  useEffect(() => {
    const o = new THREE.Object3D()
    for (let i = 0; i < n * 2; i++) {
      const s = i % 2 ? 1 : -1
      const x = (Math.floor(i / 2) - (n - 1) / 2) * (w / n)
      o.rotation.set(Math.PI / 2 + s * 0.46, 0, 0)
      o.position.set(x, y + 0.075, s * 0.115)
      o.updateMatrix()
      tube.current.setMatrixAt(i, o.matrix)
      o.rotation.set(Math.PI / 2, 0, 0)
      o.position.set(x, y + 0.022, s * 0.222)
      o.updateMatrix()
      disc.current.setMatrixAt(i, o.matrix)
    }
    tube.current.instanceMatrix.needsUpdate = disc.current.instanceMatrix.needsUpdate = true
  }, [n, w, y])
  const clay = <meshStandardMaterial color="#4b5257" roughness={0.42} metalness={0.25} />
  return (
    <group>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, y + 0.062, s * 0.11]} rotation-x={s * 0.46} castShadow receiveShadow>
          <boxGeometry args={[w, 0.025, 0.25]} />
          {clay}
        </mesh>
      ))}
      <instancedMesh key={`t${n}`} ref={tube} args={[null, null, n * 2]} castShadow frustumCulled={false}>
        <cylinderGeometry args={[0.026, 0.026, 0.25, 14]} />
        {clay}
      </instancedMesh>
      <instancedMesh key={`d${n}`} ref={disc} args={[null, null, n * 2]} frustumCulled={false}>
        <cylinderGeometry args={[0.034, 0.034, 0.02, 20]} />
        {clay}
      </instancedMesh>
      <mesh position-y={y + 0.135} rotation-z={Math.PI / 2} castShadow>
        <cylinderGeometry args={[0.045, 0.045, w + 0.04, 18]} />
        {clay}
      </mesh>
    </group>
  )
}

function Garden({ area, stones, moss, site }) {
  const root = useRef()
  const kids = useRef([])
  const { size } = useThree()
  const p = usePointer()
  const calm = useMemo(still, [])
  // a plot of 3:2, drawn so that 18 square metres fill the frame well and larger ones pull back
  const w = Math.sqrt(area * 1.5) * 0.78 + 0.9
  const d = w / 1.5
  const set = useMemo(() => plan(stones, w, d), [stones, w, d])
  const rocks = useMemo(() => Array.from({ length: 5 }, (_, i) => rockGeo(i + 1)), [])
  useEffect(() => () => rocks.forEach((g) => g.dispose()), [rocks])
  const tex = useMemo(() => {
    const t = new THREE.CanvasTexture(document.createElement('canvas'))
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [])
  useEffect(() => () => tex.dispose(), [tex])
  useEffect(() => {
    rake(tex.image, w, d, set, moss)
    tex.dispose() // the size changed, so the old upload cannot be reused
    tex.needsUpdate = true
  }, [tex, w, d, set, moss])
  const zoom = useRef(0)
  useFrame((s, dt) => {
    const t = calm ? 0 : s.clock.elapsedTime
    const want = (size.width / size.height > 1.15 ? 7.2 : 6) / (w + 1.4)
    zoom.current += (want - zoom.current) * (zoom.current ? Math.min(1, dt * 5) : 1)
    root.current.scale.setScalar(zoom.current)
    root.current.rotation.y = -0.5 + Math.sin(t * 0.18) * 0.16 + p.x * 0.3
    kids.current.forEach((m, i) => m && set[i] && m.scale.lerp(new THREE.Vector3(set[i].s, set[i].s * set[i].tall, set[i].s * 0.9), Math.min(1, dt * 6)))
  })
  const wall = { court: 1.15, roof: 0.16, indoor: 0.06 }[site]
  return (
    <group ref={root}>
      <mesh receiveShadow position-y={-0.08}>
        <boxGeometry args={[w + 0.3, 0.16, d + 0.3]} />
        <meshStandardMaterial color={site === 'indoor' ? '#6d5238' : '#5a5b56'} roughness={0.9} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.006} receiveShadow>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial map={tex} roughness={1} />
      </mesh>
      {/* earth wall under a tiled cap for a courtyard, a low kerb elsewhere */}
      <group position={[0, 0, -d / 2 - 0.08]}>
        <mesh position-y={wall / 2} castShadow receiveShadow>
          <boxGeometry args={[w + 0.3, wall, 0.12]} />
          <meshStandardMaterial color={site === 'court' ? '#a48d72' : '#6d5238'} roughness={1} />
        </mesh>
        {site === 'court' && <Tiles w={w + 0.44} y={wall} />}
      </group>
      {set.map((s, i) => (
        <mesh key={i} ref={(m) => (kids.current[i] = m)} geometry={rocks[i % 5]} position={[s.x, s.s * s.tall * 0.45, s.z]} rotation-y={s.a} scale={0.001} castShadow receiveShadow>
          <meshStandardMaterial vertexColors color={['#e8e8e4', '#ffffff', '#cfd4d2'][i % 3]} roughness={0.92} />
        </mesh>
      ))}
    </group>
  )
}

export default function GardenScene({ live, ...rest }) {
  return (
    <View live={live} shadows camera={{ position: [0, 5.2, 7.4], fov: 38 }} onCreated={({ camera }) => camera.lookAt(0, 0, 0)}>
      <hemisphereLight args={['#fffaf0', '#8a8f80', 1.5]} />
      <directionalLight position={[-5, 6, 3]} intensity={3} color="#ffeccb" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} shadow-bias={-0.0006} />
      <Garden {...rest} />
    </View>
  )
}
