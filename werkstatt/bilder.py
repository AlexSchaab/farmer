"""Macht aus den zwei Schlepperfotos die Ebenen der Startseite: freigestellter Schlepper und Wolken.
Aufruf: python3 werkstatt/bilder.py tagfoto.jpg abendfoto.jpg   (braucht opencv-python-headless und numpy)
Die Originale gehören nicht ins Repo: Sie zeigen ein Kennzeichen und können Standortdaten enthalten.
Die Koordinaten unten gelten für genau diese beiden Fotos, auf 1200 x 1600 verkleinert."""
import sys
from pathlib import Path
import cv2
import numpy as np

W, H = 1200, 1600
ZIEL = Path(__file__).resolve().parent.parent / 'bilder'
Y, X = np.mgrid[0:H, 0:W]


def flaeche(punkte):
    m = np.zeros((H, W), np.uint8)
    cv2.fillPoly(m, [np.array(punkte, np.int32)], 1)
    return m > 0


def gefuehrt(bild, maske, r, eps):
    """Kante der Maske an die Bildkante schmiegen (guided filter)"""
    b = lambda x: cv2.blur(x, (r, r))
    mi, mp = b(bild), b(maske)
    a = (b(bild * maske) - mi * mp) / (b(bild * bild) - mi * mi + eps)
    return b(a) * bild + b(mp - a * mi)


def freistellen(m, himmel, klein, fest):
    n, l, st, _ = cv2.connectedComponentsWithStats(himmel.astype(np.uint8))
    a = 1 - np.isin(l, [j for j in range(1, n) if st[j, 4] > klein]).astype(np.float32)
    a[fest] = 1
    n, l, st, _ = cv2.connectedComponentsWithStats((a > .5).astype(np.uint8))
    a = np.isin(l, [j for j in range(1, n) if st[j, 4] > 3000]).astype(np.float32)
    g = cv2.cvtColor(m, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    s = np.clip((gefuehrt(g, a, 5, 1e-4) - .15) / .75, 0, 1)
    s[fest & (a > .5)] = np.maximum(s, a)[fest & (a > .5)]
    return s


def entsaeumen(m, a):
    """Himmelsfarbe aus den Randpixeln nehmen, sonst bleibt ein heller Saum"""
    kern = (a > .97).astype(np.float32)
    f = m.astype(np.float32)
    w = cv2.GaussianBlur(kern, (0, 0), 2.5)[..., None]
    innen = cv2.GaussianBlur(f * kern[..., None], (0, 0), 2.5) / np.maximum(w, 1e-3)
    return np.where((kern[..., None] < 1) & (w > .02), innen, f)


def veredeln(m, kontrast, satt):
    """Mehr Zeichnung und Farbe, Schatten im Grundton der App (#1a211f)"""
    lab = cv2.cvtColor(np.clip(m, 0, 255).astype(np.uint8), cv2.COLOR_BGR2LAB)
    lab[..., 0] = cv2.createCLAHE(kontrast, (6, 8)).apply(lab[..., 0])
    f = cv2.cvtColor(lab, cv2.COLOR_LAB2BGR).astype(np.float32) / 255
    grau = f.mean(2, keepdims=True)
    f = np.clip(grau + (f - grau) * satt, 0, 1)
    f = f * f * (3 - 2 * f) * .45 + f * .55
    grund = np.array([0x1f, 0x21, 0x1a], np.float32) / 255
    f = f + grund * .55 * (1 - grau) ** 4
    weich = cv2.GaussianBlur(f, (0, 0), 1.1)
    return np.clip(f + (f - weich) * .5, 0, 1) * 255


def schreibe(name, m, a, unten):
    ZIEL.mkdir(exist_ok=True)
    aus = np.dstack([np.clip(m, 0, 255), a * 255]).round().astype(np.uint8)[:unten]
    aus[aus[..., 3] == 0] = 0
    cv2.imwrite(str(ZIEL / name), aus, [cv2.IMWRITE_WEBP_QUALITY, 80])  # nur Pixel, keine Metadaten


tag, abend = (cv2.imread(p) for p in sys.argv[1:3])

# Kennzeichen und Typenschild überdecken, in voller Auflösung und mit fester Farbe: nichts bleibt lesbar oder rückrechenbar
for punkte, farbe in (([(1049, 1370), (1153, 1362), (1151, 1446), (1060, 1452), (1049, 1423)], (208, 200, 196)), ([(424, 522), (583, 568), (583, 612), (424, 562)], (70, 88, 104))):
    cv2.fillPoly(abend, [np.array(punkte, np.int32)], farbe, cv2.LINE_AA)
tag, abend = (cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA) for m in (tag, abend))

