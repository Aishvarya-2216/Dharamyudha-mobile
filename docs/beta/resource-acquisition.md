# Bundled asset provenance

This is the current asset-source record for the beta bundle. Per-file details,
hashes and release status are maintained in
[public/asset-manifest.json](../../public/asset-manifest.json) and
[ASSET_LICENSES.md](../../ASSET_LICENSES.md).

| Runtime asset | Source and terms |
| --- | --- |
| Courtyard stone, wall maps, target wood and studio environment | Poly Haven assets under CC0-1.0. The specific source pages and transformations are recorded in `ASSET_LICENSES.md`. |
| Hit-star, impact-spark and blade-arc images | Kenney Particle Pack, CC0-1.0; the source archive's license is preserved in `docs/lanka-review/kenney-particle-license.txt`. |
| Ten combat audio cues | Selected files from the OpenGameArt [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) pack by rubberduck and [RPG Sound Pack](https://opengameart.org/content/rpg-sound-pack) by artisticdude, both CC0-1.0. |
| Cinzel font | Google Fonts, SIL Open Font License 1.1; license text is bundled. |
| Babylon.js KTX2 decoder and transcoder binaries | Babylon.js/Khronos components under Apache-2.0, plus the Zstandard decoder under BSD-3-Clause. Notices and license text are bundled under `public/decoders/ktx2/`. |
| Meshopt decoder | meshoptimizer, MIT; notice is bundled under `public/decoders/`. |
| Rama and Ravana combat assets | Supplied GLBs, embedded weapons and imported FBX clips. Redistribution rights are not verified; these remain private-review-only. |

The build keeps gameplay assets local for offline/native use. Source archives
and intermediate processing files are not copied into the app. No additional
fighter or arena is part of this release scope. Public distribution remains
blocked until written permissions for the supplied combat assets are recorded.

No music soundtrack is included or claimed complete.
