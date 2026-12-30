"""Macht aus der Bildvorlage die App-Symbole: fremde Logos weg, Ecken gefüllt, Größen für iPhone, Android und Computer.
Aufruf: python3 werkstatt/icon.py vorlage.jpg   (braucht pillow und numpy)
Die Koordinaten gelten für genau diese Vorlage mit 1254 x 1254 Pixeln. Die Vorlage selbst gehört nicht ins Repo: Sie zeigt fremde Marken."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ZIEL = Path(__file__).resolve().parent.parent / 'icons'
GELB = (253, 190, 14)
b = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float)
assert b.shape == (1254, 1254, 3), 'andere Vorlage: Koordinaten anpassen'
zufall = np.random.default_rng(1)


def senkrecht(x0, x1, y0, y1, korn):
    """Fläche von oben nach unten überblenden, der Grill behält so seine Streifen"""
    oben, unten = b[y0 - 4:y0, x0:x1].mean(0), b[y1:y1 + 4, x0:x1].mean(0)
    t = np.linspace(0, 1, y1 - y0)[:, None, None]
    b[y0:y1, x0:x1] = oben * (1 - t) + unten * t + zufall.normal(0, korn, (y1 - y0, x1 - x0, 1))


def zierstreifen(x0, x1, y0, y1, neigung):
    """Schriftzug: links und rechts davon den Streifen nehmen und schräg darüberziehen"""
    ys = np.arange(y0, y1)
    spalte = lambda x, v: np.stack([np.interp(ys + v, np.arange(1254), b[:, x - 1:x + 2, c].mean(1)) for c in range(3)], -1)
    neu = []
    for x in range(x0, x1):
        t = (x - x0) / (x1 - x0)
        neu.append(spalte(x0 - 3, -(x - x0 + 3) * neigung) * (1 - t) + spalte(x1 + 2, (x1 + 2 - x) * neigung) * t)
    b[y0:y1, x0:x1] = np.stack(neu, 1)


senkrecht(763, 803, 508, 547, 2)      # Hirsch im Kühlergrill
senkrecht(887, 901, 467, 475, .5)     # Typenschild
zierstreifen(925, 973, 448, 466, .075)  # Schriftzug auf der Haube
bild = Image.fromarray(np.clip(b, 0, 255).astype('uint8'))

# Außerhalb des gelben Rahmens ist die Vorlage schwarz. Von den Ecken her suchen, wo der Rahmen beginnt.
grau = Image.fromarray(((b.max(2) > 90) * 255).astype('uint8')).copy()
for e in ((0, 0), (1253, 0), (0, 1253), (1253, 1253)):
    ImageDraw.floodfill(grau, e, 128)
form = Image.fromarray(((np.asarray(grau) != 128) * 255).astype('uint8')).filter(ImageFilter.MinFilter(7)).filter(ImageFilter.GaussianBlur(1.2))
kasten = form.point(lambda x: 255 * (x > 127)).getbbox()
frei = bild.convert('RGBA')
frei.putalpha(form)
frei = frei.crop(kasten)


def auf(anteil, n):
    """Motiv auf gelbem Grund, damit runde und eckige Zuschnitte im Rahmen enden"""
    g = Image.new('RGBA', (1254, 1254), (*GELB, 255))
    m = round(1254 * anteil)
    g.alpha_composite(frei.resize((m, m), Image.LANCZOS), ((1254 - m) // 2,) * 2)
    return g.convert('RGB').resize((n, n), Image.LANCZOS)


auf(1, 180).save(ZIEL / 'feld-180.png', optimize=True)  # iPhone rundet selbst ab
for n in (192, 512):
    frei.resize((n, n), Image.LANCZOS).save(ZIEL / f'feld-{n}.png', optimize=True)
auf(.67, 512).save(ZIEL / 'feld-android.png', optimize=True)  # Android schneidet bis zu 10 % Rand weg
