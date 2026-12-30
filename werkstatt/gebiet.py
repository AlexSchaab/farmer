"""Baut daten/gebiet.json: Karte und vorerkannte Felder für das Startgebiet, damit die App ohne Netz auskommt.

Quellen: Overture Maps (darin OpenStreetMap, ODbL) und Fields of The World 2025 (CC BY 4.0).
Aufruf: pip install pyarrow shapely && python werkstatt/gebiet.py
Neues Gebiet: RECHTECK ändern, neu bauen, dann node stempel.mjs.
Koordinaten im Ergebnis: Dezimeter um ORIGIN, als Differenzen. ORIGIN und Maßstab müssen zu js/geo.js passen.
"""
import json, math, os, pathlib
import pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as pafs, pyarrow.parquet as pq
import shapely
from shapely import STRtree
from shapely.geometry import box
from shapely.ops import unary_union

RECHTECK = (7.655, 50.505, 7.945, 50.625)  # Stockum-Püschen, Elbingen/Mähren, Roßbach, rundum etwa 2 km Luft
ORIGIN = (7.80, 50.565)
OVERTURE = '2026-12-16.0'
ZELLE = 1000  # Meter
HIER = pathlib.Path(__file__).parent
CACHE = HIER / 'cache'

p = math.radians(ORIGIN[1])
KX = 111412.84 * math.cos(p) - 93.5 * math.cos(3 * p)
KY = 111132.954 - 559.822 * math.cos(2 * p) + 1.175 * math.cos(4 * p)
meter = lambda g: shapely.transform(g, lambda c: (c - ORIGIN) * (KX, KY))


def lade(name, pfad, spalten=None):
    """Lädt nur den Ausschnitt und hebt ihn in werkstatt/cache auf."""
    CACHE.mkdir(exist_ok=True)
    datei = CACHE / f'{name}.parquet'
    if not datei.exists():
        s3 = pafs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY'))
        w, s, o, n = RECHTECK
        f = pc.field
        innen = (f('bbox', 'xmin') < o) & (f('bbox', 'xmax') > w) & (f('bbox', 'ymin') < n) & (f('bbox', 'ymax') > s)
        pq.write_table(ds.dataset(pfad, filesystem=s3, format='parquet').to_table(columns=spalten, filter=innen), datei)
    zeilen = pq.read_table(datei).to_pylist()
    for z in zeilen:
        z['g'] = shapely.make_valid(meter(shapely.from_wkb(z.pop('geometry'))))
    return zeilen


overture = lambda thema, typ, spalten: lade(typ, f'overturemaps-us-west-2/release/{OVERTURE}/theme={thema}/type={typ}/', ['id', 'geometry', *spalten])
RAHMEN = meter(box(*RECHTECK))


def flaechen(g):
    if g.geom_type == 'Polygon':
        return [g] if not g.is_empty else []
    return [q for t in getattr(g, 'geoms', []) for q in flaechen(t)]


def linien(g):
    if g.geom_type == 'LineString':
        return [g] if not g.is_empty else []
    return [q for t in getattr(g, 'geoms', []) for q in linien(t)]


def packe(punkte):
    """Dezimeter, erster Punkt absolut, danach Differenzen."""
    aus, lx, ly = [], 0, 0
    for x, y in punkte:
        x, y = round(x * 10), round(y * 10)
        aus += [x - lx, y - ly]
        lx, ly = x, y
    return aus


ring = lambda r: packe(list(r.coords)[:-1])

nutzung = overture('base', 'land_use', ['subtype', 'class'])
land = overture('base', 'land', ['subtype', 'class'])
wasser = overture('base', 'water', ['subtype', 'class'])
wege = overture('transportation', 'segment', ['subtype', 'class', 'names'])
haeuser = overture('buildings', 'building', [])
orte = overture('divisions', 'division', ['subtype', 'class', 'names'])
ftw = lade('ftw', 'us-west-2.opendata.source.coop/ftw/global-data-2e/vector/2025/zone=32/utm32.parquet', ['id', 'geometry', 'score'])

# ---- Felder: Luftbild-KI (FTW) als Grundlage, scharfe OSM-Grenzen, wo beide dasselbe Feld meinen, OSM in den Lücken ----
osm = [(q, z['class']) for z in nutzung if z['class'] in ('meadow', 'farmland', 'orchard') for q in flaechen(z['g'])]
osm += [(q, 'meadow') for z in land if z['class'] == 'grassland' for q in flaechen(z['g'])]
osm_baum = STRtree([q for q, _ in osm])
sperre = unary_union([z['g'] for z in nutzung if z['class'] in ('residential', 'industrial', 'commercial', 'cemetery', 'quarry', 'pitch', 'golf_course')]
                     + [z['g'].buffer(0) for z in land if z['class'] in ('forest', 'wood')])
ki = []
for z in ftw:
    if z['score'] < 25:
        continue
    for q in flaechen(z['g']):
        # Die KI lässt am Rand etwa ein halbes Satellitenpixel frei. 4 m nach außen, danach Treppchen glätten.
        q = q.buffer(4, join_style='mitre', mitre_limit=2).simplify(3)
        for t in flaechen(q):
            if t.area >= 1500 and t.intersection(sperre).area < .5 * t.area:
                ki.append(t)
