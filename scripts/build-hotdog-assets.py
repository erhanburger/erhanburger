"""Builds the hot dog scene layers from the approved roll, sausage, cheese,
egg and halloumi photographs (charcoal-demo/assets). Pillow and NumPy only.

All layers share one camera: an open roll seen from the front and a little
above. Each layer is exported cropped, with its box in plate units (shares of
the plate width) in hotdog/manifest.json, so the scene can place it exactly.
Run from the repository root: python3 scripts/build-hotdog-assets.py [preview.png]
"""
import json, math, random, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageOps

ROOT = Path('charcoal-demo/assets')
OUT = ROOT / 'hotdog'
W, H = 1200, 560           # plate size in pixels
S = 2.15                    # source photo scale
random.seed(7)

def load(path):
    return Image.open(ROOT / path).convert('RGBA')

def scaled(img, sx, sy=None):
    sy = sx if sy is None else sy
    return img.resize((round(img.width * sx), round(img.height * sy)), Image.LANCZOS)

def arr(img):
    return np.asarray(img).astype(np.float32) / 255

def img(a):
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), 'RGBA')

def shade(im, top, bottom, axis=0, power=1.0):
    """Multiplies RGB by a gradient from top to bottom (or left to right)."""
    a = arr(im)
    n = a.shape[axis]
    g = np.linspace(0, 1, n) ** power
    g = top + (bottom - top) * g
    g = g[:, None] if axis == 0 else g[None, :]
    a[..., :3] *= g[..., None]
    return img(a)

def blank():
    return Image.new('RGBA', (W, H), (0, 0, 0, 0))

def place(layer, x, y):
    plate = blank()
    plate.alpha_composite(layer, (round(x), round(y)))
    return plate

def mask_mul(im, m):
    a = arr(im)
    a[..., 3] *= np.asarray(m).astype(np.float32) / 255
    return img(a)

def shadow_of(plate, blur, opacity, dy=0, spread=0):
    a = np.asarray(plate)[..., 3]
    m = Image.fromarray(a)
    if spread:
        m = m.filter(ImageFilter.MaxFilter(spread * 2 + 1))
    m = m.filter(ImageFilter.GaussianBlur(blur))
    s = Image.new('RGBA', (W, H), (24, 12, 6, 0))
    s.putalpha(m.point(lambda v: v * opacity))
    return place(s, 0, dy) if dy else s

roll_top = load('menu/roll-top.webp')
roll_cut = load('menu/roll-bottom.webp')
sausage_src = load('menu/sausage.webp')

