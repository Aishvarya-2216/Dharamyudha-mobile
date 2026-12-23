# DHARMAYUDHA

An iOS-first 2.5D fighting game inspired by the Ramayana. The current review is focused on **Rama**.

The production entry opens a Babylon.js viewer with a rotatable, skinned Rama GLB, a face close-up, front, side and rear cameras, a Kodanda bow view, and idle, walk and bow-draw clips. The current asset is a technical study. The supplied Rama reference sheets guide the revised study. The final model is awaiting production sculpting and visual approval.

## Review on iPhone

Open the authenticated Cloud preview in Safari and rotate to landscape. Tap **Face**, **Side**, **Rear**, or **Bow** to inspect the mesh. Drag to orbit and pinch to zoom. Use **Idle**, **Walk**, and **Attack** to inspect motion. The browser viewer and the Capacitor project share the same GLB and WebGL 2 code.

[Graphics review and source workflow](docs/rama-review.md) · [Build status](BUILD_STATUS.md) · [Verification](TEST_REPORT.md) · [Asset licenses](ASSET_LICENSES.md)

## Build

Use Node.js 24.

```sh
npm ci
npm run dev
npm run check
npm test
npm run build
npm run preview
```

The production app is in `dist/`. The experimental combat prototype is accessible at `/prototype.html` in the Vite development server. Its story, match and progression screens are preserved in source for later milestones.

## iOS packaging

```sh
npm run ios:sync
```

This builds and copies the web bundle into the checked-in Capacitor Xcode project. The native target is configured for iPhone landscape, with lifecycle and haptics support in the combat prototype. On macOS, run `npx cap open ios` and configure signing in Xcode. Linux syncing is verified. Xcode compilation, signing, App Store distribution, and device testing are pending.

## GitHub Pages

The workflow verifies types, tests and the production build before attempting a Pages deployment. The private repository currently has Pages disabled. The build uses paths relative to `/Dharamyudha-mobile/`.

## Rama AI asset replacement

See the [mesh audit, candidate pipeline, and Safari export settings](docs/rama-ai-pipeline.md). The current Rama study is unapproved.

## Rama and Court of Lanka

The workshop defaults to the supplied Rama, and **Lanka Practice** opens the reference-led courtyard with an inanimate training target. See the [Rama and Lanka review](docs/lanka-review/README.md) for evidence, source and testing.
