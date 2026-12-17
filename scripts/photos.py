"""Foto's bij nieuws: alleen vrije licenties van Wikimedia Commons, nooit foto's van vechters (portretrecht).

Per bericht: koppel aan een evenement (organisatie + woord uit de titel van het evenement in de kop) en zoek een foto van
de zaal (anders de stad). Niets passends: de standaardfoto van de organisatie (scripts/org-fotos.json).
Een kopie van 640 px komt in docs/img/ (eigen site), met maker + licentie + link naar de bestandspagina.
"""
import hashlib
import html
import json
import os
import re
import urllib.request

from common import UA, api, clean, read_json

COMMONS = 'https://commons.wikimedia.org/w/api.php'
OK_LIC = re.compile(r'^(cc0|cc[ -]by(?:[ -]sa)?(?:[ -][\d.]+)?(?: [a-z]+)?|public domain|pd\b.*)$', re.I)
BAD_WORDS = re.compile(r'\b(interior|inside|indoors?|basketball|nba|nhl|hockey|volleyball|concert|ship|cruise|boat|vessel|ferry|yacht|painting|illustration|drawing|print|etching|tattoo|logo|map)\b', re.I)
NO_WORDS = re.compile(r'\b(vs\.?|versus|fight|fighter|boxer|boxing match|bout|portrait|kick|punch|weigh|face ?off|press conference|ring girl|referee|crowd)\b', re.I)
STOP = {'ufc', 'pfl', 'one', 'glory', 'k-1', 'rizin', 'bkfc', 'ksw', 'oktagon', 'fight', 'night', 'vs', 'vs.', 'the', 'championship', 'world',
        'series', 'final', 'grand', 'prix', 'mena', 'africa', 'europe', 'event', 'collision', 'rivals', 'super', 'fighting', 'network'}


def _strip(s):
    return clean(re.sub(r'<[^>]+>', '', html.unescape(s or '')))


def _search(q, must):
    j = api(COMMONS, action='query', generator='search', gsrnamespace='6', gsrsearch=q + ' filetype:bitmap', gsrlimit='12',
            prop='imageinfo', iiprop='url|extmetadata|size|mime', iiurlwidth='640')
    pages = sorted((j.get('query') or {}).get('pages', []), key=lambda p: p.get('index', 99))
    words = [w for w in re.findall(r'\w+', must.lower()) if len(w) > 2]
    for p in pages:
        ii = (p.get('imageinfo') or [{}])[0]
        md = ii.get('extmetadata') or {}
        lic = _strip((md.get('LicenseShortName') or {}).get('value', ''))
        title = p.get('title', '')
        desc = _strip((md.get('ImageDescription') or {}).get('value', ''))
        if not OK_LIC.match(lic) or ii.get('mime') not in ('image/jpeg', 'image/png'):
            continue
        if ii.get('width', 0) < 800 or ii.get('width', 0) < ii.get('height', 1):
            continue  # alleen liggende foto's van redelijke grootte
        if NO_WORDS.search(title) or NO_WORDS.search(desc[:300]) or BAD_WORDS.search(title) or BAD_WORDS.search(desc[:300]):
            continue  # geen binnenopnames van andere sporten, boten, schilderijen
        if words and not any(w in title.lower() for w in words):
            continue
        artist = _strip((md.get('Artist') or {}).get('value', '')) or 'Onbekend'
        return {'file': title, 'thumb': ii.get('thumburl') or ii.get('url'), 'cred': '%s · %s' % (artist[:60], lic),
                'credUrl': ii.get('descriptionurl', '')}
    return None


def _download(url, path):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        data = r.read()
    if len(data) < 5000:
        raise RuntimeError('foto te klein')
    with open(path, 'wb') as fh:
        fh.write(data)


def _event_for(item, events):
    head = item['title'].lower()
    best = None
    for e in events:
        if e['org'].lower() != str(item.get('org', '')).lower():
            continue
        num = re.match(r'^([A-Za-z-]+ \d+)', e['title'])
        keys = [num.group(1).lower()] if num else []
        rest = e['title'].split(':', 1)[1] if ':' in e['title'] else ''
        keys += [w for w in re.findall(r"[\w'-]+", rest.lower()) if len(w) > 3 and w not in STOP]
        if any(k in head for k in keys):
            dist = abs(hash(0)) if not item.get('date') else abs((_d(e['date']) - _d(item['date'])))
            if best is None or dist < best[0]:
                best = (dist, e)
    return best[1] if best else None


