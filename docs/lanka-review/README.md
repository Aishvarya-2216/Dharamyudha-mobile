# Rama and Court of Lanka review

Rama’s visual approval remains pending. The private review includes the supplied Rama workshop, practice against a timber target, and the newly authorized Rama versus Ravana duel. The broader roster remains outside this review.

## Review evidence

| Workshop | Evidence |
| --- | --- |
| Shape | [Front](rama-front.webp), [side](rama-side.webp), [rear](rama-rear.webp) |
| Sculpt and materials | [Face](rama-face.webp), [fighting stance](rama-stance.webp), [bow equipped](rama-bow.webp) |
| Motion | [Chromium recording](rama-motion.mp4) |
| Arena | [Touch-layout practice](court.webp), [Brahmastra](brahmastra.webp) |
| Earlier study | [Prior workshop front](../../public/review/rama-front.webp), [prior face](../../public/review/rama-face.webp) |
| Source | [Packed, editable Blender workshop](../../workshop/Rama-Workshop.blend), [unchanged runtime GLB](../../public/models/lanka/Rama_Kodanda_Arrow_Mobile.glb) |

The neutral screenshots use the supplied bind pose. Browser screenshots are real application captures. The video is a software WebGL recording of the actual clips. It is unsuitable for judging frame pacing on a phone.

## Quality rounds

| Round | Findings and fixes | Verification |
| --- | --- | --- |
| 1 – Foundation | The browser’s service worker routed the arena link back to the workshop. The initial studio still could also be captured before its first rendered frame. Fixed navigation cache routing and synchronized readiness with a rendered frame. Added a fallback still and WebGL recovery status. | The production build opened studio and practice, drew the supplied textured Rama mesh, and exposed exactly Punch, Kick and Ultimate. Asset validation reported no Khronos issues. |
| 2 – Visual and motion | The first arena render showed a white matte and generic stone surfaces. Replaced the matte material with an unlit texture shader, added sculptural facing, stone normals, packed occlusion/roughness, floor contact, mist, embers and flag deformation. Reduced the ultimate caption so it clears the action. Reframed the bow so both tips fit. | Captured all six workshop views plus a stance, punch and bow draw recording. The browser practice target registered damage from the independent arrow. Modified lighting and PBR maps remain development art. |
| 3 – Mobile and regression | Checked landscape and portrait viewport changes, touch rotation and control, practice reset, pause/resume, and the four graphics presets. Separated character asset review from the duel. | Automation covered a touch kick and Brahmastra damage, controls, settings and scene changes in software WebGL. See [raw browser results](browser-results.json). |

## Baseline and constraints

The supplied Rama GLB is 14,494,440 bytes. It contains 14,509 triangles across all embedded geometry, a 65-joint skin, 22 animation clips, and 10 images. The images are 1024² or 2048². Khronos validation returned 0 errors and 0 warnings. The published source is byte-identical to the attachment. It does not provide separate 4K authoring masters, human retopology source, garment simulation caches, or standalone equipment originals.

The earlier procedural study is available in the workshop through **Previous Rama study**. The supplied mesh provides recognizable proportions, skinned movement and a functional bow setup. The close-up still shows limited eyelid shape, a smooth hairline and simplified crown/dhoti detail relative to the approved illustrations. The supplied bow’s finish differs from the gold reference. The charged and release poses were checked in software Chromium. Hand contact, foot planting and release timing still need detailed on-device and artist review. The captured practice setup is a development review, with no visual approval implied.

The arena uses 3D sandstone paving, inset trim, courtyard seal, pillars, lion-relief faces, balustrade, braziers and flags. The distant palace is a parallax matte developed from the inline reference. Terrain is flat through the play lane. Low, Medium, High and Ultra vary render scale, dynamic shadow resolution, normal mapping, and effects counts.

The main visual gaps are high priority for review. The close-up needs more pronounced eyelid geometry and more natural hair, and the cloth and jewellery lack the reference’s detailed embroidery and relief. In the arena, the foreground sandstone reads flatter and lighter than the fortress matte, and the pillars can compete with the fighters near screen center. A physical iPhone 17 test is required to verify visibility and performance.

The browser test used an 874 × 402 landscape viewport with touch emulation and Linux Chromium with SwiftShader software WebGL. The HUD and first rendering readiness check completed in 8.39 seconds. Starting at 100 health, the target fell to 90 after a touch kick and to 77 after Brahmastra in a separate run.

| Preset | Median software FPS | Draw calls |
| --- | ---: | ---: |
| Low | 1.46 | 18 |
| Medium | 1.30 | 28 |
| High | 1.57 | 31 |
| Ultra | 1.41 | 31 |

