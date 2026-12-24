# iOS beta testing

The Capacitor iOS app uses bundle identifier
`com.dharmayudha.mobile`, marketing version `0.2.0` and build `3`. The
GitHub Actions workflow compiles an unsigned ARM64 Release IPA; it does not
use Apple signing credentials. See [the Windows Sideloadly guide](../ios/SIDELOADLY-WINDOWS.md)
for private device testing.

The project owner reports that the previous game build runs on iPhone 17 with
iOS 27.0.1 at 60 FPS on Ultra. This report is user-provided; CI does not test
physical hardware and the current beta candidate still needs installation and
regression testing.

## TestFlight requirements

TestFlight is a separate distribution path. It requires an Apple Developer
Program team, a matching App Store Connect record, a signed archive, and
completion of Apple's current privacy and export-compliance questions. Before
external testers are invited:

1. Confirm redistribution rights for the supplied Rama/Ravana models,
   embedded weapons and imported animation clips.
2. Build and sign the archive with the intended team and bundle identifier.
3. Test the signed build on physical devices in both landscape directions,
   including controls, both ultimates, interruptions, offline launch and
   three complete rounds.
4. Review performance, thermal behavior, memory and battery on target devices.
5. Obtain explicit project-owner approval before external distribution.

Until those gates are met, no public TestFlight invitation or App Store
submission is prepared.
