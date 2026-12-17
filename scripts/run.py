"""FightWorld data-robot: draait elke 15 minuten (GitHub Actions) en ververst alleen wat aan de beurt is.

Ritme (minuten): uitslagen op wedstrijddagen elke run (15), nieuws 60, evenementen + kaarten 180, oudere uitslagen 360,
kampioenen / vechters / kaartverkoop 1440. Gebruik `python3 scripts/run.py --alles` om alles nu te verversen.
Resultaat: docs/live.json (één bestand voor de app) + docs/meta.json (tijden en logboek). Mislukt een bron of
ziet de nieuwe stand er verdacht uit (veel minder dan eerst), dan blijft de vorige goede stand staan.
"""
import datetime as dt
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import read_json, today, write_json  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(ROOT, 'docs')
EVERY = {'events': 180, 'cards': 180, 'results_old': 360, 'news': 60, 'champions': 1440, 'fighters': 1440, 'tickets': 1440}
LOG = []


def log(s):
    line = time.strftime('%H:%M:%S ') + s
    print(line, flush=True)
    LOG.append(line)


def now():
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0)


def due(meta, task, force):
    if force:
        return True
    last = meta.get('ran', {}).get(task)
    if not last:
        return True
    return (now() - dt.datetime.fromisoformat(last)).total_seconds() >= EVERY[task] * 60 - 120


