#!/usr/bin/env python3
"""Check same-origin integrity declarations and the one required terrain viewer."""
import argparse
import base64
import binascii
import hashlib
import json
import re
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

ORIGIN = 'https://wtafkik.ir'
ROUTES = ('/', '/monitoring-forecast/weather-models/online-maps')
TERRAIN = re.compile(r'/assets/ms_world_iran_terrain_multirun_([0-9a-f]{16})\.js\Z')
STATIC_PATH = re.compile(r'/assets/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9._-]+\Z')
HTML_LIMIT = 2 * 1024**2
ASSET_LIMIT = 7 * 1024**2
SIZES = {'sha256': 32, 'sha384': 48, 'sha512': 64}

class Markup(HTMLParser):
    """Retain bases, real script tags and recognized stylesheet/preload links."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.base = None
        self.references = []

    def handle_starttag(self, tag, pairs):
        a = dict(pairs)
        if tag == 'base' and self.base is None and a.get('href'):
            self.base = a['href']
        if tag == 'script' and a.get('src'):
            self.references.append((tag, a['src'], a.get('integrity')))
        if tag == 'link' and a.get('href') and {'stylesheet', 'preload', 'modulepreload'}.intersection((a.get('rel') or '').lower().split()):
            self.references.append((tag, a['href'], a.get('integrity')))

def local_path(url):
    p = urlsplit(url)
    if (p.scheme, p.netloc) != ('https', 'wtafkik.ir'):
        return None
    return p.path if STATIC_PATH.fullmatch(p.path) and not (p.query or p.fragment) else None

def strongest_tokens(value):
    """Follow the browser's strongest-known-algorithm rule."""
    choices = {}
    for token in value.split():
        algorithm, sep, value64 = token.partition('-')
        if not sep or algorithm not in SIZES:
            continue
        try:
            decoded = base64.b64decode(value64, validate=True)
        except (ValueError, binascii.Error):
            continue
        if len(decoded) == SIZES[algorithm]:
            choices.setdefault(algorithm, []).append(decoded)
    if not choices:
        raise ValueError('no supported well-formed digest')
    a = max(choices, key=SIZES.__getitem__)
    return a, choices[a]

def references(route, html):
    parser = Markup()
    parser.feed(html)
    base = urljoin(ORIGIN + route, parser.base or '')
    if len(parser.references) > 100:
        raise ValueError('unexpected number of frontend references')
    return [(tag,urljoin(base,raw),integrity) for tag,raw,integrity in parser.references]

def audit(route, html, fetch_asset):
    result, terrain_count = [], 0
    for tag, target, integrity in references(route,html):
        path = local_path(target)
        terrain_name = urlsplit(target).path.rsplit('/', 1)[-1].startswith('ms_world_iran_terrain_multirun_')
        release = TERRAIN.fullmatch(path or '') if terrain_name else None
        if tag == 'script' and terrain_name:
            terrain_count += 1
            if not release or not integrity:
                result.append({'asset': target, 'ok': False, 'error': 'terrain viewer requires a local versioned script and SRI'})
                continue
        if not path or not integrity:
            continue
        try:
            algo, accepted = strongest_tokens(integrity)
            payload = fetch_asset(path)
            computed = hashlib.new(algo, payload).digest()
            if computed not in accepted:
                raise ValueError('SRI/browser digest mismatch')
            if release and hashlib.sha256(payload).hexdigest()[:16] != release[1]:
                raise ValueError('terrain filename does not match content hash')
            result.append({'asset': path, 'ok': True})
        except (OSError, ValueError) as exc:
            result.append({'asset': path, 'ok': False, 'error': str(exc)})
    if terrain_count != 1:
        result.append({'asset': 'terrain viewer script', 'ok': False, 'error': f'expected exactly one executable script, found {terrain_count}'})
    return result

class NoRedirects(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def download(path, cap):
    opener = build_opener(NoRedirects)
    req = Request(ORIGIN + path, headers={
        'Cache-Control': 'no-cache', 'Accept-Encoding': 'identity',
        'User-Agent': 'MetStat-public-SRI-audit/1.0'})
    with opener.open(req, timeout=15) as result:
        if result.status != 200 or result.headers.get('Content-Encoding') not in (None, 'identity'):
            raise ValueError('unexpected HTTP status or encoding; cannot verify bytes')
        payload = result.read(cap + 1)
        if len(payload) > cap:
            raise ValueError('asset exceeded audit byte limit')
        return payload

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--root', type=Path, help='Offline release root with index.html and assets/')
    p.add_argument('--output', type=Path, default=Path('frontend-integrity.json'))
    a = p.parse_args()
    rows = []
    if a.root:
        root = a.root.resolve()
        def get(path):
            candidate = (root / path.lstrip('/')).resolve()
            if not candidate.is_relative_to(root):
                raise ValueError('asset outside release root')
            with candidate.open('rb') as f:
                b = f.read(ASSET_LIMIT+1)
            if len(b) > ASSET_LIMIT:
                raise ValueError('asset exceeded audit byte limit')
            return b
        html = (root/'index.html').read_text(encoding='utf-8')
        rows = [(route,audit(route,html,get)) for route in ROUTES]
    else:
        documents, errors = {}, {}
        with ThreadPoolExecutor(max_workers=4) as pool:
            pending = [(route,pool.submit(download,route,HTML_LIMIT)) for route in ROUTES]
            candidates = set()
            for route, job in pending:
                try:
                    html = job.result().decode('utf-8')
                    paths = {local_path(url) for _,url,sri in references(route,html) if sri}
                    candidates.update(paths - {None})
                    documents[route] = html
                except (OSError, ValueError) as exc:
                    errors[route] = str(exc)
            assets = {path: pool.submit(download,path,ASSET_LIMIT) for path in sorted(candidates)}
            for route in ROUTES:
                if route in errors:
                    rows.append((route,[{'asset': route, 'ok': False, 'error': errors[route]}]))
                else:
                    rows.append((route,audit(route,documents[route],lambda path: assets[path].result())))
    report = {route: items for route, items in rows}
    a.output.write_text(json.dumps(report, indent=2)+'\n', encoding='utf-8')
    for route, items in rows:
        print(f'{route}: {sum(row["ok"] for row in items)}/{len(items)} asset references valid')
        for row in items:
            if not row['ok']:
                print('FAIL', row['asset'], row['error'])
    return int(any(not r['ok'] for _, items in rows for r in items))

if __name__ == '__main__':
    raise SystemExit(main())
