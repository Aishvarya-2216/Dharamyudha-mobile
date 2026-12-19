# Test report

## Rama visual review

- TypeScript check, production build, and 12 Vitest tests passed. The tests cover the preserved simulation and chapter storage.
- The production viewer ran under the repository subpath in Chromium with WebGL 2 via software rendering, at an 874 × 402 touch viewport. Front, side, rear, face and bow views, movement clips and all four quality selections were exercised. The in-engine stills are under `public/review/`.
- The GLB inspection confirmed one weighted skin, 53 joints, 92,858 triangles, four textures and separate Neutral, Idle, Walk, and Attack groups.
- Shared Cloud Chrome could not initialize WebGL and used the still-image fallback. The rendered views came from a separate software-rendered Chromium run. The first render failed visual review, and browser checks establish runtime behavior only.
- Capacitor sync copied the exact benchmark GLB into the iOS bundle folder. Both iPhone landscape orientations and the Preferences privacy manifest were checked from the project files. Xcode, iPhone 17 Safari, native runtime, and physical-device frame rates remain unverified.

## Earlier combat prototype

Before the graphics-first change, the Chromium production smoke test observed the two placeholder GLBs, practice damage, dummy guard, keyboard play, pause and resume, CPU damage, and an offline reload into practice. These are prototype checks, separate from the Rama visual benchmark.

## Rama AI replacement pipeline

- The rejected GLB is the test fixture. It decoded with 92,858 triangles, a 53-joint skin, four animations and no Khronos validation errors. Its source file and the deployed review asset were preserved.
- The local pipeline ran Blender import/export, exact-vertex welding, WebP color compression, separate LOD generation, Khronos checks, and viewer staging. The fixture’s high export held 92,858 triangles at about 3.35 MB. A conservative LOD held about 71,000 triangles at 2.71 MB. Both passed validation. The base and eye meshes retained their triangle counts at both levels.
- Blender imported four locally generated FBX fixture clips and retargeted them with an explicit bone map. The re-export passed the rig and clip checks. A licensed Mixamo clip and the future replacement skeleton still need a production animation review.
- The official TRELLIS.2 Gradio interface accepted discovery and a public example upload. The valid inference request was rejected at the free GPU duration check. Hunyuan3D 2.1 advertises textured and export APIs. No result was generated from either service.
- A rendered baseline was captured with software WebGL 2 using all four camera presets. An optimized copy of the same asset was used for the opt-in candidate viewer test. A genuine replacement and its rendered comparison depend on a usable reference-image-derived GLB and visual approval.