# ---------- Bun: far half (crust rim and crumb face) ----------
BX = (W - roll_top.width * S) / 2
crust = scaled(roll_top, S, S * .74)
crust = shade(ImageEnhance.Brightness(crust).enhance(1.07), 1.02, .85)
back = place(crust, BX, 70)
crumb = scaled(roll_cut, S * .985, S * .92)
# The cut face leans back: darker deep inside near the hinge, lit at the rim.
crumb = shade(crumb, 1.04, .72, power=1.3)
crumb = ImageEnhance.Color(crumb).enhance(.88)
cm = Image.new('L', crumb.size, 0)
ImageDraw.Draw(cm).rounded_rectangle([0, 0, crumb.width, crumb.height], radius=crumb.height // 2, fill=255)
cm = cm.filter(ImageFilter.GaussianBlur(3))
crumb = mask_mul(crumb, ImageChops.multiply(cm, crumb.getchannel('A')))
crumb_plate = place(crumb, (W - crumb.width) / 2, 122)
# A thin dark seam where crumb meets crust.
seam = shadow_of(crumb_plate, 3, .55, dy=-4)
back = Image.alpha_composite(back, seam)
back = Image.alpha_composite(back, crumb_plate)

# ---------- Sausage ----------
sausage = scaled(sausage_src, S * .97, S * .92)
SX = (W - sausage.width) / 2
SY = 222
sausage_plate = place(sausage, SX, SY)
# Contact shadow and occlusion on the crumb under and behind the sausage.
sausage_shadow = Image.alpha_composite(shadow_of(sausage_plate, 18, .7, dy=8, spread=8), shadow_of(sausage_plate, 5, .75, dy=5, spread=2))

# ---------- Bun: near half (outer crust facing the camera) ----------
front = ImageOps.flip(scaled(roll_top, S * 1.01, S * .64))
# Light comes from above: the lip is lit, the underside falls into shadow.
front = shade(front, 1.06, .58, power=1.15)
fm = Image.new('L', front.size, 0)
d = ImageDraw.Draw(fm)
# The cut edge dips a little in the middle where the sausage presses it open.
pts = [(0, 40)]
for i in range(41):
    x = front.width * i / 40
    pts.append((x, 22 + 16 * math.sin(math.pi * i / 40)))
pts += [(front.width, 40), (front.width, front.height), (0, front.height)]
d.polygon(pts, fill=255)
fm = fm.filter(ImageFilter.GaussianBlur(1.6))
front = mask_mul(front, ImageChops.multiply(fm, front.getchannel('A')))
FY = 300
front_plate = place(front, (W - front.width) / 2, FY)
# The lip: a sliver of toasted crumb along the cut edge.
lip_src = scaled(roll_cut, S * 1.01, S * .55)
lm = Image.new('L', lip_src.size, 0)
d = ImageDraw.Draw(lm)
band = []
for i in range(41):
    x = lip_src.width * i / 40
    band.append((x, 30 + 16 * math.sin(math.pi * i / 40)))
for i in range(40, -1, -1):
    x = lip_src.width * i / 40
    band.append((x, 30 + 16 * math.sin(math.pi * i / 40) + 9 + 3 * math.sin(i * 1.7)))
d.polygon(band, fill=255)
lm = lm.filter(ImageFilter.GaussianBlur(1.2))
lip = mask_mul(ImageEnhance.Brightness(lip_src).enhance(1.08), ImageChops.multiply(lm, lip_src.getchannel('A')))
front_plate = Image.alpha_composite(front_plate, place(lip, (W - lip.width) / 2, FY - 12))
# Keep the lip within the crust's ends.
fa = np.asarray(front_plate).copy()
front_plate = Image.fromarray(fa)
front_shadow = shadow_of(front_plate, 7, .8, dy=-7)   # the near wall shades the sausage's underside

# ---------- Shadow of the whole roll on the board ----------
whole = Image.alpha_composite(back, front_plate)
ground = blank()
gm = Image.new('L', (W, H), 0)
ImageDraw.Draw(gm).ellipse([BX + 40, FY + 120, W - BX - 40, FY + 240], fill=255)
gm = gm.filter(ImageFilter.GaussianBlur(22))
ground = Image.new('RGBA', (W, H), (10, 5, 2, 0))
ground.putalpha(gm.point(lambda v: v * .8))
# A tight, dark contact shadow where the roll touches the board.
FRONT_BOTTOM = FY + front.height
cm2 = Image.new('L', (W, H), 0)
ImageDraw.Draw(cm2).ellipse([BX + 60, FRONT_BOTTOM - 14, W - BX - 60, FRONT_BOTTOM + 8], fill=255)
cm2 = cm2.filter(ImageFilter.GaussianBlur(5))
contact = Image.new('RGBA', (W, H), (6, 3, 1, 0))
contact.putalpha(cm2.point(lambda v: min(255, int(v * 1.15))))
ground = Image.alpha_composite(ground, contact)


# ---------- Sausage geometry used to lay toppings along it ----------
sa = np.asarray(sausage_plate)[..., 3]
cols = np.where(sa.max(0) > 128)[0]
S_LEFT, S_RIGHT = cols.min(), cols.max()
def sausage_top(x):
    col = sa[:, int(np.clip(x, S_LEFT, S_RIGHT))]
    ys = np.where(col > 128)[0]
    return ys.min() if len(ys) else SY + 20
S_MID_Y = SY + sausage.height * .45

def warp_along(im, x0, width, lift=0.0, sag=0.0):
    """Resizes im to `width` and bends it so its top follows the sausage's crown."""
    im = im.resize((round(width), round(im.height * width / im.width)), Image.LANCZOS)
    a = np.asarray(im)
    out = np.zeros((a.shape[0] + 60, a.shape[1], 4), np.uint8)
    base = sausage_top(x0 + width / 2)
    for x in range(a.shape[1]):
        dy = int(round(sausage_top(x0 + x) - base + sag * math.sin(math.pi * x / a.shape[1]))) + 30
        out[max(0, dy):dy + a.shape[0], x] = a[:a.shape[0] - max(0, -dy), x] if dy >= 0 else a[-dy:, x]
    return Image.fromarray(out), base - 30 - lift

# ---------- Cheese: melted over the sausage's crown, dripping down its front ----------
cheese_src = Image.open('burger-builder-demo/assets/cheese.webp').convert('RGBA')
SAUSAGE_H = sausage.height
def sausage_bottom_visible(x):
    return FY + 30   # roughly where the near wall's lip hides the sausage
def cheese_strip(width, seed, x_shift=0, lift=0, cover=.5):
    rnd = random.Random(seed)
    k = 3
    x0 = (W - width) / 2 + x_shift
    # Texture: the slice's flat middle, stretched along the strip.
    flat = Image.new('RGBA', cheese_src.size, (238, 164, 34, 255))
    flat.alpha_composite(cheese_src)
    tex = flat.crop((50, 18, cheese_src.width - 50, cheese_src.height - 80))
    tex = tex.resize((round(width * k), round(SAUSAGE_H * 1.3 * k)), Image.BICUBIC)
    mask = Image.new('L', tex.size, 0)
    d = ImageDraw.Draw(mask)
    drips = [(rnd.uniform(.12, .88), rnd.uniform(10, 30), rnd.choice([rnd.uniform(6, 16), rnd.uniform(18, 42)])) for _ in range(10)]
    top0 = None
    poly_top, poly_bot = [], []
    n = 120
    for i in range(n + 1):
        u = i / n
        x = x0 + u * width
        top = sausage_top(x) - 4 - lift
        if top0 is None: top0 = top
        end = min(1, u / .05, (1 - u) / .05) ** .6
        base = SAUSAGE_H * cover * (.85 + .15 * math.sin(u * 11 + seed)) * end
        drip = sum(length * math.exp(-((u - c) * width / w) ** 2 * 2.2) for c, w, length in drips)
        corner = min(1, u / .12, (1 - u) / .12) ** .7
        wobble = 2.2 * math.sin(u * 23 + seed) + 1.4 * math.sin(u * 57 + seed * 2)
        poly_top.append((u * width * k, (top - top0 + 6 + (1 - corner) * 26 + wobble) * k))
        t_off = top - top0 + 6 + (1 - corner) * 26
        poly_bot.append((u * width * k, max(t_off + 3, top - top0 + 6 + base + drip * end) * k))
    d.polygon(poly_top + poly_bot[::-1], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(1.4 * k))
    mask = mask.point(lambda v: 255 if v > 150 else int(v * 255 / 150))
    a = arr(tex)
    # Light on the crown, darker as it wraps down; glossy streaks along it.
    h = a.shape[0]
    yy = np.linspace(0, 1, h)[:, None]
    a[..., :3] *= (1.12 - .42 * np.clip(yy * 1.6, 0, 1) ** 1.3)[..., None]
    rng = np.random.default_rng(seed)
    streak = Image.fromarray((rng.random((h // 18 + 1, a.shape[1] // 60 + 1)) * 255).astype(np.uint8)).resize((a.shape[1], h), Image.BICUBIC)
    st = np.asarray(streak).astype(np.float32) / 255
    a[..., :3] += (np.clip(st - .72, 0, 1) * .55 * np.clip(1 - yy * 2.2, 0, 1))[..., None]
    m = np.asarray(mask).astype(np.float32) / 255
    # A slightly deeper orange along the melted edge, where the cheese is thickest.
    inner = np.asarray(mask.filter(ImageFilter.GaussianBlur(5 * k))).astype(np.float32) / 255
    rim = np.clip((m - inner) * 3, 0, 1)
    a[..., 0] *= 1 - rim * .08
    a[..., 1] *= 1 - rim * .28
    a[..., 2] *= 1 - rim * .5
    # Thin melted edges let the sausage show through a little.
    a[..., 3] = m * (.97 - .3 * rim)
    # A broad soft sheen along the crown.
    sheen = np.exp(-((yy - .2) / .08) ** 2)[:, :] * .22
    a[..., :3] += sheen[..., None] * np.clip(inner, 0, 1)[..., None]
    c = img(a).resize((round(width), round(h / k)), Image.LANCZOS)
    c = ImageEnhance.Color(c).enhance(.86)
    return place(c, x0, top0 - 6)
cheese_plate = cheese_strip(sausage.width * .82, 3, cover=.36)
extra_cheese_plate = cheese_strip(sausage.width * .7, 11, x_shift=-30, lift=8, cover=.3)

def soft_shadow(plate, blur=6, opacity=.6, dy=5):
    return shadow_of(plate, blur, opacity, dy=dy, spread=1)

# ---------- Egg: one fried egg laid over the sausage ----------
egg_src = load('egg.webp')
def egg_layer(cx, width):
    """The fried egg seen from the hot dog's camera (front, about 30° above): a
    squashed oval whose front edge drapes down over the sausage."""
    e = egg_src.resize((round(width), round(egg_src.height * width / egg_src.width * .5)), Image.LANCZOS)
    a = np.asarray(e).astype(np.float32)
    h, w = a.shape[:2]
    out = np.zeros((h + 40, w, 4), np.float32)
    # Rows in front of the yolk bend down over the sausage's rounded front,
    # most at the middle of the egg, so the white sags instead of sticking out.
    xs = np.arange(w)
    bend = np.sin(np.pi * np.clip(xs / w, 0, 1)) ** 1.5
    for y in range(h):
        front = max(0.0, (y - h * .48) / (h * .52))
        dy = (front ** 1.7) * 30 * bend
        ty = np.clip(np.round(y + dy).astype(int), 0, h + 39)
        out[ty, xs] = np.maximum(out[ty, xs], a[y])
        ty2 = np.clip(ty + 1, 0, h + 39)
        out[ty2, xs] = np.maximum(out[ty2, xs], a[y])
    e = Image.fromarray(out.astype(np.uint8), 'RGBA')
    # The draped front falls into the shade of the roll.
    e = shade(e, 1.05, .74, power=1.6)
    # A soft edge instead of a crisp cut-out line.
    al = e.getchannel('A').filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.3))
    e.putalpha(al)
    y = sausage_top(cx) - e.height * .22
    return place(e, cx - e.width / 2, y)

# ---------- Halloumi × 2: two grilled slices end to end on the sausage ----------
hal_src = load('halloumi.webp')
ha = np.asarray(hal_src)[..., 3]
# The front slice of the photo, cut out whole.
right = hal_src.crop((int(hal_src.width * .40), 0, hal_src.width, hal_src.height))
# Keep only the front slice: an irregular rounded shape, not the crop's straight edge.
_m = Image.new('L', right.size, 0)
ImageDraw.Draw(_m).rounded_rectangle([int(right.width * .12), 4, right.width - 4, right.height - 4], radius=int(right.height * .32), fill=255)
_m = _m.filter(ImageFilter.GaussianBlur(2))
right = mask_mul(right, ImageChops.multiply(_m, right.getchannel('A')))
right = right.crop(right.getbbox())
def halloumi_pair(cx, span):
    out = blank()
    for i, (dx, angle, flip) in enumerate([(-.25, 5, False), (.23, -1, False)]):
        sl = ImageOps.mirror(right) if flip else right
        sl = sl.rotate(angle, resample=Image.BICUBIC, expand=True)
        wdt = span * .5
        sl = sl.resize((round(wdt), round(sl.height * wdt / sl.width * .4)), Image.LANCZOS)
        sl = shade(sl, 1.06, .86)
        # The slice's cut side: the same outline repeated a few pixels lower in
        # pale, lightly browned cheese colour, darker at the bottom.
        thick = 9
        side = Image.new('RGBA', (sl.width, sl.height + thick), (0, 0, 0, 0))
        for k in range(thick, 0, -1):
            tone = 1 - .35 * k / thick
            layer_ = Image.new('RGBA', sl.size, (int(214 * tone), int(184 * tone), int(132 * tone), 255))
            layer_.putalpha(sl.getchannel('A'))
            side.alpha_composite(layer_, (0, k))
        side.alpha_composite(sl, (0, 0))
        sl = side
        x = cx + dx * span - sl.width / 2
        # Tucked between the sausage and the far side of the roll.
        y = sausage_top(cx + dx * span) - sl.height * .62
        part = place(sl, x, y)
        out = Image.alpha_composite(out, Image.alpha_composite(soft_shadow(part, 5, .55, 4), part))
    return out

# ---------- Fried onions: soft, caramelised white onion strands ----------
# Cooked white onion strips cut from the client's griddle photo
# (assets/source/shish/real-griddle.jpg; only the four strips that lie alone
# on the griddle), kept in assets/source/hotdog/onion-piece-*.png.
ONION_PIECES = [load('source/hotdog/onion-piece-' + n + '.png') for n in ('75a', '75b', '243', '10')]

def fry(piece, amount):
    """Takes lightly cooked onion further, to soft fried onion: golden to amber,
    a little darker at the edges where it caught the griddle."""
    a = arr(piece)
    lum = a[..., :3].mean(-1, keepdims=True)
    gold = np.concatenate([np.clip(lum * 1.08 + .04, 0, 1), lum * (.80 - .12 * amount), lum * (.40 - .14 * amount)], -1)
    a[..., :3] = a[..., :3] * .15 + gold * .85
    al = Image.fromarray((a[..., 3] * 255).astype(np.uint8))
    inner = np.asarray(al.filter(ImageFilter.GaussianBlur(6))).astype(np.float32) / 255
    rim = np.clip((a[..., 3] - inner) * 2.5, 0, 1)
    a[..., :3] *= np.stack([1 - rim * .25, 1 - rim * .38, 1 - rim * .5], -1)
    a[..., 3] *= .96
    return img(a)

def fried_onions(cx, span, seed=5, count=24):
    """A loose heap of fried onion strips along the top of the sausage."""
    rnd = random.Random(seed)
    out = blank()
    spots = sorted((rnd.random(), (i + rnd.uniform(.1, .9)) / count - .5) for i in range(count))
    for depth, u in spots:
        u = max(-.47, min(.47, u))
        piece = rnd.choice(ONION_PIECES)
        if rnd.random() < .5: piece = ImageOps.mirror(piece)
        if rnd.random() < .3: piece = ImageOps.flip(piece)
        piece = piece.rotate(rnd.uniform(-70, 70), resample=Image.BICUBIC, expand=True)
        scale = rnd.choice([rnd.uniform(.2, .26), rnd.uniform(.3, .4)])
        # Seen from the front and above, the heap is flattened in depth.
        piece = piece.resize((max(1, round(piece.width * scale)), max(1, round(piece.height * scale * .62))), Image.LANCZOS)
        piece = ImageEnhance.Color(fry(piece, rnd.random() ** .7)).enhance(1.3)
        piece = shade(piece, .9 + .12 * depth, .96)
        x = cx + u * span - piece.width / 2
        mound = 1 - (2 * abs(u)) ** 2
        y = sausage_top(cx + u * span) - piece.height * .5 + 18 - depth * 18 * mound
        part = place(piece, x, y)
        out = Image.alpha_composite(out, Image.alpha_composite(soft_shadow(part, 4, .5, 3), part))
    return out

layers = {
    'ground': ground, 'back': back, 'sausage-shadow': sausage_shadow,
    'sausage': sausage_plate, 'front-shadow': front_shadow, 'front': front_plate,
}
CX = W / 2
SPAN = sausage.width
def topping_layers(sel):
    """Where each topping lies for a given selection: shared space is divided."""
    out = []
    egg, hal = 'egg' in sel, 'halloumi' in sel
    if hal:
        out.append(('halloumi', halloumi_pair(CX, SPAN * .74)))
    if 'cheese' in sel:
        out.append(('cheese', Image.alpha_composite(soft_shadow(cheese_plate, 6, .65, 6), cheese_plate)))
    if 'extra-cheese' in sel:
        out.append(('extra-cheese', Image.alpha_composite(soft_shadow(extra_cheese_plate, 6, .45, 5), extra_cheese_plate)))
    if egg:
        e = egg_layer(CX, SPAN * .46)
        out.append(('egg', Image.alpha_composite(soft_shadow(e, 6, .75, 7), e)))
    if 'fried-onions' in sel:
        out.append(('fried-onions', fried_onions(CX, SPAN * .8)))
    return out

def compose(sel, bg=(30, 22, 17, 255)):
    c = Image.new('RGBA', (W, H), bg)
    tops = topping_layers(sel)
    for n in ['ground', 'back']:
        c = Image.alpha_composite(c, layers[n])
    for name, t in tops:
        if name == 'halloumi': c = Image.alpha_composite(c, t)
    for n in ['sausage-shadow', 'sausage']:
        c = Image.alpha_composite(c, layers[n])
    for name, t in tops:
        if name != 'halloumi': c = Image.alpha_composite(c, t)
    for n in ['front-shadow', 'front']:
        c = Image.alpha_composite(c, layers[n])
    return c

def export(out_dir=OUT):
    """Writes the scene layers, card stills and charcoal-demo/hotdog-plate.js."""
    out_dir.mkdir(parents=True, exist_ok=True)
    boxes = {}
    def save(name, plate, quality=86):
        box = plate.getbbox()
        if not box: return
        pad = 2
        box = (max(0, box[0] - pad), max(0, box[1] - pad), min(W, box[2] + pad), min(H, box[3] + pad))
        plate.crop(box).save(out_dir / (name + '.webp'), 'WEBP', quality=quality, method=6)
        boxes[name] = [round(box[0] / W, 5), round(box[1] / W, 5), round((box[2] - box[0]) / W, 5), round((box[3] - box[1]) / W, 5)]
    save('ground', layers['ground'], 70)
    save('back', layers['back'])
    save('sausage-shadow', layers['sausage-shadow'], 70)
    save('sausage', layers['sausage'])
    save('front-shadow', layers['front-shadow'], 70)
    save('front', layers['front'])
    save('cheese', Image.alpha_composite(soft_shadow(cheese_plate, 6, .65, 6), cheese_plate))
    save('extra-cheese', Image.alpha_composite(soft_shadow(extra_cheese_plate, 6, .45, 5), extra_cheese_plate))
    e = egg_layer(CX, SPAN * .46)
    save('egg', Image.alpha_composite(soft_shadow(e, 6, .75, 7), e))
    save('halloumi', halloumi_pair(CX, SPAN * .74))
    onions = fried_onions(CX, SPAN * .78)
    save('fried-onions', onions)
    # The choice tile: a close crop of the same heap.
    bb = onions.getbbox()
    mid = (bb[0] + bb[2]) // 2
    onions.crop((mid - 150, bb[1], mid + 150, bb[3])).save(out_dir / 'fried-onions-tile.webp', 'WEBP', quality=84)
    # Card stills: the same scene at rest, one per product.
    cards = {'hot-dog': set(), 'hot-dog-with-cheese': {'cheese'}, 'hot-dog-with-cheese-and-egg': {'cheese', 'egg'}}
    for name, sel in cards.items():
        still = compose(sel, bg=(0, 0, 0, 0))
        still.crop(still.getbbox()).resize((800, round(still.getbbox()[3] - still.getbbox()[1]) * 800 // (still.getbbox()[2] - still.getbbox()[0])), Image.LANCZOS) \
            .save(out_dir / ('card-' + name + '.webp'), 'WEBP', quality=84, method=6)
    xs = np.linspace(S_LEFT, S_RIGHT, 25)
    crown = [round(float(sausage_top(x)) / W, 5) for x in xs]
    js = ('// Generated by scripts/build-hotdog-assets.py. Do not edit by hand.\n'
          '// Boxes are [left, top, width, height] as shares of the plate width.\n'
          'export const hotDogPlate = ' + json.dumps({
              'aspect': round(H / W, 5), 'boxes': boxes,
              'sausage': {'left': round(S_LEFT / W, 5), 'right': round(S_RIGHT / W, 5), 'crown': crown,
                          'height': round(sausage.height / W, 5), 'lip': round(FY / W, 5)},
          }, indent=2) + '\n')
    Path('charcoal-demo/hotdog-plate.js').write_text(js)
    total = sum(f.stat().st_size for f in out_dir.glob('*.webp'))
    print('exported', len(boxes), 'layers,', total // 1024, 'KB')

if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == '--export':
        export()
        sys.exit()
    out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/hotdog'
    sets = [set(), {'cheese'}, {'cheese', 'extra-cheese'}, {'egg'}, {'halloumi'}, {'fried-onions'},
            {'cheese', 'egg'}, {'cheese', 'extra-cheese', 'egg', 'halloumi', 'fried-onions'}]
    tiles = [compose(s).resize((W // 2, H // 2), Image.LANCZOS) for s in sets]
    sheet = Image.new('RGBA', (W, H // 2 * 4), (0, 0, 0, 255))
    for i, t in enumerate(tiles):
        sheet.paste(t, ((i % 2) * W // 2, (i // 2) * H // 2))
    sheet.save(out + '-sheet.png')
    compose(sets[-1]).save(out + '-all.png')
