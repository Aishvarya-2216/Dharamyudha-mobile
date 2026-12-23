import { readdir, readFile, writeFile, stat, mkdir, cp } from 'node:fs/promises'
import { createHash } from 'node:crypto'
await mkdir('public/licenses', { recursive: true })
await cp('ASSET_LICENSES.md', 'public/licenses/ASSET_LICENSES.md')
await cp('src/assets/Cinzel-OFL.txt', 'public/licenses/Cinzel-OFL.txt')
const sounds = JSON.parse(await readFile('docs/beta/audio-manifest.json', 'utf8'))
const optimizations = JSON.parse(await readFile('docs/beta/asset-optimization.json', 'utf8'))
const sourceOnly = /(?:Rama_Kodanda_Arrow_Mobile|Ravana_TenHeads_Sword_Mobile)\.glb$/
const assets = []
for (const file of await readdir('public', { recursive: true })) {
  if (file === 'asset-manifest.json' || !(await stat('public/' + file)).isFile()) continue
  const bytes = await readFile('public/' + file)
  const sound = sounds.find(item => item.path === file)
  let source = 'Project-authored asset', license = 'Project art; see ASSET_LICENSES.md', releaseStatus = 'project'
  if (/lanka\/.*\.glb$/.test(file)) { source = 'User-supplied GLB or FBX; see docs/lanka-review/imported-clips.json'; license = 'Not provided'; releaseStatus = 'private-review-only' }
  if (/court-|wall-/.test(file) || file.endsWith('studio_small_09.hdr') || file.endsWith('target-wood.webp')) {
    const asset = /court-/.test(file) ? 'red_sandstone_pavement' : /wall-/.test(file) ? 'sandstone_blocks_08' : /target-/.test(file) ? 'wood_table_001' : 'studio_small_09'
    source = 'https://polyhaven.com/a/' + asset; license = 'CC0-1.0'; releaseStatus = 'commercial-compatible'
  }
  if (/hit-star|hit-spark|weapon-slash/.test(file)) { source = 'https://kenney.nl/assets/particle-pack'; license = 'CC0-1.0'; releaseStatus = 'commercial-compatible' }
  if (file.startsWith('decoders/')) { source = 'https://github.com/BabylonJS/Babylon.js'; license = 'Apache-2.0; zstd BSD-3-Clause; bundled notices'; releaseStatus = 'commercial-compatible' }
  if (sound) { source = sound.source; license = sound.license; releaseStatus = 'commercial-compatible' }
  if (file.endsWith('Cinzel-OFL.txt')) { source = 'https://fonts.google.com/specimen/Cinzel'; license = 'OFL-1.1'; releaseStatus = 'commercial-compatible' }
  if (file.endsWith('rama-review.glb')) { source = 'MakeHuman / MPFB CC0 body + project costume; ASSET_LICENSES.md'; license = 'CC0-1.0 + project art' }
  const optimization = optimizations.find(item => item.output === 'public/' + file)
  assets.push({ path: file, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), source, license, releaseStatus,
    production: !sourceOnly.test(file), ...(sound ? { sourceFile: sound.sourceFile, author: sound.author, optimization: sound.processing } : {}),
    ...(optimization ? { optimization: { sourceBytes: optimization.bytesBefore, outputBytes: optimization.bytesAfter, geometry: optimization.geometry,
      textures: 'UASTC KTX2, original resolution, mipmaps, Zstd', validatorErrors: optimization.validation.numErrors } } : {}) })
}
const manifest = { version: '0.2.0-beta.1', scope: ['Rama', 'Ravana', 'Court of Lanka'], productionBytes: assets.filter(a => a.production).reduce((sum, a) => sum + a.bytes, 0), publicReleaseBlockedBy: ['User-supplied GLB, weapon and animation redistribution licenses'], assets }
await writeFile('public/asset-manifest.json', JSON.stringify(manifest, null, 2) + '\n')
console.log(assets.length, 'assets;', manifest.productionBytes, 'production bytes')
