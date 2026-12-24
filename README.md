<p align="center">
  <img src="docs/media/logo.png" width="88" alt="Dharmayudha emblem">
</p>

<h1 align="center">DHARMAYUDHA</h1>
<p align="center">A landscape 2.5D fighter set at the gates of Lanka.</p>
<p align="center">
  <a href="https://github.com/Aishvarya-2216/Dharamyudha-mobile/actions/runs/51554274269/artifacts/17754739605">Download Android APK artifact — unsigned verification only; not installable</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/Aishvarya-2216/Dharamyudha-mobile/actions/runs/51554274194/artifacts/17754996725">Download iOS ZIP — unsigned IPA; Sideloadly signing required</a>
</p>
<p align="center">
  <img src="https://img.shields.io/badge/version-0.2.0--beta-c9a15f?style=flat-square" alt="Version 0.2.0 beta">
  <img src="https://img.shields.io/badge/status-private%20beta-59462a?style=flat-square" alt="Private beta">
  <img src="https://img.shields.io/badge/native%20artifacts-pending-6b5540?style=flat-square" alt="Native release artifacts pending">
</p>

<p align="center"><img src="docs/media/banner.webp" width="100%" alt="Dharmayudha branded banner using a captured Court of Lanka combat scene"></p>

<p align="center">
  <a href="#gameplay">Gameplay</a> ·
  <a href="#fighters">Fighters</a> ·
  <a href="#installation">Installation</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#development">Development</a>
</p>

> **Private beta candidate.** No permanent release packages are published.
> The Android link downloads an unsigned verification artifact, not an
> installable APK. The iOS ZIP contains an unsigned IPA and needs personal
> signing. These Actions artifacts expire after seven days. Redistribution
> rights for supplied combat assets remain unresolved; public release also
> requires explicit owner approval.

## Gameplay

| Menu and fighter select | Court of Lanka combat |
| --- | --- |
| <img src="docs/media/gameplay/main-menu.webp" width="100%" alt="Main menu UI over concept artwork"><br><sub>Menu UI; the background is concept artwork, not an in-game render.</sub> | <img src="docs/media/gameplay/rama-vs-ravana-ultra.webp" width="100%" alt="Rama and Ravana in combat in the Court of Lanka"><br><sub>Previously captured Ultra-preset gameplay. This is not a new physical-device test.</sub> |

<p align="center"><img src="docs/media/gameplay/character-selection.webp" width="100%" alt="Rama and Ravana selection screen over concept artwork"></p>
<p align="center"><sub>Character-selection UI; the cards use concept artwork, not the 3D combat models.</sub></p>

| Brahmastra | Lanka's Wrath |
| --- | --- |
| <img src="docs/media/gameplay/brahmastra-practice.webp" width="100%" alt="Rama casting Brahmastra in practice mode"><br><sub>Captured in practice mode.</sub> | <img src="docs/media/gameplay/lanka-wrath-practice.webp" width="100%" alt="Ravana performing Lanka's Wrath in practice mode"><br><sub>Captured in practice mode.</sub> |

<p align="center"><img src="docs/media/gameplay/ravana-sword-states.webp" width="100%" alt="Four captured Ravana sword-attack practice states"></p>
<p align="center"><sub>Optimized WebP made from four genuine practice-state captures; this is not continuous gameplay footage.</sub></p>

The game's settings screen has been captured with **Ultra** selected:
[view the settings capture](docs/media/gameplay/ultra-graphics-selected.webp).
The other gameplay captures are still images. Roll, jump and side-switching
screenshots are pending a clean capture.

## Fighters

These crops are taken from an in-match render; they are not character concept
art or isolated model renders.

| Rama | Ravana |
| --- | --- |
| <img src="docs/media/characters/rama-combat-capture.webp" width="320" alt="Rama rendered in combat"><br>**Rama**<br>Quick footwork and ranged Kodanda pressure.<br>Weapon: bow · Ultimate: Brahmastra | <img src="docs/media/characters/ravana-combat-capture.webp" width="320" alt="Ravana rendered in combat"><br>**Ravana**<br>Heavier, mid-range sword pressure.<br>Weapon: sword · Ultimate: Lanka's Wrath |

## Play and controls

- Choose Rama or Ravana and fight the CPU, or train in practice mode.
- Fight three-round matches in the Court of Lanka; CPU difficulty has Easy,
  Normal and Hard settings.
- The CPU uses spacing, defense, recovery awareness and character-specific
  tactical profiles.
- Move, jump, crouch, roll or jump across the opponent with directional input.
- Build meter and use each fighter's ultimate attack.

| Action | Touch | Keyboard |
| --- | --- | --- |
| Move | Drag left or right on the joystick | A/D or left/right arrows |
| Jump | Push the joystick up; diagonal up can cross the opponent | W or up arrow |
| Crouch / roll | Push down; diagonal down plus left/right rolls | S/down arrow; combine with left/right for a roll |
| Punch / kick | Tap the action buttons | J / K |
| Ultimate | Tap Ultimate when the meter is ready | I |

## Installation

### Android — signed release pending

