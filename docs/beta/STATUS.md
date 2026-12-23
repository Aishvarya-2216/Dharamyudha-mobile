# Dharmayudha beta candidate 0.2.0-beta.1

The private Rama-versus-Ravana build is updated. This is not a production or App Store readiness claim. Its native marketing version is 0.2.0, build 2.

## Changes

- Preserved the supplied character masters and their equipment. Runtime copies use UASTC KTX2 textures at original resolutions and lossless Meshopt geometry compression. All decoder resources and licensing notices are local.
- Shared attack timing between animation playback and fixed-tick collision. Sampled hands, feet, head, torso and sword tip drive swept capsule checks. Normal attacks still use punches and kicks; equipment gates remain exclusive to ultimates.
- Preserved accumulated simulation time through slow frames and authored hitstop. Critical ultimate charge, release and recoil poses now receive a render opportunity during catch-up. Ultimate impacts also receive four simulation frames of contact hold so a render stall cannot hide the damage/contact frame.
- Added seeded Easy, Normal and Hard CPU profiles with delayed observations, recovery punishment, defensive decisions, repetitive-low adaptation and directional attacks. CPU spacing uses the authored strike extent. Balance remains provisional pending player/device testing.
- Replaced tonal hit sounds with ten licensed CC0 recordings for impacts, blocks, swings, sword draw, clothing movement and round/victory cues. Added effects volume, bounded polyphony, limiting, stereo placement and suspension handling. No completed soundtrack is claimed.
- Resolved the five high dependency findings through the development-toolchain plist override. Runtime and development audit totals are now zero. Plist/Xcode project parsing and Capacitor sync passed.

## Verification

| Check | Observed result |
| --- | --- |
| TypeScript and automated suite | 27 tests passed across four files. |
| Deterministic combat endurance | 1,008 completed matches across both fighters and all difficulty pairings; max observed combo 3. [Report](simulation-endurance.json). |
| Rendered endurance | 50 completed accelerated matches, 469 actual rendered frames; both player choices and all CPU difficulties. 109 meshes / 36 textures / 30 materials stayed constant. [Report](rendered-endurance/results.json). |
| Retained browser heap | Comparable active-scene checkpoints ranged approximately 128.4–132.7 MB; variation 4,309,740 bytes. Heap after scene disposal was 44,403,582 bytes. Browser heap is not total GPU/device memory. |
| Fixed-step rendered ultimates | Three casts per fighter, including buffered casts after a punch. Rama: 55 rendered draw poses and independent arrow flight; Ravana: 92 rendered sword poses. Damage and equipment recovery passed. [Report](authored-ultimates/results.json). |
| Live UI ultimates | All six repeated casts passed after the catch-up presentation fix. [Report](rendered-ultimates/ultimate-results.json). |
| Context recovery | Paused on forced context loss, preserved health, restored rendering and applied the expected 23-damage Rama ultimate after resume. [Report](context-recovery.json). |
| Duel regression | CPU damaged Rama, exactly three attack buttons, full-meter gate, Ravana ultimate caused expected 31 damage. [Report](duel-regression/duel-results.json). |
| Geometry and animation preservation | Both copies retained geometry attributes, weights, skeletons and 9,088 animation channels exactly. Triangle winding/topology was compared allowing equivalent cyclic index ordering. UASTC texture encoding is lossy. [Report](preservation-results.json). |
| Khronos validation | Zero errors for both assets. Existing skin warnings remain; this validator does not validate Meshopt or Basis extension internals. Separate decode/preservation and rendered tests cover those paths. [Report](asset-optimization.json). |
| CI | GitHub Actions build job passed audit, checks, 27 tests, production build and Capacitor sync. Pages deployment was skipped on the feature branch. [Evidence](ci-summary.json). |
| Native preparation | Capacitor iOS sync passed on Linux; version/build, landscape orientation, icons and privacy manifest prepared. No Xcode compilation or installation performed. [TestFlight guide](TESTFLIGHT.md). |

The rendered endurance runs accelerate simulation between draw calls. They do not represent 50 full matches played at normal speed or establish touch latency, animation smoothness, GPU memory or thermal stability on iPhone.

## Gameplay evidence and performance limits

[Rama front](character-views/front.png) · [Side](character-views/side.png) · [Rear](character-views/rear.png) · [Face](character-views/face.png).

[Actual Ultra gameplay screenshot](gameplay/rama-vs-ravana-ultra.png) · [Gameplay recording](gameplay/combat-original-speed.mp4) · [Performance data](gameplay/performance.json).

The recording preserves the renderer's MediaRecorder timestamps; no speed changes were applied. It runs on Linux Chromium with SwiftShader software rendering. At Ultra, 874×402 and DPR 1, the short capture measured median RAF interval 450 ms and p95 600 ms, approximately 2 FPS. This is not evidence of target-device performance and does not satisfy the sustained 60 FPS requirement.

## Asset and bundle tradeoffs

Rama: 14,494,440 → 13,809,928 bytes. Ravana: 14,841,948 → 18,993,952 bytes. GPU-friendly UASTC and complete mipmaps increased Ravana's download size relative to its original JPEG textures. No geometry LOD or facial decimation is shipped: the originals are already 14,509 / 38,341 triangles. Compressed GPU-memory savings must be measured on the actual device; unsupported devices use decoder fallback.

Original supplied GLBs remain unchanged in source control and are excluded from production. Download archives and processing intermediates remain outside the bundle. The [asset manifest](../../public/asset-manifest.json) records sources, rights status, sizes, hashes and optimization results. Existing Poly Haven materials/HDRI and supplied Kenney particles were reused.

## Remaining gates

- User review of the current visuals, animations, effects and provisional duel balance.
- Confirm redistribution rights for supplied character GLBs, embedded weapons and FBX animation clips. New CC0 sounds do not establish those rights.
- Original soundtrack and fuller arena ambience remain unfinished. The Sound service rejected the composition request before generation; no output exists and no repeated requests were made.
- Xcode signing, native compilation, physical iPhone 17 installation, sustained performance/thermal/memory profiling, interruption tests and a longer real-time playtest. These require the signing Mac and device.

The review Site retains owner-only access. No public release or additional characters were introduced.
