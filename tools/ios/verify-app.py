"""Verify an unsigned physical-device Capacitor bundle, and optionally its IPA."""
import argparse, hashlib, json, os, pathlib, plistlib, re, subprocess, zipfile

parser = argparse.ArgumentParser()
parser.add_argument('app', type=pathlib.Path)
parser.add_argument('--ipa', type=pathlib.Path)
args = parser.parse_args()
app = args.app.resolve()
def check(condition, message):
    if not condition:
        raise RuntimeError(message)
def run(*command):
    return subprocess.check_output(command, text=True).strip()
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def plist(path):
    with path.open('rb') as f:
        return plistlib.load(f)

info = plist(app / 'Info.plist')
check(info.get('CFBundleIdentifier') == 'com.dharmayudha.mobile', 'Unexpected bundle identifier')
check(info.get('CFBundlePackageType') == 'APPL', 'Not an application bundle')
check(info.get('CFBundleSupportedPlatforms') == ['iPhoneOS'], 'Bundle is not built for physical iOS')
check(info.get('DTPlatformName') == 'iphoneos', 'Simulator SDK was used')
check(1 in info.get('UIDeviceFamily', []), 'iPhone device family missing')
check(info.get('MinimumOSVersion') == '16.0', 'Unexpected minimum iOS version')
check(info.get('CFBundleShortVersionString') and info.get('CFBundleVersion'), 'Missing app version')
orientations = info.get('UISupportedInterfaceOrientations', [])
check(set(orientations) == {'UIInterfaceOrientationLandscapeLeft', 'UIInterfaceOrientationLandscapeRight'}, 'Landscape configuration changed')
check(info.get('UIStatusBarHidden') is True, 'Fullscreen configuration missing')
check(info.get('CFBundleIcons', {}).get('CFBundlePrimaryIcon', {}).get('CFBundleIconName') == 'AppIcon', 'App icon configuration missing')
check((app / 'Assets.car').is_file(), 'Compiled asset catalog missing')
launch_storyboard = info.get('UILaunchStoryboardName')
check(launch_storyboard == 'LaunchScreen', 'Unexpected launch screen configuration')
launch_storyboards = [app / f'{launch_storyboard}.storyboardc']
launch_storyboards.extend(app.glob(f'*.lproj/{launch_storyboard}.storyboardc'))
check(any(path.is_dir() for path in launch_storyboards), 'Launch screen missing')
privacy = plist(app / 'PrivacyInfo.xcprivacy')
check(privacy.get('NSPrivacyTracking') is False, 'Unexpected tracking declaration')

executable = app / info['CFBundleExecutable']
check(executable.is_file() and os.access(executable, os.X_OK), 'App executable missing or not executable')
check(not (app / 'embedded.mobileprovision').exists(), 'Unsigned build unexpectedly contains provisioning profile')
check(not (app / '_CodeSignature').exists(), 'Unsigned build unexpectedly contains a signing seal')

binaries = [executable]
for framework in app.rglob('*.framework'):
    framework_info = plist(framework / 'Info.plist')
    binaries.append(framework / framework_info['CFBundleExecutable'])
binaries.extend(app.rglob('*.dylib'))
native = []
for binary in binaries:
    architectures = run('xcrun', 'lipo', '-archs', str(binary)).split()
    check(architectures == ['arm64'], f'Non-ARM64 or universal binary: {binary}: {architectures}')
    platform = run('xcrun', 'vtool', '-show-build', str(binary))
    check(re.search(r'platform\s+IOS\s', platform + '\n') is not None, f'Binary does not target device iOS: {binary}')
    linked = run('xcrun', 'otool', '-L', str(binary))
    for dependency in linked.splitlines()[1:]:
        name = dependency.strip().split(' (')[0]
        if name.startswith('@rpath/'):
            relative = name.removeprefix('@rpath/')
            check((app / 'Frameworks' / relative).exists(), f'Embedded framework/dylib missing: {name}')
        elif name.startswith('@executable_path/'):
            check((app / name.removeprefix('@executable_path/')).exists(), f'Embedded dependency missing: {name}')
        else:
            check(name.startswith(('/System/Library/', '/usr/lib/', '@loader_path/')), f'Unexpected linked binary: {name}')
    native.append({'path': str(binary.relative_to(app)), 'architectures': architectures, 'platform': platform, 'linkedLibraries': linked})

