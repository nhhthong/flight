import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { slab, roundRect } from '../../shared/gl.jsx'
import { Bar, Car, SHELLS, Shock } from './cars.jsx'

/* The yard: 56 m by 36 m of tarmac with a painted oval, cones to hit and cells to collect. */
const HALF_X = 28
const HALF_Z = 18
const KMH = 3.6

function groundTexture() {
  const W = 2048
  const H = Math.round((W * HALF_Z) / HALF_X)
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const x = c.getContext('2d')
  x.fillStyle = '#34363c'
  x.fillRect(0, 0, W, H)
  // the worn, darker groove where the cars run
  x.save()
  x.filter = 'blur(26px)'
  x.strokeStyle = 'rgba(14,14,18,0.55)'
  x.lineWidth = 130
  x.beginPath()
  x.ellipse(W / 2, H / 2, (19 * W) / (HALF_X * 2), (10.5 * W) / (HALF_X * 2), 0, 0, Math.PI * 2)
  x.stroke()
  x.restore()
  // speckle, so the surface reads as tarmac rather than a flat fill
  for (let i = 0; i < 26000; i++) {
    const v = 40 + Math.random() * 30
    x.fillStyle = `rgba(${v + 20},${v + 20},${v + 26},${0.25 + Math.random() * 0.4})`
    x.fillRect(Math.random() * W, Math.random() * H, 1.6, 1.6)
  }
  const s = W / (HALF_X * 2)
  // oval racing line
  x.lineWidth = 0.35 * s
  x.strokeStyle = '#f4f1ea'
  x.setLineDash([2.2 * s, 1.4 * s])
  x.beginPath()
  x.ellipse(W / 2, H / 2, 19 * s, 10.5 * s, 0, 0, Math.PI * 2)
  x.stroke()
  x.setLineDash([])
  x.strokeStyle = '#ff5a1f'
  x.lineWidth = 0.22 * s
  x.beginPath()
  x.ellipse(W / 2, H / 2, 25 * s, 15.5 * s, 0, 0, Math.PI * 2)
  x.stroke()
  // start grid
  for (let i = 0; i < 8; i++) {
    x.fillStyle = i % 2 ? '#f4f1ea' : '#16181d'
    x.fillRect(W / 2 - 0.5 * s, H / 2 + (10.5 + (i - 4) * 0.62) * s, 1 * s, 0.62 * s)
  }
  // border
  x.strokeStyle = '#f4f1ea'
  x.lineWidth = 0.3 * s
  x.strokeRect(0.6 * s, 0.6 * s, W - 1.2 * s, H - 1.2 * s)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

const CONES = [
  [-8, 0], [-4, 0], [0, 0], [4, 0], [8, 0],
  [-14, -6], [-12, -8], [14, 6], [12, 8], [-14, 6], [14, -6],
  [0, -6], [0, 6], [20, 0], [-20, 0],
].map(([x, z]) => ({ x, z }))

const CELLS = [[19, -9], [-19, 9], [0, -14], [-22, -3], [22, 4], [6, 13], [-8, -12], [12, -2], [-12, 3], [0, 3]]


function Reflections() {
  const { gl, scene } = useThree()
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const map = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = map
    scene.environmentIntensity = 0.55
    return () => {
      scene.environment = null
      map.dispose()
      pmrem.dispose()
    }
  }, [gl, scene])
  return null
}

