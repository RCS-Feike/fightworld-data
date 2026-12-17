"""Aankomende boksgevechten uit The Odds API (alleen de gratis /events-lijst: kost geen credits).

Sleutel in GitHub-secret ODDS_KEY. Zonder sleutel levert dit niets. Geeft evenementen van het type 'Overig' (boksen zonder
promotor); het promotorlabel (Matchroom, Top Rank, Golden Boy ...) vul je handmatig in via overrides.json ("promo").
Doorgeven van de ruwe API-data is niet toegestaan: we nemen alleen datum, namen en tijd over.
"""
import datetime as dt
import json
import os
import re

from common import http, slug

URL = 'https://api.the-odds-api.com/v4/sports/boxing_boxing/events?apiKey=%s&dateFormat=iso'


def _words(s):
    return {w for w in re.findall(r'[a-z]+', s.lower()) if len(w) > 3}


def odds_events(existing, log, days=75):
    key = os.environ.get('ODDS_KEY')
    if not key:
        return []
    rows = json.loads(http(URL % key))
    today = dt.date.today()
    out = []
    for r in rows:
        try:
            t = dt.datetime.fromisoformat(r['commence_time'].replace('Z', '+00:00'))
        except (KeyError, ValueError):
            continue
        d = t.date()
        if not (today - dt.timedelta(days=1) <= d <= today + dt.timedelta(days=days)):
            continue
        a, b = r.get('home_team', ''), r.get('away_team', '')
        if not a or not b:
            continue
        w = _words(a) | _words(b)
        dup = any(e['disc'] == 'Boksen' and abs((dt.date.fromisoformat(e['date']) - d).days) <= 1 and (_words(e['title']) & w) for e in existing)
        if dup:
            continue
        out.append({'id': 'o-' + slug(a.split()[-1] + '-' + b.split()[-1])[:40] + '-' + d.strftime('%m%d'), 'date': d.isoformat(), 'org': 'Overig',
                    'orgLabel': 'Overig', 'disc': 'Boksen', 'title': '%s vs. %s' % (a, b), 'est': t.strftime('%H:%M'), 'venue': '', 'city': '',
                    'cc': '', 'tz': 'UTC', 'wiki': '', 'src': 'The Odds API'})
    log('boksen (Odds API): %d nieuw' % len(out))
    return out
