"""FightWorld data: gedeelde hulpmiddelen (alleen Python-standaardbibliotheek).

- http(): ophalen met nette User-Agent (Wikimedia-beleid), herhaalpogingen en time-out
- wiki_html(): HTML van een Wikipedia-pagina via de officiële API (action=parse)
- tables(): alle tabellen uit HTML als rijen met cellen (tekst + links), rowspan/colspan uitgevouwen
- parse_date(), slug(), place(): datum, id en land/tijdzone uit een plaatsnaam
"""
import datetime as dt
import gzip
import html
import json
import re
import time
import urllib.parse
import urllib.request
from html.parser import HTMLParser

UA = 'FightWorldDataBot/1.0 (open data feed for a combat sports calendar app; https://github.com/RCS-Feike/fightworld-data)'
WIKI = 'https://en.wikipedia.org/w/api.php'
WD = 'https://www.wikidata.org/w/api.php'


def http(url, headers=None, tries=3, timeout=30):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=dict({'User-Agent': UA, 'Accept-Encoding': 'gzip'}, **(headers or {})))
            with urllib.request.urlopen(req, timeout=timeout) as r:
                data = r.read()
                if r.headers.get('Content-Encoding') == 'gzip':
                    data = gzip.decompress(data)
                return data.decode('utf-8', 'replace')
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(2 + 3 * i)
    raise RuntimeError('ophalen mislukt: %s (%s)' % (url, last))


def api(base, **params):
    params = dict(params, format='json', formatversion='2')
    return json.loads(http(base + '?' + urllib.parse.urlencode(params)))


_CACHE = {}


def wiki_html(title):
    """HTML van een Wikipedia-pagina (volgt doorverwijzingen). Geeft (echte titel, html) of (None, ''). Per run onthouden."""
    if title in _CACHE:
        return _CACHE[title]
    _CACHE[title] = _wiki_html(title)
    return _CACHE[title]


def _wiki_html(title):
    j = api(WIKI, action='parse', page=title, prop='text', redirects='1', disableeditsection='1', disabletoc='1')
    if 'error' in j:
        return None, ''
    return j['parse']['title'], j['parse']['text']