/** Low sun behind a line of hills, on the inside of a dome. */
function Sky() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 d;
          float ridge(float a,float s,float o){return sin(a*3.+o)*.5+sin(a*7.+o*2.)*.27+sin(a*17.+o)*.1+sin(a*31.+s)*.04;}
          void main(){
            vec3 n=normalize(d);float a=atan(n.x,n.z);float h=n.y;
            vec3 c=mix(vec3(1.,.80,.60),vec3(.955,.945,.915),smoothstep(-.02,.24,h));
            c=mix(c,vec3(.80,.87,.92),smoothstep(.3,.9,h));
            float g=max(0.,dot(n,normalize(vec3(.72,.17,.55))));
            c+=vec3(1.,.62,.28)*pow(g,14.)*.3+vec3(1.,.9,.7)*pow(g,420.);
            c=mix(c,vec3(.80,.70,.66),step(h,.055+.022*ridge(a,2.,1.)));
            c=mix(c,vec3(.55,.52,.54),step(h,.026+.015*ridge(a+2.,5.,4.)));
            gl_FragColor=vec4(c,1.);
            #include <colorspace_fragment>
          }`,
      }),
    [],
  )
  useEffect(() => () => mat.dispose(), [mat])
  return (
    <mesh material={mat} renderOrder={-1}>
      <sphereGeometry args={[150, 48, 24]} />
    </mesh>
  )
}

/** Rubber left behind by a sliding car: a ring buffer of small dark quads. */
const MARKS = 700
function useMarks() {
  const ref = useRef()
  const next = useRef(0)
  const o = useMemo(() => new THREE.Object3D(), [])
  useEffect(() => {
    o.scale.setScalar(0)
    o.updateMatrix()
    for (let i = 0; i < MARKS; i++) ref.current.setMatrixAt(i, o.matrix)
    ref.current.instanceMatrix.needsUpdate = true
  }, [o])
  const lay = (x, z, h, len) => {
    o.position.set(x, 0.006 + (next.current % 7) * 0.0004, z)
    o.rotation.set(-Math.PI / 2, 0, h)
    o.scale.set(1, len, 1)
    o.updateMatrix()
    ref.current.setMatrixAt(next.current, o.matrix)
    ref.current.instanceMatrix.needsUpdate = true
    next.current = (next.current + 1) % MARKS
  }
  return [ref, lay]
}

/** Things beyond the boards that give the yard a place: tyre walls, light masts, flags. */
function Paddock() {
  const tyres = useRef()
  const spots = useMemo(() => {
    const out = []
    for (const [cx, cz, dx, dz] of [[-24, -16.4, 1, 0], [24, 16.4, -1, 0], [24, -16.4, -1, 0], [-24, 16.4, 1, 0]])
      for (let i = 0; i < 9; i++) for (let y = 0; y < 3; y++) out.push([cx + dx * i * 0.78, 0.13 + y * 0.25, cz + dz * i])
    return out
  }, [])
  useEffect(() => {
    const o = new THREE.Object3D()
    const c = new THREE.Color()
    spots.forEach((p, i) => {
      o.position.set(...p)
      o.updateMatrix()
      tyres.current.setMatrixAt(i, o.matrix)
      tyres.current.setColorAt(i, c.set(Math.floor(i / 3) % 2 ? '#e9e5dc' : '#c8431a'))
    })
    tyres.current.instanceMatrix.needsUpdate = true
    tyres.current.instanceColor.needsUpdate = true
  }, [spots])
  return (
    <>
      <instancedMesh ref={tyres} args={[null, null, spots.length]} castShadow>
        <cylinderGeometry args={[0.37, 0.37, 0.23, 18]} />
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
      {[[-30, -20], [30, -20], [-30, 20], [30, 20]].map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0, z]}>
          <mesh position={[0, 2.6, 0]}>
            <cylinderGeometry args={[0.07, 0.12, 5.2, 10]} />
            <meshStandardMaterial color="#5b5f66" roughness={0.5} metalness={0.6} />
          </mesh>
          <mesh position={[0, 5.2, 0]} rotation={[0, Math.atan2(-x, -z), 0]}>
            <boxGeometry args={[1.5, 0.45, 0.2]} />
            <meshStandardMaterial color="#fff3d8" emissive="#ffe2a8" emissiveIntensity={1.1} />
          </mesh>
        </group>
      ))}
      {[-18, -9, 0, 9, 18].flatMap((x, i) =>
        [-1, 1].map((k) => (
          <group key={`${x}${k}`} position={[x, 0, k * (HALF_Z + 1.2)]}>
            <mesh position={[0, 1.6, 0]}>
              <cylinderGeometry args={[0.03, 0.03, 3.2, 6]} />
              <meshStandardMaterial color="#5b5f66" />
            </mesh>
            <mesh position={[0.36, 2.35, 0]} castShadow>
              <boxGeometry args={[0.7, 1.5, 0.02]} />
              <meshStandardMaterial color={['#ff5a1f', '#f4f1ea', '#1f6bff', '#f4f1ea', '#f2c200'][i]} roughness={0.8} />
            </mesh>
          </group>
        )),
      )}
    </>
  )
}

function World({ model, input, active, onTelemetry, onLap, resetKey }) {
  const car = useRef()
  const body = useRef()
  const [marks, lay] = useMarks()
  const wheels = useRef([])
  const coneRefs = useRef([])
  const cellRef = useRef()
  const ground = useMemo(groundTexture, [])
  useEffect(() => () => ground.dispose(), [ground])

  const sim = useRef(null)
  if (!sim.current) {
    sim.current = { x: 1.6, z: 10.5, h: -Math.PI / 2, vx: 0, vz: 0, steer: 0, spin: 0, cell: 0, score: 0, tick: 0, lap: 0, laps: 0, px: 0, gates: 0, lastFwd: 0, pitch: 0, cones: CONES.map((c) => ({ ...c, vx: 0, vz: 0, tilt: 0, ax: 0, az: 0 })) }
  }
  // Taking the wheel, or Reset, puts the car on the grid; giving it back leaves it where it is.
  useEffect(() => {
    if (!active && resetKey === 0) return
    const s = sim.current
    Object.assign(s, { x: 1.6, z: 10.5, h: -Math.PI / 2, vx: 0, vz: 0, steer: 0, cell: 0, score: 0, lap: 0, laps: 0, gates: 0 })
    s.cones.forEach((c, i) => Object.assign(c, CONES[i], { vx: 0, vz: 0, tilt: 0 }))
    onTelemetry({ speed: 0, score: 0, lap: 0, laps: 0 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, active])

  const cam = useMemo(() => ({ pos: new THREE.Vector3(9, 3, 10.5), look: new THREE.Vector3(0, 0.4, 10.5), at: new THREE.Vector3(0, 0.6, 10.5) }), [])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const s = sim.current
    const k = input.current
    const auto = !active
    // when nobody is driving, the car laps the oval by itself as a demo
    let throttle = (k.up ? 1 : 0) - (k.down ? 1 : 0)
    let turn = (k.left ? 1 : 0) - (k.right ? 1 : 0)
    if (auto) {
      const a = Math.atan2(s.z / 10.5, s.x / 19) + 0.35
      const tx = Math.cos(a) * 19
      const tz = Math.sin(a) * 10.5
      const want = Math.atan2(tx - s.x, tz - s.z)
      let d = want - s.h
      d = Math.atan2(Math.sin(d), Math.cos(d))
      turn = THREE.MathUtils.clamp(d * 2.2, -1, 1)
      throttle = 0.42
    }
    const fx = Math.sin(s.h)
    const fz = Math.cos(s.h)
    let fwd = s.vx * fx + s.vz * fz
    let lat = s.vx * fz - s.vz * fx
    const top = model.top / KMH
    if (throttle > 0) fwd += model.accel * throttle * (1 - Math.max(0, fwd) / top) * dt
    else if (throttle < 0) fwd += (fwd > 0.5 ? -26 : -model.accel * 0.5 * (1 + Math.min(0, fwd) / (top * 0.35))) * dt
    if (k.brake) fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), 30 * dt)
    fwd -= fwd * 0.35 * dt
    lat -= lat * Math.min(1, model.grip * (k.brake ? 0.35 : 1) * dt)
    s.steer += (turn - s.steer) * Math.min(1, 9 * dt)
    const bite = THREE.MathUtils.clamp(fwd / 4, -1, 1)
    s.h += s.steer * model.turn * bite * dt * (1 - Math.min(0.45, Math.abs(fwd) / top / 2))
    const nfx = Math.sin(s.h)
    const nfz = Math.cos(s.h)
    s.vx = nfx * fwd + nfz * lat
    s.vz = nfz * fwd - nfx * lat
    s.x += s.vx * dt
    s.z += s.vz * dt
    // boards round the yard
    const bx = HALF_X - 1.2
    const bz = HALF_Z - 1.2
    if (Math.abs(s.x) > bx) { s.x = Math.sign(s.x) * bx; s.vx *= -0.35 }
    if (Math.abs(s.z) > bz) { s.z = Math.sign(s.z) * bz; s.vz *= -0.35 }
    // cones
    s.cones.forEach((c, i) => {
      const dx = c.x - s.x
      const dz = c.z - s.z
      const d2 = dx * dx + dz * dz
      const sp = Math.hypot(s.vx, s.vz)
      if (d2 < 0.72 && sp > 0.6) {
        const d = Math.sqrt(d2) || 1
        c.vx = s.vx * 0.9 + (dx / d) * 2
        c.vz = s.vz * 0.9 + (dz / d) * 2
        c.ax = dz / d
        c.az = -dx / d
        c.tilt = Math.min(1.45, c.tilt + sp * 0.2)
        s.vx *= 0.9
        s.vz *= 0.9
      }
      c.x += c.vx * dt
      c.z += c.vz * dt
      c.vx -= c.vx * 2.4 * dt
      c.vz -= c.vz * 2.4 * dt
      c.x = THREE.MathUtils.clamp(c.x, -bx, bx)
      c.z = THREE.MathUtils.clamp(c.z, -bz, bz)
      const m = coneRefs.current[i]
      if (m) {
        m.position.set(c.x, 0, c.z)
        m.rotation.set(c.ax * c.tilt, 0, c.az * c.tilt)
      }
    })
    // laps: the clock starts when the car moves, and a lap counts only by way of both ends and the far side
    if (!auto) {
      if (s.lap > 0 || Math.abs(fwd) > 0.3) s.lap += dt
      if (s.x > 12) s.gates |= 1
      if (s.x < -12) s.gates |= 2
      if (s.z < -4) s.gates |= 4
      if (s.gates === 7 && s.z > 3 && s.px < 0 !== s.x < 0 && Math.abs(s.x) < 4) {
        s.laps += 1
        onLap(s.lap)
        s.lap = 0
        s.gates = 0
      }
      s.px = s.x
    }
    // rubber, from the back tyres, while the car is sliding or the brake is on
    if ((Math.abs(lat) > 1.5 || (k.brake && Math.abs(fwd) > 3)) && !auto) {
      const len = Math.hypot(s.vx, s.vz) * dt + 0.06
      const dir = Math.atan2(s.vx, s.vz)
      for (const sx of [-0.36, 0.36]) lay(s.x - nfx * 0.55 + nfz * sx, s.z - nfz * 0.55 - nfx * sx, dir, len)
    }
    // the cell to collect
    const [cx, cz] = CELLS[s.cell % CELLS.length]
    if (!auto && (cx - s.x) ** 2 + (cz - s.z) ** 2 < 1.7) {
      s.cell += 1
      s.score += 1
    }
    if (cellRef.current) {
      const [nx, nz] = CELLS[s.cell % CELLS.length]
      cellRef.current.position.set(nx, 0.75 + Math.sin(state.clock.elapsedTime * 3) * 0.12, nz)
      cellRef.current.rotation.y += dt * 2
      cellRef.current.visible = !auto
    }
    // place the car
    const c = car.current
    c.position.set(s.x, 0, s.z)
    c.rotation.set(0, s.h, 0)
    // the shell leans out of a corner and dips under braking; the wheels stay flat
    const push = (fwd - s.lastFwd) / Math.max(dt, 0.001)
    s.lastFwd = fwd
    s.pitch += (THREE.MathUtils.clamp(-push * 0.004, -0.05, 0.06) - s.pitch) * Math.min(1, 8 * dt)
    body.current.rotation.set(s.pitch, 0, THREE.MathUtils.clamp(lat * 0.03 + s.steer * bite * 0.045, -0.12, 0.12))
    s.spin += (fwd / (SHELLS[model.id]?.r ?? 0.2)) * dt
    wheels.current.forEach((w, i) => {
      if (!w) return
      w.rotation.set(s.spin, i < 2 ? s.steer * 0.5 : 0, 0, 'YXZ')
    })
    // chase camera
    if (auto) {
      // parade: low and close, sliding from the car's front quarter to its flank; the headline has the sky
      const t = state.clock.elapsedTime * 0.16
      const side = 1.1 + Math.sin(t) * 0.75
      const wide = state.camera.aspect > 1
      const d = wide ? 3.1 : 4.6
      cam.pos.set(s.x + Math.sin(s.h + side) * d, 0.82, s.z + Math.cos(s.h + side) * d)
      // on a wide screen look past the car, so that it stands on the right, clear of the words
      const off = wide ? 0.95 : 0
      cam.look.set(s.x - Math.cos(s.h + side) * off, wide ? 1.0 : 0.62, s.z + Math.sin(s.h + side) * off)
      // the first frame is already the shot: flying in from above would put tarmac behind the headline
      state.camera.position.lerp(cam.pos, cam.set ? Math.min(1, 3.2 * dt) : 1)
      cam.at.lerp(cam.look, cam.set ? Math.min(1, 9 * dt) : 1)
      cam.set = true
    } else {
      const fast = Math.min(1, Math.abs(fwd) / top)
      cam.pos.set(s.x - nfx * (3.9 + fast * 1.1), 1.75 + fast * 0.25, s.z - nfz * (3.9 + fast * 1.1))
      cam.look.set(s.x + nfx * 2.2, 0.55, s.z + nfz * 2.2)
      state.camera.position.lerp(cam.pos, Math.min(1, 5 * dt))
      cam.at.lerp(cam.look, Math.min(1, 10 * dt))
    }
    // the lens widens with speed
    const fov = auto ? 40 : 50 + Math.min(1, Math.abs(fwd) / top) * 16
    state.camera.fov += (fov - state.camera.fov) * Math.min(1, 4 * dt)
    state.camera.updateProjectionMatrix()
    state.camera.lookAt(cam.at)
    // telemetry at 8 Hz is plenty for a readout
    s.tick += dt
    if (s.tick > 0.125) {
      s.tick = 0
      onTelemetry({ speed: Math.abs(fwd) * KMH, score: s.score, lap: s.lap, laps: s.laps })
    }
  })

  return (
    <>
      <Sky />
      <Reflections />
      <fog attach="fog" args={['#e6cdb6', 40, 130]} />
      <hemisphereLight args={['#fff4e6', '#3b3a40', 0.7]} />
      <directionalLight position={[26, 15, 20]} color="#ffd9ae" intensity={2.6} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02} shadow-camera-left={-32} shadow-camera-right={32} shadow-camera-top={24} shadow-camera-bottom={-24} shadow-camera-far={80} />
      <instancedMesh ref={marks} args={[null, null, MARKS]} frustumCulled={false}>
        <planeGeometry args={[0.15, 1]} />
        <meshBasicMaterial color="#0c0c0f" transparent opacity={0.4} depthWrite={false} />
      </instancedMesh>
      <Paddock />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[HALF_X * 2, HALF_Z * 2]} />
        <meshStandardMaterial map={ground} roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial color="#8f8a80" roughness={1} />
      </mesh>
      {/* boards */}
      {[
        [0, -HALF_Z, HALF_X * 2, 0.3],
        [0, HALF_Z, HALF_X * 2, 0.3],
        [-HALF_X, 0, 0.3, HALF_Z * 2],
        [HALF_X, 0, 0.3, HALF_Z * 2],
      ].map(([x, z, w, d], i) => (
        <mesh key={i} position={[x, 0.3, z]} castShadow>
          <boxGeometry args={[w, 0.6, d]} />
          <meshStandardMaterial color={i % 2 ? '#f4f1ea' : '#ff5a1f'} roughness={0.7} />
        </mesh>
      ))}
      {CONES.map((_, i) => (
        <group key={i} ref={(el) => (coneRefs.current[i] = el)}>
          <mesh position={[0, 0.3, 0]} castShadow>
            <coneGeometry args={[0.2, 0.6, 14]} />
            <meshStandardMaterial color="#ff5a1f" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.31, 0]}>
            <cylinderGeometry args={[0.075, 0.122, 0.13, 14]} />
            <meshStandardMaterial color="#f4f1ea" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.02, 0]}>
            <boxGeometry args={[0.46, 0.04, 0.46]} />
            <meshStandardMaterial color="#16181d" />
          </mesh>
        </group>
      ))}
      <group ref={cellRef}>
        <mesh castShadow>
          <boxGeometry args={[0.36, 0.7, 0.36]} />
          <meshStandardMaterial color="#b6ff3c" emissive="#7dff00" emissiveIntensity={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.4, 0]}>
          <boxGeometry args={[0.16, 0.1, 0.16]} />
          <meshStandardMaterial color="#16181d" />
        </mesh>
      </group>
      <Car carRef={car} bodyRef={body} wheels={wheels} model={model} />
    </>
  )
}

/** The yard and the car. Renders only while on screen; drives itself until `active`. */
export default function Yard({ model, input, active, onTelemetry, onLap, resetKey, className = '', label }) {
  const ref = useRef(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { rootMargin: '80px' })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [])
  return (
    <div ref={ref} className={className} role="img" aria-label={label}>
      <Canvas shadows="percentage" dpr={[1, 1.75]} camera={{ fov: 46, near: 0.1, far: 200, position: [-9, 6, 10.5] }} frameloop={on ? 'always' : 'never'} gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 0.92 }}>
        <World model={model} input={input} active={active} onTelemetry={onTelemetry} onLap={onLap} resetKey={resetKey} />
      </Canvas>
    </div>
  )
}

/* --------------------------------------------------------------- taken apart */

/** A moulded case with rounded edges, lying flat. */
const boxes = new Map()
function Case({ size: [w, h, d], at, color, rough = 0.5, metal = 0.2, map }) {
  const key = `${w},${h},${d}`
  if (!boxes.has(key)) {
    const g = slab(roundRect(w, d, Math.min(w, d) * 0.12), h, 0.006, 3)
    g.rotateX(-Math.PI / 2)
    boxes.set(key, g)
  }
  return (
    <mesh geometry={boxes.get(key)} position={at} castShadow>
      <meshStandardMaterial color={color} roughness={rough} metalness={metal} map={map} />
    </mesh>
  )
}

let packLabel
function packTexture() {
  if (packLabel) return packLabel
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 640
  const x = c.getContext('2d')
  const draw = () => {
    x.fillStyle = '#c8f03c'
    x.fillRect(0, 0, 256, 640)
    x.fillStyle = '#14161a'
    x.fillRect(0, 0, 256, 120)
    x.save()
    x.translate(128, 390)
    x.rotate(-Math.PI / 2)
    x.textAlign = 'center'
    x.font = "900 104px 'Red Hat Display Variable', sans-serif"
    x.fillText('5200', 0, 10)
    x.font = "700 34px 'Red Hat Display Variable', sans-serif"
    x.fillText('mAh  2S  7.4 V  60C', 0, 66)
    x.restore()
  }
  draw()
  packLabel = new THREE.CanvasTexture(c)
  packLabel.colorSpace = THREE.SRGBColorSpace
  packLabel.anisotropy = 8
  document.fonts.ready.then(() => {
    draw()
    packLabel.needsUpdate = true
  })
  return packLabel
}

const metal = (color = '#c9ced6', rough = 0.24) => <meshStandardMaterial color={color} roughness={rough} metalness={1} />

/** What the shell hides: battery, speed control, steering servo, motor, shaft and four shocks. */
function Works({ m, refs }) {
  const y = m.r * 0.72
  const x = m.slim ? 0.6 : 1 // the buggy's plate is narrower
  return (
    <>
      <group ref={(e) => (refs.current.tray = e)}>
        <Case size={[0.17 * x, 0.09, 0.5]} at={[-0.095 * x, y + 0.03, 0.03]} color="#1b1d21" />
        <mesh position={[-0.095 * x, y + 0.0762, 0.03]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[0.15 * x, 0.46]} />
          <meshStandardMaterial map={packTexture()} roughness={0.5} />
        </mesh>
        {/* speed control with a finned cooler and its fan */}
        <Case size={[0.13 * x, 0.05, 0.16]} at={[0.1 * x, y + 0.01, 0.05]} color="#17191d" />
        {[-3, -2, -1, 0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[0.1 * x + i * 0.015 * x, y + 0.05, 0.05]}>
            <boxGeometry args={[0.004, 0.03, 0.13]} />
            {metal('#2c6bff', 0.35)}
          </mesh>
        ))}
        <mesh position={[0.1 * x, y + 0.072, 0.05]}>
          <cylinderGeometry args={[0.036, 0.036, 0.012, 32, 1, true]} />
          <meshStandardMaterial color="#17191d" side={THREE.DoubleSide} />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[0.1 * x, y + 0.072, 0.05]} rotation={[0.35, (i / 5) * Math.PI * 2, 0, 'YXZ']}>
            <boxGeometry args={[0.064, 0.002, 0.014]} />
            <meshStandardMaterial color="#e8eaee" />
          </mesh>
        ))}
        {/* servo and its arm */}
        <Case size={[0.075, 0.07, 0.11]} at={[0.09 * x, y + 0.02, 0.28]} color="#16181c" />
        <mesh position={[0.09 * x, y + 0.063, 0.3]}>
          <cylinderGeometry args={[0.016, 0.016, 0.014, 20]} />
          {metal('#ff5a1f', 0.35)}
        </mesh>
        <Bar a={[0.09 * x, y + 0.07, 0.3]} b={[0.01, y + 0.07, 0.36]} r={0.007} color="#c9ced6" metal={1} />
        {/* brushless motor: ribbed can, end bell, three heavy wires */}
        <group position={[0.1 * x, y + 0.05, -0.24]} rotation-x={Math.PI / 2}>
          <mesh castShadow>
            <cylinderGeometry args={[0.062, 0.062, 0.17, 40]} />
            {metal('#1d2025', 0.35)}
          </mesh>
          {Array.from({ length: 11 }, (_, i) => (
            <mesh key={i} position-y={-0.06 + i * 0.012} rotation-x={Math.PI / 2}>
              <torusGeometry args={[0.063, 0.003, 8, 44]} />
              {metal('#ff5a1f', 0.3)}
            </mesh>
          ))}
          {[-0.09, 0.09].map((e) => (
            <mesh key={e} position-y={e}>
              <cylinderGeometry args={[0.058, 0.058, 0.014, 40]} />
              {metal()}
            </mesh>
          ))}
          <mesh position-y={-0.12}>
            <cylinderGeometry args={[0.007, 0.007, 0.06, 14]} />
            {metal('#eceff2', 0.12)}
          </mesh>
        </group>
        {['#2c6bff', '#f2c200', '#e2e5e9'].map((c, i) => (
          <Bar key={c} a={[(0.07 + i * 0.03) * x, y + 0.05, -0.15]} b={[(0.07 + i * 0.03) * x, y + 0.03, -0.03]} r={0.007} color={c} metal={0} />
        ))}
      </group>
      <Bar a={[0, m.r + 0.005, -m.base]} b={[0, m.r + 0.005, m.base]} r={0.011} color="#d6dae0" metal={1} />
      {!m.slim &&
        [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, z], i) => (
          <group key={i} ref={(e) => (refs.current[`s${i}`] = e)} position={[sx * 0.19, m.r + 0.08, z * m.base]} rotation-z={sx * 0.5}>
            <Shock h={0.2} />
          </group>
        ))}
    </>
  )
}

function Bench({ model, progress }) {
  const m = SHELLS[model.id]
  const [root, car, body, wheels, refs] = [useRef(), useRef(), useRef(), useRef([]), useRef({})]
  const eased = useRef(0)
  const { size } = useThree()
  useFrame((s, dt) => {
    const p = progress.get()
    eased.current += (p - eased.current) * Math.min(1, dt * 6)
    const e = eased.current
    const k = THREE.MathUtils.smoothstep(e, 0.12, 0.62)
    body.current.position.y = k * 0.95
    body.current.rotation.x = -k * 0.12
    wheels.current.forEach((w, i) => {
      if (!w) return
      w.position.x = (i % 2 ? 1 : -1) * (m.track + k * 0.5)
      w.rotation.x = e * 5
    })
    refs.current.tray.position.y = THREE.MathUtils.smoothstep(e, 0.3, 0.8) * 0.3
    for (let i = 0; i < 4; i++) if (refs.current[`s${i}`]) refs.current[`s${i}`].position.y = m.r + 0.08 + THREE.MathUtils.smoothstep(e, 0.35, 0.85) * 0.14
    root.current.rotation.y = 0.75 + e * 1.9
    root.current.position.y = -0.62 - k * 0.12
    const wide = size.width / size.height > 1
    s.camera.position.set(0, 1.15, wide ? 4.3 : 6.4)
    s.camera.lookAt(0, 0.12, 0)
  })
  return (
    <group ref={root}>
      <Car carRef={car} bodyRef={body} wheels={wheels} model={model} />
      <Works m={m} refs={refs} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.002} receiveShadow>
        <circleGeometry args={[2.6, 64]} />
        <shadowMaterial opacity={0.5} />
      </mesh>
    </group>
  )
}

/** The chosen car on a turntable; `progress` runs from whole (0) to in pieces (1). */
export function Teardown({ model, progress, live }) {
  return (
    <Canvas shadows="percentage" dpr={[1, 1.75]} frameloop={live ? 'always' : 'never'} camera={{ fov: 34, position: [0, 1.15, 4.3] }} gl={{ antialias: true, alpha: true, toneMapping: THREE.NeutralToneMapping }}>
      <Reflections />
      <ambientLight intensity={0.35} />
      <directionalLight position={[-3, 5, 4]} intensity={2.6} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-2} shadow-camera-right={2} shadow-camera-top={2.4} shadow-camera-bottom={-2} />
      <directionalLight position={[4, 2, -4]} intensity={1.6} color="#ff8a4d" />
      <Bench key={model.id} model={model} progress={progress} />
    </Canvas>
  )
}
