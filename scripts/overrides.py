"""Correctielijst: handwerk uit scripts/overrides.json wint altijd van wat de robot ophaalt.

Drie onderdelen (alles optioneel):
  vechters:   {"Naam": {"cc": "NL", "born": "1990-01-31", "h": 185}}
  evenementen:{"<evenement-id>": {"est": "19:30", "tz": "Europe/Paris", "venue": "...", "city": "...", "tv": {"NL": "Ziggo Sport"}}}
  kaarten:    {"<evenement-id>": {"fights": [{"a": "..", "b": "..", "win": "a", "m": "KO", "r": 2, "tm": "1:20", "sec": "main",
                                             "role": "main", "cls": {"c": "M", "w": false}, "title": false}]}}
Een kaart uit deze lijst krijgt 'hand': true; de robot overschrijft die niet meer. Bron en datum zet je in "bron".
"""
import os

from common import read_json

PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'overrides.json')
EV_KEYS = ('est', 'tz', 'venue', 'city', 'cc', 'tv', 'tkUrl', 'promo')
FI_KEYS = ('cc', 'born', 'h')


def apply(data, log, changed):
    ov = read_json(PATH, {})
    n = 0
    for name, rec in (ov.get('vechters') or {}).items():
        cur = dict(data['fighters'].get(name) or {})
        new = dict(cur, **{k: v for k, v in rec.items() if k in FI_KEYS})
        if new != cur:
            data['fighters'][name] = new
            changed.add('fighters')
            n += 1
    for eid, rec in (ov.get('evenementen') or {}).items():
        for e in data['events']:
            if e['id'] == eid:
                new = dict(e, **{k: v for k, v in rec.items() if k in EV_KEYS})
                if new != e:
                    e.update(new)
                    changed.add('events')
                    n += 1
    for eid, c in (ov.get('kaarten') or {}).items():
        if not c.get('fights'):
            continue
        new = dict(c, hand=True)
        if data['cards'].get(eid) != new:
            data['cards'][eid] = new
            changed.add('cards')
            n += 1
    if n:
        log('correctielijst: %d wijzigingen toegepast' % n)
