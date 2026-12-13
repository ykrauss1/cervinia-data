#!/usr/bin/env python3
"""The background of our own map: what the navigation draws itself when the
map's picture (OpenStreetMap / OpenSnowMap tiles) cannot load - no signal on
the mountain (Yossi, 30.11). The runs, lifts and village streets come from
the router's own files; this one adds the rest of the landscape:

  points    peaks and passes (with height), villages and hamlets, lift
            stations, mountain huts, restaurants on the mountain
  areas     glaciers, lakes, forest, bare rock and scree
  lines     rivers and streams
  buildings the houses of the villages

Geometry is simplified (Douglas-Peucker, a few metres) and packed like the
streets: points in 1e-5 degrees, the first absolute, the rest differences.

Usage: python3 tools/fetch_basemap_osm.py AREA
Writes data/basemap-AREA.json.
"""
import json, math, sys, time, urllib.parse, urllib.request

OVERPASS = ['https://overpass-api.de/api/interpreter',
            'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
            'https://overpass.kumi.systems/api/interpreter']

AREAS = {
    'cervinia': {
        'box': (45.86, 7.58, 46.04, 7.83),
        # the villages: their buildings are drawn, their restaurants are not
        # (too many labels in a few streets)
        'villages': [(45.926, 7.618, 45.946, 7.652), (45.866, 7.610, 45.898, 7.634), (45.998, 7.733, 46.032, 7.768)],
    },
    # Champoluc, Gressoney, Stafal, Alagna (8.12.2026): drawn beside Cervinia's, loaded as a part (MAP_PARTS)
    'monterosa': {
        'box': (45.76, 7.68, 45.9, 7.97),
        'villages': [(45.825, 7.718, 45.842, 7.738), (45.85, 7.8, 45.865, 7.82), (45.848, 7.925, 45.86, 7.945)],
    },
    # La Thuile (8.12.2026): drawn beside Cervinia's, loaded as a part (MAP_PARTS)
    'lathuile': {
        'box': (45.6, 6.8, 45.76, 6.98),
        'villages': [(45.705, 6.938, 45.72, 6.96)],
    },
    # Torgnon, Chamois, Buisson (8.12.2026): drawn beside Cervinia's, loaded as a part (MAP_PARTS)
    'south': {
        'box': (45.77, 7.5, 45.86, 7.66),
        'villages': [(45.798, 7.545, 45.818, 7.58), (45.832, 7.608, 45.846, 7.632), (45.827, 7.592, 45.837, 7.607)],
    },
    # Pila, Aosta, by the gondola to Pila (8.12.2026): drawn beside Cervinia's, loaded as a part (MAP_PARTS)
    'pila': {
        'box': (45.62, 7.2, 45.745, 7.42),
        'villages': [(45.68, 7.298, 45.695, 7.322), (45.726, 7.308, 45.74, 7.33)],
    },
    # Courmayeur and Dolonne, Entrèves (Val Veny) (8.12.2026): drawn beside Cervinia's, loaded as a part (MAP_PARTS)
    'courmayeur': {
        'box': (45.74, 6.86, 45.85, 7.03),
        'villages': [(45.78, 6.955, 45.802, 6.985), (45.808, 6.945, 45.822, 6.965)],
    },
    # Mount Hermon (13.12.2026): the site and the villages below it - Neve Ativ,
    # Majdal Shams, Mas'ade. Hebrew names first: the Hermon is shown in Hebrew only.
    'hermon': {
        'box': (33.22, 35.70, 33.34, 35.82),
        'villages': [(33.255, 35.735, 33.268, 35.752), (33.258, 35.755, 33.28, 35.785), (33.226, 35.745, 33.242, 35.768)],
        'he': True,
    },
}
LAT0 = 45.95
KX = 111320 * math.cos(math.radians(LAT0))
KY = 110540


def post(q):
    last = ''
    for attempt in range(6):     # all mirrors down at once happens (8.12): more rounds
        for url in OVERPASS:
            try:
                req = urllib.request.Request(url, data=urllib.parse.urlencode({'data': q}).encode(),
                                             headers={'User-Agent': 'cervinialive-basemap/1.0 (cervinialive.co.il)'})
                with urllib.request.urlopen(req, timeout=200) as r:
                    return json.loads(r.read().decode('utf-8'))['elements']
            except Exception as ex:
                last = f'{url}: {ex}'
                print('overpass failed -', last, flush=True)
        time.sleep(60)
    sys.exit('no Overpass mirror answered: ' + last)


