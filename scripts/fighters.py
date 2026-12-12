"""Vechtersgegevens uit Wikidata (CC0): nationaliteit (ISO-2), geboortedatum, lengte. Alleen vechters met een Wikipedia-pagina.

fighters(names_wp, cache): names_wp = {naam: wikipedia-titel}; cache = eerder opgehaalde gegevens (worden hergebruikt).
"""
from common import WD, WIKI, api


def _chunks(lst, n=50):
    for i in range(0, len(lst), n):
        yield lst[i:i + n]


def _claim(ent, prop):
    for c in (ent.get('claims') or {}).get(prop, []):
        v = ((c.get('mainsnak') or {}).get('datavalue') or {}).get('value')
        if v is not None and c.get('rank') != 'deprecated':
            return v
    return None


def fighters(names_wp, cache, log, max_new=150):
    todo = [(n, wp) for n, wp in names_wp.items() if wp and (n not in cache or cache[n].get('wp') != wp.replace(' ', '_'))][:max_new]
    if not todo:
        return cache
    # Wikipedia-titel -> Wikidata-id
    title2q = {}
    for ch in _chunks([wp for _, wp in todo]):
        j = api(WIKI, action='query', prop='pageprops', ppprop='wikibase_item', redirects='1', titles='|'.join(ch))
        q = j.get('query', {})
        redir = {r['from']: r['to'] for r in q.get('redirects', []) + q.get('normalized', [])}
        found = {p['title']: (p.get('pageprops') or {}).get('wikibase_item') for p in q.get('pages', [])}
        for t in ch:
            tt = redir.get(t, t)
            tt = redir.get(tt, tt)
            if found.get(tt):
                title2q[t] = found[tt]
    ents = {}
    for ch in _chunks(sorted(set(title2q.values()))):
        j = api(WD, action='wbgetentities', ids='|'.join(ch), props='claims')
        ents.update(j.get('entities', {}))
    # land-items -> ISO-2
    cqs = set()
    for e in ents.values():
        v = _claim(e, 'P27')
        if isinstance(v, dict) and v.get('id'):
            cqs.add(v['id'])
    ciso = {}
    for ch in _chunks(sorted(cqs)):
        j = api(WD, action='wbgetentities', ids='|'.join(ch), props='claims')
        for qid, e in j.get('entities', {}).items():
            iso = _claim(e, 'P297')
            if iso:
                ciso[qid] = iso
    n = 0
    for name, wp in todo:
        e = ents.get(title2q.get(wp, ''), {})
        rec = {'wp': wp.replace(' ', '_')}
        v = _claim(e, 'P27')
        if isinstance(v, dict) and ciso.get(v.get('id')):
            rec['cc'] = ciso[v['id']]
        b = _claim(e, 'P569')
        if isinstance(b, dict) and b.get('precision', 0) >= 11 and b.get('time'):
            rec['born'] = b['time'][1:11]
        hgt = _claim(e, 'P2048')
        if isinstance(hgt, dict):
            try:
                amt, unit = float(hgt['amount']), hgt.get('unit', '')
                cm = amt * 100 if unit.endswith('Q11573') else amt if unit.endswith('Q174728') else None
                if cm and 140 < cm < 230:
                    rec['h'] = round(cm)
            except (KeyError, ValueError):
                pass
        cache[name] = rec
        n += 1
    log('fighters: %d nieuw opgehaald, %d in totaal' % (n, len(cache)))
    return cache
