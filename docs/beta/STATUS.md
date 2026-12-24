# Beta status — v0.2.0-beta

| Area | Status |
| --- | --- |
| Game scope | Two playable fighters, Rama and Ravana; one arena, the Court of Lanka. |
| iOS | Existing Capacitor/Xcode workflow is retained. The project owner reports the game working on iPhone 17 with iOS 27.0.1 at 60 FPS on Ultra; this is not an independent benchmark of the current candidate. A refreshed unsigned IPA still needs its macOS workflow run and physical retest. |
| Android | Capacitor Android project is configured for landscape, immersive fullscreen, display cutouts and local assets. CI build is configured; no Android SDK or device is available in this workspace, so native build, installation and gameplay remain unverified until CI/device validation. |
| Android signing | No persistent release keystore or Android signing secrets are configured. The workflow will clearly label an unsigned verification build and will not call it an installable release. |
| Automated checks | Results for the current source revision are recorded in [release-report.md](release-report.md). |
| Asset rights | Public redistribution is blocked pending written permission for supplied combat models, weapons and imported animation clips. |
| Public release | Not published. Requires asset-rights confirmation and explicit project-owner approval. |

The repository has no project-wide `LICENSE`; do not infer one from the licenses
of individual source files or assets. See [asset sources](../../ASSET_LICENSES.md)
and [third-party notices](../../THIRD_PARTY_NOTICES.md).