ki_baum = STRtree(ki)
felder, ersetzt = [], set()
for q, art in osm:
    if q.area < 1000:
        continue
    treffer = [i for i in ki_baum.query(q) if ki[i].intersection(q).area > .3 * min(ki[i].area, q.area)]
    gleich = [i for i in treffer if ki[i].intersection(q).area / ki[i].union(q).area > .7]
    gedeckt = sum(ki[i].intersection(q).area for i in treffer) / q.area
    if gleich:
        felder.append((q, art)); ersetzt.update(gleich)
    elif gedeckt < .25 and q.area < 300_000 and q.intersection(sperre).area < .5 * q.area:
        felder.append((q, art))
for i, q in enumerate(ki):
    if i in ersetzt:
        continue
    art = max(((osm[j][0].intersection(q).area, osm[j][1]) for j in osm_baum.query(q)), default=(0, ''))
    felder.append((q, art[1] if art[0] > .4 * q.area else ''))
# Überlappungen: Das kleinere Feld gewinnt, damit ein Tipp eindeutig ist.
felder.sort(key=lambda f: f[0].area)
fertig, baumliste = [], []
gitter = {}
for q, art in felder:
    q = q.simplify(1.2)
    x0, y0, x1, y1 = q.bounds
    zellen = [(a, b) for a in range(int(x0 // 500), int(x1 // 500) + 1) for b in range(int(y0 // 500), int(y1 // 500) + 1)]
    nachbarn = {i for z in zellen for i in gitter.get(z, []) if fertig[i][0].intersects(q)}
    if nachbarn:
        q = q.difference(unary_union([fertig[i][0] for i in nachbarn]))
    for t in flaechen(q.buffer(-2).buffer(2, join_style='mitre', mitre_limit=2)):
        if t.area < 1500 or not t.intersects(RAHMEN):
            continue
        for z in zellen:
            gitter.setdefault(z, []).append(len(fertig))
        fertig.append((t.simplify(1), art))

# ---- Karte in Kacheln ----
x0, y0, x1, y1 = RAHMEN.bounds
karte = {}


def verteile(name, geometrien, linie=False, glatt=1.0, mindest=0):
    if not linie:  # verschmelzen, sonst stanzen sich überlappende Flächen beim Füllen gegenseitig aus
        geometrien = flaechen(unary_union([q for g in geometrien for q in flaechen(g)]))
    for g in geometrien:
        g = g.simplify(glatt)
        a, b, c, d = g.bounds
        for i in range(int(max(a, x0) // ZELLE), int(min(c, x1) // ZELLE) + 1):
            for j in range(int(max(b, y0) // ZELLE), int(min(d, y1) // ZELLE) + 1):
                # 1 m Überlappung, damit zwischen den Kacheln keine Haarlinien bleiben
                teil = g.intersection(box(i * ZELLE - 1, j * ZELLE - 1, (i + 1) * ZELLE + 1, (j + 1) * ZELLE + 1))
                ziel = karte.setdefault(f'{i},{j}', {}).setdefault(name, [])
                if linie:
                    ziel += [packe(q.coords) for q in linien(teil) if q.length > 2]
                else:
                    ziel += [[ring(q.exterior), *(ring(r) for r in q.interiors if shapely.Polygon(r).area > 100)] for q in flaechen(teil) if q.area > mindest]


def haus_kacheln():
    for z in haeuser:
        g, c = z['g'].simplify(.6), z['g'].centroid
        if RAHMEN.contains(c) and g.area > 20:
            karte.setdefault(f'{int(c.x // ZELLE)},{int(c.y // ZELLE)}', {}).setdefault('haus', []).extend([ring(q.exterior)] for q in flaechen(g))


verteile('ort', [z['g'] for z in nutzung if z['class'] in ('residential', 'industrial', 'commercial', 'retail', 'farmyard')], glatt=2)
verteile('wald', [z['g'] for z in land if z['class'] in ('forest', 'wood', 'scrub')], glatt=2, mindest=100)
verteile('wasser', [z['g'] for z in wasser if 'Polygon' in z['g'].geom_type])
verteile('bach', [z['g'] for z in wasser if z['class'] in ('river', 'stream', 'canal')], linie=True, glatt=1.5)
strassen = [z for z in wege if z['subtype'] == 'road']
gross = ('motorway', 'trunk', 'primary', 'secondary', 'tertiary')
klein = ('residential', 'unclassified', 'living_street', 'service')
verteile('gross', [z['g'] for z in strassen if z['class'] in gross], linie=True)
verteile('klein', [z['g'] for z in strassen if z['class'] in klein], linie=True)
verteile('feldweg', [z['g'] for z in strassen if z['class'] in ('track', 'path')], linie=True, glatt=1.5)
haus_kacheln()

namen = [[z['names']['primary'], round(z['g'].x), round(z['g'].y), int(z['class'] in ('town', 'city'))] for z in orte
         if z['g'].geom_type == 'Point' and RAHMEN.buffer(1500).contains(z['g']) and z['class'] in ('village', 'town', 'city')]
namen = [list(n) for n in dict.fromkeys(map(tuple, namen))]
aus = {
    'stand': OVERTURE, 'origin': ORIGIN, 'zelle': ZELLE, 'rahmen': [round(v) for v in RAHMEN.bounds], 'orte': namen,
    'felder': [[{'meadow': 1, 'farmland': 2, 'orchard': 3}.get(a, 0), ring(q.exterior)] for q, a in fertig], 'karte': karte,
}
ziel = HIER.parent / 'daten' / 'gebiet.json'
ziel.write_text(json.dumps(aus, ensure_ascii=False, separators=(',', ':')))
print(len(fertig), 'Felder,', round(sum(q.area for q, _ in fertig) / 1e4), 'ha,', len(karte), 'Kacheln,', len(namen), 'Orte,', ziel.stat().st_size // 1024, 'KB')
