"""Evenementen, vechtkaarten en uitslagen uit Wikipedia (CC BY-SA 4.0).

events(): komende (en tot 10 dagen oude) evenementen per organisatie uit de 'List of ... events'-pagina's.
card(title): vechtkaart + uitslagen van één evenementpagina (tabel 'Weight class | Fighter | def./vs. | Fighter | Method | Round | Time').
"""
import datetime as dt
import re

from common import clean, parse_date, place, slug, tables, today, wiki_html

Y = today().year
# org, discipline, standaard starttijd (lokale tijd, schatting), kandidaat-pagina's
ORGS = [
    ('UFC', 'MMA', '19:00', ['List of UFC events']),
    ('PFL', 'MMA', '20:00', ['List of Professional Fighters League events', 'List of PFL events']),
    ('ONE', 'Gemengd', '19:00', ['List of ONE Championship events']),
    ('Glory', 'Kickboksen', '19:00', ['%d in Glory' % Y, '%d in Glory' % (Y + 1)]),
    ('K-1', 'Kickboksen', '18:00', ['%d in K-1' % Y, '%d in K-1' % (Y + 1), 'List of K-1 events']),
    ('RIZIN', 'MMA', '14:00', ['%d in Rizin Fighting Federation' % Y, '%d in Rizin Fighting Federation' % (Y + 1)]),
    ('BKFC', 'Boksen', '20:00', ['%d in Bare Knuckle Fighting Championship' % Y, '%d in Bare Knuckle Fighting Championship' % (Y + 1)]),
    ('KSW', 'MMA', '20:00', ['%d in Konfrontacja Sztuk Walki' % Y, '%d in Konfrontacja Sztuk Walki' % (Y + 1)]),
    ('Cage Warriors', 'MMA', '19:00', ['%d in Cage Warriors' % Y, '%d in Cage Warriors' % (Y + 1)]),
    ('Brave CF', 'MMA', '20:00', ['%d in Brave Combat Federation' % Y, '%d in Brave Combat Federation' % (Y + 1)]),
    ('Enfusion', 'Kickboksen', '19:30', ['Enfusion']),  # lijst staat op de hoofdpagina; onvolledig, aanvullen via overrides.json
    ('OKTAGON', 'MMA', '19:00', ['%d in Oktagon MMA' % Y, '%d in Oktagon MMA' % (Y + 1)]),
]
LABEL = {'Glory': 'GLORY'}


def _hdr(row):
    return [c['text'].lower() for c in row]


def _find(h, *names):
    for i, x in enumerate(h):
        if any(n == x or x.startswith(n) for n in names):
            return i
    return -1