def main():
    force = '--alles' in sys.argv
    os.makedirs(DOCS, exist_ok=True)
    meta = read_json(os.path.join(DOCS, 'meta.json'), {'ran': {}, 'changed': {}})
    live = read_json(os.path.join(DOCS, 'live.json'), {})
    data = {k: live.get(k) for k in ('events', 'cards', 'champions', 'news', 'fighters', 'tickets')}
    data['events'] = data['events'] or []
    data['cards'] = data['cards'] or {}
    data['fighters'] = data['fighters'] or {}
    changed = set()
    ran = meta.setdefault('ran', {})
    errors = []

    def step(task, fn):
        try:
            fn()
            ran[task] = now().isoformat()
        except Exception as e:  # noqa: BLE001
            errors.append('%s: %s' % (task, e))
            log('FOUT %s: %s' % (task, e))

    # 1. evenementen
    if due(meta, 'events', force):
        def ev():
            from wiki_events import events
            new = events(log)
            try:
                from odds import odds_events
                new += odds_events(new, log)
                new.sort(key=lambda e: (e['date'], e['org']))
            except Exception as ex:  # noqa: BLE001
                log('boksen (Odds API): %s' % ex)
            old = data['events']
            if len(new) < max(5, len(old) // 2):
                raise RuntimeError('verdacht weinig evenementen (%d, was %d): oude stand blijft' % (len(new), len(old)))
            if new != old:
                data['events'] = new
                changed.add('events')
        step('events', ev)

    # 2. kaarten + uitslagen per evenement met eigen Wikipedia-pagina
    t0 = today()
    live_lo, live_hi = (t0 - dt.timedelta(days=1)).isoformat(), (t0 + dt.timedelta(days=1)).isoformat()
    old_lo, soon = (t0 - dt.timedelta(days=300)).isoformat(), (t0 + dt.timedelta(days=45)).isoformat()
    do_cards, do_old = due(meta, 'cards', force), due(meta, 'results_old', force)
    from wiki_events import card
    n_live = 0
    for e in data['events']:
        if not e.get('wiki'):
            continue
        is_live = live_lo <= e['date'] <= live_hi
        want = is_live or (do_cards and live_hi < e['date'] <= soon) or (do_old and old_lo <= e['date'] < live_lo)
        prev = data['cards'].get(e['id'])
        if prev and prev.get('hand'):
            continue  # handwerk uit overrides.json
        if not want or (prev and prev.get('done') and e['date'] < live_lo):
            continue  # afgeronde oude uitslag hoeft niet opnieuw
        try:
            c = card(e['wiki'])
        except Exception as ex:  # noqa: BLE001
            log('kaart %s: %s' % (e['id'], ex))
            continue
        n_live += is_live
        if c and c != prev:
            if prev and len(c['fights']) < len(prev['fights']) // 2:
                log('kaart %s: verdacht korter (%d, was %d), oude stand blijft' % (e['id'], len(c['fights']), len(prev['fights'])))
                continue
            c['at'] = now().isoformat()
            data['cards'][e['id']] = c
            changed.add('cards')
    keep = {e['id'] for e in data['events']}
    for k in list(data['cards']):
        if k not in keep:
            del data['cards'][k]
            changed.add('cards')
    if do_cards:
        ran['cards'] = now().isoformat()
    if do_old:
        ran['results_old'] = now().isoformat()
    log('kaarten: %d op wedstrijddag bekeken, %d kaarten in totaal' % (n_live, len(data['cards'])))

    # 3. nieuws
    if due(meta, 'news', force):
        def nw():
            from news import news
            new = news(log)
            if not new:
                raise RuntimeError('geen nieuws opgehaald: oude stand blijft')
            if [n['id'] for n in new] != [n['id'] for n in (data['news'] or [])]:
                data['news'] = new
                changed.add('news')
        step('news', nw)

    # 4. kampioenen
    if due(meta, 'champions', force):
        def ch():
            from champions import champions
            new = champions(log)
            old = data['champions'] or {}
            for org, rows in list(new.items()):
                if org in old and len(rows) < len(old[org]) * 0.6:
                    log('kampioenen %s: verdacht weinig, oude stand blijft' % org)
                    new[org] = old[org]
            for org in old:
                new.setdefault(org, old[org])
            if new != old:
                data['champions'] = new
                changed.add('champions')
        step('champions', ch)

    # 5. vechters (Wikidata) voor namen op de kaarten + kampioenen
    if due(meta, 'fighters', force) or 'cards' in changed:
        def fi():
            from fighters import fighters
            names = {}
            for c in data['cards'].values():
                for f in c['fights']:
                    if f.get('awp'):
                        names[f['a']] = f['awp']
                    if f.get('bwp'):
                        names[f['b']] = f['bwp']
            for rows in (data['champions'] or {}).values():
                for r in rows:
                    if r.get('name') and r.get('wp'):
                        names[r['name']] = r['wp']
            before = len(data['fighters'])
            data['fighters'] = fighters(names, data['fighters'], log)
            # vechters zonder Wikipedia-link: zoeken op naam (alleen duidelijke treffers; land + geboortedatum)
            from fighters import search_fighters
            nowp = []
            for c in data['cards'].values():
                for f in c['fights']:
                    for k, w in (('a', 'awp'), ('b', 'bwp')):
                        if f.get(k) and not f.get(w) and f[k] not in names:
                            nowp.append(f[k])
            data['fighters'] = search_fighters(list(dict.fromkeys(nowp)), data['fighters'], log)
            if len(data['fighters']) != before:
                changed.add('fighters')
        step('fighters', fi)

    # 6. kaartverkoop NL/BE
    if due(meta, 'tickets', force):
        def tk():
            from tickets import tickets
            new = tickets(log)
            if new is not None and new != data['tickets']:
                data['tickets'] = new
                changed.add('tickets')
        step('tickets', tk)

    # correctielijst (scripts/overrides.json): handwerk wint altijd van de robot
    try:
        from overrides import apply as apply_overrides
        apply_overrides(data, log, changed)
    except Exception as e:  # noqa: BLE001
        errors.append('overrides: %s' % e)
        log('FOUT overrides: %s' % e)

    # eigen samenvattingen (Claude-taak) bij het nieuws zetten
    summ = read_json(os.path.join(DOCS, 'summaries.json'), {})
    news_out = []
    for n in data['news'] or []:
        s = summ.get(n['id'])
        news_out.append(dict(n, **({k: s[k] for k in ('sum', 'tr') if k in s} if s else {})))

    # foto's bij het nieuws (Wikimedia Commons, vrije licenties; anders standaardfoto van de organisatie)
    try:
        from photos import photos
        photos(news_out, data['events'], DOCS, log)
    except Exception as e:  # noqa: BLE001
        errors.append('photos: %s' % e)
        log('FOUT photos: %s' % e)

    stamp = now().isoformat()
    for k in changed:
        meta.setdefault('changed', {})[k] = stamp
    out = {'v': 1, 'at': stamp, 'changed': meta.get('changed', {}),
           'licence': 'Feiten uit Wikipedia (CC BY-SA 4.0, Wikipedia-bijdragers) en Wikidata (CC0); nieuws = kop + link naar de bron.',
           'events': data['events'], 'cards': data['cards'], 'champions': data['champions'] or {},
           'news': news_out, 'fighters': data['fighters'], 'tickets': data['tickets'] or []}
    strip = lambda d: {k: v for k, v in d.items() if k not in ('at', 'changed')}  # noqa: E731
    if strip(out) != strip(live):
        write_json(os.path.join(DOCS, 'live.json'), out)
        log('live.json bijgewerkt')
    meta['last_run'] = stamp
    meta['last_changes'] = sorted(changed)
    meta['errors'] = errors
    meta['log'] = LOG[-80:]
    write_json(os.path.join(DOCS, 'meta.json'), meta)
    log('klaar; gewijzigd: %s' % (', '.join(sorted(changed)) or 'niets'))


if __name__ == '__main__':
    main()
