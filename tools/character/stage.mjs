import { copyFile, mkdir, readFile, stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const [source, destination, option] = process.argv.slice(2)
if (!source || !destination || (option && option !== '--require-rig')) {
  throw new Error('Usage: node tools/character/stage.mjs <pipeline viewer directory> <staging dist/models> [--require-rig]')
}
if (resolve(source) === resolve(destination)) throw new Error('Use a separate staging destination.')
const checkScript = fileURLToPath(new URL('./glb.mjs', import.meta.url))
const high = 'rama-candidate.glb'
const lod = 'rama-candidate-lod.glb'
const bow = 'rama-candidate-bow.glb'
const mount = 'rama-candidate-bow.json'
const exists = async name => (await stat(join(source, name)).catch(() => null))?.isFile() ?? false
const files = [high]
if (await exists(lod)) files.push(lod)
const hasBow = await exists(bow)
if (hasBow !== await exists(mount)) throw new Error('Supply both the candidate bow GLB and its mount JSON.')
if (hasBow) {
  const mountConfig = JSON.parse(await readFile(join(source, mount), 'utf8'))
  if (typeof mountConfig.socket !== 'string' || !mountConfig.socket.trim() ||
      [mountConfig.position, mountConfig.rotation].some(vector =>
        vector !== undefined && (!Array.isArray(vector) || vector.length !== 3 || !vector.every(Number.isFinite))) ||
      (mountConfig.scale !== undefined && (!Number.isFinite(mountConfig.scale) || mountConfig.scale <= 0))) {
    throw new Error('Invalid candidate bow mount.')
  }
  files.push(bow, mount)
}
for (const file of files.filter(name => name.endsWith('.glb'))) {
  const mode = option && file !== bow ? 'ready' : 'review'
  execFileSync(process.execPath, [checkScript, mode, join(source, file)], { stdio: ['ignore', 'ignore', 'inherit'] })
}
await mkdir(destination, { recursive: true })
for (const file of [high, lod, bow, mount]) {
  const prior = await stat(join(destination, file)).catch(() => null)
  if (prior) throw new Error('Start with a fresh staging build to avoid mixing candidate assets.')
}
for (const file of files) await copyFile(join(source, file), join(destination, file))
console.log('Open the staging viewer with ?rama=candidate or ?rama=lod if staged.')
if (hasBow) console.log('Append &bow=1 to equip the separate bow.')
