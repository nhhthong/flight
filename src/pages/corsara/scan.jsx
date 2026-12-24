import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js'
import { Studio, View, still, usePointer } from '../../shared/gl.jsx'
import { useCar, useModel } from '../../shared/models.jsx'
import url from '../../shared/models/car.glb?url'

const ROOM = [
  [0, 6, 0, 3.2, 12, '#ffffff', 16],
  [-7, 2.4, 2, 2, 11, '#fff4e2', 15],
  [7, 2, 0, 1.7, 12, '#dfe9ff', 13],
  [0, 2.2, 8, 9, 1.6, '#ffffff', 9],
  [0, 2.6, -8, 9, 1.2, '#ffd9a8', 9],
]
const LOOK = { paint: '#a80d12', trim: '#0d0e10' }
const ease = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b)

/** Points picked at random on the car's own surface, more of them where there is more metal. */
function sample(car, count) {
  car.updateMatrixWorld(true)
  const base = new THREE.Matrix4().copy(car.matrixWorld).invert()
  const list = []
  let total = 0
  car.traverse((o) => {
    if (!o.isMesh || o.name.startsWith('Interior') || o.material.name === 'Glass') return
    // positions are packed as short integers in the file; the sampler wants plain floats
    const src = o.geometry.attributes.position
    const g = new THREE.BufferGeometry()
    const a = new Float32Array(src.count * 3)
    const v = new THREE.Vector3()
    const m = new THREE.Matrix4().multiplyMatrices(base, o.matrixWorld)
    for (let i = 0; i < src.count; i++) v.fromBufferAttribute(src, i).applyMatrix4(m).toArray(a, i * 3)
    g.setAttribute('position', new THREE.BufferAttribute(a, 3))
    g.setIndex(o.geometry.index)
    const s = new MeshSurfaceSampler(new THREE.Mesh(g)).build()
    const w = s.distribution[s.distribution.length - 1] * (/Paint/.test(o.material.name) ? 1.6 : 0.6)
    list.push([s, w])
    total += w
  })
  const out = new Float32Array(count * 3)
  const v = new THREE.Vector3()
  let k = 0
  list.forEach(([s, w], i) => {
    const end = i === list.length - 1 ? count : Math.min(count, k + Math.round((w / total) * count))
    for (; k < end; k++) {
      s.sample(v)
      v.toArray(out, k * 3)
    }
  })
  return out
}

