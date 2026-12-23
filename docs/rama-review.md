# Rama graphics review

The first in-engine image shows the rig and viewer milestone. The visual standard is a believable human face, realistic skin and hair, convincing silk folds and metal detail, an original Kodanda, and movement that reads naturally in three dimensions. The current body topology and skin weights are a starting point. The eyes, groom, cloth finish and authored animation quality still need production work. Neither concept art nor a styled character viewer establishes approval of the in-engine model.

## Evidence

The supplied front, side, rear and face images set the art direction. They specify natural slate-blue skin with brown eyes, a calm youthful face, a high tied knot with shoulder-length waves, engraved gold jewelry, an ivory sacred thread, and a layered saffron dhoti with patterned borders. The neutral viewer pose is for checking silhouette and proportions against those images. The original generated concept preceded those references and is retained as a historical study.

- [First in-engine front view](../public/review/01-first-render.png)
- [Current full-body view](../public/review/rama-front.webp)
- [Facial close-up](../public/review/rama-face.webp)
- [Side](../public/review/rama-side.webp) and [rear](../public/review/rama-rear.webp)
- [Bow](../public/review/rama-bow.webp) and [draw pose](../public/review/rama-attack.webp)

## Checked acquisition paths

| Source | Fit for this milestone |
| --- | --- |
| MPFB and MakeHuman | Blender 4.3.2 produced an anatomical mesh with the MPFB game-engine rig and exported it to GLB. The bundled human and rig assets are CC0. The add-on's code has a separate license. |
| MakeHuman System Assets | The CC0 pack supplies source skin texture data. The benchmark adapts the light-skinned male texture for this character. |
| Microsoft TRELLIS | The original project documents GLB output, an MIT license, Linux and an NVIDIA GPU with at least 16 GB of memory. Its textured mesh workflow requires separate topology, skin weights and animation work for a game character. This Cloud task exposed no compatible GPU. |
| Hunyuan3D 2.0 | The project states about 6 GB VRAM for shape generation and 16 GB for shape and texture. Its original license restricts outputs to specified territories. The benchmark uses neither the model nor its outputs. |
| Adobe Mixamo | A browser-based humanoid auto-rigging and motion library. Adobe's FAQ describes royalty-free use in projects. Asset access, browser compatibility, motion suitability and the export-to-GLB workflow must be evaluated before adopting it. No Mixamo files are included. |
| Poly Haven | CC0 PBR textures and HDRIs suitable for a later environment production pass. |

Sources are recorded in [ASSET_LICENSES.md](../ASSET_LICENSES.md).

## Rebuild the source character

Use Blender 4.3 with MPFB v2.0.18 and the MakeHuman v1.3.0 asset tree. Set `MPFB_SOURCE` to the MPFB checkout’s `src` directory, `MPFB_WORK` to a writable folder, and `MH_ASSETS` to the MakeHuman checkout’s `makehuman/data` folder. Set `RAMA_SKIN_SOURCE` to `skins/young_caucasian_male/young_lightskinned_male_diffuse.png` in the downloaded CC0 system asset pack. Set `BLENDER_USER_CONFIG` and `XDG_CONFIG_HOME` to writable workspace paths if running in Codex Cloud.

```sh
python tools/make_rama_maps.py
blender -b -t 2 -P tools/make_rama_review.py
npm run build
```

On iPhone, attach front and close-up reference images in the Codex chat. If a model is produced outside this workspace, attach the licensed `.glb` with named animation clips, the editable source, and a source/license record using the iOS Files picker. Inspect the imported result in Safari at the same camera views before approving it for integration. This workflow leaves modeling and packaging in the Cloud workspace.
