# Asset sources and licenses

| Asset | Source and usage |
| --- | --- |
| Rama review body, morphs and game-engine rig | [MPFB v2.0.18](https://github.com/makehumancommunity/mpfb2/tree/v2.0.18), CC0 [asset license](https://github.com/makehumancommunity/mpfb2/blob/v2.0.18/LICENSE.ASSETS.md). The add-on code is used to generate the model and is outside the distributed application. |
| Rama review eye geometry and iris texture | [MakeHuman v1.3.0](https://github.com/makehumancommunity/makehuman/tree/v1.3.0/makehuman/data/eyes). Upstream files declare CC0. |
| Rama skin color map | [MakeHuman System Assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html), CC0. Adapted from `young_lightskinned_male_diffuse.png`. |
| Rama review costume, ornaments, bow, texture microdetail and animation | Created for Dharmayudha with the source scripts under `tools/`. The benchmark clips are manually constructed pose curves. |
| Earlier combat prototype GLBs and basalt | Original development assets preserved under `prototype-assets/`. |
| Rama look-development concept and earlier combat prototype key art | Original concept illustration generated for Dharmayudha using OpenAI ImageGen. |
| App icons and launch assets | Original bow-and-diamond design for Dharmayudha. |
| Earlier prototype combat tones | Original synthesized Web Audio effects. The current Lanka build uses the sampled cues below. |
| Cinzel | Google Fonts, SIL Open Font License 1.1. See [Cinzel-OFL.txt](src/assets/Cinzel-OFL.txt). |

[TRELLIS source and hardware notes](https://github.com/microsoft/TRELLIS) · [Hunyuan3D license](https://github.com/Tencent-Hunyuan/Hunyuan3D-2/blob/main/LICENSE) · [Adobe Mixamo FAQ](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) · [Poly Haven license](https://polyhaven.com/license)

The candidate viewer uses [Poly Haven Studio Small 09](https://polyhaven.com/a/studio_small_09) under [CC0](https://polyhaven.com/license). No generated model output from TRELLIS.2 or Hunyuan3D is bundled. The uploaded combat FBX sources have not been license-verified; see the private-review restrictions below.

## Lanka practice and Rama workshop

| Asset | Source and processing | Distribution |
| --- | --- | --- |
| Rama character, Kodanda, arrow, rig, embedded maps and animation tracks | User-supplied `Rama_Kodanda_Arrow_Mobile.glb`, copied byte for byte. Runtime playback holds horizontal root translation in place and applies a separate release layer. The Blender project is a packed import of this same file. | Private review. The supplied file does not establish redistribution rights for public release, including its embedded weapon meshes. |
| Ravana character, crown, sword, rig, textures and animation tracks | User-supplied `Ravana_TenHeads_Sword_Mobile.glb`, copied byte for byte. The original crown and right-hand sword socket stay attached to their respective bones. The combat animation and weapon visibility are driven at runtime. | Private review. The supplied GLB does not establish redistribution rights for its embedded sword or other assets. |
| Imported combat animation library | User-supplied FBX clips, retargeted to the rest skeletons of the supplied Rama and Ravana. Source names and bone counts are recorded in `docs/lanka-review/imported-clips.json`. | Private review. The uploaded FBX files do not contain a source license declaration. |
| Hit star, impact spark and blade arc | `star_09.png`, `spark_01.png` and `slash_02.png` from the uploaded Kenney Particle Pack 1.1. Original transparent images are preserved. | CC0. The archive license is preserved in `docs/lanka-review/kenney-particle-license.txt`. |
| Courtyard albedo, OpenGL normal and AO/roughness/metallic | [Poly Haven Red Sandstone Pavement](https://polyhaven.com/a/red_sandstone_pavement), downloaded at 1K and encoded as WebP. | [CC0](https://polyhaven.com/license) |
| Wall albedo, OpenGL normal and AO/roughness/metallic | [Poly Haven Sandstone Blocks 08](https://polyhaven.com/a/sandstone_blocks_08), downloaded at 1K and encoded as WebP. | [CC0](https://polyhaven.com/license) |
| Fortress masonry albedo and derived maps | Original texture generated for this preview. The normal and roughness/occlusion are synthesized from its luminance. | Project art |
| Practice target wood albedo | [Poly Haven Wood Table 001](https://polyhaven.com/a/wood_table_001), downloaded at 1K, resized to 512², and encoded as WebP. | [CC0](https://polyhaven.com/license) |
| Fortress matte and carved lion relief | Generated using the user’s Lanka image as a visual reference, resized and compressed as WebP. The lion bump map is synthesized from the generated relief’s luminance. Foreground geometry, atlas placement and effects are authored in the arena renderer. | Private review. |
| Studio environment | [Poly Haven Studio Small 09](https://polyhaven.com/a/studio_small_09) at 1K for directional reflections and diffuse environment light. | [CC0](https://polyhaven.com/license) |

## Beta 0.2.0 asset processing and sampled audio

| Asset | Source / author | License and processing |
| --- | --- | --- |
| Three hit variants, blocked contact, round and victory gong | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx), rubberduck | CC0 1.0, verified on the official asset page. Selected recordings normalized to -20 LUFS / -3 dBTP and encoded as mono 44.1 kHz MP3. |
| Swing, sword draw and clothing recordings | [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack), artisticdude | CC0 1.0, verified on the official asset page. Same encoding. Only ten selected cues are shipped; archives remain outside the application. |
| KTX2 decoder and UASTC transcoders | [Babylon.js](https://github.com/BabylonJS/Babylon.js), npm `@babylonjs/ktx2decoder` 9.40.0 | Apache 2.0; Zstd BSD 3-Clause. Notices and decoder licenses are bundled under `public/decoders/ktx2/`. All decoder resources are served locally for offline/native use. |
| Meshopt decoder | [meshoptimizer](https://github.com/zeux/meshoptimizer) | MIT, bundled `public/decoders/meshopt-LICENSE.md`. |
| Optimized Rama and Ravana copies | Derived from the supplied originals using glTF Transform, Meshoptimizer and Khronos KTX Software 4.4.2 | The source distribution restrictions still apply. Lossless geometry compression, original skeletons and animation channels, original texture resolutions encoded as UASTC with mipmaps. Masters remain byte-identical in the repository and are excluded from the production build. |

The machine-readable [asset manifest](public/asset-manifest.json) records sources, licensing status, byte sizes, hashes and optimization results. Compression reports are in [docs/beta/asset-optimization.json](docs/beta/asset-optimization.json). CC0 audio does not resolve the missing redistribution declarations for supplied characters, weapons and FBX motion.