def events(log):
    out, lo, hi = [], (today() - dt.timedelta(days=300)).isoformat(), (today() + dt.timedelta(days=400)).isoformat()
    seen = set()
    for org, disc, est, pages in ORGS:
        n_org = 0
        for page in pages:
            try:
                title, h = wiki_html(page)
            except Exception as e:  # noqa: BLE001
                log('events %s: %s' % (page, e))
                continue
            if not title:
                continue
            for t in tables(h):
                rows = t['rows']
                if len(rows) < 2:
                    continue
                hi_idx = next((k for k, r in enumerate(rows[:3]) if 'event' in ' '.join(_hdr(r)) and 'date' in ' '.join(_hdr(r))), -1)
                if hi_idx < 0:
                    continue
                h0 = _hdr(rows[hi_idx])
                ie, idt = _find(h0, 'event', 'event name'), _find(h0, 'date')
                iv, il = _find(h0, 'venue', 'arena'), _find(h0, 'location', 'city')
                if ie < 0 or idt < 0:
                    continue
                for r in rows[hi_idx + 1:]:
                    if len(r) <= max(ie, idt) or r[ie]['th'] and r[idt]['th']:
                        continue
                    d = parse_date(r[idt]['text'])
                    name = clean(r[ie]['text'])
                    if not d or not name or not (lo <= d <= hi) or name.lower() in ('tba', 'tbd'):
                        continue
                    link = r[ie]['links'][0]['title'] if r[ie]['links'] else ''
                    # alleen een eigen pagina (geen jaaroverzicht of de lijstpagina zelf)
                    if link and (link == title or re.match(r'^\d{4} in ', link) or link.lower().startswith('list of')):
                        link = ''
                    if not link and re.match(r'^\d{4} in ', title):
                        link = title + '#' + name  # vechtkaart staat in een sectie van de jaarpagina
                    city, cc, tz = place(r[il]['text']) if 0 <= il < len(r) else ('', '', '')
                    eid = 'w-' + slug(name.split(':')[0])[:40] + '-' + d[5:7] + d[8:]
                    if eid in seen:
                        continue
                    seen.add(eid)
                    out.append({'id': eid, 'date': d, 'org': org, 'orgLabel': LABEL.get(org, org), 'disc': disc, 'title': name,
                                'est': est, 'venue': clean(r[iv]['text']) if 0 <= iv < len(r) else '', 'city': city, 'cc': cc, 'tz': tz,
                                'wiki': link, 'src': title})
                    n_org += 1
        log('events %s: %d' % (org, n_org))
    out.sort(key=lambda e: (e['date'], e['org']))
    return out


WCLS = [('super heavyweight', 'SH'), ('light heavyweight', 'LH'), ('cruiserweight', 'CR'), ('bridgerweight', 'BR'), ('heavyweight', 'H'),
        ('super middleweight', 'SM'), ('middleweight', 'M'), ('super welterweight', 'SW'), ('welterweight', 'W'),
        ('super lightweight', 'SL'), ('lightweight', 'L'), ('super featherweight', 'SF'), ('featherweight', 'F'),
        ('super bantamweight', 'SB'), ('bantamweight', 'B'), ('super flyweight', 'SFL'), ('light flyweight', 'LFL'), ('flyweight', 'FL'),
        ('strawweight', 'S'), ('minimumweight', 'MIN'), ('atomweight', 'A'), ('catchweight', 'CW'), ('openweight', 'OW')]


def wclass(s):
    lo = clean(s).lower()
    c = next((code for k, code in WCLS if k in lo), '')
    kg = re.search(r'(\d+(?:\.\d+)?)\s*kg', lo)
    lb = re.search(r'(\d+(?:\.\d+)?)\s*lb', lo)
    out = {'c': c, 'w': 'women' in lo}
    if not c:
        out['raw'] = clean(s)
    if kg:
        out['kg'] = float(kg.group(1)) if '.' in kg.group(1) else int(kg.group(1))
        if re.search(r'\+\s*' + re.escape(kg.group(1)), lo):
            out['plus'] = True
    elif lb and c == 'CW':
        out['lb'] = float(lb.group(1)) if '.' in lb.group(1) else int(lb.group(1))
    return out


def _fighter(cell):
    name = clean(re.sub(r'\((?:c|ic|ac|uc)\)', '', cell['text'], flags=re.I))
    name = re.sub(r'\s*\(\s*\)\s*', ' ', name).strip()
    wp = ''
    for ln in cell['links']:
        if clean(ln['text']) and clean(ln['text']) in name:
            wp = ln['title']
            break
    return name, wp, bool(re.search(r'\((?:c|ic|ac|uc)\)', cell['text'], re.I))


def method(s):
    lo = re.sub(r'^ext\.?\s*r(?:ound)?\.?\s*', '', clean(s).lower())
    if lo.startswith('technical decision'):
        return 'DEC', 'T'
    if lo.startswith('decision') or lo.startswith('points'):
        return 'DEC', 'U' if 'unanimous' in lo else 'S' if 'split' in lo else 'M' if 'majority' in lo else ''
    if lo.startswith('tko') or lo.startswith('technical knockout'):
        return 'TKO', ''
    if lo.startswith('ko') or lo.startswith('knockout'):
        return 'KO', ''
    if lo.startswith('submission'):
        return 'SUB', ''
    if lo.startswith('dq') or lo.startswith('disqualification'):
        return 'DQ', ''
    if lo.startswith('draw'):
        return 'DRAW', ''
    if 'no contest' in lo:
        return 'NC', ''
    return '', ''


