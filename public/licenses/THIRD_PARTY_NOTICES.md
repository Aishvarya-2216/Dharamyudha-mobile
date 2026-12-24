# Third-party notices

This file covers software and assets bundled with the application. It is not a
license for the project as a whole. The repository has no project-wide license:
the supplied Rama and Ravana models, embedded weapons, and imported combat
animations do not include verified redistribution terms. Do not redistribute
the beta outside private review until those rights are confirmed.

## Bundled software

| Component | Version / use | License and notice |
| --- | --- | --- |
| Babylon.js (`core`, `loaders`) | 9.40.0; WebGL renderer and glTF loading | Apache-2.0. See [Apache-2.0.txt](public/licenses/Apache-2.0.txt) and [Babylon.js](https://github.com/BabylonJS/Babylon.js). |
| Babylon.js KTX2 decoder | 9.40.0; local Basis/KTX2 transcoders | Apache-2.0 and BSD-3-Clause components. See [decoder notice](public/decoders/ktx2/NOTICE.md), [decoder license](public/decoders/ktx2/license.md), and [Apache-2.0.txt](public/licenses/Apache-2.0.txt). |
| Capacitor and native plugins | 9.2.0; app, Android, iOS, haptics and preferences | MIT. The license text is [Capacitor-MIT.txt](public/licenses/Capacitor-MIT.txt). |
| Meshoptimizer decoder | 1.3.0; local glTF geometry decoding | MIT. See [meshopt-LICENSE.md](public/decoders/meshopt-LICENSE.md). |
| Cinzel | Font used by the interface | SIL Open Font License 1.1. See [Cinzel-OFL.txt](public/licenses/Cinzel-OFL.txt). |

## Bundled media

- Poly Haven courtyard, masonry and studio assets are CC0-1.0; sources are
  recorded in [ASSET_LICENSES.md](ASSET_LICENSES.md).
- Selected Kenney particle effects and OpenGameArt audio are CC0-1.0; authors
  and source pages are recorded in [ASSET_LICENSES.md](ASSET_LICENSES.md).
- The Rama review body is based on CC0 MakeHuman/MPFB assets with project-made
  costume and presentation work. See [ASSET_LICENSES.md](ASSET_LICENSES.md).
- Supplied Rama/Ravana combat GLBs, their embedded weapons and imported FBX
  animation clips remain private-review-only pending written redistribution
  permission. Their source and restrictions are documented in
  [ASSET_LICENSES.md](ASSET_LICENSES.md).

The build copies this notice and the applicable license texts into the local
application bundle. The machine-readable
[asset manifest](public/asset-manifest.json) records per-file sources and
rights status.