def dp(pts, tol):
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    st = [(0, len(pts) - 1)]
    while st:
        a, b = st.pop()
        ax, ay, bx, by = pts[a][1] * KX, pts[a][0] * KY, pts[b][1] * KX, pts[b][0] * KY
        dx, dy = bx - ax, by - ay
        l2 = dx * dx + dy * dy
        best, bi = -1, -1
        for i in range(a + 1, b):
            px, py = pts[i][1] * KX, pts[i][0] * KY
            t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) if l2 else 0
            ex, ey = ax + t * dx - px, ay + t * dy - py
            d = ex * ex + ey * ey
            if d > best:
                best, bi = d, i
        if best > tol * tol:
            keep[bi] = True
            st += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]


def enc(pts):
    o, pa, po = [], 0, 0
    for la, lo in pts:
        a, b = round(la * 1e5), round(lo * 1e5)
        o += [a - pa, b - po]
        pa, po = a, b
    return o


def area_m2(r):
    s = 0
    for i in range(len(r)):
        j = i - 1
        s += (r[j][1] * KX) * (r[i][0] * KY) - (r[i][1] * KX) * (r[j][0] * KY)
    return abs(s / 2)


def g2p(g):
    return [(p['lat'], p['lon']) for p in g]


def stitch(lines):
    """member ways of a multipolygon, joined into closed rings"""
    rings, pool = [], [list(l) for l in lines]
    while pool:
        cur = pool.pop(0)
        guard = 0
        while cur[0] != cur[-1] and guard < 5000:
            guard += 1
            end, hit, rev = cur[-1], -1, False
            for i, p in enumerate(pool):
                if p[0] == end:
                    hit = i; break
                if p[-1] == end:
                    hit, rev = i, True; break
            if hit < 0:
                break
            nx = pool.pop(hit)
            if rev:
                nx.reverse()
            cur += nx[1:]
        if len(cur) >= 4:
            rings.append(cur)
    return rings


def polys(els, tol, min_a):
    out = []
    for el in els:
        rings = []
        if el['type'] == 'way' and len(el.get('geometry') or []) >= 4:
            rings = [g2p(el['geometry'])]
        elif el['type'] == 'relation':
            rings = stitch([g2p(m['geometry']) for m in el.get('members', []) if m.get('type') == 'way' and m.get('geometry')])
        keep = []
        for r in rings:
            if area_m2(r) < min_a:
                continue
            s = dp(r, tol)
            if len(s) >= 4:
                keep.append(enc(s))
        if keep:
            out.append(keep)
    return out


def center(el):
    if 'lat' in el:
        return el['lat'], el['lon']
    g = el.get('geometry') or [p for m in el.get('members', []) for p in (m.get('geometry') or [])]
    if not g:
        b = el.get('bounds')
        return ((b['minlat'] + b['maxlat']) / 2, (b['minlon'] + b['maxlon']) / 2) if b else None
    return sum(p['lat'] for p in g) / len(g), sum(p['lon'] for p in g) / len(g)