function Subject({ progress }) {
  const gltf = useModel(url)
  const { car, parts, materials, size } = useCar(gltf, LOOK)
  const { gl, size: view } = useThree()
  const root = useRef()
  const cloud = useRef()
  const sheet = useRef()
  const at = useRef(null)
  const p = usePointer()
  const calm = useMemo(still, [])
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), [])
  const points = useMemo(() => sample(car, view.width < 700 ? 26000 : 60000), [car]) // eslint-disable-line react-hooks/exhaustive-deps
  const uniforms = useMemo(() => ({ cut: { value: 0 }, dpr: { value: 1 }, on: { value: 1 }, bone: { value: new THREE.Color('#d9d2c4') }, flare: { value: new THREE.Color('#f5cf2e') } }), [])
  const rest = useMemo(() => Object.fromEntries(['BodyDoorLColor1', 'BodyDoorRColor1', 'BodyHood', 'BodyRearPanelsColor1'].map((n) => [n, parts[n]?.rotation.clone()])), [parts])
  useEffect(() => {
    gl.localClippingEnabled = true
    materials.forEach((m) => {
      m.clippingPlanes = [plane]
      m.needsUpdate = true
    })
    return () => materials.forEach((m) => m.dispose())
  }, [gl, materials, plane])
  const L = size.z / 2 + 0.15
  useFrame((s, dt) => {
    const want = progress.get()
    at.current = at.current === null || calm ? want : at.current + (want - at.current) * Math.min(1, dt * 5)
    const e = at.current
    const t = calm ? 0 : s.clock.elapsedTime
    root.current.rotation.y = -0.72 + e * 2.5 + p.x * 0.22 + Math.sin(t * 0.2) * 0.05
    // the scan runs from the nose to the tail; behind it the points become the car
    const cut = L - ease(0.04, 0.4, e) * L * 2
    uniforms.cut.value = cut
    uniforms.dpr.value = s.gl.getPixelRatio()
    cloud.current.visible = cut > -L + 0.01
    sheet.current.visible = cut > -L + 0.01 && cut < L - 0.01
    sheet.current.position.z = cut
    root.current.updateMatrixWorld()
    plane.normal.set(0, 0, 1)
    plane.constant = -cut
    plane.applyMatrix4(root.current.matrixWorld)
    // then every lid opens
    const o = ease(0.5, 0.78, e)
    const turn = (n, axis, a) => parts[n] && (parts[n].rotation[axis] = rest[n][axis] + a * o)
    turn('BodyDoorLColor1', 'z', 1.05)
    turn('BodyDoorRColor1', 'z', -1.05)
    turn('BodyHood', 'x', 0.75)
    turn('BodyRearPanelsColor1', 'x', -0.6)
  })
  return (
    <group ref={root}>
      <primitive object={car} />
      <points ref={cloud} position={car.position} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[points, 3]} />
        </bufferGeometry>
        <shaderMaterial
          uniforms={{ ...uniforms, off: { value: car.position.z } }}
          transparent
          depthWrite={false}
          vertexShader={`uniform float cut,dpr,off;varying float g;varying float a;
            void main(){float z=position.z+off;g=exp(-pow((z-cut)*5.,2.));a=step(z,cut+.02);vec4 v=modelViewMatrix*vec4(position,1.);
            gl_Position=projectionMatrix*v;gl_PointSize=dpr*(1.5+g*1.6)*max(1.,7.5/-v.z);}`}
          fragmentShader={`uniform vec3 bone,flare;varying float g;varying float a;
            void main(){if(a<.5||length(gl_PointCoord-.5)>.5)discard;gl_FragColor=vec4(mix(bone,flare,g),.72+g*.28);
            #include <colorspace_fragment>
            }`}
        />
      </points>
      <group ref={sheet}>
        <mesh position-y={0.72}>
          <planeGeometry args={[size.x + 0.7, 1.5]} />
          <meshBasicMaterial color="#f5cf2e" transparent opacity={0.07} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
        <mesh position-y={0.004}>
          <boxGeometry args={[size.x + 0.7, 0.008, 0.012]} />
          <meshBasicMaterial color="#f5cf2e" toneMapped={false} />
        </mesh>
      </group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow position-y={0.001}>
        <circleGeometry args={[7, 64]} />
        <shadowMaterial opacity={0.7} />
      </mesh>
      <gridHelper args={[14, 28, '#3f3f46', '#27272c']} />
    </group>
  )
}

function Fit() {
  const { camera, scene, size } = useThree()
  useEffect(() => {
    const wide = size.width / size.height
    const d = wide > 1.25 ? 7.8 : 7.8 * Math.min(2.9, 1.42 / wide)
    camera.position.set(0, d * 0.21, d)
    camera.lookAt(0, wide > 1.25 ? 0.45 : -0.8, 0)
    scene.fog.near = d * 1.6
    scene.fog.far = d * 3.2
  }, [camera, scene, size])
  return null
}

export default function ScanScene({ live, progress }) {
  return (
    <View live={live} shadows camera={{ fov: 32, position: [0, 1.6, 7.8] }}>
      <fog attach="fog" args={['#121214', 13, 26]} />
      <Studio boxes={ROOM} ambient="#17171b" />
      <directionalLight position={[2, 7, 3]} intensity={2.6} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} shadow-bias={-0.0005} />
      <Fit />
      <Suspense fallback={null}>
        <Subject progress={progress} />
      </Suspense>
    </View>
  )
}
