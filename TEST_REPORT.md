# Test report

## Rama visual review

- TypeScript check, production build, and 12 Vitest tests passed. The tests cover the preserved simulation and chapter storage.
- The production viewer ran under the repository subpath in Chromium with WebGL 2 via software rendering, at an 874 × 402 touch viewport. Front, side, rear, face and bow views, movement clips and all four quality selections were exercised. The in-engine stills are under `public/review/`.
- The GLB inspection confirmed one weighted skin, 53 joints, 92,858 triangles, four textures and separate Neutral, Idle, Walk, and Attack groups.
- Shared Cloud Chrome could not initialize WebGL and used the still-image fallback. The rendered views came from a separate software-rendered Chromium run. The first render failed visual review, and browser checks establish runtime behavior only.
- Capacitor sync copied the exact benchmark GLB into the iOS bundle folder. Both iPhone landscape orientations and the Preferences privacy manifest were checked from the project files. Xcode, iPhone 17 Safari, native runtime, and physical-device frame rates remain unverified.

## Earlier combat prototype

Before the graphics-first change, the Chromium production smoke test observed the two placeholder GLBs, practice damage, dummy guard, keyboard play, pause and resume, CPU damage, and an offline reload into practice. These are prototype checks, separate from the Rama visual benchmark.
