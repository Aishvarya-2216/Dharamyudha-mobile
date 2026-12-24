# Build status

## Candidate

The private **v0.2.0-beta** candidate includes the existing iOS game and
combat implementation, plus Android Capacitor configuration, build automation,
package verification and distribution documentation. The production web
bundle and automated checks pass locally; native release artifacts are not
available yet.

## Release gates

- A signed Android APK requires an owner-controlled release keystore. No
  signing key or GitHub Actions signing secrets are configured in this
  workspace.
- The Android workflow has not yet produced a verification or signed APK.
- A refreshed unsigned iOS IPA needs a macOS workflow run before it can be
  downloaded and personally signed.
- No Android device is available here; installation and gameplay on Android
  are unverified.
- The supplied Rama/Ravana combat models, embedded weapons and imported
  animations have no verified redistribution permissions. This blocks both
  public binary distribution and a public GitHub Release.
- The project owner must approve publication after the asset-rights gate is
  resolved.

The project owner previously reported successful gameplay on iPhone 17
(iOS 27.0.1) at 60 FPS on Ultra. That measurement has not been independently
reproduced for this beta candidate. Automated results and current blockers are
listed in [docs/beta/release-report.md](docs/beta/release-report.md).