def card(title):
    """Geeft {'fights': [...], 'done': bool} of None als de pagina geen vechtkaart-tabel heeft."""
    page, _, anchor = title.partition('#')
    t_real, h = wiki_html(page)
    if not t_real:
        return None
    norm = lambda z: re.sub(r'[^a-z0-9]+', ' ', z.lower()).strip()  # noqa: E731
    fights, sec, done = [], 'main', False
    for t in tables(h):
        rows = t['rows']
        if anchor:  # alleen de tabel van dit evenement (kop van de sectie of eerste rij = naam evenement)
            first = rows[0][0]['text'] if rows and rows[0] else ''
            if norm(t.get('heading') or '') != norm(anchor) and not norm(first).startswith(norm(anchor)):
                continue
        hi = next((k for k, r in enumerate(rows[:4]) if any('weight class' in c['text'].lower() for c in r)), -1)
        if hi < 0:
            continue
        hd = _hdr(rows[hi])
        iw = _find(hd, 'weight class')
        im, ir, it, inote = _find(hd, 'method'), _find(hd, 'round'), _find(hd, 'time'), _find(hd, 'notes')
        fcols = [i for i, x in enumerate(hd) if x.startswith('fighter') or x in ('', 'vs.', 'def.')]
        # verwacht: Weight class | Fighter | (def./vs.) | Fighter
        if iw < 0 or len(rows[hi]) < 4:
            continue
        ia, isep, ib = iw + 1, iw + 2, iw + 3
        n_main = 0
        sec = 'main'
        for r in rows[:hi] + rows[hi + 1:]:
            ids = {id(c) for c in r}
            if len(ids) == 1:  # tussenkop over de hele breedte
                lo = r[0]['text'].lower()
                if 'prelim' in lo or 'early' in lo or 'undercard' in lo or 'reserve' in lo:
                    sec = 'pre'
                elif 'main' in lo:
                    sec = 'main'
                continue
            if len(r) <= ib or r[iw]['th']:
                continue
            a, awp, ac = _fighter(r[ia])
            b, bwp, bc = _fighter(r[ib])
            sep = r[isep]['text'].lower()
            if not a or not b:
                continue
            notes = clean(r[inote]['text']) if 0 <= inote < len(r) else ''
            f = {'sec': sec, 'cls': wclass(r[iw]['text']), 'a': a, 'b': b}
            if awp:
                f['awp'] = awp
            if bwp:
                f['bwp'] = bwp
            if ac or bc or re.search(r'\b(championship|title)\b', notes, re.I):
                f['title'] = True
            if sec == 'main':
                n_main += 1
                f['role'] = 'main' if n_main == 1 else 'co' if n_main == 2 else ''
            m, dtp = method(r[im]['text']) if 0 <= im < len(r) else ('', '')
            if m:
                done = True
                f['m'] = m
                if dtp:
                    f['dt'] = dtp
                try:
                    f['r'] = int(re.sub(r'\D', '', r[ir]['text'])[:2]) if 0 <= ir < len(r) else 0
                except ValueError:
                    f['r'] = 0
                f['tm'] = clean(r[it]['text']) if 0 <= it < len(r) else ''
                f['win'] = 'a' if sep.startswith('def') else ''
                if m in ('DRAW', 'NC'):
                    f['win'] = ''
            fights.append(f)
        if fights:
            break  # eerste tabel met gevechten = de kaart
    if not fights:
        return None
    return {'fights': fights, 'done': done, 'page': t_real}