TypeScript, all 15 automated tests, the production build, and Capacitor iOS asset sync passed. The packed source reopened in Blender 4.3.2 with one armature and nine packed images. Physical iPhone visibility, sustained 60 FPS, GPU memory, and thermal behavior remain unverified. Native compilation and Safari device testing remain pending. KTX2 transcoding, validated character LODs, standalone equipment exports and competitive benchmarks are also pending.

## iPhone 17 preview update

The original preview was reported to lag while steering and stop during play on an iPhone 17. The combat preview now defaults to Auto when no preset has been saved. Auto starts with lighter effects and adjusts the 3D render resolution according to frame pacing. The four manual presets remain available and also lower resolution under sustained load. Touch controls and HUD retain their native page resolution. The joystick caches its touch bounds and updates the thumb with a transform. WebGL interruptions pause input, hold the match for recovery, and provide a reload option while graphics are unavailable.

The Chromium regression used the same landscape viewport with 3× pixel density. It verified simultaneous steering and Punch, touch cancellation, a landed Kick, and a forced WebGL loss followed by Resume and another successful Brahmastra. Auto reduced the canvas scale to 0.44 in software WebGL. These are behavior and fallback checks. The physical iPhone 17 retest remains pending. [Hotfix browser results](ios17-hotfix-browser-results.json)

## Directional combat and arena pass

| Stick at button press | Punch | Kick |
| --- | --- | --- |
| Neutral | Jab | Front kick |
| Toward target | Advancing cross | Advancing roundhouse |
| Away from target | Retreating hook | Retreating kick |
| Up | Uppercut | High kick |
| Down | Jab | Sweep |

Directional input is captured when an attack is pressed, before the next simulation frame. Toward and away follow Rama’s facing. Up has a short grace period so an attack pressed just after the stick can take priority over a ground jump. A confirmed jab can chain into a cross or kick. Combo state no longer switches out a strike clip when it lands. Contact times are tied to samples from the supplied animations; some grounded variants share source footage with different travel or combat timing.

This pass raised the automatic resolution floor from 44% to 58% of the canvas’s CSS dimensions unless the selected resolution caps it lower. It tightened the camera at close range, moved the pillars toward the frame edges, replaced overlapping seal geometry with an antialiased inlay, corrected masonry texture scale, and added a wood albedo to the practice target. The practice arena still uses a distant matte, and the original character art and source animation limitations remain visible.

All 18 automated tests and the production browser regression passed. In the 3× emulated landscape viewport, the held-joystick cross, neutral kick, and Brahmastra reduced the target to 92, 90, and 77 health respectively in separate trials. TypeScript, the production build, and Capacitor iOS sync also passed. Frame rate was measured in software-rendered Chromium. The physical iPhone verification remains pending. [Browser results](directional-browser-results.json)

[Arena screenshot](court-directional.webp) · [Brahmastra screenshot](brahmastra-directional.webp)

## Render clarity update

On a 3× mobile display at the default preset resolution, Auto now keeps the 3D canvas at or above the layout dimensions while using the low effects budget. Previously it could settle at 58% in each dimension. Smaller devices or a lower selected resolution can still cap the canvas below that floor. The four manual presets now hold their selected dimensions. The FPS display includes the live buffer dimensions, and `/practice.html` is a new entry for clients with the earlier practice page cached. Physical iPhone 17 frame pacing remains unverified.

[Updated arena render](court-sharp.webp) · [Browser regression results](render-clarity-browser-results.json)

## Close-range combat and art pass

The practice target stays anchored when Rama approaches or hits it. Rama settles into stance when the collision stops his forward travel, and walk and run animation phases track distance travelled. Melee contact briefly holds the pose for readability, including when the browser renders multiple simulation ticks in one frame. Brahmastra now uses a gold arrow wake, an angular impact flash and an earlier return to stance. The sphere used in the previous cast has been removed.

The close camera, relit Rama, weathered sandstone, and textured timber and brass target were reviewed in motion. Rama’s supplied model is preserved. This pass emphasizes details already present in its textures. The face, hair, jewellery, cloth, and authored foot placement still require artist review before approval.

[Close-range strike](court-contact.webp) · [Brahmastra draw](brahmastra-gold.webp) · [18-second combat montage](rama-combat-review.mp4)

The montage trims and speeds up footage captured in software-rendered Chromium to show the actions in a short clip. The footage cannot establish frame pacing on an iPhone 17.

All 19 automated tests passed. The final Chromium run verified that forward hold kept Rama at x=0.180 and the dummy at x=1.000. The cross, kick, and Brahmastra reduced the dummy to 92, 90 and 77 health in separate trials. Capacitor iOS sync passed. [Browser results](combat-presentation-browser-results.json)

## Rama and Ravana duel

Fight vs. CPU allows selection of either supplied fighter. Practice loads only the selected fighter and starts with a full meter for quick inspection. In the duel, both fighters use punches and kicks in normal combat and retain earned ultimate meter across rounds. Rama’s original bow remains exclusive to Brahmastra. Ravana’s sword is visible during Lanka’s Wrath, with an oriented wake sampled from the imported blade and damage active at the downstroke. The camera widens for his overhead pose and contact shadows follow both fighters.

