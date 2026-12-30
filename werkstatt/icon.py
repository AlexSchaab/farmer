"""Baut die App-Symbole als 3D-Szene: Schlepper auf der vermessenen Fläche, davor die Markierung, dahinter die Abendsonne.
Braucht Blender als Python-Paket: pip install bpy pillow, dann python werkstatt/icon.py
Zum Probieren: python werkstatt/icon.py probe.png 512 24 (Datei, Pixel, Feinheit)
Der Schlepper ist frei gestaltet und trägt bewusst kein Markenzeichen."""
import math, sys, tempfile
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector
from PIL import Image, ImageChops, ImageDraw, ImageFilter

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x < .04045 else ((x + .055) / 1.055) ** 2.4 for x in c] + [1]


def stoff(name, farbe, rau=.35, metall=0, licht=0, lack=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF'].inputs
    b['Base Color'].default_value = lin(farbe)
    b['Roughness'].default_value = rau
    b['Metallic'].default_value = metall
    b['Coat Weight'].default_value = lack
    b['Coat Roughness'].default_value = .08
    if licht:
        b['Emission Color'].default_value = lin(farbe)
        b['Emission Strength'].default_value = licht
    return m


GRUEN = stoff('gruen', '#1f8a3c', .3, lack=.8)
GELB = stoff('gelb', '#ffc91f', .35, lack=.4)
REIFEN = stoff('reifen', '#1c2024', .62)
DUNKEL = stoff('dunkel', '#15191c', .4)
GLAS = stoff('glas', '#2f7391', .08, .45, lack=1)
LAMPE = stoff('lampe', '#fff1c4', licht=9)
RUNDUM = stoff('rundum', '#ff7a08', licht=1.6)
LINIE = stoff('linie', '#ffffff', licht=1.0)
PIN = stoff('pin', '#ee3300', .35, lack=1)
STEIN = stoff('stein', '#a9a49b', .7)


def netz(name, punkte, flaechen, m, fase=0, stufen=4, glatt=True):
    n = bpy.data.meshes.new(name)
    n.from_pydata(punkte, [], flaechen)
    n.validate()
    o = bpy.data.objects.new(name, n)
    S.collection.objects.link(o)
    n.materials.append(m)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent()
    bpy.ops.object.mode_set(mode='OBJECT')
    o.select_set(False)
    if fase:
        b = o.modifiers.new('fase', 'BEVEL')
        b.width, b.segments, b.limit_method, b.angle_limit = fase, stufen, 'ANGLE', math.radians(28)
    if glatt:
        for p in n.polygons:
            p.use_smooth = True
        if fase:
            o.modifiers.new('normalen', 'WEIGHTED_NORMAL')
    return o


def profil(name, seite, breite, m, fase=.05, y=0):
    """Seitenansicht (x, z) auf die Breite ausgezogen. breite darf von (x, z) abhängen."""
    b = breite if callable(breite) else lambda x, z: breite
    k = len(seite)
    p = [(x, y - b(x, z) / 2, z) for x, z in seite] + [(x, y + b(x, z) / 2, z) for x, z in seite]
    return netz(name, p, [tuple(range(k)), tuple(range(k, 2 * k))] + [(i, (i + 1) % k, (i + 1) % k + k, i + k) for i in range(k)], m, fase)


def kasten(name, mitte, masse, m, fase=.03):
    (x, y, z), (a, b, c) = mitte, masse
    return profil(name, [(x - a / 2, z - c / 2), (x + a / 2, z - c / 2), (x + a / 2, z + c / 2), (x - a / 2, z + c / 2)], b, m, fase, y)


def dreh(name, kontur, ort, m, achse='y', n=96):
    """Drehkörper: kontur aus (radius, längs)"""
    p, f, k = [], [], len(kontur)
    for i in range(n):
        a = 2 * math.pi * i / n
        for r, l in kontur:
            q = (r * math.cos(a), l, r * math.sin(a)) if achse == 'y' else (r * math.cos(a), r * math.sin(a), l)
            p.append(tuple(q[j] + ort[j] for j in range(3)))
        f += [(i * k + j, i * k + j + 1, (i + 1) % n * k + j + 1, (i + 1) % n * k + j) for j in range(k - 1)]
    return netz(name, p, f, m)


def rohr(name, punkte, r, m, zu=False):
    c = bpy.data.curves.new(name, 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.use_fill_caps = '3D', r, 6, True
    s = c.splines.new('POLY')
    s.points.add(len(punkte) - 1)
    for q, p in zip(s.points, punkte):
        q.co = (*p, 1)
    s.use_cyclic_u = zu
    o = bpy.data.objects.new(name, c)
    c.materials.append(m)
    S.collection.objects.link(o)
    return o


def kugel(ort, r, m, z=1):
    k = [(r * math.sin(math.pi * i / 24), -r * z * math.cos(math.pi * i / 24)) for i in range(25)]
    return dreh('kugel', k, ort, m, 'z', 48)


def rad(x, y, r, b, stollen):
    aussen = -1 if y < 0 else 1
    h = b / 2
    dreh('reifen', [(r * .60, -h * .8), (r * .72, -h), (r * .86, -h * .98), (r * .93, -h * .8), (r * .95, 0), (r * .93, h * .8), (r * .86, h * .98), (r * .72, h), (r * .60, h * .8)], (x, y, r), REIFEN)
    for i in range(stollen):  # Pfeilprofil
        for s in (-1, 1):
            a0 = 2 * math.pi * (i + (.5 if s > 0 else 0)) / stollen
            p = []
            for t, w, tief in ((0.02, 0, 0), (.62, .55, 0), (1.03, .8, .13)):
                for ra in (r * .9 - tief * r, r * (1.0 - tief)):
                    for d in (-.17, .17):
                        a = a0 + (w + d) * 2 * math.pi / stollen * .8
                        p.append((x + ra * math.cos(a), y + s * h * t, r + ra * math.sin(a)))
            f = [(0, 1, 3, 2), (8, 9, 11, 10)]
            for j in (0, 4):
                f += [(j, j + 1, j + 5, j + 4), (j + 2, j + 3, j + 7, j + 6), (j, j + 2, j + 6, j + 4), (j + 1, j + 3, j + 7, j + 5)]
            netz('stollen', p, f, REIFEN, r * .018, 2)
    q = aussen * h
    dreh('felge', [(r * .635, q * .7), (r * .635, q * .92), (r * .60, q * .95), (r * .56, q * .8), (r * .52, q * .35), (r * .30, q * .25), (r * .24, q * .55), (r * .17, q * .66), (.001, q * .68)], (x, y, r), GELB)
    for i in range(8):
        a = 2 * math.pi * i / 8
        kugel((x + r * .39 * math.cos(a), y + q * .33, r + r * .39 * math.sin(a)), r * .032, DUNKEL)


def schlepper():
    # vorn ist -x
    for y in (-1, 1):
        rad(1.25, y * 1.02, 1.06, .66, 18)
        rad(-1.5, y * .98, .76, .52, 16)
        # Kotflügel hinten und vorn
        for x, r, rr, b, a0, a1, m in ((1.25, 1.06, 1.17, .62, 12, 168, GRUEN), (-1.5, .76, .86, .5, 28, 150, DUNKEL)):
            w = [math.radians(a0 + (a1 - a0) * i / 28) for i in range(29)]
            profil('kotfluegel', [(x + rr * math.cos(a), r + rr * math.sin(a)) for a in w] + [(x + (rr + .07) * math.cos(a), r + (rr + .07) * math.sin(a)) for a in reversed(w)], b, m, .025, y * (1.0 if x > 0 else .98))
    # Rumpf
    kasten('rumpf', (-.2, 0, .82), (3.0, .62, .5), DUNKEL, .06)
    kasten('achse', (-1.5, 0, .76), (.3, 1.5, .24), DUNKEL, .05)
    kasten('hinterachse', (1.25, 0, 1.06), (.5, 1.6, .5), DUNKEL, .08)
    # Haube
    hb = lambda x, z: (.86 + .14 * (x + 2.4) / 2.4) * (1 if z < 1.7 else .84)
    profil('haube', [(-2.42, 1.0), (-2.5, 1.35), (-2.36, 1.68), (-1.9, 1.86), (.1, 2.06), (.1, 1.0)], hb, GRUEN, .1)
    profil('grill', [(-2.53, 1.02), (-2.585, 1.33), (-2.52, 1.5), (-2.1, 1.5), (-2.1, 1.02)], .66, DUNKEL, .05)
    for i in range(4):
        kasten('lamelle', (-2.57 + abs(i - 2) * .004, 0, 1.08 + i * .075), (.03, .5, .018), REIFEN, .006)
    for y in (-1, 1):
        profil('streifen', [(-2.12, 1.6), (.02, 1.78), (.02, 1.64), (-1.95, 1.49)], .03, GELB, .01, y * .485)
        for i in range(4):
            x = -1.55 + i * .2
            profil('luft', [(x, 1.08), (x + .1, 1.08), (x + .16, 1.4), (x + .06, 1.4)], .03, DUNKEL, .01, y * (.455 + .012 * i))
        profil('scheinwerfer', [(-2.55, 1.545), (-2.46, 1.66), (-2.2, 1.68), (-2.2, 1.545)], .29, LAMPE, .035, y * .235)
    kasten('gewicht', (-2.62, 0, .82), (.34, .8, .34), GRUEN, .07)
    # Kabine
    kb = lambda x, z: 1.36 + .12 * (z - 1.3)
    profil('kabine', [(.02, 1.35), (.16, 2.88), (1.66, 2.88), (1.78, 1.9), (1.5, 1.35)], kb, GLAS, .06)
    for y in (-1, 1):
        s = lambda x, z: (x, y * (kb(x, z) / 2 - .005), z)
        for a, b in (((.02, 1.35), (.16, 2.9)), ((.98, 1.4), (1.0, 2.9)), ((1.78, 1.9), (1.66, 2.9))):
            rohr('holm', [s(*a), s(*b)], .045, DUNKEL)
        rohr('spiegelarm', [(.12, y * .78, 2.62), (-.12, y * 1.12, 2.62), (-.12, y * 1.16, 2.5)], .024, DUNKEL)
        kasten('spiegel', (-.12, y * 1.18, 2.34), (.09, .24, .4), DUNKEL, .04)
        for i in range(3):
            kasten('stufe', (.1, y * .82, .55 + i * .27), (.36, .34, .05), DUNKEL, .015)
        for v in (.24, .54):
            kasten('arbeitslicht', (-.1, y * v, 2.99), (.06, .22, .11), LAMPE, .025)
    kasten('unterbau', (.75, 0, 1.3), (1.5, 1.3, .3), GRUEN, .06)
    profil('dach', [(-.1, 2.88), (-.08, 3.06), (.2, 3.17), (1.5, 3.17), (1.84, 3.04), (1.84, 2.88)], 1.62, GRUEN, .08)
    dreh('auspuff', [(.001, 1.9), (.075, 1.9), (.075, 2.72), (.05, 2.9), (.04, 2.9), (.04, 2.6)], (-.18, -.52, 0), DUNKEL, 'z', 32)
    dreh('fuss', [(.1, 3.12), (.1, 3.2), (.001, 3.2)], (.35, -.55, 0), DUNKEL, 'z', 32)
    kugel((.35, -.55, 3.28), .1, RUNDUM, 1.35)


def boden():
    """Fahrgassen als weiche Wellen, abwechselnd hell und dunkel, dahinter Hügel."""
    m = stoff('wiese', '#4f9a2e', .75)
    nt = m.node_tree
    k, l = nt.nodes, nt.links
    geo, sep, sin, ramp = k.new('ShaderNodeNewGeometry'), k.new('ShaderNodeSeparateXYZ'), k.new('ShaderNodeMath'), k.new('ShaderNodeValToRGB')
    mul = k.new('ShaderNodeMath')
    mul.operation, sin.operation = 'MULTIPLY', 'SINE'
    mul.inputs[1].default_value = math.pi / 1.1
    l.new(geo.outputs['Position'], sep.inputs[0]); l.new(sep.outputs['Y'], mul.inputs[0]); l.new(mul.outputs[0], sin.inputs[0]); l.new(sin.outputs[0], ramp.inputs[0])
    e = ramp.color_ramp.elements
    e[0].position, e[1].position = .0, .25
    e[0].color, e[1].color = lin('#3a8a2c'), lin('#86ba34')
    l.new(ramp.outputs[0], k['Principled BSDF'].inputs['Base Color'])
    ny, nx = 1650, 40
    p = [(-14 + 114 * i / nx, -35 + 110 * j / ny, .035 * math.cos((-35 + 110 * j / ny) * math.pi / .55) - .035) for i in range(nx + 1) for j in range(ny + 1)]
    netz('wiese', p, [(i * (ny + 1) + j, i * (ny + 1) + j + 1, (i + 1) * (ny + 1) + j + 1, (i + 1) * (ny + 1) + j) for i in range(nx) for j in range(ny)], m)
    for x, y, r, h, f in ((74, 22, 30, 3.6, '#4d9460'), (84, 48, 34, 5.6, '#7fa08c'), (60, 70, 30, 3.6, '#5b9a68')):
        o = kugel((x, y, -1), r, stoff('huegel', f, .9), h / r)


def pin(x, y, h=1.5, r=.56, richtung=0):
    """Flache, dicke Kartenmarkierung, die zur Kamera schaut"""
    w = math.asin(r / h)
    aussen = [(0, 0)] + [(r * math.cos(a), h + r * math.sin(a)) for a in (-w + (math.pi + 2 * w) * i / 72 for i in range(73))]
    c = bpy.data.curves.new('pin', 'CURVE')
    c.dimensions, c.fill_mode, c.extrude, c.bevel_depth, c.bevel_resolution = '2D', 'BOTH', .1, .07, 6
    loch = [(r * .42 * math.cos(-2 * math.pi * i / 64), h + r * .42 * math.sin(-2 * math.pi * i / 64)) for i in range(64)]
    for q in (aussen, loch):
        s = c.splines.new('POLY')
        s.points.add(len(q) - 1)
        for a, b in zip(s.points, q):
            a.co = (*b, 0, 1)
        s.use_cyclic_u = True
    o = bpy.data.objects.new('pin', c)
    c.materials.append(PIN)
    o.location, o.rotation_euler = (x, y, .42), (math.pi / 2, 0, richtung)
    S.collection.objects.link(o)


def stein(x, y):
    """Kantiger Feldstein: Kugel, an zufälligen Ebenen flach geschnitten"""
    z = np.random.default_rng(4)
    o = kugel((0, 0, 0), .46, STEIN)
    ebenen = z.normal(size=(16, 3))
    ebenen /= np.linalg.norm(ebenen, axis=1)[:, None]
    for v in o.data.vertices:
        p = np.array(v.co)
        for e in ebenen:
            p = p - e * max(0, p @ e - .36)
        v.co = p * (1.25, 1.0, .8)
    for p in o.data.polygons:
        p.use_smooth = False
    o.location = (x, y, .2)


def flaeche(ecken):
    rohr('grenze', [(x, y, .07) for x, y in ecken], .055, LINIE, True)
    for x, y in ecken:
        dreh('ecke', [(.2, 0), (.27, 0), (.29, .06), (.27, .12), (.2, .12), (.18, .06), (.2, 0)], (x, y, .05), LINIE, 'z', 48)
        kugel((x, y, .1), .1, LINIE)
        for a in range(4):  # Fadenkreuz wie beim Vermessen
            u, v = math.cos(a * math.pi / 2), math.sin(a * math.pi / 2)
            rohr('kreuz', [(x + u * .25, y + v * .25, .1), (x + u * .48, y + v * .48, .1)], .035, LINIE)


def licht(name, ort, ziel, farbe, staerke, groesse):
    d = bpy.data.lights.new(name, 'AREA')
    d.energy, d.size, d.color = staerke, groesse, lin(farbe)[:3]
    o = bpy.data.objects.new(name, d)
    o.location = ort
    o.rotation_euler = (Vector(ziel) - Vector(ort)).to_track_quat('-Z', 'Y').to_euler()
    S.collection.objects.link(o)


SONNE = (.30, .755)  # im Bild, von links und unten


def himmel():
    w = bpy.data.worlds.new('himmel')
    S.world = w
    w.use_nodes = True
    k, l = w.node_tree.nodes, w.node_tree.links
    co, sep, ramp = k.new('ShaderNodeTexCoord'), k.new('ShaderNodeSeparateXYZ'), k.new('ShaderNodeValToRGB')
    l.new(co.outputs['Generated'], sep.inputs[0]); l.new(sep.outputs['Z'], ramp.inputs[0])
    r = ramp.color_ramp
    for pos, f in ((.0, '#ffb14a'), (.12, '#ff9a55'), (.35, '#6a7fb0'), (1, '#1c3f78')):
        e = r.elements.new(pos); e.color = lin(f)
    r.elements.remove(r.elements[0])
    l.new(ramp.outputs[0], k['Background'].inputs[0])
    k['Background'].inputs[1].default_value = .9


def verlauf(n):
    """Himmel hinter der Szene, mit Sonne"""
    y, x = np.mgrid[0:n, 0:n] / n
    h = 1 - y
    st = [(.60, '#ffd060'), (.70, '#ffab45'), (.80, '#f57f55'), (.91, '#8d5a92'), (1.0, '#3a4488')]
    b = np.stack([np.interp(h, [s[0] for s in st], [int(s[1][i:i + 2], 16) / 255 for s in st]) for i in (1, 3, 5)], -1)
    d = np.hypot(x - SONNE[0], h - SONNE[1])
    glut = np.exp(-(d / .17) ** 2)[..., None] * .55 + np.exp(-(d / .42) ** 2)[..., None] * .22
    b = b + (np.array([1, .86, .5]) - b) * np.clip(glut, 0, 1)
    s = np.clip((.083 - d) * n / 2 + .5, 0, 1)[..., None]
    return b * (1 - s) + np.array([1, .97, .82]) * s


def bild(pixel, feinheit, zoom=1):
    S.render.engine = 'CYCLES'
    S.cycles.samples, S.cycles.use_denoising = feinheit, True
    S.render.resolution_x = S.render.resolution_y = pixel
    S.render.film_transparent = True
    S.view_settings.view_transform = 'Khronos PBR Neutral'
    S.view_settings.exposure = -.1
    S.camera.data.lens = 73 * zoom
    f = Path(tempfile.mkdtemp()) / 'szene.png'
    S.render.image_settings.color_mode = 'RGBA'
    S.render.filepath = str(f)
    bpy.ops.render.render(write_still=True)
    r = np.asarray(Image.open(f).convert('RGBA')) / 255
    a = r[..., 3:]
    v = Image.fromarray((np.clip(r[..., :3] * a + verlauf(pixel) * (1 - a), 0, 1) * 255).astype('uint8'))
    # Lichter leuchten weich nach
    hell = v.point(lambda x: max(0, x - 205) * 5).filter(ImageFilter.GaussianBlur(pixel * .022))
    return ImageChops.screen(v, hell.point(lambda x: int(x * .38)))


def rund(b, radius=.225):
    n = b.width
    m = Image.new('L', (n * 4, n * 4))
    ImageDraw.Draw(m).rounded_rectangle((0, 0, n * 4 - 1, n * 4 - 1), n * 4 * radius, fill=255)
    b = b.convert('RGBA')
    b.putalpha(m.resize((n, n), Image.LANCZOS))
    return b


def szene():
    schlepper()
    boden()
    flaeche([(-4.9, -1.9), (4.6, -1.9), (4.6, 2.3), (-4.9, 2.3)])
    stein(-3.6, .95)
    pin(-3.6, .95, richtung=math.radians(-52))
    himmel()
    c = bpy.data.cameras.new('kamera')
    k = bpy.data.objects.new('kamera', c)
    k.location = (-11.5, -8.6, 3.3)
    k.rotation_euler = (Vector((-1.05, .35, 1.5)) - k.location).to_track_quat('-Z', 'Y').to_euler()
    S.collection.objects.link(k)
    S.camera = k
    licht('haupt', (-9, -7, 9), (0, 0, 1), '#fff0d8', 2200, 5)
    licht('sonne', (9, 9, 5), (0, 0, 1.5), '#ffa04a', 3000, 3)
    licht('kante', (3, -10, 4), (0, 0, 1.5), '#9fc4ff', 500, 4)


if __name__ == '__main__':
    szene()
    if len(sys.argv) > 1:
        bild(int(sys.argv[2]), int(sys.argv[3])).save(sys.argv[1])
    else:
        ziel = Path(__file__).parent.parent / 'icons'
        voll = bild(1024, 48)
        klein = lambda b, n: b.resize((n, n), Image.LANCZOS)
        klein(voll, 180).save(ziel / 'schlepper-180.png', optimize=True)  # iPhone rundet selbst ab
        for n in (192, 512):
            klein(rund(voll), n).save(ziel / f'schlepper-{n}.png', optimize=True)
        klein(bild(1024, 48, .74), 512).save(ziel / 'schlepper-android.png', optimize=True)  # Android schneidet bis zu 10 % Rand weg
