import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRTextureBasisu } from '@gltf-transform/extensions'
import { getTextureColorSpace } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'
import sharp from 'sharp'
import { readFile, writeFile, mkdir, cp } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import validator from 'gltf-validator'
const work = '/workspace/work/beta/optimized'
await mkdir(work, { recursive: true })
await mkdir('public/decoders/ktx2', { recursive: true })
for (const file of ['uastc_astc.wasm', 'uastc_bc7.wasm', 'uastc_rgba8_unorm_v2.wasm', 'uastc_rgba8_srgb_v2.wasm', 'uastc_r8_unorm.wasm', 'uastc_rg8_unorm.wasm', 'msc_basis_transcoder.js', 'msc_basis_transcoder.wasm', 'zstddec.wasm', 'license.md']) {
  await cp('node_modules/@babylonjs/ktx2decoder/wasm/' + file, 'public/decoders/ktx2/' + file)
}
await cp('node_modules/@babylonjs/ktx2decoder/NOTICE.md', 'public/decoders/ktx2/NOTICE.md')
await MeshoptEncoder.ready
await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const report = []
for (const [id, source] of [['rama', 'Rama_Kodanda_Arrow_Mobile.glb'], ['ravana', 'Ravana_TenHeads_Sword_Mobile.glb']]) {
  const input = 'public/models/lanka/' + source
  const document = await io.read(input), root = document.getRoot()
  const textures = []
  for (const [i, texture] of root.listTextures().entries()) {
    const png = `${work}/${id}-${i}.png`, output = `${work}/${id}-${i}.ktx2`
    await sharp(texture.getImage()).png().toFile(png)
    const srgb = getTextureColorSpace(texture) === 'srgb'
    execFileSync('/workspace/tools/ktx/bin/toktx', ['--t2', '--encode', 'uastc', '--uastc_quality', '2', '--zcmp', '9', '--genmipmap', '--assign_oetf', srgb ? 'srgb' : 'linear', '--threads', '2', output, png], { stdio: 'pipe' })
    const before = texture.getImage().length, bytes = await readFile(output)
    textures.push({ name: texture.getName(), size: texture.getSize(), before, after: bytes.length, colorSpace: srgb ? 'srgb' : 'linear' })
    texture.setImage(bytes).setMimeType('image/ktx2')
  }
  document.createExtension(KHRTextureBasisu).setRequired(true)
  // No decimation or quantization: original geometry, skinning and animation data stay intact.
  document.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
  const output = 'public/models/lanka/' + id + '-mobile.glb'
  await io.write(output, document)
  const bytes = await readFile(output)
  const validation = await validator.validateBytes(bytes, { maxIssues: 100 })
  if (validation.issues.numErrors) throw new Error(JSON.stringify(validation.issues))
  const decoded = await io.readBinary(bytes)
  if (decoded.getRoot().listAnimations().length !== root.listAnimations().length || decoded.getRoot().listSkins().length !== root.listSkins().length) throw new Error('Rig or animation lost')
  report.push({ id, source: input, output, bytesBefore: (await readFile(input)).length, bytesAfter: bytes.length,
    meshes: root.listMeshes().length, skins: root.listSkins().map(s => s.listJoints().length), animations: root.listAnimations().map(a => a.getName()), textures,
    geometry: 'Lossless EXT_meshopt_compression; no decimation, quantization or topology changes', validation: validation.issues })
  console.log(id, report.at(-1).bytesBefore, '->', bytes.length, 'validation errors', validation.issues.numErrors)
}
await writeFile('docs/beta/asset-optimization.json', JSON.stringify(report, null, 2) + '\n')
