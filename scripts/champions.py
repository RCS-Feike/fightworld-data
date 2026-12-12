"""Huidige kampioenen uit Wikipedia (alleen titelhouders als feit; geen officiële top-15 ranglijsten).

Per organisatie: lijst {c (gewichtsklasse-code), w (vrouwen), i (interim), d (discipline, alleen ONE), name (None = vacant), since, wp}.
"""
import re

from common import clean, parse_date, tables, wiki_html
from wiki_events import WCLS

PAGES = {
    'UFC': ['List of UFC champions'],
    'ONE': ['List of ONE Championship champions'],
    'PFL': ['List of Professional Fighters League champions', 'List of PFL champions'],
    'Glory': ['List of Glory champions', 'Glory (kickboxing)'],
}
DISC = [('mixed martial arts', 'mma'), ('mma', 'mma'), ('kickboxing', 'kick'), ('muay thai', 'mt'), ('grappling', 'grap')]


def _code(s):
    lo = s.lower()
    return next((code for k, code in WCLS if k in lo), '')


def champions(log):
    out = {}
    for org, pages in PAGES.items():
        rows_out = []
        for page in pages:
            try:
                title, h = wiki_html(page)
            except Exception as e:  # noqa: BLE001
                log('champions %s: %s' % (page, e))
                continue
            if not title:
                continue
            for t in tables(h):
                rows = t['rows']
                if len(rows) < 2:
                    continue
                hd = [c['text'].lower() for c in rows[0]]
                j = ' | '.join(hd)
                if 'champion' not in j or not any(k in j for k in ('division', 'weight class', 'weight')):
                    continue
                # alleen 'huidige' kampioenen: kop van de sectie of tabelkop moet 'current' bevatten
                head = (t.get('heading') or '').lower()
                if 'current' not in head and 'current' not in j and 'since' not in j:
                    continue
                if 'history' in head or 'former' in head:
                    continue
                idv = next((i for i, x in enumerate(hd) if x.startswith('division') or x.startswith('weight class') or x == 'weight'), -1)
                ich = next((i for i, x in enumerate(hd) if 'champion' in x), -1)
                isn = next((i for i, x in enumerate(hd) if x.startswith('since') or x.startswith('date') or 'won' in x), -1)
                if idv < 0 or ich < 0:
                    continue
                d = next((code for k, code in DISC if k in head), 'mma') if org == 'ONE' else ''
                for r in rows[1:]:
                    if len(r) <= max(idv, ich):
                        continue
                    div = clean(r[idv]['text'])
                    c = _code(div)
                    if not c:
                        continue
                    champ = clean(re.sub(r'\(.*?\)', '', r[ich]['text']))
                    vac = not champ or champ.lower().startswith('vacant')
                    wp = next((ln['title'] for ln in r[ich]['links'] if clean(ln['text']) and clean(ln['text']) in champ), '') if not vac else ''
                    rows_out.append({'c': c, 'w': 'women' in div.lower() or head.startswith('women'), 'i': 'interim' in div.lower() or 'interim' in r[ich]['text'].lower(),
                                     'd': d, 'name': None if vac else champ, 'wp': wp,
                                     'since': parse_date(r[isn]['text']) if 0 <= isn < len(r) else None})
            if rows_out:
                break
        log('champions %s: %d' % (org, len(rows_out)))
        if rows_out:
            out[org] = rows_out
    return out
