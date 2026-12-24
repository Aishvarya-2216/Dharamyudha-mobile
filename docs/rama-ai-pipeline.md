# Character asset intake and validation

The character pipeline stages candidate assets without replacing the shipped
game files. The current combat GLBs and imported FBX clips were supplied to
the project; their redistribution rights are not verified. They remain
private-review-only. No output from TRELLIS or Hunyuan3D is included in the
production bundle.

## Candidate workflow

1. Keep an unchanged copy of the source asset and record its author, source,
   license, allowed uses and any embedded third-party content.
2. Convert or normalize a licensed candidate with
   `tools/character/pipeline.py`. The pipeline can prepare GLB inputs, retarget
   reviewed FBX clips in Blender, preserve source materials where possible,
   and run glTF validation.
3. Review mesh, UVs, skin weights, rig, weapon attachments and animation
   contacts. A successful parser or validator run is not an animation or visual
   approval.
4. Stage candidates separately with `tools/character/stage.mjs`; only promote
   them after the license, runtime, animation and device checks pass.

Install the tool dependencies in isolated environments:

```sh
npm ci
python -m pip install -r tools/character/requirements.txt
python tools/character/pipeline.py --input /path/to/licensed-character.glb \
  --output /path/to/candidate
```

For a retargeted animation, provide a reviewed source-to-destination bone map
and named clips. `--require-rig` requires skin weights and the expected clips.
The pipeline does not infer permission to redistribute a model or motion
library from the ability to download or process it.

## External provider terms

- [MPFB](https://github.com/makehumancommunity/mpfb2) and
  [MakeHuman](https://www.makehumancommunity.org/) provide CC0 human and rig
  assets used by the separate Rama review body. See
  [ASSET_LICENSES.md](../ASSET_LICENSES.md).
- [TRELLIS.2](https://github.com/microsoft/TRELLIS.2) is an optional research
  path. Its repository describes an MIT code/model license and GPU/runtime
  requirements; verify the current upstream terms and all dependency terms
  before using or distributing any output.
- [Hunyuan3D](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1) has additional
  territory and use restrictions in its upstream license. Do not use generated
  outputs unless the applicable terms explicitly permit the intended use.
- [Mixamo](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) is an
  optional animation source. Confirm current Adobe terms for the specific
  account and distribution; no Mixamo animations are included.

Generated or imported assets must retain their source and license records.
There is no originality or plagiarism score for this repository; see the
release report for the bounded provenance review and unresolved rights gate.
