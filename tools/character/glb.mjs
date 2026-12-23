import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { NodeIO, Primitive } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, prune, simplifyPrimitive, textureCompress, weld } from '@gltf-transform/functions'
import { MeshoptSimplifier } from 'meshoptimizer'
import validator from 'gltf-validator'
import sharp from 'sharp'

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
const clips = ['Neutral', 'Idle', 'Walk', 'Attack']

async function inspect(file) {
  const bytes = await readFile(file)
  const validation = await validator.validateBytes(bytes, { uri: file, maxIssues: 100 })
  const document = await io.readBinary(bytes)
  const root = document.getRoot()
  const meshes = root.listMeshes().map(mesh => {
    const primitives = mesh.listPrimitives()
    return {
      name: mesh.getName(),
      triangles: primitives.reduce((total, primitive) => {
        const count = (primitive.getIndices() ?? primitive.getAttribute('POSITION')).getCount()
        return total + (primitive.getMode() === Primitive.Mode.TRIANGLES ? count / 3 : 0)
      }, 0),
      uvPrimitives: primitives.filter(primitive => primitive.getAttribute('TEXCOORD_0')).length,
      skinnedPrimitives: primitives.filter(primitive => primitive.getAttribute('WEIGHTS_0')).length,
    }
  })
  const materials = root.listMaterials().map(material => ({
    name: material.getName(),
    baseColor: material.getBaseColorTexture()?.getName() ?? null,
    normal: material.getNormalTexture()?.getName() ?? null,
    metallicRoughness: material.getMetallicRoughnessTexture()?.getName() ?? null,
    occlusion: material.getOcclusionTexture()?.getName() ?? null,
  }))
  return {
    bytes: bytes.length,
    triangles: meshes.reduce((sum, mesh) => sum + mesh.triangles, 0),
    meshes,
    materials,
    textures: root.listTextures().map(texture => ({
      name: texture.getName(), mimeType: texture.getMimeType(), size: texture.getSize(),
    })),
    skins: root.listSkins().map(skin => ({ name: skin.getName(), joints: skin.listJoints().length })),
    animations: root.listAnimations().map(animation => animation.getName()),
    validation: validation.issues,
  }
}

function assertAsset(report) {
  if (report.validation.numErrors) {
    throw new Error(report.validation.messages.filter(issue => issue.severity === 0).map(issue => issue.message).join('\n'))
  }
  if (!report.triangles) throw new Error('The GLB has no triangle geometry.')
}

async function optimize(input, folder, protectedMeshes) {
  const original = await inspect(input)
  assertAsset(original)
  const document = await io.read(input)
  const meshNames = document.getRoot().listMeshes().map(mesh => mesh.getName())
  for (const name of protectedMeshes) {
    if (!meshNames.includes(name)) throw new Error(`Protected mesh not found: ${name}`)
  }
  if (protectedMeshes.length && protectedMeshes.length === meshNames.length) {
    throw new Error('At least one mesh must remain eligible for LOD simplification.')
  }
  await document.transform(dedup(), weld(), prune(), textureCompress({
    encoder: sharp, targetFormat: 'webp', quality: 84, resize: [2048, 2048],
    // Keep normal and packed data maps lossless.
    slots: /^(baseColorTexture|emissiveTexture)$/,
  }))
  await mkdir(folder, { recursive: true })
  const high = join(folder, 'rama-candidate.glb')
  await io.write(high, document)
  const optimized = await inspect(high)
  assertAsset(optimized)
  const report = { original, optimized }
  if (protectedMeshes.length) {
    await MeshoptSimplifier.ready
    const protectedSet = new Set(protectedMeshes)
    for (const mesh of document.getRoot().listMeshes()) {
      if (protectedSet.has(mesh.getName())) continue
      for (const primitive of mesh.listPrimitives()) {
        if (primitive.getMode() === Primitive.Mode.TRIANGLES) {
          simplifyPrimitive(primitive, {
            simplifier: MeshoptSimplifier, ratio: .65, error: .002, lockBorder: true,
          })
        }
      }
    }
    await document.transform(prune())
    const lodPath = join(folder, 'rama-candidate-lod.glb')
    await io.write(lodPath, document)
    report.lod = await inspect(lodPath)
    assertAsset(report.lod)
    for (const name of protectedSet) {
      const before = optimized.meshes.find(mesh => mesh.name === name)
      const after = report.lod.meshes.find(mesh => mesh.name === name)
      if (!before || !after || before.triangles !== after.triangles) throw new Error(`Protected mesh changed: ${name}`)
    }
  }
  await writeFile(join(folder, 'asset-report.json'), JSON.stringify(report, null, 2))
  console.log(JSON.stringify(Object.fromEntries(Object.entries(report).map(([key, value]) => [key, {
    bytes: value.bytes, triangles: value.triangles, errors: value.validation.numErrors,
  }])), null, 2))
}

const [mode, input, output, ...options] = process.argv.slice(2)
if (!input) throw new Error('Usage: node tools/character/glb.mjs audit|review|ready <file.glb> [report.json], or optimize <file.glb> <output-directory> [protected mesh names...]')
if (mode === 'optimize') {
  if (!output) throw new Error('Specify an output directory.')
  await optimize(input, output, options)
} else if (['audit', 'review', 'ready'].includes(mode)) {
  const report = await inspect(input)
  if (output) {
    await mkdir(dirname(output), { recursive: true })
    await writeFile(output, JSON.stringify(report, null, 2))
  } else {
    console.log(JSON.stringify(report, null, 2))
  }
  if (mode !== 'audit') assertAsset(report)
  if (mode === 'ready') {
    const missing = clips.filter(clip => !report.animations.includes(clip))
    if (!report.skins.some(skin => skin.joints >= 15) || !report.meshes.some(mesh => mesh.skinnedPrimitives) || missing.length) {
      throw new Error(`Candidate lacks a weighted humanoid rig or required clips: ${missing.join(', ')}`)
    }
    if (!report.materials.some(material => material.baseColor) || !report.meshes.some(mesh => mesh.uvPrimitives)) {
      throw new Error('Candidate lacks a UV-mapped color texture.')
    }
  }
} else {
  throw new Error(`Unknown command: ${mode}`)
}
