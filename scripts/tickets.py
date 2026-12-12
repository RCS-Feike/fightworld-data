"""Kaartverkoop in NL en BE via de Ticketmaster Discovery API (gratis sleutel, 5000 vragen/dag).

De sleutel staat ALLEEN in de GitHub-kluis (secret TM_KEY), nooit in de map of de app. Zonder sleutel: niets doen.
Ticketmaster-voorwaarden: link altijd naar de Ticketmaster-pagina zelf (url uit de API).
"""
import json
import os
import urllib.parse

from common import http

CLASS = ['Mixed Martial Arts', 'Boxing', 'Martial Arts']


def tickets(log):
    key = os.environ.get('TM_KEY', '').strip()
    if not key:
        log('tickets: geen TM_KEY, overgeslagen')
        return None
    out, seen = [], set()
    for cc in ('NL', 'BE'):
        for cls in CLASS:
            q = urllib.parse.urlencode({'apikey': key, 'countryCode': cc, 'classificationName': cls, 'size': 50, 'sort': 'date,asc'})
            try:
                j = json.loads(http('https://app.ticketmaster.com/discovery/v2/events.json?' + q))
            except Exception as e:  # noqa: BLE001
                log('tickets %s %s: %s' % (cc, cls, str(e).replace(key, '***')[:120]))
                continue
            for ev in (j.get('_embedded') or {}).get('events', []):
                if ev.get('id') in seen:
                    continue
                seen.add(ev.get('id'))
                d = ((ev.get('dates') or {}).get('start') or {}).get('localDate', '')
                ven = ((ev.get('_embedded') or {}).get('venues') or [{}])[0]
                out.append({'date': d, 'name': ev.get('name', ''), 'city': (ven.get('city') or {}).get('name', ''), 'cc': cc,
                            'venue': ven.get('name', ''), 'url': ev.get('url', '')})
    log('tickets: %d' % len(out))
    return out
