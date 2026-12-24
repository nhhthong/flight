import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Studio, View, slab, still, usePointer } from '../../shared/gl.jsx'
import { useModel } from '../../shared/models.jsx'
import url from '../../shared/models/arm.glb?url'

/*
 * A real six-axis arm: the shapes and joint offsets are those of the ABB IRB 120, in metres, z up.
 * It is drawn twice, once as a blueprint and once painted, with a plane between the two that sweeps up or down.
 */
const SHEET = '#0d3970' // the page's paper colour, which the drawing must match exactly
const LINE = '#eef5ff'
const J2 = 0.29 // height of the shoulder
const UP = 0.27 // shoulder to elbow
const FORE = Math.hypot(0.302, 0.07) // elbow to wrist
const BEND = Math.atan2(0.07, 0.302)
const TOOL = 0.072 + 0.118 // wrist to fingertips
const TRAIL = 170

const LIGHTS = [
  [-3, 4, 4, 3, 3, '#ffffff', 13],
  [4, 3, 2, 1.4, 5, '#cfe2ff', 12],
  [0, 5, -3, 6, 1.4, '#ffffff', 8],
  [-4, 1, -3, 1, 5, '#8fb8ff', 9],
  [0, -4, 1, 8, 4, '#2c5da6', 1.6],
]

/** One solid, as line drawing and as painted part. The two materials are cut by opposite planes. */
function Solid({ geo, mat, kit, angle = 34, ...rest }) {
  const edges = useMemo(() => new THREE.EdgesGeometry(geo, angle), [geo, angle])
  useEffect(() => () => edges.dispose(), [edges])
  return (
    <group {...rest}>
      <mesh geometry={geo} material={kit.rim} />
      <mesh geometry={geo} material={kit.fill} />
      <lineSegments geometry={edges} material={kit.line} />
      <mesh geometry={geo} material={mat} castShadow receiveShadow />
    </group>
  )
}

function useKit() {
  const { gl } = useThree()
  const kit = useMemo(() => {
    const above = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0) // keeps what is over the sweep: the drawing
    const below = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0) // keeps what is under it: the machine
    const drawn = { toneMapped: false, clippingPlanes: [above] }
    const real = { clippingPlanes: [below] }
    // a line round every silhouette: the part again, pushed out along its normals and seen from inside
    const rim = new THREE.MeshBasicMaterial({ color: LINE, side: THREE.BackSide, ...drawn })
    rim.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.0011;')
    }
    return {
      above,
      below,
      rim,
      fill: new THREE.MeshBasicMaterial({ color: SHEET, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, ...drawn }),
      line: new THREE.LineBasicMaterial({ color: LINE, transparent: true, opacity: 0.62, ...drawn }),
      paint: new THREE.MeshPhysicalMaterial({ color: '#f2f4f5', roughness: 0.42, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.35, ...real }),
      accent: new THREE.MeshPhysicalMaterial({ color: '#ff6a13', roughness: 0.4, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.3, ...real }),
      steel: new THREE.MeshStandardMaterial({ color: '#c3c8ce', roughness: 0.26, metalness: 1, ...real }),
      dark: new THREE.MeshStandardMaterial({ color: '#23262b', roughness: 0.5, metalness: 0.35, ...real }),
      rubber: new THREE.MeshStandardMaterial({ color: '#121316', roughness: 0.9, ...real }),
    }
  }, [])
  useEffect(() => {
    gl.localClippingEnabled = true
    return () => Object.values(kit).forEach((m) => m.dispose?.())
  }, [gl, kit])
  return kit
}

