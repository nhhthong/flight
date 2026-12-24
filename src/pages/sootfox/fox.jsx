import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Studio, View, slab, smooth, still, usePointer } from '../../shared/gl.jsx'

/*
 * The studio's mascot as the vinyl figure you could put on a desk: moulded in one colour of glossy plastic,
 * details in a second and third, seams where the parts join. It watches the pointer and jumps when clicked.
 */
const PINK = '#e0126f'
const DEEP = '#a80c52'
const CREAM = '#fff6e6'
const INK = '#17140f'
const LIME = '#c4e233'

const LIGHTS = [
  [-4, 5, 5, 3.4, 3.4, '#ffffff', 11],
  [5, 3, 3, 1.4, 6, '#ffe9f3', 9],
  [0, 6, -4, 7, 2, '#ffffff', 7],
  [-6, 0, -2, 1.4, 7, '#ff9cc8', 6],
  [0, -4, 4, 8, 3, '#ff5fa4', 1.2],
]

const Vinyl = ({ color, rough = 0.3 }) => <meshPhysicalMaterial color={color} roughness={rough} clearcoat={0.9} clearcoatRoughness={0.16} sheen={0.25} sheenColor="#ffffff" />

/** A ball pulled into shape by a function of its unit direction. */
function mould(shape, w = 72, h = 54) {
  const g = new THREE.SphereGeometry(1, w, h)
  const p = g.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    shape(v.fromBufferAttribute(p, i))
    p.setXYZ(i, v.x, v.y, v.z)
  }
  return smooth(g, 1.4)
}
/** Paints the cream mask on the head: its edge is worked out per pixel, so it is as clean as a spray stencil. */
function mask(shader) {
  shader.uniforms.cream = { value: new THREE.Color(CREAM) }
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;')
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;uniform vec3 cream;').replace(
    '#include <color_fragment>',
    `#include <color_fragment>
    float ax=abs(vAt.x);
    float line=-.16-ax*.08+.19*exp(-pow(ax-.68,2.)*16.)+.17*exp(-ax*ax*55.);
    float e=line-vAt.y;float w=fwidth(e)+.001;
    diffuseColor.rgb=mix(diffuseColor.rgb,cream,smoothstep(-w,w,e)*smoothstep(-.06,.02,vAt.z));`,
  )
}
const bump = (v, x, y, z, k) => Math.exp(((v.x * x + v.y * y + v.z * z) / Math.hypot(x, y, z) - 1) * k)

