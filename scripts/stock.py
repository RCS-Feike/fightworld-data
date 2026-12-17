"""Onderwerpfoto's uit gratis stock-bronnen als er geen foto van de zaal of stad is.

Bronnen (volgorde): Openverse (geen sleutel; alleen CC0, publiek domein, CC BY, CC BY-SA), Pexels (sleutel in GitHub-secret
PEXELS_KEY), Pixabay (sleutel PIXABAY_KEY). Zonder sleutel wordt zo'n bron overgeslagen. Nooit foto's van bekende vechters:
we zoeken op sfeer (ring, kooi, handschoenen), niet op namen. Resultaat: dict met thumb, cred, credUrl of None.
"""
import json
import os
import re
import urllib.parse
import urllib.request

from common import UA, api, http

THEMES = {  # organisatie of discipline -> zoektermen (Engels, voor alle bronnen)
    'MMA': ['mma fighter cage', 'mixed martial arts', 'octagon cage'],
    'Kickboksen': ['kickboxing', 'muay thai', 'kickboxing gloves'],
    'Boksen': ['boxing ring', 'boxing gloves', 'boxing match'],
    'Gemengd': ['martial arts fight', 'muay thai', 'mma'],
}
ORG_DISC = {'UFC': 'MMA', 'PFL': 'MMA', 'RIZIN': 'MMA', 'KSW': 'MMA', 'OKTAGON': 'MMA', 'BKFC': 'Boksen', 'ONE': 'Gemengd',
            'Glory': 'Kickboksen', 'K-1': 'Kickboksen', 'Boksen': 'Boksen', 'Overig': 'Boksen', 'Matchroom': 'Boksen',
            'Queensberry': 'Boksen', 'Riyadh Season': 'Boksen'}
OV_OK = {'cc0': 'CC0', 'pdm': 'Public domain', 'by': 'CC BY', 'by-sa': 'CC BY-SA'}
OV_SOURCES_FREE = {'stocksnap', 'wikimedia_commons', 'wikimedia'}  # rawpixel e.d. gaf onbruikbare treffers


def _pick(items, seed):
    return items[sum(map(ord, seed)) % len(items)] if items else None


def _openverse(q, seed):
    j = api('https://api.openverse.org/v1/images/', q=q, license='cc0,pdm,by,by-sa', category='photograph', aspect_ratio='wide',
            page_size='20', mature='false')
    good = []
    key = set(re.findall(r'[a-z]+', q.lower()))
    for r in j.get('results', []):
        lic = r.get('license')
        if lic not in OV_OK or not r.get('thumbnail') or (r.get('width') or 0) < 800:
            continue
        text = ((r.get('title') or '') + ' ' + ' '.join(t.get('name', '') for t in (r.get('tags') or []))).lower()
        words = set(re.findall(r'[a-z]+', text))
        if r.get('source') not in OV_SOURCES_FREE and r.get('source') != 'flickr':
            continue
        if not key <= words and not (r.get('source') in OV_SOURCES_FREE and (key & words)):
            continue  # alle zoekwoorden moeten in titel of labels staan (Flickr), bij stocksnap/Commons is een deel genoeg
        creator = (r.get('creator') or 'Onbekend')[:50]
        good.append({'thumb': r['thumbnail'], 'cred': '%s · %s (Openverse)' % (creator, OV_OK[lic] + (' ' + r['license_version'] if r.get('license_version') and lic != 'pdm' else '')),
                     'credUrl': r.get('foreign_landing_url') or r.get('url') or '', 'file': 'openverse:' + r['id']})
    return _pick(good, seed)


def _pexels(q, seed):
    key = os.environ.get('PEXELS_KEY')
    if not key:
        return None
    j = json.loads(http('https://api.pexels.com/v1/search?' + urllib.parse.urlencode({'query': q, 'orientation': 'landscape', 'per_page': 20}),
                        headers={'Authorization': key}))
    good = [{'thumb': p['src'].get('medium') or p['src']['large'], 'cred': '%s · Pexels' % p.get('photographer', ''), 'credUrl': p.get('url', ''),
             'file': 'pexels:%s' % p['id']} for p in j.get('photos', [])]
    return _pick(good, seed)


def _pixabay(q, seed):
    key = os.environ.get('PIXABAY_KEY')
    if not key:
        return None
    j = json.loads(http('https://pixabay.com/api/?' + urllib.parse.urlencode({'key': key, 'q': q, 'image_type': 'photo', 'orientation': 'horizontal',
                                                                          'safesearch': 'true', 'per_page': 20})))
    good = [{'thumb': h['webformatURL'], 'cred': '%s · Pixabay' % h.get('user', ''), 'credUrl': h.get('pageURL', ''), 'file': 'pixabay:%s' % h['id']}
            for h in j.get('hits', [])]
    return _pick(good, seed)


def stock(org, seed):
    disc = ORG_DISC.get(org, 'Boksen')
    for q in THEMES[disc]:
        for fn in (_openverse, _pexels, _pixabay):
            try:
                r = fn(q, seed + q)
            except Exception:  # noqa: BLE001
                r = None
            if r:
                return r
    return None