b, g, r = (tag[..., i].astype(int) for i in range(3))
v = tag.max(2)
kante = np.interp(X[0], [0, 150, 250, 298, 299, 640, 845, 971, 1200], [500, 590, 660, 700, 903, 911, 926, 946, 1001])
himmel = (v > 135) & (b >= g - 6) & (Y <= kante) & ((Y < 700) | (X > 303 + (Y - 700) * .15))
fest = (np.hypot(X - 325, Y - 632) < 24) | (np.hypot(X - 350, Y - 669) < 26)
a = freistellen(tag, himmel, 60, fest)
fein = veredeln(entsaeumen(cv2.bilateralFilter(tag, 5, 18, 3), a), 1.6, 1.22)
hirsch = flaeche([(850, 805), (1000, 805), (1000, 930), (955, 938), (850, 922)])  # dünnes Blech, die Kantenglättung frisst es sonst auf
a[hirsch] = np.clip((205 - tag.max(2).astype(int)) / 45, 0, 1)[hirsch] * (Y < kante)[hirsch] + a[hirsch] * (Y >= kante)[hirsch]
fein[hirsch & (Y < kante)] = tag[hirsch & (Y < kante)] * .5
schreibe('tag.webp', fein, a, 1500)

# Wolken: weiß, je entsättigter der Himmel desto dichter. Hinter dem Schlepper weich aufgefüllt.
f = tag.astype(np.float32)
f = cv2.GaussianBlur(f, (0, 0), 2.5)
dicht = np.clip(1 - (f.max(2) - f.min(2)) / np.maximum(f.max(2), 1) / .34, 0, 1) * np.clip((f.max(2) - 150) / 90, 0, 1)
frei = cv2.erode((a < .02).astype(np.uint8), np.ones((41, 41))).astype(np.float32)
voll = cv2.GaussianBlur(dicht * frei, (0, 0), 70) / np.maximum(cv2.GaussianBlur(frei, (0, 0), 70), 1e-3)
frei = cv2.GaussianBlur(frei, (0, 0), 12)
dicht = (dicht * frei + voll * (1 - frei))[:900]
dicht = np.clip((dicht - .2) / .75, 0, 1) ** 1.25 * np.clip((900 - Y[:900]) / 250, 0, 1) * np.clip(np.minimum(X[:900], W - X[:900]) / 90, 0, 1)
wolken = np.dstack([np.full((900, W, 3), 255, np.uint8), (dicht * 255).astype(np.uint8)])
cv2.imwrite(str(ZIEL / 'wolken.webp'), cv2.resize(wolken, (900, 675), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 70])

b, g, r = (abend[..., i].astype(int) for i in range(3))
himmel = (b > r + 45) & (b > g + 12) & (abend.max(2) > 120) & (Y < 686)
fest = flaeche([(560, 436), (800, 436), (800, 680), (600, 680), (548, 560)]) | flaeche([(422, 212), (472, 224), (548, 440), (512, 450)])
a = freistellen(abend, himmel, 400, fest)
schreibe('abend.webp', veredeln(entsaeumen(abend, a), 2.0, 1.2), a, 1250)