/** A two-jaw gripper of the kind that bolts to this flange: body, rails, jaws with rubber pads. */
function Gripper({ kit, jaws }) {
  const g = useMemo(() => {
    const r = (w, h, d, b = 0.002) => {
      const s = new THREE.Shape()
      s.moveTo(-w / 2, -h / 2)
      s.lineTo(w / 2, -h / 2)
      s.lineTo(w / 2, h / 2)
      s.lineTo(-w / 2, h / 2)
      s.closePath()
      return slab(s, d, b, 3)
    }
    return { plate: new THREE.CylinderGeometry(0.024, 0.024, 0.01, 40), body: r(0.072, 0.042, 0.05, 0.003), rail: r(0.084, 0.014, 0.012, 0.001), jaw: r(0.012, 0.026, 0.02), finger: r(0.007, 0.016, 0.042, 0.0015), pad: r(0.003, 0.014, 0.02, 0.0008), port: new THREE.CylinderGeometry(0.004, 0.004, 0.016, 16) }
  }, [])
  useEffect(() => () => Object.values(g).forEach((x) => x.dispose()), [g])
  return (
    <group rotation-y={Math.PI / 2}>
      <Solid geo={g.plate} mat={kit.steel} kit={kit} rotation-x={Math.PI / 2} position-z={0.005} />
      <Solid geo={g.body} mat={kit.dark} kit={kit} position-z={0.035} />
      <Solid geo={g.port} mat={kit.steel} kit={kit} position={[0.02, 0.026, 0.028]} />
      <Solid geo={g.port} mat={kit.steel} kit={kit} position={[-0.02, 0.026, 0.028]} />
      <Solid geo={g.rail} mat={kit.steel} kit={kit} position-z={0.064} />
      <group ref={jaws}>
        {[1, -1].map((k) => (
          <group key={k}>
            <Solid geo={g.jaw} mat={kit.steel} kit={kit} position-z={0.077} />
            <Solid geo={g.finger} mat={kit.accent} kit={kit} position={[0, 0, 0.1]} />
            <Solid geo={g.pad} mat={kit.rubber} kit={kit} position={[-k * 0.005, 0, 0.108]} />
          </group>
        ))}
      </group>
    </group>
  )
}

function Robot({ solid }) {
  const { nodes } = useModel(url)
  const kit = useKit()
  const q = [useRef(), useRef(), useRef(), useRef(), useRef(), useRef()]
  const jaws = useRef()
  const dots = useRef()
  const mark = useRef()
  const beam = useRef()
  const p = usePointer()
  const calm = useMemo(still, [])
  const s = useMemo(() => ({ t: new THREE.Vector3(0.3, 0, 0.2), want: new THREE.Vector3(), n: 0, clock: 0, yaw: 0, sweep: solid ? 1 : 0, pos: new Float32Array(TRAIL * 3).fill(-99) }), []) // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((st, dt) => {
    const t = calm ? 5.1 : st.clock.elapsedTime
    // a loop by itself; a reader's pointer takes over. x to the right, y away from the reader, z up
    if (p.tx || p.ty) s.want.set(-0.04 + p.x * 0.4, -0.36 + Math.abs(p.x) * 0.16, 0.24 + p.y * 0.22)
    else s.want.set(Math.cos(t * 0.55) * 0.37, -0.2 - Math.sin(t * 0.55) * 0.16, 0.2 + Math.sin(t * 1.1) * 0.13)
    s.want.z = Math.max(0.03, s.want.z)
    s.t.lerp(s.want, calm ? 1 : Math.min(1, dt * 3.4))
    // the wrist sits straight above the fingertips; two links reach it
    const r = Math.max(0.2, Math.hypot(s.t.x, s.t.y))
    const h = s.t.z + TOOL - J2
    const d = THREE.MathUtils.clamp(Math.hypot(r, h), 0.12, UP + FORE - 0.004)
    const lean = Math.atan2(r, h) - Math.acos(THREE.MathUtils.clamp((UP * UP + d * d - FORE * FORE) / (2 * UP * d), -1, 1))
    const drop = BEND - Math.atan2(h - UP * Math.cos(lean), r - UP * Math.sin(lean))
    const yaw = Math.atan2(s.t.y, s.t.x)
    q[0].current.rotation.z = yaw
    q[1].current.rotation.y = lean
    q[2].current.rotation.y = drop - lean
    q[4].current.rotation.y = Math.PI / 2 - drop
    q[5].current.rotation.x = -yaw + Math.sin(t * 0.7) * 0.4
    const g = 0.017 + 0.012 * Math.sin(t * 1.7)
    jaws.current.children[0].position.x = g
    jaws.current.children[1].position.x = -g
    mark.current.position.set(s.t.x, s.t.y, 0.001)
    s.clock += dt
    if (s.clock > 0.035 && !calm) {
      s.clock = 0
      s.pos.set([s.t.x, s.t.y, s.t.z], s.n * 3)
      s.n = (s.n + 1) % TRAIL
      dots.current.geometry.attributes.position.needsUpdate = true
    }
    // the sweep between drawing and machine, in world height
    const goal = solid ? 1 : 0
    s.sweep = calm ? goal : s.sweep + Math.sign(goal - s.sweep) * Math.min(Math.abs(goal - s.sweep), dt * 0.62)
    const y = -0.02 + s.sweep * s.sweep * (3 - 2 * s.sweep) * 0.92
    kit.above.constant = -y
    kit.below.constant = y
    beam.current.visible = s.sweep > 0.01 && s.sweep < 0.99
    beam.current.position.z = y
  })
  const link = (name, mat, angle) => <Solid geo={nodes[name].geometry} position={nodes[name].position} scale={nodes[name].scale} rotation={nodes[name].rotation} mat={mat} kit={kit} angle={angle} />
  return (
    <group rotation-x={-Math.PI / 2}>
      {link('base_link', kit.paint)}
      <group ref={q[0]}>
        {link('link_1', kit.paint)}
        <group ref={q[1]} position-z={J2}>
          {link('link_2', kit.paint)}
          <group ref={q[2]} position-z={UP}>
            {link('link_3', kit.paint)}
            <group ref={q[3]} position-z={0.07}>
              {link('link_4', kit.paint)}
              <group ref={q[4]} position-x={0.302}>
                {link('link_5', kit.paint)}
                <group ref={q[5]} position-x={0.072}>
                  {link('link_6', kit.steel)}
                  <Gripper kit={kit} jaws={jaws} />
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
      {/* the last six seconds of the tool's path, and the point on the floor under it */}
      <points ref={dots} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[s.pos, 3]} />
        </bufferGeometry>
        <pointsMaterial toneMapped={false} color={LINE} size={3.4} sizeAttenuation={false} transparent opacity={0.75} />
      </points>
      <mesh ref={mark}>
        <ringGeometry args={[0.018, 0.021, 40]} />
        <meshBasicMaterial toneMapped={false} color={LINE} />
      </mesh>
      <group ref={beam}>
        <mesh>
          <ringGeometry args={[0.2, 0.203, 72]} />
          <meshBasicMaterial toneMapped={false} color={LINE} side={THREE.DoubleSide} />
        </mesh>
        <mesh>
          <circleGeometry args={[0.2, 72]} />
          <meshBasicMaterial toneMapped={false} color={LINE} transparent opacity={0.1} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      </group>
    </group>
  )
}