class _TP(HTMLParser):
    """Verzamelt <table>-elementen: per tabel de rijen; per cel tekst, links, th/td, rowspan, colspan, en de koppen ervoor."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tables, self.stack = [], []
        self.cell = None
        self.skip = 0
        self.heading, self.in_h = '', None
        self.link = None

    def handle_starttag(self, tag, a):
        a = dict(a)
        if tag in ('style', 'script') or (tag == 'sup' and 'reference' in (a.get('class') or '')):
            self.skip += 1
            return
        if self.skip:
            return
        if tag in ('h2', 'h3', 'h4') and not self.stack:
            self.in_h, self.heading = tag, ''
        if tag == 'table':
            self.stack.append({'cls': a.get('class') or '', 'id': a.get('id') or '', 'rows': [], 'heading': self.heading.strip()})
        elif not self.stack:
            return
        elif tag == 'tr':
            self.stack[-1]['rows'].append([])
        elif tag in ('td', 'th'):
            if not self.stack[-1]['rows']:
                self.stack[-1]['rows'].append([])
            def num(k):
                try:
                    return max(1, int(re.sub(r'\D', '', a.get(k) or '1') or 1))
                except ValueError:
                    return 1
            self.cell = {'th': tag == 'th', 'text': '', 'links': [], 'rs': num('rowspan'), 'cs': num('colspan'), 'flag': ''}
            self.stack[-1]['rows'][-1].append(self.cell)
        elif tag == 'br' and self.cell is not None:
            self.cell['text'] += ' '
        elif tag == 'a' and self.cell is not None:
            href = a.get('href') or ''
            if href.startswith('/wiki/') and ':' not in href[6:]:
                self.link = {'title': urllib.parse.unquote(href[6:].split('#')[0]).replace('_', ' '), 'text': ''}
                self.cell['links'].append(self.link)
        elif tag == 'img' and self.cell is not None:
            alt = a.get('alt') or ''
            if not self.cell['flag'] and alt:
                self.cell['flag'] = alt  # vlag-afbeelding (alt = landnaam)

    def handle_endtag(self, tag):
        if tag in ('style', 'script') or (tag == 'sup' and self.skip):
            if self.skip:
                self.skip -= 1
            return
        if self.skip:
            return
        if tag == self.in_h:
            self.in_h = None
        if tag == 'a':
            self.link = None
        if tag in ('td', 'th'):
            self.cell = None
        if tag == 'table' and self.stack:
            t = self.stack.pop()
            if not self.stack:
                self.tables.append(t)

    def handle_data(self, d):
        if self.skip:
            return
        if self.in_h:
            self.heading += d
        if self.cell is not None:
            self.cell['text'] += d
            if self.link is not None:
                self.link['text'] += d


def clean(s):
    s = html.unescape(s or '').replace('\xa0', ' ')
    s = re.sub(r'\[\s*(?:\d+|[a-z]|note \d+|citation needed)\s*\]', '', s)
    return re.sub(r'\s+', ' ', s).strip()


def tables(h):
    """Lijst tabellen; elke tabel: {'cls','id','heading','rows': [[cel,...]]} met rowspan/colspan uitgevouwen."""
    p = _TP()
    p.feed(h)
    out = []
    for t in p.tables:
        grid, pend = [], {}
        for row in t['rows']:
            line, col, cells = [], 0, list(row)
            while cells or col in pend:
                if col in pend:
                    c, left = pend[col]
                    line.append(c)
                    if left <= 1:
                        del pend[col]
                    else:
                        pend[col] = (c, left - 1)
                    col += 1
                    continue
                c = cells.pop(0)
                c = dict(c, text=clean(c['text']))
                for _ in range(c['cs']):
                    line.append(c)
                    if c['rs'] > 1:
                        pend[col] = (c, c['rs'] - 1)
                    col += 1
            if line:
                grid.append(line)
        out.append(dict(t, rows=grid))
    return out


MONTHS = {m: i + 1 for i, m in enumerate(['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
                                          'september', 'october', 'november', 'december'])}
MONTHS.update({k[:3]: v for k, v in list(MONTHS.items())})
MONTHS['sept'] = 9


def parse_date(s):
    """'December 12, 2026' / 'Dec 12, 2026' / '12 December 2026' / '2026-12-12' -> '2026-12-12' of None."""
    s = clean(s).lower().replace('.', '')
    m = re.search(r'(\d{4})-(\d{2})-(\d{2})', s)
    if m:
        return '%s-%s-%s' % m.groups()
    m = re.search(r'([a-z]+) (\d{1,2}),? (\d{4})', s)
    if m and m.group(1) in MONTHS:
        return '%s-%02d-%02d' % (m.group(3), MONTHS[m.group(1)], int(m.group(2)))
    m = re.search(r'(\d{1,2}) ([a-z]+),? (\d{4})', s)
    if m and m.group(2) in MONTHS:
        return '%s-%02d-%02d' % (m.group(3), MONTHS[m.group(2)], int(m.group(1)))
    return None


def today():
    return dt.datetime.now(dt.timezone.utc).date()


def slug(s):
    import unicodedata
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


# land (zoals Wikipedia het schrijft) -> ISO-2 + standaard tijdzone
COUNTRIES = {
    'united states': ('US', 'America/New_York'), 'u.s.': ('US', 'America/New_York'), 'us': ('US', 'America/New_York'), 'usa': ('US', 'America/New_York'),
    'canada': ('CA', 'America/Toronto'), 'mexico': ('MX', 'America/Mexico_City'), 'brazil': ('BR', 'America/Sao_Paulo'),
    'argentina': ('AR', 'America/Argentina/Buenos_Aires'), 'chile': ('CL', 'America/Santiago'), 'colombia': ('CO', 'America/Bogota'),
    'peru': ('PE', 'America/Lima'), 'united kingdom': ('GB', 'Europe/London'), 'england': ('GB', 'Europe/London'), 'uk': ('GB', 'Europe/London'),
    'scotland': ('GB', 'Europe/London'), 'wales': ('GB', 'Europe/London'), 'northern ireland': ('GB', 'Europe/London'),
    'ireland': ('IE', 'Europe/Dublin'), 'netherlands': ('NL', 'Europe/Amsterdam'), 'belgium': ('BE', 'Europe/Brussels'),
    'germany': ('DE', 'Europe/Berlin'), 'france': ('FR', 'Europe/Paris'), 'spain': ('ES', 'Europe/Madrid'), 'portugal': ('PT', 'Europe/Lisbon'),
    'italy': ('IT', 'Europe/Rome'), 'switzerland': ('CH', 'Europe/Zurich'), 'austria': ('AT', 'Europe/Vienna'), 'poland': ('PL', 'Europe/Warsaw'),
    'czech republic': ('CZ', 'Europe/Prague'), 'czechia': ('CZ', 'Europe/Prague'), 'slovakia': ('SK', 'Europe/Bratislava'),
    'hungary': ('HU', 'Europe/Budapest'), 'croatia': ('HR', 'Europe/Zagreb'), 'serbia': ('RS', 'Europe/Belgrade'), 'romania': ('RO', 'Europe/Bucharest'),
    'bulgaria': ('BG', 'Europe/Sofia'), 'greece': ('GR', 'Europe/Athens'), 'turkey': ('TR', 'Europe/Istanbul'), 'türkiye': ('TR', 'Europe/Istanbul'),
    'sweden': ('SE', 'Europe/Stockholm'), 'norway': ('NO', 'Europe/Oslo'), 'denmark': ('DK', 'Europe/Copenhagen'), 'finland': ('FI', 'Europe/Helsinki'),
    'russia': ('RU', 'Europe/Moscow'), 'ukraine': ('UA', 'Europe/Kyiv'), 'georgia': ('GE', 'Asia/Tbilisi'), 'armenia': ('AM', 'Asia/Yerevan'),
    'azerbaijan': ('AZ', 'Asia/Baku'), 'kazakhstan': ('KZ', 'Asia/Almaty'), 'uzbekistan': ('UZ', 'Asia/Tashkent'),
    'saudi arabia': ('SA', 'Asia/Riyadh'), 'united arab emirates': ('AE', 'Asia/Dubai'), 'uae': ('AE', 'Asia/Dubai'), 'qatar': ('QA', 'Asia/Qatar'),
    'bahrain': ('BH', 'Asia/Bahrain'), 'kuwait': ('KW', 'Asia/Kuwait'), 'egypt': ('EG', 'Africa/Cairo'), 'morocco': ('MA', 'Africa/Casablanca'),
    'south africa': ('ZA', 'Africa/Johannesburg'), 'nigeria': ('NG', 'Africa/Lagos'), 'rwanda': ('RW', 'Africa/Kigali'), 'kenya': ('KE', 'Africa/Nairobi'),
    'ghana': ('GH', 'Africa/Accra'), 'senegal': ('SN', 'Africa/Dakar'), 'thailand': ('TH', 'Asia/Bangkok'), 'japan': ('JP', 'Asia/Tokyo'),
    'china': ('CN', 'Asia/Shanghai'), 'south korea': ('KR', 'Asia/Seoul'), 'philippines': ('PH', 'Asia/Manila'), 'singapore': ('SG', 'Asia/Singapore'),
    'malaysia': ('MY', 'Asia/Kuala_Lumpur'), 'indonesia': ('ID', 'Asia/Jakarta'), 'vietnam': ('VN', 'Asia/Ho_Chi_Minh'), 'india': ('IN', 'Asia/Kolkata'),
    'australia': ('AU', 'Australia/Sydney'), 'new zealand': ('NZ', 'Pacific/Auckland'), 'mongolia': ('MN', 'Asia/Ulaanbaatar'),
    'puerto rico': ('PR', 'America/Puerto_Rico'), 'dominican republic': ('DO', 'America/Santo_Domingo'), 'cuba': ('CU', 'America/Havana'),
}
US_TZ = {
    'America/Los_Angeles': ['california', 'nevada', 'washington', 'oregon'],
    'America/Denver': ['colorado', 'utah', 'new mexico', 'montana', 'idaho', 'wyoming'],
    'America/Phoenix': ['arizona'],
    'America/Chicago': ['texas', 'illinois', 'tennessee', 'missouri', 'minnesota', 'wisconsin', 'louisiana', 'oklahoma', 'kansas', 'nebraska',
                        'iowa', 'alabama', 'mississippi', 'arkansas'],
    'Pacific/Honolulu': ['hawaii'],
}
AU_TZ = {'Australia/Perth': ['perth', 'western australia'], 'Australia/Brisbane': ['brisbane', 'queensland', 'gold coast'],
         'Australia/Adelaide': ['adelaide', 'south australia']}
CA_TZ = {'America/Vancouver': ['vancouver', 'british columbia'], 'America/Edmonton': ['edmonton', 'calgary', 'alberta'],
         'America/Winnipeg': ['winnipeg', 'manitoba']}


def place(loc):
    """'Las Vegas, Nevada, U.S.' -> ('Las Vegas', 'US', 'America/Los_Angeles'). Onbekend land -> (stad, '', '')."""
    loc = clean(loc)
    parts = [p.strip() for p in loc.split(',') if p.strip()]
    if not parts:
        return '', '', ''
    city = parts[0]
    low = [p.lower().rstrip('.') + ('.' if p.lower().endswith('.') else '') for p in parts]
    cc = tz = ''
    for p in reversed(low):
        k = p.rstrip('.') if p.rstrip('.') in COUNTRIES else p
        if k in COUNTRIES:
            cc, tz = COUNTRIES[k]
            break
    lo = loc.lower()
    if cc == 'US':
        for z, states in US_TZ.items():
            if any(s in lo for s in states):
                tz = z
    if cc == 'AU':
        for z, ks in AU_TZ.items():
            if any(s in lo for s in ks):
                tz = z
    if cc == 'CA':
        for z, ks in CA_TZ.items():
            if any(s in lo for s in ks):
                tz = z
    return city, cc, tz


def write_json(path, obj):
    with open(path, 'w', encoding='utf-8') as fh:
        json.dump(obj, fh, ensure_ascii=False, indent=1, sort_keys=False)
        fh.write('\n')


def read_json(path, default):
    try:
        with open(path, encoding='utf-8') as fh:
            return json.load(fh)
    except Exception:  # noqa: BLE001
        return default
