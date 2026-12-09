"""The offline release builder must not remove or rewrite anything else."""
import base64
from hashlib import sha256
from importlib import util
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

ROOT = Path(__file__).resolve().parent.parent
SPEC = util.spec_from_file_location("package_atlas_locale", ROOT / "scripts/package-atlas-locale.py")
assert SPEC is not None and SPEC.loader is not None
builder = util.module_from_spec(SPEC)
SPEC.loader.exec_module(builder)
ANCHOR = (b'<script src="/assets/ms_r5_metstat_exclusive_sat_iran_0123456789abcdef.js" '
          b'integrity="sha256-' + b'A' * 43 + b'=" crossorigin="anonymous"></script>')
HTML = b'<div id="caApp"></div>' + ANCHOR + b'<script>unrelated();</script>'


class AtlasPackaging(unittest.TestCase):
    def test_only_adds_one_content_addressed_sri_tag_and_exact_rollback(self):
        with TemporaryDirectory() as work:
            root = Path(work)
            source = root / "source.html"
            source.write_bytes(HTML)
            out = root / "assembled"
            receipt = builder.package(source, out)
            asset = (out / receipt["asset"]).read_bytes()
            digest = sha256(asset).digest()
            self.assertEqual(receipt["asset_sha256"], digest.hex())
            self.assertIn(digest.hex()[:16], receipt["asset"])
            self.assertEqual((out / "index.rollback.html").read_bytes(), HTML)
            self.assertEqual(source.read_bytes(), HTML)
            self.assertEqual(receipt, json.loads((out / "receipt.json").read_bytes()))
            after = (out / "index.html").read_bytes()
            tag = (f'\n<script id="metstat-atlas-locale" src="/{receipt["asset"]}" integrity="sha256-'
                   f'{base64.b64encode(digest).decode()}" crossorigin="anonymous"></script>').encode()
            self.assertEqual(after, HTML.replace(ANCHOR, ANCHOR + tag))
            self.assertFalse(receipt["site_written"])

    def test_drift_or_duplicate_or_existing_patch_is_rejected_before_writing(self):
        for invalid in (HTML.replace(b"sha256-", b"sha384-"), HTML+ANCHOR,
                        HTML+b'<script id="metstat-atlas-locale"></script>', ANCHOR):
            with TemporaryDirectory() as work:
                root = Path(work)
                source = root / "source.html"
                source.write_bytes(invalid)
                out = root / "assembled"
                with self.assertRaises(ValueError):
                    builder.package(source, out)
                self.assertFalse(out.exists())

    def test_no_clobber_existing_release_directory(self):
        with TemporaryDirectory() as work:
            root = Path(work)
            source = root / "source.html"
            source.write_bytes(HTML)
            marker = root / "index.html"
            marker.write_bytes(b"retained")
            with self.assertRaises(FileExistsError):
                builder.package(source, root)
            self.assertEqual(marker.read_bytes(), b"retained")


if __name__ == "__main__":
    unittest.main()