No installable Android APK is available. The latest CI run produced an
unsigned verification APK, which is not an installable release and is retained
for only seven days. A signed package requires an owner-controlled signing
key, confirmed asset redistribution rights and release approval. Do not
install the unsigned verification artifact. [Download the APK artifact ZIP](https://github.com/Aishvarya-2216/Dharamyudha-mobile/actions/runs/51554274269/artifacts/17754739605)
while it is available.

See [Android build and signing](docs/android/ANDROID-BUILD.md) for prerequisites
and the protected signing workflow. Android installation screenshots have not
been captured; no mock device screenshots are presented as evidence.

### iPhone and iPad — unsigned IPA available temporarily

The [latest iOS ZIP artifact](https://github.com/Aishvarya-2216/Dharamyudha-mobile/actions/runs/51554274194/artifacts/17754996725)
contains `Dharmayudha.ipa` and its checksum. It is retained for seven days.
Extract the IPA and personally sign it before installation; it is not an App
Store package.

Windows installation uses Apple device support and Sideloadly:

1. Download the unsigned IPA artifact from a completed
   [iOS Actions run](https://github.com/Aishvarya-2216/Dharamyudha-mobile/actions/workflows/ios-build.yml).
2. Install Apple Devices from the Microsoft Store. If Sideloadly cannot see the
   phone, install Apple's desktop iTunes to provide Apple Mobile Device
   Support; connect by USB, unlock the iPhone and trust the PC.
3. Install Sideloadly from [sideloadly.io](https://sideloadly.io/), select the
   connected iPhone and load `Dharmayudha.ipa`.
4. Sign with your Apple account in Sideloadly. Never share Apple credentials
   with the project or in issue reports.
5. Enable Developer Mode under **Settings → Privacy & Security**, restart and
   confirm the prompt.
6. If prompted, trust the signing profile under **Settings → General → VPN &
   Device Management**, then launch the signed app.

Free personal signing expires after **seven days** and must be renewed.
The full [Windows Sideloadly guide](docs/ios/SIDELOADLY-WINDOWS.md) includes
checksum verification and troubleshooting. Privacy-safe screenshots of the
third-party installation tools are pending; the guide is text-only for now.

## Architecture

<p align="center"><img src="docs/media/architecture.svg" width="100%" alt="Runtime architecture from touch input through simulation and rendering to Capacitor"></p>

The fixed-step combat simulation is separate from rendering. Babylon.js
projects the simulation onto a 2.5D combat plane and presents skeletal
animation, collision responses, the arena and combat effects. The tactical CPU
reads the same combat state and action vocabulary as player input.

- Directional jumps and rolls support intentional fighter side-switching.
- Projectile-based Brahmastra and Ravana's sword ultimate have separate
  presentation and hit timing.
- GLB animation, KTX2 textures, Meshopt geometry decoding, audio and fonts are
  bundled for offline use.
- Adaptive graphics settings and Capacitor lifecycle handling support native
  mobile packaging.

See [the architecture notes](docs/ARCHITECTURE.md) for module responsibilities
and asset-loading details.

## Technology

| Area | Technology |
| --- | --- |
| Language and bundler | TypeScript, Vite |
| 3D and animation | Babylon.js, WebGL, glTF |
| Native packaging | Capacitor for iOS and Android |
| Asset decoding | KTX2 transcoding, Meshopt |
| Tests | Vitest, Python `unittest` for APK verification |
| Native build tools | Xcode on macOS; Gradle, Android SDK and JDK 21 for Android |

## Verification and compatibility

| Check | Result |
| --- | --- |
| TypeScript, Vitest and production bundle | Passed locally; exact counts in the [beta QA report](docs/beta/release-report.md) |
| Dependency audit | No high-severity vulnerabilities in the last recorded audit |
| CPU simulation | 1,008 seeded matches; Easy/Normal/Hard CPU win rates were 19.9% / 51.5% / 78.6%. Corner-pressure frames measured 0.35% / 0.91% / 1.51%. These are simulation results, not human balance tests. |
| iPhone 17, iOS 27.0.1 | The owner reports 60 FPS on Ultra on a prior build. This has not been independently measured on the current candidate. |
| Android hardware | No physical Android installation or gameplay test is recorded. |
| Current native artifacts | Android signed APK pending; latest unsigned iOS IPA artifact available for seven days; no public release exists. |

The shared browser capture environment has produced a zero-layout WebGL canvas
when the tab is hidden. It is not used as mobile-device performance evidence.
See [beta status](docs/beta/STATUS.md) and the [QA report](docs/beta/release-report.md)
for the current build gates and platform limitations.

## Development

Prerequisites: Node.js 24. For Android, also install JDK 21, Android SDK
Platform 36 and Build Tools 36.0.0. For iOS builds, use macOS with Xcode.

```sh
npm ci
npm run check
npm test
npm run build
npm run dev
```

Android builds and signing:

```powershell
npx cap sync android
npm run android:resources
Set-Location android
.\gradlew.bat :app:assembleRelease
```

Without the protected signing variables, this creates an unsigned
verification APK, not a release for installation. See the
[Android build guide](docs/android/ANDROID-BUILD.md).

iOS builds are run on macOS:

```sh
npm run build
npx cap sync ios
npx cap open ios
```

The existing [iOS Actions workflow](.github/workflows/ios-build.yml) packages
an unsigned IPA for signing and does not publish a release.

### Repository map

| Path | Purpose |
| --- | --- |
| `src/` | Combat simulation, CPU, input, renderer and game UI |
| `public/` | Bundled production models, textures, audio and decoders |
| `ios/`, `android/` | Capacitor native projects |
| `tools/` | Asset processing and package verification |
| `docs/` | Architecture, distribution, QA and captured media |

## Credits, licensing and beta limits

The provenance audit is in [ASSET_LICENSES.md](ASSET_LICENSES.md); bundled
dependency and runtime notices are in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The repository intentionally
has no blanket project `LICENSE`: individual source files and assets have
different terms, and redistribution rights for the supplied combat models,
weapons and imported animations have not been verified.

Public binary distribution and a GitHub Release are blocked until those rights
are documented and the owner approves publication. Detailed records:
[beta status](docs/beta/STATUS.md) ·
[release notes](docs/beta/release-notes-v0.2.0-beta.md) ·
[Android guide](docs/android/ANDROID-BUILD.md) ·
[iOS guide](docs/ios/SIDELOADLY-WINDOWS.md).