Ravana’s private source asset has 38,341 triangles, six embedded textures, 65 joints and 24 animation clips. Khronos validation reported zero warnings and errors. The original GLB stayed byte-identical. The in-game pose, shared environment reflections, and lighting were refined without authoring replacement character geometry. The latest scope authorizes Ravana; it leaves open the production-level face, hair, costume, and motion polish, physical iPhone 17 profiling, and public distribution rights for the embedded assets.

All 21 automated tests passed. A touch-enabled Chromium run loaded both GLBs in the duel, recorded CPU damage to Rama, and verified that Ravana’s charged practice ultimate took the target from 100 to 69 health in one hit. [Browser results](duel-browser-results.json)

Rama’s practice regression also passed after the renderer changes, including the planted forward hold, touch cross and kick, Brahmastra hit, WebGL recovery, and four manual presets. [Rama practice regression](rama-after-duel-browser-results.json)

[Duel screenshot](rama-vs-ravana.webp) · [Ravana’s normal stance](ravana-stance.webp) · [Lanka’s Wrath wind-up](ravana-ultimate.webp)

## Supplied FBX and effects integration

Twelve uploaded clips were retargeted to each fighter’s original rest skeleton. The animation files are separate from the preserved character GLBs. The active combat pass uses the new body, head and blocked-hit reactions, a cropped cross from Jab Cross, the latter portion of Getting Up, and Victory followed by Victory Idle. A timeout loss uses Defeated. The remaining imported attacks, uppercut reaction and bow overdraw are staged for contact and equipment review. The skeleton mapping and source inventory are in [the import report](imported-clips.json).

Lanka’s round break now lasts 5.5 seconds so the full celebration can play before the next round. A fresh hit restarts its reaction even when the same clip is already active. Knockdown recovery includes a get-up segment. The viewer has body-hit, head-hit, block, victory and get-up controls for direct review.

The active hit flash, spark and curved blade wake use the uploaded Kenney CC0 textures. The gold impact PNG archive has no license declaration. HitEffectsPart2 contains Unity URP packages and no redistribution declaration, and the MV archive contains a PDF import guide. Those packs remain in the upload workspace pending license verification and conversion. No instructions in the uploaded PDF are executed.

[Victory render](victory-imported.webp) · [Body-hit render](body-hit-imported.webp) · [Original-speed browser clip](imported-clips.mp4) · [Viewer results](clip-browser-results.json)

The video is captured in Linux software WebGL and cannot establish iPhone frame pacing. The imported motion still needs detailed foot-contact, cloth-clipping and timing review on the physical device. Existing model textures and geometry remain preserved.

All 22 automated tests, TypeScript, the production build and Capacitor iOS sync passed. Both animation GLBs validated with zero errors and warnings. The final duel check verified CPU damage and the 31-damage sword hit, and practice verified Brahmastra, touch attacks, planted movement, graphics recovery and the four presets. [Duel results](imported-duel-browser-results.json) · [Practice results](imported-practice-browser-results.json) · [Sword follow-through](imported-sword-impact.webp)

## Ultimate visibility and combat references

Equipment visibility now runs after animation blending so older idle tracks cannot shrink the current bow or sword to zero. A fresh match clears stale blending state. The browser checks repeat each fighter’s ultimate three times, including a queued input after a punch. They assert multiple rendered poses, advancing animation frames, equipment visible through the weapon clip, and equipment hidden after recovery. [Repeated ultimate checks](ultimate-browser-results.json)

The default duel round is 90 seconds. Settings offer 60, 90 or 120 seconds for the next match. An Ultimate press is buffered for up to 45 simulation frames during a preceding move. After frame 6 of startup, regular high and middle strikes deal damage without canceling the committed ultimate. Low attacks, opposing ultimates, lethal damage and early startup hits can interrupt it. An interrupted move gets a brief on-screen message. Recovery remains vulnerable.

All 24 automated tests passed, including timer and interruption checks. Physical iPhone 17 performance remains unverified. [Rama draw](rama-ultimate-verified.webp) · [Ravana wind-up](ravana-ultimate-verified.webp) · [Official-source combat research](combat-research.md)

## Reproduce

```sh
npm ci
npm run check
npm test
npm run build
npm run preview -- --host 0.0.0.0 --port 4178 --strictPort
node tools/character/verify-lanka.mjs http://127.0.0.1:4178 /tmp/lanka-browser
node tools/character/capture-rama-review.mjs http://127.0.0.1:4178/ /tmp/rama-workshop
blender -b -t 2 --python-exit-code 1 --python tools/character/build-rama-workshop.py -- public/models/lanka/Rama_Kodanda_Arrow_Mobile.glb /tmp/Rama-Workshop.blend
```
