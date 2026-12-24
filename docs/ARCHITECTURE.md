# Architecture

## Application

The Vite build has two entry points:

- `index.html` loads the Rama review viewer.
- `prototype.html` loads the playable Rama-versus-Ravana game.

Both are local, offline-capable web applications. Capacitor packages the
`dist/` output into native iOS and Android shells. Gameplay assets are loaded
from that bundle; the runtime does not require an asset CDN.

## Game systems

`src/combat.ts` owns fixed-step match simulation, attack windows, collision,
damage, rounds and ultimate state. `src/opponent.ts` chooses CPU actions from
the same combat state and input vocabulary as the player. `src/controls.ts`
adapts touch and keyboard input. `src/render.ts` maps simulation state to
Babylon.js/WebGL characters, animation, camera, arena and effects. The menu,
HUD, game lifecycle and settings are coordinated by `src/main.ts`.

This separation keeps combat outcomes independent of render cadence. Rendering
and asset-loading failures are handled by the rendering layer; they do not
change combat rules.

## Build and assets

`npm run build` runs the asset-manifest prebuild step and then Vite. The
manifest hashes each public asset, records provenance and marks the supplied
character masters as non-production. Vite removes those source masters from
`dist/`; the optimized local runtime assets remain bundled. The Android
resource generator creates launcher icons and branded splash assets from
`public/icons/icon-512.png`.

`npx cap sync ios` or `npx cap sync android` copies the same web bundle into
the corresponding native project. iOS uses the Xcode project and an unsigned
ARM64 IPA workflow. Android uses Gradle, minSdk 26, compile/target SDK 37 and
sensor-landscape orientation. Release signing is supplied only through
protected Android environment variables; no keystore is stored in source.

## Runtime dependencies

| Dependency | Role |
| --- | --- |
| Babylon.js 9.40.0 | WebGL renderer and glTF loading |
| Capacitor 9.2.0 | Native app shell and platform lifecycle |
| Capacitor App, Haptics and Preferences plugins | App lifecycle, haptics and local settings |
| Babylon.js KTX2 decoder 9.40.0 | Local compressed-texture transcoding |
| Meshoptimizer decoder | Local glTF geometry decoding |
| Cinzel | Interface typography |

Dependency licenses and media credits are listed in
[THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) and
[ASSET_LICENSES.md](../ASSET_LICENSES.md). The repository intentionally has no
blanket `LICENSE`: redistribution rights for the supplied combat models,
weapons and animations are not yet verified.

## Validation

The root `npm test` suite covers combat, movement, CPU decision-making,
animation preservation, graphics diagnostics and lifecycle behavior. Android
CI additionally checks the APK's bundled files and hashes. The iOS workflow
checks native binary architecture, application configuration and packaged web
assets. These checks do not substitute for installation and gameplay on
physical devices.
