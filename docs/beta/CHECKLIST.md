# Beta release checklist

## Prepared in source

- [x] Keep the game to Rama, Ravana and the Court of Lanka.
- [x] Preserve the existing iOS native project and unsigned IPA workflow.
- [x] Add a Capacitor Android project, landscape/fullscreen configuration and
  reproducible build workflow.
- [x] Add local asset, APK and Android resource verification.
- [x] Document Android signing, Windows Sideloadly and current platform limits.
- [x] Record bundled software/media notices and per-asset provenance.
- [x] Gate GitHub Pages publication behind an explicit manual input.
- [x] Keep the repository private.

## Required before distribution

- [ ] Obtain written redistribution permission for supplied combat characters,
  embedded weapons and imported animation clips.
- [ ] Configure a project-owner-controlled, backed-up Android release key and
  verify a signed installable APK.
- [ ] Run the Android CI build and test installation, orientation, controls,
  assets and three full rounds on physical Android hardware.
- [ ] Build a new unsigned iOS IPA from the integrated `main` branch and
  personally retest it on the target iPhone.
- [ ] Record device measurements for sustained performance, memory and thermal
  behavior; distinguish user reports from independently measured results.
- [ ] Obtain explicit owner approval before creating a public GitHub Release,
  publishing Pages, or inviting external testers.

The current blockers and completed verification are summarized in
[release-report.md](release-report.md). CI is not physical-device testing.
