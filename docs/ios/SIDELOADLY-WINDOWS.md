# Install the unsigned iOS IPA with Sideloadly on Windows

The CI package is an **unsigned IPA**. It cannot be installed as-is; Sideloadly
must sign it with your Apple account first. Personal signing is for private
device testing, not App Store or TestFlight distribution.

## 1. Get the IPA and verify it

Download the `Dharmayudha-iOS-unsigned` artifact from the
[GitHub Actions runs](https://github.com/Aishvarya-2216/Dharamyudha-mobile/actions/workflows/ios-build.yml).
Extract the artifact ZIP to obtain `Dharmayudha.ipa` and its SHA-256 file.
In PowerShell, compare the output of:

```powershell
Get-FileHash .\Dharmayudha.ipa -Algorithm SHA256
```

with the checksum in `Dharmayudha.ipa.sha256`.

## 2. Install Apple device support

Install Apple's **Apple Devices** app from the
[Microsoft Store](https://apps.microsoft.com/detail/9NP83LWLPZ9K), then connect
the unlocked iPhone to the PC with a data-capable USB cable. Accept **Trust
This Computer** on the phone and confirm the device appears in Apple Devices.

If Sideloadly does not detect the phone, its
[Windows troubleshooting guide](https://sideloadly.io/faq) recommends the
Apple desktop/web iTunes installer rather than the Microsoft Store iTunes
package. Install Apple's 64-bit desktop iTunes to supply Apple Mobile Device
Support, restart Windows, reconnect and trust the PC again. Use only Apple's
official downloads. Install Apple's Windows iCloud package only if Sideloadly
requires it for your setup.

## 3. Sign and install

1. Download and install Sideloadly from [sideloadly.io](https://sideloadly.io/).
2. Keep the iPhone unlocked and connected. Open Sideloadly and select the
   detected device.
3. Drag `Dharmayudha.ipa` into Sideloadly. Enter your Apple ID in Sideloadly
   and start sideloading. Use the official Sideloadly application; never send
   Apple credentials to the project or include them in an issue or log.
4. On iOS 16 and later, Sideloadly requires **Developer Mode** for sideloaded
   apps. On the iPhone, open **Settings → Privacy & Security → Developer
   Mode**, enable it, restart, then confirm the prompt and enter the device
   passcode.
5. If iOS reports an untrusted developer, open **Settings → General → VPN &
   Device Management**, select the developer profile associated with the
   signing Apple ID and choose **Trust**. The profile can be checked in this
   same location.
6. Launch Dharmayudha in landscape. The app requires the signed installation;
   opening the original unsigned IPA will not work.

Sideloadly's setup, trust and Developer Mode instructions are in its
[official FAQ](https://sideloadly.io/faq). Apple documents
[Developer Mode](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device);
Apple's [Windows device guide](https://support.apple.com/guide/devices-windows/welcome/windows)
covers device connection and trust.

## Personal signing limits

Sideloadly documents that free Apple Developer account installs expire after
**seven days**. Sideload the IPA again with the same Apple ID and bundle ID
before or after expiry. A paid Apple Developer account can extend this period
to up to one year, subject to Apple's current provisioning rules. Free
accounts also have a limit of three active sideloaded apps on iOS 16 and
later. See the current limits in the [Sideloadly FAQ](https://sideloadly.io/faq).

This is a personal development install, not a permanent consumer release.
CI success does not verify installation or performance on a physical iPhone;
the project owner has separately reported successful iPhone 17 gameplay.