function useShapes() {
  const g = useMemo(() => {
    const rod = (len, r0, r1, bend = 0) => {
      const pts = Array.from({ length: 25 }, (_, i) => {
        const t = i / 24
        const r = (r0 + (r1 - r0) * t) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.72) / 0.28) ** 2)) * Math.sqrt(Math.min(1, t * 9 + 0.02))
        return new THREE.Vector2(r, t * len)
      })
      const o = new THREE.LatheGeometry(pts, 40)
      const p = o.attributes.position
      for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + bend * p.getY(i) ** 2)
      return smooth(o, 1.4)
    }
    return {
      // wide cheeks that come to points, a flat crown, a drawn-out muzzle
      head: mould((v) => {
        const cheek = bump(v, 1, -0.32, 0.25, 9) + bump(v, -1, -0.32, 0.25, 9)
        const muzzle = bump(v, 0, -0.3, 1, 11)
        const n = v.clone()
        v.set(v.x * 1.08, v.y * 0.84, v.z * 0.86)
        v.addScaledVector(n, cheek * 0.2)
        v.z += muzzle * 0.44
        v.y -= muzzle * 0.05
      }),
      ear: mould((v) => {
        const t = (v.y + 1) / 2
        const w = Math.max(0, 1 - t) ** 0.72
        v.set(v.x * 0.36 * w * 1.5, t * 0.86, v.z * 0.2 * w * 1.6)
      }),
      nose: mould((v) => v.set(v.x * 0.13, v.y * 0.09, v.z * 0.09)),
      eye: mould((v) => v.set(v.x * 0.118, v.y * 0.165, v.z * 0.07)),
      lid: new THREE.TorusGeometry(0.12, 0.014, 10, 30, Math.PI),
      glint: new THREE.SphereGeometry(1, 20, 14),
      body: mould((v) => {
        const low = (1 - v.y) / 2
        v.set(v.x * (0.4 + 0.2 * low), v.y * 0.62, v.z * (0.36 + 0.17 * low))
      }),
      bib: mould((v) => {
        const low = (1 - v.y) / 2
        v.set(v.x * (0.24 + 0.09 * low), v.y * 0.47, v.z * (0.36 + 0.17 * low) * 1.03)
      }),
      arm: rod(0.62, 0.13, 0.155, 0.12),
      foot: mould((v) => v.set(v.x * 0.24, Math.max(-0.12, v.y * 0.17), v.z * 0.34)),
      tail: mould((v) => {
        const t = (v.y + 1) / 2
        const w = Math.sin(Math.min(1, t * 1.02) * Math.PI) ** 0.7 * (0.55 + 0.75 * t)
        v.set(v.x * 0.36 * w * 1.25 + 0.75 * t * t, t * 1.5, v.z * 0.36 * w * 1.25)
      }),
      tip: mould((v) => {
        const t = 0.66 + ((v.y + 1) / 2) * 0.345
        const w = Math.sin(Math.min(1, t * 1.02) * Math.PI) ** 0.7 * (0.55 + 0.75 * t)
        const r = v.y < -0.92 ? 0 : 1.03
        const a = Math.atan2(v.z, v.x)
        v.set(Math.cos(a) * 0.36 * w * 1.25 * r + 0.75 * t * t, t * 1.5 + 0.008, Math.sin(a) * 0.36 * w * 1.25 * r)
      }),
      base: smooth(new THREE.LatheGeometry([[0, 0], [1.02, 0], [1.06, 0.03], [1.06, 0.11], [1.03, 0.145], [0.98, 0.15], [0, 0.15]].map(([a, b]) => new THREE.Vector2(a, b)), 90), 0.5),
      coin: smooth(new THREE.LatheGeometry([[0, -0.03], [0.21, -0.03], [0.225, -0.05], [0.29, -0.05], [0.305, -0.035], [0.305, 0.035], [0.29, 0.05], [0.225, 0.05], [0.21, 0.03], [0, 0.03]].map(([a, b]) => new THREE.Vector2(a, b)), 60), 0.5),
      cube: slab(squareRound(0.44, 0.09), 0.44, 0.07, 6),
      gem: new THREE.OctahedronGeometry(0.32),
      cross: [slab(squareRound(0.44, 0.05, 0.15), 0.13, 0.03, 5), slab(squareRound(0.15, 0.05, 0.44), 0.13, 0.03, 5)],
    }
  }, [])
  useEffect(() => () => Object.values(g).flat().forEach((x) => x.dispose()), [g])
  return g
}
function squareRound(w, r, h = w) {
  const s = new THREE.Shape()
  s.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2)
  s.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI)
  s.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5)
  s.absarc(w / 2 - r, -h / 2 + r, r, Math.PI * 1.5, Math.PI * 2)
  return s
}

const TOYS = [
  ['coin', LIME, -1.75, 0.95, -0.5, 0.9],
  ['cube', CREAM, 1.8, 1.0, -0.7, 0.7],
  ['gem', '#ff4f9e', 1.85, -0.75, 0.2, 1.1],
  ['cross', LIME, -1.85, -0.7, 0.1, 0.8],
]

