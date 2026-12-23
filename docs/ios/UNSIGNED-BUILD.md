# Unsigned physical-iPhone build

Run **Build unsigned iPhone IPA** in GitHub Actions (`.github/workflows/ios-build.yml`). The workflow is registered on `main`; its `source_ref` input selects the actual game branch/tag/commit, defaulting to `main`. CI checks out and records that exact revision. The workflow, verifier and diagnostics are also available on `main`; application gameplay is unchanged.

The standard GitHub-hosted `macos-26` runner uses Xcode 26.6 and Node 24. It installs the lockfile with `npm ci`, checks TypeScript, runs the full test suite, builds production web assets, and runs `npx cap sync ios`.

`xcodebuild` compiles the App scheme in **Release**, with **iphoneos**, **generic/platform=iOS** and **ARCHS=arm64**. `CODE_SIGNING_ALLOWED=NO`, `CODE_SIGNING_REQUIRED=NO`, an empty signing identity and an empty development team prevent certificate/provisioning requirements. No simulator app is packaged and no Apple credentials are used.

The compiled `App.app` is copied into `Payload/App.app` and zipped as `Dharmayudha.ipa`. Download the **Dharmayudha-iOS-unsigned** Actions artifact and extract the outer artifact ZIP to obtain the IPA and SHA256 file. The IPA requires personal signing through Sideloadly before installation. Compilation/packaging success does not establish that device installation or gameplay testing succeeded.

## Verification

`tools/ios/verify-app.py` rejects simulator/non-ARM64 binaries, missing native dependencies, incorrect bundle ID/version/orientations/icons/privacy metadata, remote-server Capacitor configuration, missing character/animation assets, and altered/missing embedded web assets. It compares production manifest hashes and every `dist` file to the native web bundle. The packaged IPA is checked again for archive integrity, `Payload` layout and file equality.

Static Swift Package dependencies are linked into the executable; a zero embedded-framework count is valid when no dynamic frameworks are needed. Any embedded frameworks/dylibs are individually checked. **Dharmayudha-iOS-build-report** contains verification JSON, toolchain/source revision and the Xcode log, including on failures.

## Device performance reporting

Only this workflow sets `VITE_DEVICE_PERFORMANCE=1`. It enables the existing FPS overlay by default, local measurement reports and WKWebView inspection for this personal-testing Release build. Normal builds retain their existing settings. Combat, animations, damage, controls, graphics defaults and source models are unchanged.

Launch the app and select **Play Lanka**. Reports measure active render intervals, average FPS, median/p95/p99 frame intervals, draw calls, resolution and quality. The last 600 frames are retained in memory; total frame/time counters are cumulative. A summary is logged and saved locally approximately every ten active seconds and on backgrounding. No report is uploaded to a server.

With the phone paired to a Mac and Web Inspector enabled, inspect the app through Safari's Develop menu:

```js
window.dharmayudhaPerformance.reset()
// Play the trial, then inspect/copy this JSON:
JSON.stringify(window.dharmayudhaPerformance.report('iPhone 17 — preset and trial notes'), null, 2)
// Most recently saved summary:
localStorage.getItem('dharmayudha.device-performance')
```

Record phone/iOS version, graphics preset and trial duration. Render intervals are not direct GPU timing, total device memory, input latency or thermal measurements. Those require device tools and actual playtests. CI does not claim sustained 60 FPS.