def main():
    area = sys.argv[1]
    if area not in AREAS:
        sys.exit('unknown area')
    s, w, n, e = AREAS[area]['box']
    vb = AREAS[area]['villages']
    B = f'{s},{w},{n},{e}'
    q = lambda body: f'[out:json][timeout:180];({body});out geom;'

    def in_v(la, lo):
        return any(b[0] <= la <= b[2] and b[1] <= lo <= b[3] for b in vb)

    raw = {
        'points': post(q(f'node["natural"~"^(peak|saddle)$"]["name"]({B});node["mountain_pass"="yes"]["name"]({B});'
                         f'node["place"~"^(village|hamlet|locality|isolated_dwelling|town)$"]["name"]({B});node["aerialway"="station"]["name"]({B});')),
        'huts': post(q(f'nwr["tourism"="alpine_hut"]({B});nwr["amenity"~"^(restaurant|bar|cafe)$"]["name"]({B});')),
        'water': post(q(f'way["natural"="water"]({B});relation["natural"="water"]({B});way["landuse"="reservoir"]({B});')),
        'glacier': post(q(f'way["natural"="glacier"]({B});relation["natural"="glacier"]({B});')),
        'forest': post(q(f'way["natural"="wood"]({B});relation["natural"="wood"]({B});way["landuse"="forest"]({B});relation["landuse"="forest"]({B});')),
        'rivers': post(q(f'way["waterway"~"^(river|stream)$"]({B});')),
        'rock': post(q(f'way["natural"~"^(bare_rock|scree)$"]({B});relation["natural"~"^(bare_rock|scree)$"]({B});')),
        'buildings': post(q(''.join(f'way["building"]({b[0]},{b[1]},{b[2]},{b[3]});' for b in vb))),
    }
    # the lift stations' buildings out on the mountain (30.11): the buildings
    # within about 60 m of every lift end, from the router's raw data
    ends = set()
    try:
        # a part with no router data of its own (south: Torgnon, Chamois) is
        # in Cervinia's; only the lift ends inside the part's box
        import os
        rf = f'data/ski-raw-{area}.json' if os.path.exists(f'data/ski-raw-{area}.json') else 'data/ski-raw-cervinia.json'
        for el in json.load(open(rf, encoding='utf-8'))['elements']:
            g = el.get('geometry') or []
            if el.get('type') == 'way' and (el.get('tags') or {}).get('aerialway') and len(g) > 1:
                for p in (g[0], g[-1]):
                    if s <= p['lat'] <= n and w <= p['lon'] <= e:
                        ends.add((round(p['lat'], 4), round(p['lon'], 4)))
    except FileNotFoundError:
        pass
    d = 0.0007
    raw['stations'] = post(q(''.join(f'way["building"]({a - d:.4f},{b - d * 1.4:.4f},{a + d:.4f},{b + d * 1.4:.4f});'
                                     for a, b in sorted(ends)))) if ends else []
    raw['stations'] = [el for el in raw['stations'] if center(el) and not in_v(*center(el))]
    pts, seen = [], set()

    def add(k, t, la, lo):
        nm = (t.get('name:he') if AREAS[area].get('he') else None) or t.get('name')
        if not nm:
            return
        key = (k, nm, round(la * 300), round(lo * 300))
        if key in seen:
            return
        seen.add(key)
        try:
            ele = round(float(str(t.get('ele', '')).replace(',', '.')))
        except ValueError:
            ele = None
        pts.append([k, nm, ele, round(la, 5), round(lo, 5)])

    for el in raw['points']:
        t = el.get('tags', {})
        k = ('p' if t.get('natural') == 'peak' else 's' if t.get('natural') == 'saddle' or t.get('mountain_pass') == 'yes'
             else 'st' if t.get('aerialway') == 'station' else 'v' if t.get('place') in ('village', 'town')
             else 'h' if t.get('place') else None)
        if k:
            add(k, t, el['lat'], el['lon'])
    for el in raw['huts']:
        t, c = el.get('tags', {}), center(el)
        if not c:
            continue
        if t.get('tourism') == 'alpine_hut':
            add('hut', t, *c)
        elif t.get('amenity') in ('restaurant', 'bar', 'cafe') and not in_v(*c):
            add('r', t, *c)
    lines = {'river': [], 'stream': []}
    for el in raw['rivers']:
        t = el.get('tags', {})
        if not el.get('geometry'):
            continue
        sp = dp(g2p(el['geometry']), 4 if t.get('waterway') == 'river' else 6)
        if len(sp) >= 2:
            lines['river' if t.get('waterway') == 'river' else 'stream'].append(enc(sp))
    out = {
        'license': '© OpenStreetMap contributors, ODbL',
        'fetched': time.strftime('%Y-%m-%d', time.gmtime()),
        'bbox': [s, w, n, e],
        'points': pts,
        'areas': {'glacier': polys(raw['glacier'], 5, 2000), 'water': polys(raw['water'], 3, 100),
                  'forest': polys(raw['forest'], 6, 2500), 'rock': polys(raw['rock'], 8, 8000)},
        'lines': lines,
        'buildings': [p[0] for p in polys(raw['buildings'], 1.5, 12)],
        'stations': [p[0] for p in polys(raw['stations'], 1.0, 4)],
    }
    with open(f'data/basemap-{area}.json', 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print(len(pts), 'points;', {k: len(v) for k, v in out['areas'].items()}, 'areas;',
          {k: len(v) for k, v in lines.items()}, 'lines;', len(out['buildings']), 'buildings')


if __name__ == '__main__':
    main()
