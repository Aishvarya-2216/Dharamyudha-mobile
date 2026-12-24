import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const manifest = JSON.parse(readFileSync(new URL('../../public/asset-manifest.json', import.meta.url), 'utf8'))

describe('production asset manifest', () => {
  it('uses sorted URL paths and retains the local Meshopt decoder', () => {
    const paths = manifest.assets.map(asset => asset.path)

    expect(paths.every(path => !path.includes('\\'))).toBe(true)
    expect(paths).toEqual([...paths].sort())
    expect(manifest.assets).toContainEqual(expect.objectContaining({
      path: 'decoders/meshopt_decoder.js',
      production: true,
      source: 'https://github.com/zeux/meshoptimizer',
    }))
  })
})
