"""Builds a crispy chicken fillet for the chicken burgers from the approved
breaded chicken photo (charcoal-demo/assets/menu/chicken.webp). The photo is
bent with a mesh warp into a wider, irregular fillet outline (one end fuller,
lumpy edges), keeping its own light, crumb and thickness, then re-toned a
little warmer. Pillow and NumPy only; the watermarked client reference is a
shape and colour guide only, never used as a source. Run from the repo root."""
import random
from pathlib import Path
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

ROOT = Path('charcoal-demo/assets')
src = Image.open(ROOT / 'menu/chicken.webp').convert('RGBA')
rnd = random.Random(5)
pad = 80
base = Image.new('RGBA', (src.width + 2 * pad, src.height + 2 * pad), (0, 0, 0, 0))
base.alpha_composite(src, (pad, pad))
bw, bh = base.size
OW, OH = int(bw * 1.42), int(bh * 1.22)
nx, ny = 8, 4
# Destination grid (output space) -> source quads. Columns spread wider; edge
# rows pushed in or out to make an uneven fillet outline.
def dst(ix, iy):
    x = ix / nx * OW
    y = iy / ny * OH
    if iy in (0, ny):
        y += rnd.uniform(-12, 12)
    if ix in (0, nx):
        x += rnd.uniform(-25, 25)
    return x, y
def srcpt(ix, iy):
    u = ix / nx
    # One end fuller: the left third is stretched taller in the source sense.
    v = iy / ny
    sx = u * bw
    sy = (v - .5) * (1 - .12 * u) + .5
    return sx, sy * bh
mesh = []
for iy in range(ny):
    for ix in range(nx):
        x0, y0 = dst(ix, iy)
        x1, y1 = dst(ix + 1, iy + 1)
        box = (int(ix / nx * OW), int(iy / ny * OH), int((ix + 1) / nx * OW), int((iy + 1) / ny * OH))
        q = srcpt(ix, iy) + srcpt(ix, iy + 1) + srcpt(ix + 1, iy + 1) + srcpt(ix + 1, iy)
        mesh.append((box, q))
out = base.transform((OW, OH), Image.MESH, mesh, Image.BICUBIC)
# Lumpy outline: erode the alpha with low-frequency noise so the edge is not a smooth oval.
a = np.asarray(out).astype(np.float32)
rng = np.random.default_rng(5)
n = Image.fromarray((rng.random((OH // 40 + 2, OW // 40 + 2)) * 255).astype(np.uint8)).resize((OW, OH), Image.BICUBIC)
nn = np.asarray(n).astype(np.float32) / 255
alpha = Image.fromarray(a[..., 3].astype(np.uint8))
eroded = np.asarray(alpha.filter(ImageFilter.MinFilter(13)).filter(ImageFilter.GaussianBlur(4))).astype(np.float32)
w = np.clip((nn - .55) / .15, 0, 1)
a[..., 3] = a[..., 3] * (1 - w) + eroded * w
a[..., 3] = np.asarray(Image.fromarray(a[..., 3].astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32)
img = Image.fromarray(a.astype(np.uint8), 'RGBA')
# Trim the soft fringe left by the photo's cut-out so no pale halo shows.
img.putalpha(img.getchannel('A').filter(ImageFilter.MinFilter(3)).point(lambda v: 0 if v < 40 else v))
img = ImageEnhance.Color(img).enhance(1.05)
img = img.crop(img.getbbox())
img.save(ROOT / 'chicken/fillet.webp', 'WEBP', quality=88)
print(img.size)
