# Rama character review

The root page is a technical character viewer for inspecting Rama's silhouette,
face, materials and animation. It is not the combat character approval gate.
The current review body is based on the CC0 MakeHuman/MPFB base; its costume,
ornaments and presentation are project work. The fight uses the separate
user-supplied Rama model listed in [ASSET_LICENSES.md](../ASSET_LICENSES.md).

## Visual references

The provided front, side, rear and face images define the intended appearance:
slate-blue skin, brown eyes, tied hair, gold ornaments, an ivory sacred thread
and layered saffron clothing. The neutral pose supports proportion review.
These references do not establish approval of the combat asset.

- [First in-engine front view](../public/review/01-first-render.png)
- [Full-body front](../public/review/rama-front.webp)
- [Face](../public/review/rama-face.webp)
- [Side](../public/review/rama-side.webp) and [rear](../public/review/rama-rear.webp)
- [Bow](../public/review/rama-bow.webp) and [draw pose](../public/review/rama-attack.webp)

## Rebuild the review body

Requirements: Blender 4.3, MPFB v2.0.18, MakeHuman v1.3.0 system assets and
Python tooling used by the repository. Set these variables to local source and
writable paths:

- `MPFB_SOURCE`: MPFB checkout's `src` directory.
- `MPFB_WORK`: writable working directory.
- `MH_ASSETS`: MakeHuman checkout's `makehuman/data` directory.
- `RAMA_SKIN_SOURCE`: CC0 system asset `young_lightskinned_male_diffuse.png`.
- `BLENDER_USER_CONFIG` and `XDG_CONFIG_HOME`: writable Blender configuration
  directories when the default locations are unavailable.

From the repository root:

```sh
python tools/make_rama_maps.py
blender -b -t 2 -P tools/make_rama_review.py
npm run build
```

The generated GLB is a review asset. Changes to the combat character require
separate import, license and animation checks. Do not replace the supplied
combat asset solely because the review GLB builds successfully.

See [the character asset pipeline](rama-ai-pipeline.md) for candidate staging
and validation and [asset provenance](../ASSET_LICENSES.md) for source terms.
