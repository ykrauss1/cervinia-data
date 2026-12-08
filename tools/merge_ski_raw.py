#!/usr/bin/env python3
"""Add the ski areas south of the Cervinia box to its raw data, and nothing else.

    python3 tools/merge_ski_raw.py cervinia valley 45.86
    python3 tools/merge_ski_raw.py cervinia pila all


Keeps every element of data/ski-raw-BASE.json as it is, and adds from
data/ski-raw-FROM.json only the ways (and station nodes) whose middle lies
south of the latitude given - Chamois, La Magdeleine and Torgnon (8.12.2026).
So the routes inside the old box are built from the very same data as before:
navigation in Cervinia, Valtournenche and Zermatt cannot change, only grow.
The heights of the new ends come with them.
"""
import json, sys

base_n, from_n = sys.argv[1], sys.argv[2]
# 'all': a separate resort, nowhere near the base's own runs (Pila, Courmayeur)
south = 90.0 if sys.argv[3] == 'all' else float(sys.argv[3])
base = json.load(open(f'data/ski-raw-{base_n}.json', encoding='utf-8'))
src = json.load(open(f'data/ski-raw-{from_n}.json', encoding='utf-8'))
have = {(e['type'], e['id']) for e in base['elements']}


def mid(e):
    if e.get('geometry'):
        g = e['geometry']
        return sum(p['lat'] for p in g) / len(g)
    return e.get('lat')


added = 0
for e in src['elements']:
    m = mid(e)
    if m is None or m >= south or (e['type'], e['id']) in have:
        continue
    base['elements'].append(e)
    added += 1
    for p in (e.get('geometry') or [])[:1] + (e.get('geometry') or [])[-1:]:
        k = f"{p['lat']:.5f},{p['lon']:.5f}"
        if k not in base['elevation'] and k in src['elevation']:
            base['elevation'][k] = src['elevation'][k]
if sys.argv[3] != 'all':
    base['bbox'] = [min(base['bbox'][0], src['bbox'][0])] + base['bbox'][1:]
base.setdefault('added', {})[from_n] = {'south_of': sys.argv[3], 'elements': added, 'fetched': src['fetched'], 'bbox': src['bbox']}
base.pop('added_south', None)
json.dump(base, open(f'data/ski-raw-{base_n}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(f'{added} elements added south of {south}')