function Fox({ hop }) {
  const g = useShapes()
  const all = useRef()
  const head = useRef()
  const eyes = useRef()
  const tail = useRef()
  const shade = useRef()
  const arms = [useRef(), useRef()]
  const ears = [useRef(), useRef()]
  const toys = useRef([])
  const p = usePointer()
  const calm = useMemo(still, [])
  const s = useMemo(() => ({ seen: hop, left: 0 }), []) // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((st, dt) => {
    const t = calm ? 0.6 : st.clock.elapsedTime
    if (hop !== s.seen) {
      s.seen = hop
      s.left = calm ? 0 : 1
    }
    s.left = Math.max(0, s.left - dt * 1.15)
    const k = 1 - s.left
    // crouch, leap with a full turn, land and squash
    const air = s.left > 0 ? Math.sin(THREE.MathUtils.clamp((k - 0.12) / 0.62, 0, 1) * Math.PI) : 0
    const squash = s.left > 0 ? Math.sin(Math.min(1, k / 0.12) * Math.PI) * 0.13 + Math.sin(THREE.MathUtils.clamp((k - 0.74) / 0.26, 0, 1) * Math.PI) * 0.15 : 0
    const turn = s.left > 0 ? THREE.MathUtils.smoothstep(k, 0.12, 0.74) * Math.PI * 2 : 0
    const breath = Math.sin(t * 1.9) * 0.008
    all.current.position.y = -1.42 + air * 0.72
    all.current.rotation.y = p.x * 0.22 + turn
    all.current.scale.set(1 + squash * 0.6 - breath, 1 - squash + breath * 2, 1 + squash * 0.6 - breath)
    head.current.rotation.set(-p.y * 0.3 + 0.03, p.x * 0.5, Math.sin(t * 0.9) * 0.045 - p.x * 0.06)
    eyes.current.scale.y = !calm && t % 3.7 < 0.13 ? 0.08 : 1
    tail.current.rotation.set(0.32, 0, -0.62 + Math.sin(t * 2.3) * 0.13 + air * 0.3)
    arms.forEach((a, i) => (a.current.rotation.z = (i ? -1 : 1) * (Math.PI - 0.5 - air * 1.9 - Math.sin(t * 1.9) * 0.03)))
    ears.forEach((e, i) => (e.current.rotation.z = (i ? -1 : 1) * (0.36 - air * 0.18 + (t % 5 < 0.35 ? Math.sin(t * 38) * 0.08 * (i ? 1 : 0.2) : 0))))
    shade.current.opacity = 0.5 - air * 0.3
    toys.current.forEach((m, i) => {
      if (!m) return
      const v = TOYS[i][5]
      m.rotation.set(t * v * 0.6 + i, t * v * 0.8 + i * 2, 0)
      m.position.y = TOYS[i][3] + Math.sin(t * v + i) * 0.12 + p.y * 0.12 * (i % 2 ? 1 : -1)
      m.position.x = TOYS[i][2] + p.x * 0.18 * (i % 2 ? 1 : -1)
    })
  })
  const part = (geo, color, props, rough) => (
    <mesh geometry={geo} castShadow receiveShadow {...props}>
      <Vinyl color={color} rough={rough} />
    </mesh>
  )
  return (
    <>
      <group ref={all}>
        {part(g.body, PINK, { position: [0, 0.72, 0] })}
        {part(g.bib, CREAM, { position: [0, 0.74, 0.02] })}
        <group ref={tail} position={[0.16, 0.34, -0.36]}>
          {part(g.tail, PINK)}
          {part(g.tip, CREAM)}
        </group>
        {[-1, 1].map((k, i) => (
          <group key={k}>
            {part(g.foot, DEEP, { position: [k * 0.27, 0.12, 0.2], 'rotation-y': k * 0.22 })}
            <group ref={arms[i]} position={[k * 0.36, 1.04, 0.08]} rotation-x={-0.25}>
              {part(g.arm, i ? PINK : PINK)}
              <mesh geometry={g.glint} position={[0.045, 0.57, 0]} scale={[0.15, 0.13, 0.15]} castShadow>
                <Vinyl color={DEEP} />
              </mesh>
            </group>
          </group>
        ))}
        {/* neck joint, then the head on it */}
        <mesh position-y={1.24}>
          <cylinderGeometry args={[0.24, 0.28, 0.12, 40]} />
          <Vinyl color={DEEP} />
        </mesh>
        <group ref={head} position={[0, 1.98, 0.04]}>
          <mesh geometry={g.head} castShadow receiveShadow>
            <meshPhysicalMaterial color={PINK} roughness={0.3} clearcoat={0.9} clearcoatRoughness={0.16} onBeforeCompile={mask} />
          </mesh>
          {[-1, 1].map((k, i) => (
            <group key={k} ref={ears[i]} position={[k * 0.56, 0.5, -0.06]}>
              {part(g.ear, PINK)}
              {part(g.ear, INK, { position: [0, 0.06, 0.15], scale: [0.6, 0.7, 0.72] })}
              {part(g.ear, DEEP, { position: [0, 0.565, -0.002], scale: [0.4, 0.35, 0.44] })}
            </group>
          ))}
          <mesh geometry={g.nose} position={[0, -0.2, 1.285]} castShadow>
            <Vinyl color={INK} rough={0.12} />
          </mesh>
          <group ref={eyes} position-y={0.12}>
            {[-1, 1].map((k) => (
              <group key={k} position={[k * 0.4, 0.02, 0.835]} scale={1.2} rotation={[-0.08, k * 0.42, 0]}>
                <mesh geometry={g.eye}>
                  <meshPhysicalMaterial color="#0c0a08" roughness={0.04} clearcoat={1} />
                </mesh>
                <mesh geometry={g.glint} position={[0.036, 0.06, 0.055]} scale={[0.03, 0.036, 0.014]}>
                  <meshBasicMaterial color="#fff" />
                </mesh>
                <mesh geometry={g.glint} position={[-0.034, -0.06, 0.055]} scale={[0.014, 0.017, 0.01]}>
                  <meshBasicMaterial color="#fff" />
                </mesh>
              </group>
            ))}
          </group>
        </group>
      </group>
      {/* display stand */}
      <mesh geometry={g.base} position-y={-1.58} receiveShadow>
        <Vinyl color={LIME} rough={0.35} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-1.428}>
        <circleGeometry args={[0.95, 60]} />
        <meshBasicMaterial ref={shade} color="#3c4a08" transparent opacity={0.5} depthWrite={false} alphaMap={useBlob()} />
      </mesh>
      {TOYS.map(([shape, c, x, y, z], i) => (
        <group key={i} ref={(el) => (toys.current[i] = el)} position={[x, y, z]}>
          {shape === 'cross' ? g.cross.map((q, n) => <mesh key={n} geometry={q}><Vinyl color={c} /></mesh>) : null}
          {shape === 'coin' ? (
            <mesh geometry={g.coin}>
              <meshPhysicalMaterial color={c} roughness={0.25} metalness={0.35} clearcoat={1} />
            </mesh>
          ) : null}
          {shape === 'cube' ? <mesh geometry={g.cube}><Vinyl color={c} /></mesh> : null}
          {shape === 'gem' ? (
            <mesh geometry={g.gem}>
              <meshPhysicalMaterial color={c} roughness={0.06} metalness={0.1} clearcoat={1} flatShading envMapIntensity={1.6} />
            </mesh>
          ) : null}
        </group>
      ))}
    </>
  )
}

/** A soft round spot, for the shadow under the feet. */
function useBlob() {
  const t = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const x = c.getContext('2d')
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 64)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.45, '#999')
    g.addColorStop(1, '#000')
    x.fillStyle = g
    x.fillRect(0, 0, 128, 128)
    return new THREE.CanvasTexture(c)
  }, [])
  useEffect(() => () => t.dispose(), [t])
  return t
}

function Fit() {
  const { camera } = useThree()
  useEffect(() => camera.lookAt(0, 0.28, 0), [camera])
  return null
}

export default function FoxScene({ live, hop }) {
  return (
    <View live={live} shadows camera={{ position: [0, 0.85, 8.4], fov: 31 }}>
      <Fit />
      <Studio boxes={LIGHTS} ambient="#2a1a22" />
      <ambientLight intensity={0.35} />
      <directionalLight position={[-3, 6, 5]} intensity={1.5} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-2.4} shadow-camera-right={2.4} shadow-camera-top={2.6} shadow-camera-bottom={-2.6} shadow-bias={-0.0008} shadow-normalBias={0.02} />
      <Fox hop={hop} />
    </View>
  )
}
