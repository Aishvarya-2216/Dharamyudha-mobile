# v0.2.0-beta verification report

This report describes the current local worktree, not a published release or a
physical-device certification.

## Automated checks

| Check | Result |
| --- | --- |
| `npm run check` | Passed |
| `npm test` | 38 tests passed across 8 files |
| Windows asset-path regression | Passed; sorted URL paths and Meshopt attribution verified |
| Android APK verifier tests | 3 tests passed |
| `npm audit --audit-level=high` | 0 reported vulnerabilities |
| `npm run build` | Passed; Vite bundled 855 modules |
| Production asset manifest | 67 assets; 44,868,331 bytes; sorted URL-safe paths verified |
| `git diff --check` | Passed |

Vite reports two large generated chunks above 500 kB: the graphics diagnostics
bundle and glTF loader. The build succeeds; further code splitting is a future
optimization, not a release verification failure.

The repository text scan found no credential patterns. Its only consumer-email
match is the Meshoptimizer decoder's upstream copyright attribution, which is
preserved.

## Native build and device status

- Android Capacitor synchronization has passed locally. The Android Actions
  workflow is configured but has not run on the current worktree. No signed
  release APK, project-owner keystore or Android hardware test is available.
- The unsigned iOS workflow previously succeeded as run **#7** for commit
  `c691f7869faa9fa487fcd4b8f9e93fa9fa733c3e`. That run predates the current
  beta packaging changes. A refreshed IPA has not been built from this
  worktree. Its unsigned IPA artifact was downloaded and verified for
  physical-device testing; SHA-256:
  `106e988e7878f772ef6387cab09bb16ae86752665166f5f34ba0319cb55bc8c8`.
  The temporary Actions artifact expires 2026-12-31. This build contains the
  verified combat branch, not the uncommitted packaging changes in this
  worktree.
- `npx cap sync ios` cannot be validated on this Windows host: Capacitor
  failed while creating its iOS symlink with `EPERM`. The tracked symlink was
  restored after the failed attempt. Run the iOS workflow on macOS before
  distributing an IPA.
- The project owner reports that an earlier build ran at 60 FPS on an iPhone
  17 with iOS 27.0.1 and Ultra graphics. That is owner-reported evidence, not
  an independent test of this candidate. No Android device test is claimed.

## Simulation and media evidence

The recorded seeded CPU benchmark covered 1,008 matches across both fighters
and all three difficulty levels. CPU win rates were 19.9% / 51.5% / 78.6% for
Easy / Normal / Hard; corner-pressure frames were 0.35% / 0.91% / 1.51%.
These are simulation measurements, not human-player balance results.

The README uses captured game and practice stills. The settings capture shows
Ultra selected. The Ravana WebP is assembled from four genuine practice-state
screenshots and is labelled as a state sequence, not continuous footage.
The shared browser has reported `document.hidden` and a zero-layout canvas
during capture; browser screenshots are not physical-device evidence.

## Release gates

- Written redistribution rights for the supplied combat characters, embedded
  weapons and imported animations remain unverified.
- Android signing requires a persistent owner-controlled keystore.
- Fresh macOS iOS and Android workflow runs, package review and relevant
  physical-device testing remain outstanding.
- No GitHub Release or public download is available. Keep the repository
  private until rights are documented and the owner explicitly approves
  publication.
