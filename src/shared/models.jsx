import { useMemo } from 'react'
import { useLoader } from '@react-three/fiber'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

/** Loads a model made by scripts/models.mjs. Suspends until it is here. */
export function useModel(url) {
  return useLoader(GLTFLoader, url, (l) => l.setMeshoptDecoder(MeshoptDecoder))
}

/**
 * A copy of the concept car with its own materials, standing on y = 0 with its nose towards +z.
 * `paint` colours the body, `trim` the lower panels and roof.
 */
export function useCar(gltf, { paint, trim, rough = 0.28, metal = 0.55 }) {
  return useMemo(() => {
    const own = new Map()
    const car = gltf.scene.clone(true)
    const parts = {}
    car.traverse((o) => {
      parts[o.name] = o
      if (!o.isMesh) return
      const src = o.material
      if (!own.has(src)) {
        let m = src.clone()
        if (src.name === 'Glass') m = new THREE.MeshPhysicalMaterial({ name: 'Glass', color: '#0c1114', transparent: true, opacity: 0.42, roughness: 0.02, metalness: 0, envMapIntensity: 1.5, depthWrite: false })
        if (/^Paint [12]/.test(src.name)) {
          m.color.set(src.name.startsWith('Paint 1') ? paint : trim)
          m.roughness = rough
          m.metalness = metal
          m.clearcoat = 1
          m.clearcoatRoughness = 0.03
        }
        own.set(src, m)
      }
      o.material = own.get(src)
      o.castShadow = src.name !== 'Glass'
    })
    const box = new THREE.Box3().setFromObject(car)
    const mid = box.getCenter(new THREE.Vector3())
    car.position.set(-mid.x, -box.min.y, -mid.z)
    return { car, parts, materials: [...own.values()], size: box.getSize(new THREE.Vector3()) }
  }, [gltf, paint, trim, rough, metal])
}
