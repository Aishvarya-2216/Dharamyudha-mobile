#!/usr/bin/env python3
"""Verify the release APK contains the complete, locally bundled game payload."""

import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path

REQUIRED_PUBLIC_ASSETS = {
    "models/rama-review.glb",
    "models/lanka/rama-mobile.glb",
    "models/lanka/ravana-mobile.glb",
    "models/lanka/rama-combat-clips.glb",
    "models/lanka/ravana-combat-clips.glb",
    "models/lanka/court-surface.webp",
    "models/lanka/fortress.webp",
    "audio/combat/swing-1.mp3",
    "audio/combat/impact-1.mp3",
    "decoders/ktx2/msc_basis_transcoder.wasm",
    "decoders/meshopt_decoder.js",
}
REQUIRED_WEB_ENTRYPOINTS = {"index.html", "practice.html", "sw.js"}
EXPECTED_SCOPE = ["Rama", "Ravana", "Court of Lanka"]
SOURCE_ONLY_NAMES = {
    "Rama_Kodanda_Arrow_Mobile.glb",
    "Ravana_TenHeads_Sword_Mobile.glb",
}
FORBIDDEN_FILENAMES = {
    ".env",
    ".env.local",
    "google-services.json",
    "local.properties",
    "gradle.properties",
}
FORBIDDEN_SUFFIXES = {".jks", ".keystore", ".p12", ".pem"}
PRIVATE_KEY_PATTERN = re.compile(
    rb"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9_]{30,}"
)


def verify_apk(apk_path):
    apk_path = Path(apk_path)
    if not zipfile.is_zipfile(apk_path):
        raise ValueError("Input is not a readable APK/ZIP archive.")

    with zipfile.ZipFile(apk_path) as archive:
        names = archive.namelist()
        files = set(names)
        errors = []

        if len(names) != len(files):
            errors.append("Archive contains duplicate entry names.")
        if "AndroidManifest.xml" not in files:
            errors.append("AndroidManifest.xml is missing.")

        missing_entrypoints = sorted(
            f"assets/public/{path}" for path in REQUIRED_WEB_ENTRYPOINTS
            if f"assets/public/{path}" not in files
        )
        if missing_entrypoints:
            errors.append(f"Required web entry points are missing from the APK: {missing_entrypoints}.")

        manifest_path = "assets/public/asset-manifest.json"
        if manifest_path not in files:
            errors.append("Bundled public/asset-manifest.json is missing.")
            manifest = {}
        else:
            try:
                manifest = json.loads(archive.read(manifest_path))
            except (json.JSONDecodeError, UnicodeDecodeError):
                manifest = {}
                errors.append("Bundled asset manifest is not valid JSON.")

        if manifest.get("scope") != EXPECTED_SCOPE:
            errors.append(f"Unexpected game scope: {manifest.get('scope')!r}.")

        manifest_assets = {
            item.get("path"): item
            for item in manifest.get("assets", [])
            if isinstance(item, dict) and isinstance(item.get("path"), str)
        }
        missing_required = sorted(REQUIRED_PUBLIC_ASSETS - manifest_assets.keys())
        if missing_required:
            errors.append(f"Required assets are absent from the manifest: {missing_required}.")

        for relative_path, asset in manifest_assets.items():
            if not asset.get("production"):
                continue
            archive_path = f"assets/public/{relative_path}"
            if archive_path not in files:
                errors.append(f"Production asset is missing from the APK: {relative_path}.")
                continue
            payload = archive.read(archive_path)
            digest = hashlib.sha256(payload).hexdigest()
            if digest != asset.get("sha256"):
                errors.append(f"Production asset hash does not match the manifest: {relative_path}.")
            if len(payload) != asset.get("bytes"):
                errors.append(f"Production asset size does not match the manifest: {relative_path}.")

        for relative_path in REQUIRED_PUBLIC_ASSETS:
            asset = manifest_assets.get(relative_path)
            if asset and not asset.get("production"):
                errors.append(f"Required runtime asset is marked non-production: {relative_path}.")

        archive_model_names = {
            Path(name).name for name in files if name.startswith("assets/public/models/lanka/")
        }
        combat_models = archive_model_names & {"rama-mobile.glb", "ravana-mobile.glb"}
        if combat_models != {"rama-mobile.glb", "ravana-mobile.glb"}:
            errors.append("The APK must contain exactly the Rama and Ravana combat models.")

        for name in names:
            filename = Path(name).name.lower()
            suffix = Path(filename).suffix
            if filename in {item.lower() for item in SOURCE_ONLY_NAMES}:
                errors.append(f"Source-only character master is packaged: {name}.")
            if filename in FORBIDDEN_FILENAMES or suffix in FORBIDDEN_SUFFIXES:
                errors.append(f"Sensitive development file is packaged: {name}.")
            if PRIVATE_KEY_PATTERN.search(archive.read(name)):
                errors.append(f"Private-key/token pattern found in packaged file: {name}.")

        if errors:
            raise ValueError("\n".join(errors))

    return {
        "apk": apk_path.name,
        "bytes": apk_path.stat().st_size,
        "productionAssetCount": sum(bool(item.get("production")) for item in manifest_assets.values()),
        "scope": manifest["scope"],
        "sourceOnlyCharacterMastersExcluded": True,
        "signatureVerified": False,
    }


def main():
    if len(sys.argv) != 2:
        raise SystemExit("Usage: verify_apk.py path/to/app-release.apk")
    print(json.dumps(verify_apk(sys.argv[1]), indent=2))


if __name__ == "__main__":
    main()
