# assets/ の元画像から、android/ のアイコンと起動画面を各サイズで書き出す (Pillow が必要)
from glob import glob
from PIL import Image, ImageDraw
R = 'android/app/src/main/res/'
load = lambda n: Image.open('assets/' + n + '.png').convert('RGBA')
only, back, fore, splash = load('icon-only'), load('icon-background'), load('icon-foreground'), load('splash')
for f in glob(R + 'mipmap-*/*.png'):
    n = Image.open(f).size[0]
    if f.endswith('_background.png'): im = back.resize((n, n), 1)
    elif f.endswith('_foreground.png'): im = fore.resize((n, n), 1)
    else:
        im = only.resize((n, n), 1)
        m = Image.new('L', (n * 4, n * 4)); d = ImageDraw.Draw(m); b = (0, 0, n * 4 - 1, n * 4 - 1)
        d.ellipse(b, 255) if f.endswith('_round.png') else d.rounded_rectangle(b, n * 0.8, 255)
        im.putalpha(m.resize((n, n), 1))
    im.save(f, optimize=True)
for f in glob(R + 'drawable*/splash.png'):
    w, h = Image.open(f).size; s = max(w, h)
    im = splash.resize((s, s), 1).crop(((s - w) // 2, (s - h) // 2, (s - w) // 2 + w, (s - h) // 2 + h))
    im.convert('RGB').save(f, optimize=True)
