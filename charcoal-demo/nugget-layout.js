// Chicken nuggets in their tray: the one layout used by the builder scene
// (nugget-scene.js), menu cards (art.js) and the meal deal, so the nuggets
// look the same wherever they appear.
//
// Units: shares of the plate width; x is a nugget's centre from the plate's
// left edge, y the height of its foot above the plate's foot (higher = further
// back on the tray). Every nugget keeps its id, shape turn and tone in both
// portions: going from 6 to 9 nudges the first six apart and adds three.
export const plateAspect = .42
export const trayAsset = './assets/props/tray.webp'
export const nuggetAsset = './assets/menu/nugget.webp'
// Five shapes made from the photo (scripts/build-nugget-assets.py).
export const nuggetVariant = n => './assets/nuggets/nugget-' + (n.variant + 1) + '.webp'
export const nuggetWidth = .23
export const nuggetAspect = 267 / 359

// Each nugget is turned, mirrored and toned a little differently so the one
// photograph does not read as copies.
const looks = [
  { variant: 0, rot: -11, flip: false, scale: 1.04, tone: 1.0 }, { variant: 1, rot: 9, flip: true, scale: .94, tone: .95 },
  { variant: 2, rot: -4, flip: false, scale: 1.0, tone: 1.05 }, { variant: 3, rot: 16, flip: true, scale: 1.07, tone: .97 },
  { variant: 4, rot: -18, flip: false, scale: .93, tone: 1.02 }, { variant: 2, rot: 24, flip: true, scale: 1.02, tone: .94 },
  { variant: 1, rot: -8, flip: false, scale: .97, tone: 1.04 }, { variant: 4, rot: 13, flip: true, scale: 1.05, tone: .98 },
  { variant: 3, rot: -15, flip: false, scale: .95, tone: 1.01 },
]

const six = [
  [.285, .175], [.5, .185], [.72, .17],
  [.255, .07], [.49, .06], [.735, .075],
]
const nine = [
  [.3, .205], [.515, .215], [.715, .2],
  [.27, .062], [.5, .058], [.735, .066],
  [.235, .13], [.47, .135], [.7, .125],
]

export function nuggetLayout(count) {
  const spots = count >= 9 ? nine : six
  return spots.map(([x, y], id) => ({ id, x, y, ...looks[id], row: y > .16 ? 'back' : y > .1 ? 'middle' : 'front' }))
}

// Height of the portion's surface along a line of sauce riding on `row`,
// `lift` of the way up the nuggets (0 = their foot, 1 = their crown). Over a
// gap the line sags towards the tray, as squeezed sauce does.
// Whether a line riding on `row` is over a nugget at x (else it breaks off).
export function onNugget(layout, row, x) {
  const rider = layout.filter(n => n.row === row)
  const list = rider.length ? rider : layout.filter(n => n.row === 'back')
  return list.some(n => Math.abs(x - n.x) < nuggetWidth * n.scale * .5)
}

export function surfaceAt(layout, row, lift, x) {
  const rider = layout.filter(n => n.row === row)
  const list = rider.length ? rider : layout.filter(n => n.row === 'back')
  const h = nuggetWidth * nuggetAspect
  let top = -Infinity
  for (const n of list) {
    const d = Math.abs(x - n.x) / (nuggetWidth * n.scale * .48)
    const crown = h * n.scale * (.22 + lift * .7 * (.6 + .4 * Math.sqrt(Math.max(0, 1 - d * d))))
    // Off a nugget's edge the sauce sags gently towards the tray, not into a pit.
    const fall = d < 1 ? 1 : Math.exp(-(((d - 1) / .55) ** 2))
    top = Math.max(top, n.y + h * n.scale * .3 + (crown - h * n.scale * .3) * fall)
  }
  return top
}

export function portionSpan(layout) {
  const xs = layout.map(n => n.x)
  return [Math.min(...xs) - nuggetWidth * .32, Math.max(...xs) + nuggetWidth * .32]
}

// Positioned <img> nodes for a plate box (used by cards and the scene).
export function placeNugget(node, nugget) {
  const w = nuggetWidth * nugget.scale
  Object.assign(node.style, {
    left: (nugget.x - w / 2) * 100 + '%', bottom: nugget.y / plateAspect * 100 + '%', width: w * 100 + '%',
    zIndex: String(Math.round(40 - nugget.y * 100)),
    rotate: nugget.rot + 'deg', scale: nugget.flip ? '-1 1' : '',
    // A tight contact shadow and a softer one, so each piece sits on the tray.
    filter: `brightness(${nugget.tone}) drop-shadow(0 2px 1.5px rgb(30 14 4 / .75)) drop-shadow(0 6px 6px rgb(20 10 4 / .35))`,
  })
}
