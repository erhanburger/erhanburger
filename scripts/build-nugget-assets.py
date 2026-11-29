"""Builds nugget variants and the 6/9 piece option tiles from the approved
nugget photo (charcoal-demo/assets/menu/nugget.webp). Pillow and NumPy only.

Variants: the same nugget gently re-shaped with a random mesh warp, turned
over or not, and re-lit with a soft light gradient, so a tray of them does not
read as one picture repeated. Run from the repository root.
"""
import math, random
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter, ImageEnhance, ImageOps

ROOT = Path('charcoal-demo/assets')
OUT = ROOT / 'nuggets'
OUT.mkdir(exist_ok=True)
src = Image.open(ROOT / 'menu/nugget.webp').convert('RGBA')
W, H = src.size

def warp(im, seed, strength):
    rnd = random.Random(seed)
    n = 4
    pad = 30
    big = Image.new('RGBA', (W + 2 * pad, H + 2 * pad), (0, 0, 0, 0))
    big.alpha_composite(im, (pad, pad))
    bw, bh = big.size
    grid = [[(x * bw / n + (rnd.uniform(-1, 1) * strength * bw / n if 0 < x < n else 0),
              y * bh / n + (rnd.uniform(-1, 1) * strength * bh / n if 0 < y < n else 0)) for x in range(n + 1)] for y in range(n + 1)]
    mesh = []
    for y in range(n):
        for x in range(n):
            box = (int(x * bw / n), int(y * bh / n), int((x + 1) * bw / n), int((y + 1) * bh / n))
            q = grid[y][x] + grid[y + 1][x] + grid[y + 1][x + 1] + grid[y][x + 1]
            mesh.append((box, q))
    out = big.transform(big.size, Image.MESH, mesh, Image.BICUBIC)
    return out.crop(out.getbbox())

def relight(im, angle, amount, warmth):
    a = np.asarray(im).astype(np.float32) / 255
    h, w = a.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    g = (np.cos(angle) * (xx / w - .5) + np.sin(angle) * (yy / h - .5))
    a[..., :3] *= (1 + amount * g)[..., None]
    a[..., 0] *= 1 + warmth
    a[..., 2] *= 1 - warmth * 1.5
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))

variants = []
for i, (flip, strength, angle, amount, warmth) in enumerate([
    (False, .0, 0, 0, 0), (True, .16, 2.4, .22, .02), (False, .2, 4.0, -.2, -.02),
    (True, .14, 1.0, .18, .04), (False, .18, 5.2, .2, -.01)]):
    v = src if i == 0 else warp(ImageOps.flip(src) if flip else src, i * 7, strength)
    if i == 3: v = ImageOps.mirror(v)
    v = relight(v, angle, amount, warmth)
    v.save(OUT / f'nugget-{i + 1}.webp', 'WEBP', quality=88)
    variants.append(v)

# Option tiles: a small tray of 6 and of 9, same arrangement as nugget-layout.js.
six = [(.285, .175), (.5, .185), (.72, .17), (.255, .07), (.49, .06), (.735, .075)]
nine = [(.3, .205), (.515, .215), (.715, .2), (.27, .06), (.5, .05), (.74, .065), (.235, .13), (.47, .135), (.7, .125)]
for name, spots in (('6', six), ('9', nine)):
    PW = 600
    PH = int(PW * .42)
    tile = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
    tray = Image.open(ROOT / 'props/tray.webp').convert('RGBA').resize((PW, int(PW * 560 / 1500)), Image.LANCZOS)
    tile.alpha_composite(tray, (0, PH - tray.height))
    order = sorted(range(len(spots)), key=lambda k: -spots[k][1])
    for k in order:
        x, y = spots[k]
        v = variants[k % 5].copy()
        w = int(PW * .23)
        v = v.resize((w, int(v.height * w / v.width)), Image.LANCZOS).rotate([-9, 7, -3, 12, -14, 4, -6, 15, -11][k], expand=True, resample=Image.BICUBIC)
        sh = Image.new('RGBA', v.size, (20, 10, 4, 0)); sh.putalpha(v.getchannel('A').point(lambda a: int(a * .5)).filter(ImageFilter.GaussianBlur(4)))
        px, py = int(x * PW - v.width / 2), int(PH - y * PW - v.height)
        tile.alpha_composite(sh, (px, py + 4))
        tile.alpha_composite(v, (px, py))
    tile.crop(tile.getbbox()).save(OUT / f'tile-{name}.webp', 'WEBP', quality=86)
print('done')
