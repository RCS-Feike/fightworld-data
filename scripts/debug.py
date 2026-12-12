"""Hulp bij onderhoud: toont koppen en eerste rijen van tabellen op Wikipedia-pagina's (python3 scripts/debug.py 'Pagina' ...)."""
import sys
from common import tables, wiki_html
for p in sys.argv[1:]:
    t, h = wiki_html(p)
    print('=====', p, '->', t, len(h))
    for i, tb in enumerate(tables(h)):
        rows = tb['rows']
        print('--- tabel', i, 'cls=', tb['cls'][:40], 'kop=', tb['heading'][:50], 'rijen=', len(rows))
        for r in rows[:3]:
            print('   ', [c['text'][:28] for c in r][:9])
