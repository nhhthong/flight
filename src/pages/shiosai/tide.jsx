import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { DotSea, View, still, usePointer } from '../../shared/gl.jsx'

function Moon() {
  const ref = useRef()
  const { viewport } = useThree()
  const calm = useMemo(still, [])
  const p = usePointer()
  useFrame((s) => {
    ref.current.position.set(p.x * -0.12, 1.32 + (calm ? 0 : Math.sin(s.clock.elapsedTime * 0.25) * 0.05), -9)
    ref.current.scale.setScalar(viewport.width < 5 ? 0.7 : 1)
  })
  return (
    <group ref={ref}>
      <mesh>
        <circleGeometry args={[1.25, 72]} />
        <meshBasicMaterial color="#f3e4c1" toneMapped={false} />
      </mesh>
    </group>
  )
}

/** Moonrise over a sea of dots, with the light lying on the water. */
export default function TideScene({ live }) {
  return (
    <View live={live} camera={{ position: [0, 0.5, 7], fov: 38 }}>
      <Moon />
      <DotSea low="#2f3a45" high="#f0dcae" position={[0, -1.35, -2.5]} area={[34, 18]} step={0.16} amp={0.3} size={2.3} glint={1.4} />
    </View>
  )
}