config = json.loads((app / 'capacitor.config.json').read_text())
check(config.get('appId') == info['CFBundleIdentifier'], 'Capacitor appId mismatch')
check(not config.get('server', {}).get('url'), 'App points to a remote web server')
check(config.get('ios', {}).get('webContentsDebuggingEnabled') is True, 'Device web inspection not enabled')
web = app / 'public'
for name in ['index.html', 'practice.html', 'prototype.html', 'sw.js', 'asset-manifest.json']:
    check((web / name).is_file(), f'Missing web entry/manifest: {name}')
manifest = json.loads((web / 'asset-manifest.json').read_text())
assets = [entry for entry in manifest['assets'] if entry['production']]
for asset in assets:
    path = web / asset['path']
    check(path.is_file(), f'Missing production asset: {asset["path"]}')
    check(path.stat().st_size == asset['bytes'] and sha(path) == asset['sha256'], f'Asset integrity mismatch: {asset["path"]}')
# Compare every built file, including hashed JS chunks, to the actual bundled webDir.
web_files = [path for path in pathlib.Path('dist').rglob('*') if path.is_file()]
for source in web_files:
    target = web / source.relative_to('dist')
    check(target.is_file() and sha(source) == sha(target), f'Embedded web build mismatch: {source}')
chunks = '\n'.join(path.read_text() for path in (web / 'assets').glob('*.js'))
check('DHARMAYUDHA_DEVICE_PERFORMANCE_ENABLED' in chunks and 'dharmayudhaPerformance' in chunks, 'Performance reporting build flag missing')
for model in ['rama-mobile.glb', 'ravana-mobile.glb', 'rama-combat-clips.glb', 'ravana-combat-clips.glb']:
    check((web / 'models/lanka' / model).is_file(), f'Missing fighter/animation asset: {model}')

ipa_report = None
if args.ipa:
    with zipfile.ZipFile(args.ipa) as archive:
        check(archive.testzip() is None, 'IPA archive CRC failure')
        names = set(archive.namelist())
        check('Payload/App.app/Info.plist' in names, 'IPA has incorrect Payload layout')
        for path in app.rglob('*'):
            if path.is_file():
                name = 'Payload/App.app/' + path.relative_to(app).as_posix()
                check(name in names, f'IPA omitted a bundle file: {name}')
                check(hashlib.sha256(archive.read(name)).hexdigest() == sha(path), f'IPA file mismatch: {name}')
    ipa_report = {'bytes': args.ipa.stat().st_size, 'sha256': sha(args.ipa)}
report = {'passed': True, 'sourceCommit': run('git', 'rev-parse', 'HEAD'), 'bundleIdentifier': info['CFBundleIdentifier'],
          'version': info['CFBundleShortVersionString'], 'build': info['CFBundleVersion'], 'minimumOS': info['MinimumOSVersion'],
          'sdk': info.get('DTSDKName'), 'configuration': 'Release', 'unsigned': True, 'deviceFamily': info['UIDeviceFamily'],
          'nativeBinaries': native, 'frameworkCount': len(list(app.rglob('*.framework'))),
          'productionAssetsVerified': len(assets), 'webFilesVerified': len(web_files), 'performanceReporting': True,
          'physicalDeviceTestingPerformed': False, 'ipa': ipa_report}
pathlib.Path('artifacts').mkdir(exist_ok=True)
pathlib.Path('artifacts/verification.json').write_text(json.dumps(report, indent=2) + '\n')
pathlib.Path('artifacts/verification.md').write_text(f'''## Verified unsigned iPhone build

- Source: `{report['sourceCommit']}`
- Bundle: `{report['bundleIdentifier']}` {report['version']} ({report['build']})
- Release, `iphoneos`, ARM64; code signing disabled.
- {len(native)} native binaries checked; {len(assets)} manifest assets and {len(web_files)} web build files verified.
- FPS counter and local performance reporting enabled. No physical-device benchmarks performed.
- Launch app → Play Lanka. In Safari Web Inspector: `JSON.stringify(window.dharmayudhaPerformance.report(), null, 2)`.
''')
print(json.dumps(report, indent=2))
