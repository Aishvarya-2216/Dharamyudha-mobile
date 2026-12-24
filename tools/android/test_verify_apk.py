import hashlib
import json
import tempfile
import unittest
import zipfile
from pathlib import Path

from verify_apk import REQUIRED_PUBLIC_ASSETS, REQUIRED_WEB_ENTRYPOINTS, verify_apk


def create_apk(path, include_rama=True, include_source_master=False, missing_entrypoint=None):
    payloads = {
        relative: f"payload:{relative}".encode()
        for relative in REQUIRED_PUBLIC_ASSETS
        if include_rama or relative != "models/lanka/rama-mobile.glb"
    }
    manifest = {
        "scope": ["Rama", "Ravana", "Court of Lanka"],
        "assets": [
            {
                "path": relative,
                "production": True,
                "bytes": len(payload),
                "sha256": hashlib.sha256(payload).hexdigest(),
            }
            for relative, payload in payloads.items()
        ],
    }
    with zipfile.ZipFile(path, "w") as archive:
        archive.writestr("AndroidManifest.xml", b"manifest")
        archive.writestr("assets/public/asset-manifest.json", json.dumps(manifest))
        for entrypoint in REQUIRED_WEB_ENTRYPOINTS - {missing_entrypoint}:
            archive.writestr(f"assets/public/{entrypoint}", f"runtime:{entrypoint}".encode())
        for relative, payload in payloads.items():
            archive.writestr(f"assets/public/{relative}", payload)
        if include_source_master:
            archive.writestr(
                "assets/public/models/lanka/Rama_Kodanda_Arrow_Mobile.glb",
                b"private source",
            )


class ApkVerificationTests(unittest.TestCase):
    def test_accepts_complete_local_game_bundle(self):
        with tempfile.TemporaryDirectory() as directory:
            apk = Path(directory) / "complete.apk"
            create_apk(apk)
            report = verify_apk(apk)
            self.assertEqual(report["scope"], ["Rama", "Ravana", "Court of Lanka"])
            self.assertTrue(report["sourceOnlyCharacterMastersExcluded"])

    def test_rejects_missing_fighter_model(self):
        with tempfile.TemporaryDirectory() as directory:
            apk = Path(directory) / "missing.apk"
            create_apk(apk, include_rama=False)
            with self.assertRaisesRegex(ValueError, "Rama and Ravana combat models"):
                verify_apk(apk)

    def test_rejects_missing_runtime_entrypoint(self):
        with tempfile.TemporaryDirectory() as directory:
            apk = Path(directory) / "missing-practice.apk"
            create_apk(apk, missing_entrypoint="practice.html")
            with self.assertRaisesRegex(ValueError, "Required web entry points"):
                verify_apk(apk)

    def test_rejects_unlicensed_source_master(self):
        with tempfile.TemporaryDirectory() as directory:
            apk = Path(directory) / "source.apk"
            create_apk(apk, include_source_master=True)
            with self.assertRaisesRegex(ValueError, "Source-only character master"):
                verify_apk(apk)


if __name__ == "__main__":
    unittest.main()
