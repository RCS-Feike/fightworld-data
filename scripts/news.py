"""Nieuws uit RSS-feeds: alleen kop + bron + datum + link (geen artikeltekst, geen foto's).

Eigen samenvattingen + vertalingen komen apart uit docs/summaries.json (geschreven door een Claude-taak, 2x per dag).
"""
import email.utils
import hashlib
import re
import xml.etree.ElementTree as ET

from common import clean, http

# naam, feed-adres, standaard-organisatie (None = uit de kop afleiden)
FEEDS = [
    ('UFC.com', 'https://www.ufc.com/rss/news', 'UFC'),
    ('ONE Championship', 'https://www.onefc.com/feed/', 'ONE'),
    ('Cageside Press', 'https://cagesidepress.com/feed/', None),
    ('Boxing News', 'https://boxingnewsonline.net/feed/', 'Boksen'),
    ('BoxingScene', 'https://www.boxingscene.com/rss', 'Boksen'),
    ('World Boxing News', 'https://www.worldboxingnews.net/feed/', 'Boksen'),
    ('Boxing News 24', 'https://www.boxingnews24.com/feed/', 'Boksen'),
    ('Fightnews', 'https://www.fightnews.com/feed', None),
    ('Combat Press', 'https://www.combatpress.com/feed/', None),
    ('BJPenn.com', 'https://www.bjpenn.com/feed/', None),
    ('Bad Left Hook', 'https://www.badlefthook.com/rss/index.xml', 'Boksen'),
]
ORG_WORDS = [('UFC', r'\bUFC\b'), ('PFL', r'\bPFL\b'), ('ONE', r'\bONE (?:Championship|Fight Night|Friday|Samurai|\d)'),
             ('Glory', r'\bGLORY\b|\bGlory \d|\bGlory Collision|\bGlory Rivals'), ('K-1', r'\bK-1\b'), ('RIZIN', r'\bRIZIN\b'),
             ('BKFC', r'\bBKFC\b|bare knuckle'), ('KSW', r'\bKSW\b'), ('OKTAGON', r'\bOKTAGON\b'),
             ('Boksen', r'\b(?:WBC|WBA|IBF|WBO|boxing|heavyweight champion)\b')]
SPOIL = re.compile(r'\b(?:def\.|defeats?|beats?|stops?|knocks? out|submits?|wins?|won|results?|upsets?|retains?|crowned|dethrones?|edges?|outpoints?|overcomes?|finish(?:es)?|taps?|scorecards?|dominates?|survives?|stuns?)\b', re.I)
SKIP = re.compile(r'\b(?:betting|odds|picks|predictions?|best bets|parlay|wager)\b', re.I)  # geen gokpromotie in het nieuws


def _org(title, default):
    for org, pat in ORG_WORDS:
        if re.search(pat, title, re.I if org in ('BKFC', 'Boksen') else 0):
            return org
    return default


def _date(s):
    try:
        d = email.utils.parsedate_to_datetime(s)
        return d.strftime('%Y-%m-%d'), d.timestamp()
    except Exception:  # noqa: BLE001
        m = re.search(r'(\d{4}-\d{2}-\d{2})', s or '')
        return (m.group(1), 0) if m else ('', 0)


def news(log, per_feed=6, total=60):
    items = []
    for src, url, org_def in FEEDS:
        try:
            raw = http(url, headers={'Accept': 'application/rss+xml, application/xml, text/xml'})
            raw = re.sub(r'&(?!#?\w+;)', '&amp;', raw)  # losse & in sommige feeds
            raw = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f]', '', raw)
            root = ET.fromstring(raw.encode('utf-8'))
        except Exception as e:  # noqa: BLE001
            log('news %s: %s' % (src, str(e)[:120]))
            continue
        ns = {'a': 'http://www.w3.org/2005/Atom'}
        entries = root.findall('.//item') or root.findall('.//a:entry', ns)
        n = 0
        for it in entries:
            title = clean(it.findtext('title') or it.findtext('a:title', namespaces=ns) or '')
            link = (it.findtext('link') or '').strip()
            if not link:
                le = it.find('a:link', ns)
                link = le.get('href') if le is not None else ''
            pub = it.findtext('pubDate') or it.findtext('a:published', namespaces=ns) or it.findtext('a:updated', namespaces=ns) or ''
            if not title or not link.startswith('http') or SKIP.search(title):
                continue
            org = _org(title, org_def)
            if not org:
                continue
            d, ts = _date(pub)
            items.append({'id': 'r' + hashlib.sha1(link.encode()).hexdigest()[:10], 'org': org, 'date': d, 'ts': ts, 'src': src,
                          'lang': 'en', 'url': link, 'title': title, 'spoiler': bool(SPOIL.search(title))})
            n += 1
            if n >= per_feed:
                break
        log('news %s: %d' % (src, n))
    seen, out = set(), []
    for it in sorted(items, key=lambda x: -x['ts']):
        key = re.sub(r'\W+', '', it['title'].lower())[:60]
        if key in seen:
            continue
        seen.add(key)
        out.append(it)
    return out[:total]
