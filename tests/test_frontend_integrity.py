import base64
import hashlib
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('integrity', Path(__file__).resolve().parents[1] / 'scripts' / 'audit-frontend-integrity.py')
a = importlib.util.module_from_spec(spec)
spec.loader.exec_module(a)

def sha(raw, name='sha256'):
    return name+'-'+base64.b64encode(hashlib.new(name, raw).digest()).decode()
CONTENT = b'/* Terrain viewer fixture, not a substitute for production bytes */'
NAME = hashlib.sha256(CONTENT).hexdigest()[:16]
TERRAIN = '/assets/ms_world_iran_terrain_multirun_'+NAME+'.js'

class PublicTerrainTest(unittest.TestCase):
    def check(self, html, matches=None):
        return a.audit(a.ROUTES[1], html, lambda p: (matches or {TERRAIN: CONTENT})[p])
    def test_relative_path_uses_document_base(self):
        report = self.check(f'<base href="/"><script src="{TERRAIN.lstrip("/")}" integrity="{sha(CONTENT)}"></script>')
        self.assertEqual(report, [{'asset': TERRAIN, 'ok': True}])
    def test_prior_regression_wrong_metadata(self):
        report = self.check(f'<script src="{TERRAIN}" integrity="{sha(b"former release")}"></script>')
        self.assertEqual(report[0]['error'], 'SRI/browser digest mismatch')
    def test_missing_and_duplicate_script(self):
        good = f'<script src="{TERRAIN}" integrity="{sha(CONTENT)}"></script>'
        for html in ('', good+good, f'<link rel="preload" as="script" href="{TERRAIN}" integrity="{sha(CONTENT)}">'):
            self.assertFalse(all(x['ok'] for x in self.check(html)))
    def test_required_sri_and_same_origin(self):
        for tag in (f'<script src="{TERRAIN}"></script>',f'<script src="https://example.net{TERRAIN}" integrity="{sha(CONTENT)}"></script>'):
            self.assertFalse(self.check(tag)[0]['ok'])
    def test_immutable_name_must_represent_bytes(self):
        new = TERRAIN.replace(NAME, '1'*16)
        report = self.check(f'<script src="{new}" integrity="{sha(CONTENT)}"></script>', {new: CONTENT})
        self.assertEqual(report[0]['error'], 'terrain filename does not match content hash')
    def test_strongest_digest_rule(self):
        markup = f'<script src="{TERRAIN}" integrity="{sha(CONTENT)} {sha(b"wrong digest", "sha512")}"></script>'
        self.assertFalse(self.check(markup)[0]['ok'])
        self.assertTrue(self.check(markup.replace(sha(b'wrong digest','sha512'),sha(CONTENT,'sha512')))[0]['ok'])
    def test_other_integrity_tags_checked(self):
        p='/assets/ui.css'
        good=f'<script src="{TERRAIN}" integrity="{sha(CONTENT)}"></script>'
        link=f'<link href="{p}" rel="stylesheet" integrity="{sha(b"old css")}">'
        self.assertEqual([x['ok'] for x in self.check(good+link,{TERRAIN:CONTENT,p:b'new css'})],[True,False])

if __name__ == '__main__':
    unittest.main()