def _d(s):
    import datetime as dt
    return dt.date.fromisoformat(s[:10]).toordinal()


def photos(news, events, docs, log, max_new=12):
    """Zet img/cred/credUrl op de berichten in news (in-place). Houdt docs/photos.json bij als geheugen."""
    os.makedirs(os.path.join(docs, 'img'), exist_ok=True)
    mem = read_json(os.path.join(docs, 'photos.json'), {})
    if mem.get('_v') != 2:
        mem = {'_v': 2}  # nieuwe regels (alleen buitenopnames, geen boten/schilderijen): opnieuw zoeken
    org_def = read_json(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'org-fotos.json'), {})
    new = 0

    def get(key, query, must):
        nonlocal new
        if key in mem:
            return mem[key]
        if new >= max_new:
            return None
        new += 1
        try:
            r = _search(query, must) if query else None
        except Exception as ex:  # noqa: BLE001
            log('foto zoeken %s: %s' % (key, ex))
            return None
        if r:
            fn = 'img/' + hashlib.sha1(r['file'].encode()).hexdigest()[:12] + '.jpg'
            try:
                if not os.path.exists(os.path.join(docs, fn)):
                    _download(r['thumb'], os.path.join(docs, fn))
                r['img'] = fn
            except Exception as ex:  # noqa: BLE001
                log('foto ophalen %s: %s' % (key, ex))
                r = None
        mem[key] = r
        return r

    n_ev = n_org = 0
    pool = read_json(os.path.join(docs, 'pool', 'pool.json'), [])
    DISC = {'UFC': 'MMA', 'PFL': 'MMA', 'RIZIN': 'MMA', 'KSW': 'MMA', 'OKTAGON': 'MMA', 'Cage Warriors': 'MMA', 'Brave CF': 'MMA', 'Combate Global': 'MMA',
            'Glory': 'Kickboksen', 'K-1': 'Kickboksen', 'Enfusion': 'Kickboksen', 'ONE': 'Gemengd', 'BKFC': 'Boksen'}

    def cands(it):
        d = DISC.get(it.get('org'), 'Boksen')
        return [p for p in pool if p.get('kind') == 'sfeer' and d in p.get('discs', [])] or [p for p in pool if p.get('kind') == 'sfeer']

    def pool_pick(it, k):
        c = cands(it)
        if not c:
            return None
        p = c[k % len(c)]
        return {'img': 'pool/' + p['file'], 'cred': p['cred'], 'credUrl': p['credUrl'], 'file': 'pool:' + p['id']}
    k = -1
    for it in news:
        k += 1
        e = _event_for(it, events)
        ph = None
        if e and e.get('venue'):
            ph = get('zaal:' + e['venue'], '"%s"' % e['venue'], e['venue'])
        if not ph and e and e.get('city'):
            ph = get('stad:' + e['city'], '%s skyline' % e['city'], e['city'])
        if ph:
            n_ev += 1
        else:
            ph = pool_pick(it, k)  # goedgekeurde sfeerfoto (pool), per bericht anders
            if ph:
                n_org += 1
        if ph and ph.get('img'):
            it['img'], it['cred'], it['credUrl'] = ph['img'], ph['cred'], ph['credUrl']
    # nooit dezelfde foto naast elkaar: wissel met een andere uit de pool
    for i, it in enumerate(news):
        nb = {news[j].get('img') for j in (i - 1, i + 1) if 0 <= j < len(news)}
        if it.get('img') and it['img'] in nb:
            alt = [p for p in cands(it) if 'pool/' + p['file'] not in nb and 'pool/' + p['file'] != it['img']]
            if alt:
                p = alt[i % len(alt)]
                it['img'], it['cred'], it['credUrl'] = 'pool/' + p['file'], p['cred'], p['credUrl']
    # opruimen: foto's die geen bericht meer gebruikt en geen standaardfoto zijn
    used = {it.get('img') for it in news}
    for f in os.listdir(os.path.join(docs, 'img')):
        if 'img/' + f not in used:
            os.remove(os.path.join(docs, 'img', f))
    mem = {k: v for k, v in mem.items() if k == '_v' or v is None or v.get('img') in used}
    with open(os.path.join(docs, 'photos.json'), 'w', encoding='utf-8') as fh:
        json.dump(mem, fh, ensure_ascii=False, indent=1)
    log('foto\'s: %d bij evenement, %d standaard, %d nieuw gezocht' % (n_ev, n_org, new))
