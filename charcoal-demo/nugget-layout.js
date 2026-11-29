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
export const nuggetWidth = .23
export const nuggetAspect = 267 / 359

// Each nugget is turned, mirrored and toned a little differently so the one
// photograph does not read as copies.
const looks = [
  { rot: -9, flip: false, scale: 1.02, tone: 1.0 }, { rot: 7, flip: true, scale: .97, tone: .96 },
  { rot: -3, flip: false, scale: 1.0, tone: 1.04 }, { rot: 12, flip: true, scale: 1.03, tone: .98 },
  { rot: -14, flip: false, scale: .96, tone: 1.02 }, { rot: 4, flip: true, scale: 1.01, tone: .95 },
  { rot: -6, flip: true, scale: .98, tone: 1.03 }, { rot: 15, flip: false, scale: 1.0, tone: .97 },
  { rot: -11, flip: true, scale: 1.02, tone: 1.01 },
]

const six = [
  [.285, .175], [.5, .185], [.72, .17],
  [.255, .07], [.49, .06], [.735, .075],
]
const nine = [
  [.3, .205], [.515, .215], [.715, .2],
  [.27, .05], [.5, .04], [.74, .055],
  [.235, .13], [.47, .135], [.7, .125],
]

export function nuggetLayout(count) {
  const spots = count >= 9 ? nine : six
  return spots.map(([x, y], id) => ({ id, x, y, ...looks[id], row: y > .16 ? 'back' : y > .1 ? 'middle' : 'front' }))
}

// Height of the portion's surface along a line of sauce riding on `row`,
// `lift` of the way up the nuggets (0 = their foot, 1 = their crown). Over a
// gap the line sags towards the tray, as squeezed sauce does.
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
    filter: `brightness(${nugget.tone}) drop-shadow(0 3px 3px rgb(17 9 5 / .5))`,
  })
}
