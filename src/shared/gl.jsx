import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** A transparent canvas that stops drawing when `live` is false. */
export function View({ live, children, camera, shadows = false, ...rest }) {
  return (
    <Canvas frameloop={live ? 'always' : 'never'} dpr={[1, 1.75]} shadows={shadows && 'percentage'} camera={camera} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping }} {...rest}>
      {children}
    </Canvas>
  )
}

/** Reflections from a dark studio with a few long softboxes: [x, y, z, width, height, colour, power]. */
export function Studio({ boxes, ambient = '#05060a', intensity = 1 }) {
  const { gl, scene } = useThree()
  useEffect(() => {
    const room = new THREE.Scene()
    room.background = new THREE.Color(ambient)
    const trash = []
    for (const [x, y, z, w, h, color, power] of boxes) {
      const g = new THREE.PlaneGeometry(w, h)
      // a softbox is brightest in the middle and fades to its edge; a flat white card gives plastic-looking glints
      const m = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { c: { value: new THREE.Color(color).multiplyScalar(power) } },
        vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'uniform vec3 c;varying vec2 u;void main(){vec2 e=smoothstep(1.,.55,abs(u));gl_FragColor=vec4(c*e.x*e.y*(1.-.35*dot(u,u)*.5),1.);}',
      })
      const p = new THREE.Mesh(g, m)
      p.position.set(x, y, z)
      p.lookAt(0, 0, 0)
      room.add(p)
      trash.push(g, m)
    }
    const pm = new THREE.PMREMGenerator(gl)
    const map = pm.fromScene(room, 0.012).texture
    scene.environment = map
    scene.environmentIntensity = intensity
    trash.forEach((t) => t.dispose())
    return () => {
      scene.environment = null
      map.dispose()
      pm.dispose()
    }
  }, [gl, scene, boxes, ambient, intensity])
  return null
}

/** The pointer over the whole window as -1..1, eased. Touch leaves it at rest. */
export function usePointer() {
  const p = useMemo(() => ({ x: 0, y: 0, tx: 0, ty: 0 }), [])
  useEffect(() => {
    if (still()) return
    const on = (e) => {
      if (e.pointerType !== 'mouse') return
      p.tx = (e.clientX / innerWidth) * 2 - 1
      p.ty = 1 - (e.clientY / innerHeight) * 2
    }
    window.addEventListener('pointermove', on, { passive: true })
    return () => window.removeEventListener('pointermove', on)
  }, [p])
  useFrame((_, dt) => {
    const k = Math.min(1, dt * 4)
    p.x += (p.tx - p.x) * k
    p.y += (p.ty - p.y) * k
  })
  return p
}

/** A sea made of dots. It rolls by itself and swells under the pointer. */
export function DotSea({ low, high, size = 2.4, amp = 0.32, area = [26, 16], step = 0.15, position, opacity = 1, glint = 0 }) {
  const mat = useRef()
  const p = usePointer()
  const calm = useMemo(still, [])
  const geo = useMemo(() => {
    const nx = Math.round(area[0] / step)
    const nz = Math.round(area[1] / step)
    const a = new Float32Array(nx * nz * 3)
    let k = 0
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        a[k++] = (i / (nx - 1) - 0.5) * area[0]
        a[k++] = 0
        a[k++] = (j / (nz - 1) - 0.5) * area[1]
      }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(a, 3))
    return g
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [area[0], area[1], step])
  useEffect(() => () => geo.dispose(), [geo])
  const uniforms = useMemo(
    () => ({ t: { value: 3 }, m: { value: new THREE.Vector2() }, size: { value: size }, amp: { value: amp }, low: { value: new THREE.Color(low) }, high: { value: new THREE.Color(high) }, op: { value: opacity }, dpr: { value: 1 }, hf: { value: new THREE.Vector2(area[0] / 2, area[1] / 2) }, glint: { value: glint } }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  useFrame((s, dt) => {
    if (!calm) uniforms.t.value += Math.min(dt, 0.05)
    uniforms.m.value.set(p.x * area[0] * 0.34, -p.y * area[1] * 0.3)
    uniforms.dpr.value = s.gl.getPixelRatio()
  })
  return (
    <points geometry={geo} position={position} frustumCulled={false}>
      <shaderMaterial
        ref={mat}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        vertexShader={`
          uniform float t,size,amp,dpr,glint;uniform vec2 m,hf;varying float vh;varying float va;varying float vg;
          void main(){
            vec3 q=position;
            float h=sin(q.x*.55+t*.7)*.5+sin(q.z*.9-t*.9+q.x*.3)*.35+sin((q.x+q.z)*1.7+t*1.3)*.15;
            float d=distance(q.xz,m);
            h+=exp(-d*d*.35)*sin(d*3.2-t*3.4)*1.1;
            q.y+=h*amp;vh=h*.5+.5;
            vec2 e=abs(q.xz)/hf;
            va=smoothstep(1.,.55,e.x)*smoothstep(1.,.45,e.y);
            vg=glint*exp(-pow(q.x/(1.1+(hf.y-q.z)*.12),2.))*step(.62,fract(sin(dot(position.xz,vec2(12.99,78.23)))*43758.5+t*.35));
            vec4 v=modelViewMatrix*vec4(q,1.);
            gl_Position=projectionMatrix*v;
            gl_PointSize=min(9.,size*(1.+vg)*dpr*(6./-v.z)*(.55+vh*.8));
          }`}
        fragmentShader={`
          uniform vec3 low,high;uniform float op;varying float vh;varying float va;varying float vg;
          void main(){
            float d=length(gl_PointCoord-.5);
            if(d>.5)discard;
            gl_FragColor=vec4(mix(low,high,clamp(smoothstep(.35,1.,vh)+vg,0.,1.)),va*op*smoothstep(.5,.36,d));
            #include <colorspace_fragment>
          }`}
      />
    </points>
  )
}

/** A flat outline with rounded corners, centred on the origin. */
export function roundRect(w, h, r, Kind = THREE.Shape) {
  const s = new Kind()
  const [x, y] = [-w / 2, -h / 2]
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0)
  s.lineTo(x + w, y + h - r)
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2)
  s.lineTo(x + r, y + h)
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI)
  s.lineTo(x, y + r)
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5)
  return s
}

/** Rounds the shading of a shape while edges sharper than `angle` stay crisp. */
export function smooth(g, angle = 0.6) {
  const out = mergeVertices(toCreasedNormals(g, angle), 1e-5)
  if (out !== g) g.dispose()
  return out
}

/** A slab from an outline, its middle at z = 0. */
export function slab(shape, depth, bevel = 0, soft = 4) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: soft, curveSegments: 28 })
  g.translate(0, 0, -(depth - bevel * 2) / 2)
  return smooth(g)
}