function Floor() {
  const ring = useMemo(() => {
    const pts = Array.from({ length: 161 }, (_, i) => new THREE.Vector3(Math.cos((i / 160) * Math.PI * 2) * 0.58, 0.0006, Math.sin((i / 160) * Math.PI * 2) * 0.58))
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: LINE, dashSize: 0.022, gapSize: 0.018, transparent: true, opacity: 0.6, toneMapped: false }))
    l.computeLineDistances()
    return l
  }, [])
  const flat = (el) => el && (el.material.toneMapped = false)
  return (
    <>
      <gridHelper ref={flat} args={[3, 60, '#1c4a87', '#1c4a87']} />
      <gridHelper ref={flat} args={[3, 12, '#6f93c8', '#3f69a8']} position-y={0.0003} />
      <mesh rotation-x={-Math.PI / 2} position-y={0.0002} receiveShadow>
        <planeGeometry args={[3, 3]} />
        <shadowMaterial color="#03142e" opacity={0.55} />
      </mesh>
      <primitive object={ring} />
    </>
  )
}

function Rig() {
  const { camera, size } = useThree()
  const p = usePointer()
  useFrame(() => {
    const far = size.width / size.height < 1 ? 2.35 : 1.95
    const a = 0.42 + p.x * 0.14
    camera.position.set(Math.sin(a) * far, 0.78 + p.y * 0.08, Math.cos(a) * far)
    camera.lookAt(0, 0.31, 0.04)
  })
  return null
}

export default function ArmScene({ live, solid }) {
  return (
    <View live={live} shadows camera={{ fov: 30, near: 0.05, far: 12, position: [0.8, 0.78, 1.8] }}>
      <fog attach="fog" args={[SHEET, 1.9, 3.6]} />
      <Studio boxes={LIGHTS} ambient="#101c33" intensity={0.74} />
      <directionalLight position={[-1.2, 2.4, 1.6]} intensity={0.95} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-0.9} shadow-camera-right={0.9} shadow-camera-top={0.9} shadow-camera-bottom={-0.9} shadow-bias={-0.0006} shadow-normalBias={0.003} />
      <Rig />
      <Floor />
      <Suspense fallback={null}>
        <Robot solid={solid} />
      </Suspense>
    </View>
  )
}
