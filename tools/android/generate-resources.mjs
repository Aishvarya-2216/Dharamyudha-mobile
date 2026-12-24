import { mkdir, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const resourceRoot = 'android/app/src/main/res'
const iconSource = 'public/icons/icon-512.png'
const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }

const { data, info } = await sharp(iconSource).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
for (let offset = 0; offset < data.length; offset += info.channels) {
  const brightness = Math.max(data[offset], data[offset + 1], data[offset + 2])
  data[offset + 3] = Math.min(data[offset + 3], Math.round(Math.max(0, Math.min(1, (brightness - 24) / 88)) * 255))
}
const foreground = await sharp(data, { raw: info }).png().toBuffer()

for (const [density, scale] of Object.entries(densities)) {
  const directory = path.join(resourceRoot, `mipmap-${density}`)
  await mkdir(directory, { recursive: true })
  const legacySize = Math.round(48 * scale)
  const foregroundSize = Math.round(108 * scale)
  await sharp(iconSource).resize(legacySize, legacySize).png().toFile(path.join(directory, 'ic_launcher.png'))
  await sharp(iconSource).resize(legacySize, legacySize).png().toFile(path.join(directory, 'ic_launcher_round.png'))
  await sharp(foreground).resize(foregroundSize, foregroundSize).png().toFile(path.join(directory, 'ic_launcher_foreground.png'))
}

const resourceFiles = []
for (const directory of await readdir(resourceRoot, { withFileTypes: true })) {
  if (!directory.isDirectory() || !/^drawable(?:-land|-port)?(?:-(?:mdpi|hdpi|xhdpi|xxhdpi|xxxhdpi))?$/.test(directory.name)) continue
  const file = path.join(resourceRoot, directory.name, 'splash.png')
  try {
    const { width, height } = await sharp(file).metadata()
    const size = Math.round(Math.min(width, height) * 0.82)
    const logo = await sharp(foreground).resize(size, size).png().toBuffer()
    const splash = await sharp({
      create: { width, height, channels: 4, background: '#100f0c' },
    }).composite([{ input: logo, gravity: 'centre' }]).png().toBuffer()
    resourceFiles.push(writeFile(file, splash))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

await Promise.all(resourceFiles)
console.log(`Generated Dharmayudha launcher icons and ${resourceFiles.length} splash images.`)
