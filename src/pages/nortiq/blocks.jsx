import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { View, still, usePointer } from '../../shared/gl.jsx'

const COUNT = 148 // one block per engineer, as the caption beside it says
const COLS = 13
const GAP = 1.16

/** The payroll as a city: 148 blocks that rise and fall in a slow wave and stand up under the pointer. */
function Blocks() {
  const mesh = useRef()
  const group = useRef()
  const p = usePointer()
  const { viewport } = useThree()
  const calm = useMemo(still, [])
  const o = useMemo(() => new THREE.Object3D(), [])
  const h = useMemo(() => new Float32Array(COUNT), [])
  useEffect(() => {
    const c = new THREE.Color()
    const tones = ['#2b50c9', '#3b63dd', '#2446bb', '#4c74ea']
    for (let i = 0; i < COUNT; i++) mesh.current.setColorAt(i, c.set(i % 37 === 7 ? '#e23a2a' : tones[(i * 7 + (i >> 3)) % 4]))
    mesh.current.instanceColor.needsUpdate = true
  }, [])
  useFrame((s, dt) => {
    const t = calm ? 2 : s.clock.elapsedTime
    // the pointer's place on the ground, near enough for a bump this wide
    const mx = p.x * 7 + p.y * 5
    const mz = p.x * 7 - p.y * 5
    for (let i = 0; i < COUNT; i++) {
      const x = ((i % COLS) - (COLS - 1) / 2) * GAP
      const z = (Math.floor(i / COLS) - 5.5) * GAP
      const near = p.tx || p.ty ? Math.exp(-((x - mx) ** 2 + (z - mz) ** 2) / 9) * 2.4 : 0
      const born = Math.min(1, Math.max(0, s.clock.elapsedTime * 1.4 - (i % COLS) * 0.05 - Math.floor(i / COLS) * 0.07))
      const want = (0.5 + (Math.sin(x * 0.7 + t * 0.8) + Math.cos(z * 0.8 - t * 0.6) + 2) * 0.42 + near) * (calm ? 1 : born)
      h[i] += (want - h[i]) * Math.min(1, dt * 7)
      o.position.set(x, h[i] / 2, z)
      o.scale.set(1, Math.max(0.02, h[i]), 1)
      o.updateMatrix()
      mesh.current.setMatrixAt(i, o.matrix)
    }
    mesh.current.instanceMatrix.needsUpdate = true
    group.current.scale.setScalar(viewport.width / 15.5)
  })
  return (
    <group ref={group} rotation={[Math.PI / 5.1, Math.PI / 4, 0, 'XYZ']} position={[0, -0.4, 0]}>
      <instancedMesh ref={mesh} args={[null, null, COUNT]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshLambertMaterial />
      </instancedMesh>
    </group>
  )
}

export default function BlockScene({ live }) {
  return (
    <View live={live} orthographic camera={{ position: [0, 0, 40], zoom: 40, near: 0.1, far: 100 }} flat>
      <ambientLight intensity={1.5} />
      <directionalLight position={[-6, 10, 9]} intensity={2.2} />
      <Blocks />
    </View>
  )
}
