# Resource acquisition evidence

The installed project packages, `public/models`, existing imported FBX libraries and `ASSET_LICENSES.md` were inspected before downloading new assets. Existing Poly Haven Red Sandstone Pavement, Sandstone Blocks 08, Wood Table 001 and Studio Small 09 were reused. Their existing runtime materials include color, OpenGL normal and packed surface maps.

- Official Poly Haven API `https://api.polyhaven.com/files/studio_small_09`: HTTP 200. Existing HDRI reused rather than duplicated.
- Official ambientCG API `https://ambientcg.com/api/v3/assets?limit=1`: HTTP 200. No additional material was needed for the current arena.
- Kenney impact-sounds, rpg-audio and interface-sounds pages: HTTP 200 and CC0 declarations. Their download-page JavaScript returned HTTP 403. No access restriction was bypassed. The already supplied Kenney particle pack remains integrated; two different CC0 sound packs were obtained from OpenGameArt instead.
- `https://opengameart.org/content/100-cc0-sfx`: official asset page declares CC0, author rubberduck. Download `https://opengameart.org/sites/default/files/100-CC0-SFX_0.zip`.
- `https://opengameart.org/content/rpg-sound-pack`: official asset page declares CC0, author artisticdude. Download `https://opengameart.org/sites/default/files/rpg_sound_pack.zip`.
- Khronos KTX Software 4.4.2: official GitHub Linux x86_64 release archive, verified against its published SHA1. Installed only in workspace tools; no GPU inference installation or paid API.
- Original Sound music request: service rejected clip settings before sending an audio request. No music output exists and no soundtrack is claimed complete. No repeated generation requests were made.

Only ten selected recordings (58,883 bytes) are included in production. Raw archives and intermediate WAV/PNG files are stored in `/workspace/work/beta`, outside `public` and `dist`. The optimized runtime GLBs are derivatives; their unchanged masters remain in source control, excluded from `dist`. No additional characters, roster assets or arenas were acquired.
