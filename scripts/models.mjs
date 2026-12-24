/*
 * Prepares the two downloaded 3D models for the web and writes them to src/shared/models.
 *
 *   node scripts/models.mjs <folder with CarConcept.glb> <folder with the seven IRB 120 STL files>
 *
 * Needs @gltf-transform/core, /extensions, /functions, meshoptimizer and sharp, which the site itself
 * does not use; install them outside the project and point NODE_TOOLS at that folder's package.json.
 *
 * Sources
 *   CarConcept.glb  github.com/KhronosGroup/glTF-Sample-Assets, CC BY 4.0. Logos are not covered by the
 *                   licence, so the badge texture, the tyre lettering and the number plate are taken out here.
 *   *.stl           github.com/ros-industrial/abb, abb_irb120_support/meshes/irb120_3_58/visual, Apache-2.0
 */
import { createRequire } from 'node:module'
import { readFileSync, mkdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import * as THREE from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const tools = createRequire(resolve(process.env.NODE_TOOLS ?? 'package.json'))
const { Document, NodeIO } = tools('@gltf-transform/core')
const { ALL_EXTENSIONS, EXTMeshoptCompression } = tools('@gltf-transform/extensions')
const { dedup, prune, weld, simplify, textureCompress, meshopt } = tools('@gltf-transform/functions')
const { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } = tools('meshoptimizer')
const sharp = tools('sharp')
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])

const [cars, arms] = process.argv.slice(2)
const out = join(import.meta.dirname, '../src/shared/models')
mkdirSync(out, { recursive: true })
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const save = async (name, doc) => {
  await io.write(join(out, name), doc)
  console.log(name, Math.round(statSync(join(out, name)).size / 1024), 'kB')
}

/* the car */
{
  const doc = await io.read(join(cars, 'CarConcept.glb'))
  const root = doc.getRoot()
  root.listExtensionsUsed().find((e) => e.extensionName === 'KHR_materials_variants')?.dispose()
  const drop = /^(License Plate|InteriorSteeringEmblem|InteriorPedal|InteriorFloormats|InteriorSteeringDashColumn|BodyWindshieldWipers$)/
  root.listNodes().filter((n) => drop.test(n.getName())).forEach((n) => n.dispose())
  const badge = root.listTextures()[3]
  for (const m of root.listMaterials()) {
    if (m.getEmissiveTexture() === badge) m.setEmissiveTexture(null).setEmissiveFactor([0, 0, 0])
    if (m.getBaseColorTexture() === badge) m.setBaseColorTexture(null)
    if (m.getName() === 'Tireside') m.setBaseColorTexture(null).setNormalTexture(null).setBaseColorFactor([0.012, 0.012, 0.013, 1]).setRoughnessFactor(0.75) // lettering with logos
    m.setExtension('KHR_materials_transmission', null) // the page draws glass its own way, without a second render pass
  }
  await doc.transform(
    prune(),
    dedup(),
    weld(),
    // the panels keep every point, or their edges tear when a door opens; this only drops what no eye can see
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.9, error: 0.00004 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 78 }),
    prune(),
    meshopt({ encoder: MeshoptEncoder, level: 'high' }),
  )
  await save('car.glb', doc)
}

/* the robot: seven links, each in the frame of its own joint */
{
  const doc = new Document()
  doc.createExtension(EXTMeshoptCompression).setRequired(true)
  const buffer = doc.createBuffer()
  const scene = doc.createScene()
  for (const name of ['base_link', 'link_1', 'link_2', 'link_3', 'link_4', 'link_5', 'link_6']) {
    const b = readFileSync(join(arms, `${name}.stl`))
    const n = b.readUInt32LE(80)
    const pos = new Float32Array(n * 9)
    for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) pos[i * 9 + k] = b.readFloatLE(84 + i * 50 + 12 + k * 4)
    // STL has flat faces only; round what is meant to be round and keep edges above 32 degrees
    const g = toCreasedNormals(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), 0.56)
    const acc = (a) => doc.createAccessor().setType('VEC3').setArray(new Float32Array(a.array)).setBuffer(buffer)
    const prim = doc.createPrimitive().setAttribute('POSITION', acc(g.attributes.position)).setAttribute('NORMAL', acc(g.attributes.normal))
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)))
  }
  await doc.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14 }))
  await save('arm.glb', doc)
}
