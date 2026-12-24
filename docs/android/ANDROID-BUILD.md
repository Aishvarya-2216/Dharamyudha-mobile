# Android build and signing

The Capacitor Android app uses the same offline web bundle as iOS. It targets
Android 8.0 (API 26) and newer, requests sensor landscape in both directions,
hides system bars with transient swipe access, and allows content into display
cutouts. Models, animations, textures, audio, fonts and WebAssembly decoders
are bundled locally.

## Local build

Install Node.js 24, JDK 21, Android SDK Platform 36 and Build Tools 36.0.0. The
project uses Capacitor 9.2, AGP 9.4.1, Gradle 9.8.2 and JDK 21: AGP 9.4
supports API 36 and requires Gradle 9.6 or newer and JDK 17 or newer. Gradle
9.8.2 runs on JDK 21. Capacitor's Android plugin uses the same AGP 9.4.1
version. From the
repository root:

AndroidX Core is pinned to 1.18.0 because its published AAR metadata supports
compile SDK 36; Core 1.19.x requires API 37. The other pinned Capacitor
AndroidX libraries declare compile SDK requirements no higher than 36.

```powershell
npm ci
npm run check
npm test
npm run build
npx cap sync android
npm run android:resources
Set-Location android
.\gradlew.bat :app:assembleRelease
```

With no signing environment configured, Gradle produces an unsigned
verification APK. It is not an installable release package.

## Persistent release signing

Android updates must keep the same signing key. Generate a key only if the
project owner accepts responsibility for its custody; keep an encrypted
offline backup and never commit it:

```powershell
keytool -genkeypair -v `
  -keystore dharmayudha-release.jks `
  -alias dharmayudha `
  -keyalg RSA -keysize 4096 -validity 10000 `
  -dname "CN=Dharmayudha Beta Release"
```

The command prompts for the store and key passwords. Use strong, unique
passwords. Store the keystore and passwords in separate protected locations.
Losing or replacing the key prevents existing installations from accepting
future updates under the same application ID.

For GitHub Actions, add these repository Actions secrets:

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64 of the `.jks` keystore |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | `dharmayudha` (or the alias used when creating the key) |
| `ANDROID_KEY_PASSWORD` | Private-key password |

To copy the keystore to the clipboard without creating a second plaintext
file, run this in PowerShell and paste it directly into the GitHub secret
field. Clear the clipboard after saving:

```powershell
[Convert]::ToBase64String(
  [IO.File]::ReadAllBytes((Resolve-Path .\dharmayudha-release.jks).Path)
) | Set-Clipboard
```

The workflow accepts SDK licenses through `android-actions/setup-android` and
uses the current Android CLI to install `platform-tools`, the stable API 36
platform and Build Tools 36.0.0. It does not request the retired SDK `tools`
package or call deprecated `sdkmanager` directly. License acceptance errors
are surfaced by the setup action and installation failures fail the build.

The workflow writes the decoded key only to the runner's temporary directory,
sets restrictive file permissions, signs the release variant when all four
secrets exist, and verifies the APK with `apksigner`. Partial signing
configuration fails the build. Without secrets it builds and labels an
unsigned verification APK.

Run **Build Dharmayudha Android APK** with the desired `source_ref`. Enable
`upload_apk` only when a short-lived artifact is needed; artifacts expire
after seven days. The signed APK is named `Dharmayudha-Android.apk`; an
unsigned artifact is explicitly named `Dharmayudha-Android-unsigned.apk`.

Permanent GitHub Releases can be created only through a manual run with
`publish_release` enabled, `confirm_asset_rights` explicitly checked, all
signing secrets configured and the `public-beta-release` environment approved.
Configure that environment with required reviewers in repository settings.
The workflow publishes the signed APK and SHA-256 file only after confirming
that this repository is public; it does not change repository visibility.
Keep the README download button pending until asset rights, release approval
and public repository access are confirmed.

## Package checks and device testing

`tools/android/verify_apk.py` checks the embedded asset manifest, web entry
points, local production-file hashes, both combat character models, the arena,
animation libraries, audio and decoders. It rejects source-only character
masters and common signing/configuration files. Unit tests for the verifier
run in CI.

CI does not emulate a physical Android device. Verify installation, landscape
left/right, touch input, audio, safe areas, offline startup, three complete
combat rounds and sustained performance on representative Android hardware
before describing the game as Android-tested. No such physical device test is
currently recorded.
