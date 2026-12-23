# iOS beta preparation — 0.2.0, build 2

This project was prepared and Capacitor-synced on Linux. It has not been compiled, signed, installed or profiled on an iPhone in this workspace.

## Prepared

- Capacitor bundle ID `com.dharmayudha.mobile`; version `0.2.0`, build `2`.
- Landscape phone orientation, safe-area-aware controls, native suspension/haptics/Preferences integration.
- Local model, texture, audio and WASM decoder resources. No external decoder CDN is needed.
- Existing app icons and privacy manifest retained. UserDefaults uses declared reason `CA92.1`; no tracking declaration is enabled.

## On the signing Mac

1. Use Node 24 and Xcode compatible with the target iPhone/iOS version. Run `npm ci`, `npm run check`, `npm test`, `npm run build`, then `npx cap sync ios`.
2. Open `ios/App/App.xcodeproj`. Choose the App target, your Apple development team and the intended bundle ID. Resolve signing with that team’s certificates and provisioning. Do not commit certificates or signing secrets.
3. Install a development build on iPhone 17 first. Verify joystick + simultaneous attack input, both ultimates and recovery, audio interruption/resume, lock/unlock, orientation, memory warnings and offline relaunch.
4. Profile release configuration with Instruments. Measure at least 30 minutes of combat: frame-time percentiles, sustained FPS, memory, temperature and energy at each preset. Record actual device model, iOS version and preset. Target 60 FPS means a 16.67 ms frame budget; the browser software-renderer measurements are not a substitute.
5. Establish commercial redistribution rights for both supplied models, embedded weapons and uploaded FBX animations before external distribution. Confirm the privacy disclosures match any final SDKs and data collection.
6. Create the matching App Store Connect app record. Product → Archive → Validate App → Distribute App → App Store Connect. Complete export-compliance/privacy prompts accurately for the final build. Add testers through TestFlight after processing.

Apple signing, App Store Connect access and physical hardware are external requirements. No credentials or hardware access are requested merely to finish browser-side work.
