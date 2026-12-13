"""Hulp bij onderhoud: toont koppen en eerste rijen van tabellen op Wikipedia-pagina's (python3 scripts/debug.py 'Pagina' ...)."""
import sys
from common import WIKI, api, tables, wiki_html
args = sys.argv[1:]
if args == ['rssfile']:
    args = ['rss:' + u.strip() for u in open('feeds-test.txt') if u.strip()]
for p in args:
    if p.startswith('rss:'):
        import news
        try:
            raw = news.http(p[4:])
            print('RSS', p[4:], 'OK', len(raw), raw[:120].replace('\n', ' '))
        except Exception as e:  # noqa: BLE001
            print('RSS', p[4:], 'FOUT', str(e)[:100])
        continue
    if p.startswith('?'):
        j = api(WIKI, action='query', list='search', srsearch=p[1:], srlimit='8')
        print('ZOEK', p, [r['title'] for r in j['query']['search']])
        continue
    t, h = wiki_html(p)
    print('=====', p, '->', t, len(h))
    for i, tb in enumerate(tables(h)):
        rows = tb['rows']
        print('--- tabel', i, 'cls=', tb['cls'][:40], 'kop=', tb['heading'][:50], 'rijen=', len(rows))
        for r in rows[:3]:
            print('   ', [c['text'][:28] for c in r][:9])
