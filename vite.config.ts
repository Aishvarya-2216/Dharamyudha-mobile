import { defineConfig } from 'vite'
import { readdirSync, readFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'

export default defineConfig({
  base: './',
  server: { hmr: process.env.BETA_QA === '1' ? false : undefined },
  build: { rolldownOptions: { input: { review: resolve('index.html'), battle: resolve('prototype.html') } } },
  plugins: [{
    name: 'offline-build',
    enforce: 'post',
    writeBundle() {
      // Keep supplied masters in source control, outside the optimized production bundle.
      for (const file of ['Rama_Kodanda_Arrow_Mobile.glb', 'Ravana_TenHeads_Sword_Mobile.glb'])
        rmSync(resolve('dist/models/lanka', file), { force: true })
    },
    generateBundle(_, bundle) {
      const paths = ['manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable.png', 'icons/apple-touch-icon.png']
      const sourceOnly = new Set(['models/lanka/Rama_Kodanda_Arrow_Mobile.glb', 'models/lanka/Ravana_TenHeads_Sword_Mobile.glb'])
      for (const directory of ['models', 'audio', 'decoders', 'licenses']) {
        paths.push(...readdirSync('public/' + directory, { recursive: true }).map(String)
          .filter(name => /\.(glb|hdr|json|webp|png|mp3|js|wasm|md|txt)$/.test(name))
          .map(name => directory + '/' + name).filter(name => !sourceOnly.has(name)))
      }
      paths.push('asset-manifest.json')
      const hash = createHash('sha256')
      for (const path of paths) hash.update(readFileSync(resolve('public', path)))
      const built = Object.keys(bundle).filter(path => !path.endsWith('.map'))
      const battle = bundle['prototype.html']
      if (battle?.type === 'asset') this.emitFile({ type: 'asset', fileName: 'practice.html', source: battle.source })
      for (const path of built) {
        const file = bundle[path]
        hash.update(file.type === 'chunk' ? file.code : file.source)
      }
      const shell = ['./', './index.html', ...paths.filter(path => ! /^(models|audio|decoders)\//.test(path)).map(path => './' + path)]
      if (battle?.type === 'asset') shell.push('./practice.html')
      const lazy = paths.filter(path => /^(models|audio|decoders)\//.test(path)).map(path => './' + path)
      for (const path of built) {
        if (path === 'index.html') continue
        const file = bundle[path]
        const precache = file.type === 'asset' || file.isEntry
        if (precache) shell.push('./' + path)
        else lazy.push('./' + path)
      }
      const template = readFileSync('tools/service-worker.js', 'utf8')
      hash.update(template)
      const script = template
        .replace('__BUILD_ID__', JSON.stringify(hash.digest('hex').slice(0, 14)))
        .replace('__SHELL__', JSON.stringify(shell))
        .replace('__LAZY__', JSON.stringify(lazy))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: script })
    },
  }],
})
