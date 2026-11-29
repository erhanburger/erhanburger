// Hot dog scene: an open roll seen from the front and a little above, built
// from photographic layers that share one camera (scripts/build-hotdog-assets.py):
//
//   ground shadow · far half of the roll · sausage (with its contact shadow)
//   · halloumi · cheese · egg · fried onions · near half of the roll · sauces
//
// The sausage lies inside the roll: the near half is drawn over it, so
// nothing sits in front of the bread. Toppings lie along the sausage, not
// stacked like a burger: when several are chosen they share its length
// (product-specific rules in layoutToppings). Sauces use the shared sauce
// engine with one lane per sauce along the sausage, so several sauces stay
// visible side by side instead of covering each other.
//
// State-driven: every update computes the wanted toppings and sauces from the
// selection and moves the picture towards them. Animations are only the way
// there: they can be interrupted at any point and never decide the result.
import { hotDogPlate } from './hotdog-plate.js'
import { sauceProfiles } from './sauce-motion.js'
import { createSauceEngine } from './sauce-engine.js'

const assets = './assets/hotdog/'
const plate = hotDogPlate

// Each sauce has its own lane on the sausage (depth: how far down its top
// surface, as a share of the plate width) and its own way of being squeezed.
// Creamy sauces are thicker and paler, thin sauces finer and glossier.
const sauceLanes = {
  ketchup: { depth: 0.041, pattern: 'zigzag', turns: 11, amp: 0.012, thickness: .0125 },
  mustard: { depth: 0.01, pattern: 'wave', turns: 6, amp: 0.006, thickness: .0105 },
  mayo: { depth: 0.033, pattern: 'zigzag', turns: 15, amp: 0.008, thickness: .0108 },
  'garlic-mayo': { depth: 0.019, pattern: 'zigzag', turns: 7, amp: 0.012, thickness: .0135 },
  // Burger sauce: one thick, pale peach bead straight along the sausage.
  'burger-sauce': { depth: 0.047, pattern: 'line', turns: 3, amp: 0.002, thickness: .014,
    colours: ['#9a5a3c', '#f0a982', '#ffe0cc'] },
  'bbq-sauce': { depth: 0.026, pattern: 'loops', turns: 8, amp: 0.009, thickness: .0105 },
  // Chilli: a fine, dark red, glossy line at the front, so it never hides in the others.
  'chilli-sauce': { depth: 0.055, pattern: 'wave', turns: 9, amp: 0.004, thickness: .0098,
    colours: ['#4c0d06', '#a8190c', '#ff7a4a'] },
}

function mix(a, b, share) {
  const parse = hex => [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16))
  const [x, y] = [parse(a), parse(b)]
  return 'rgb(' + x.map((value, index) => Math.round(value + (y[index] - value) * share)).join(',') + ')'
}

// A piped bead of sauce: thicker where the bottle paused at a turn, thinner
// on the straights, ends that thin and break off; a dark edge, the sauce's
// colour, a pale rounded crown and a broken glossy highlight from the upper
// left. The engine adds a soft shadow under it.
function paintBead(context, layer, progress, alpha, width) {
  const count = Math.max(3, Math.round(layer.samples * progress))
  const points = []
  for (let index = 0; index < count; index++) {
    const t = progress * index / (count - 1)
    const p = layer.point(t, width)
    points.push({ x: p.x, y: -p.y, t })
  }
  for (let index = 0; index < points.length; index++) {
    const a = points[Math.max(0, index - 2)]
    const b = points[index]
    const c = points[Math.min(points.length - 1, index + 2)]
    const turn = Math.abs(Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x))
    const bend = Math.min(1, (turn > Math.PI ? 2 * Math.PI - turn : turn) * 1.6)
    const ends = Math.min(1, .2 + b.t * 16, .2 + (progress - b.t) * 22) ** .8
    const swell = 1 + .16 * Math.sin(b.t * 31 + layer.phase) + .08 * Math.sin(b.t * 97 + layer.phase * 3)
    b.w = layer.thickness * width * ends * swell * (1 + .55 * bend)
    b.on = layer.gaps ? Math.sin(b.t * Math.PI * 2 * layer.turns * 2 + layer.phase) > -.25 : true
  }
  const [edge, body, light] = layer.sauce.colours
  const pass = (colour, scale, opacity, dx = 0, dy = 0, keep = () => true) => {
    context.strokeStyle = colour
    context.globalAlpha = alpha * opacity
    for (let index = 1; index < points.length; index++) {
      const a = points[index - 1]
      const b = points[index]
      if (!a.on || !b.on || !keep(b)) continue
      context.lineWidth = Math.max(.6, b.w * scale)
      context.beginPath()
      context.moveTo(a.x + dx * a.w, a.y + dy * a.w)
      context.lineTo(b.x + dx * b.w, b.y + dy * b.w)
      context.stroke()
    }
  }
  context.save()
  context.lineCap = 'round'
  context.lineJoin = 'round'
  pass(edge, 1.1, .7)
  pass(body, .86, 1, -.02, -.04)
  pass(mix(body, light, .35), .5, .55, -.08, -.16)
  pass(light, .2, .45 + layer.sauce.shine * .45, -.12, -.27, ({ t }) => Math.sin(t * 41 + layer.phase) > -.4)
  pass('#ffffff', .08, layer.sauce.shine * .6, -.14, -.3, ({ t }) => Math.sin(t * 29 + layer.phase) > .35)
  context.restore()
}

const clamp = value => Math.max(0, Math.min(1, value))

// Height of the sausage's crown (rig units: up from the plate's foot, in plate
// widths) at x (from the plate's centre).
function crownAt(x) {
  const { left, right, crown } = plate.sausage
  const u = clamp((x + .5 - left) / (right - left)) * (crown.length - 1)
  const i = Math.min(crown.length - 2, Math.floor(u))
  const y = crown[i] + (crown[i + 1] - crown[i]) * (u - i)
  return plate.aspect - y
}

function laneLayer(sauceKey, index) {
  const lane = sauceLanes[sauceKey] ?? sauceLanes.ketchup
  const { left, right } = plate.sausage
  // Lanes start and end a little inside the sausage, each at its own place,
  // so line ends do not all meet at one point.
  const start = left - .5 + .045 + (index % 3) * .012
  const end = right - .5 - .045 - ((index + 1) % 3) * .012
  const length = end - start
  const phase = index * 1.3
  const point = (t, width) => {
    const x = start + length * t
    let dy = 0
    let dx = 0
    // A hand is never even: the turns come a little early or late and
    // each swing is a little wider or narrower.
    const a = t * Math.PI * 2 * lane.turns + phase + .55 * Math.sin(t * 9.1 + phase * 1.7)
    const reach = .72 + .28 * Math.sin(t * 17.3 + phase * 2.3) * Math.sin(t * 5.1 + phase)
    if (lane.pattern === 'zigzag') {
      // A hand-squeezed zigzag: sharp-ish turns, each a little uneven.
      const tri = 2 / Math.PI * Math.asin(Math.sin(a))
      dy = Math.sign(tri) * Math.abs(tri) ** .8 * lane.amp * reach
    } else if (lane.pattern === 'wave') {
      dy = Math.sin(a) * lane.amp * reach
    } else if (lane.pattern === 'dabs') {
      dy = Math.sin(a * .5) * lane.amp
    } else if (lane.pattern === 'loops') {
      // Little loops, as when the bottle circles while it travels.
      dx = Math.cos(a) * lane.amp * 1.4
      dy = Math.sin(a) * lane.amp
    } else {
      dy = Math.sin(a) * lane.amp
    }
    return { x: (x + dx) * width, y: (crownAt(x + dx) - lane.depth + dy) * width }
  }
  const profile = sauceProfiles[sauceKey]
  return {
    key: sauceKey, point, samples: 320, phase, turns: lane.turns, gaps: lane.pattern === 'dabs',
    y: crownAt(0), width: length, thickness: lane.thickness,
    // A fuller stream from the bottle than on the shish photo.
    sauce: { ...profile, colours: lane.colours ?? profile.colours, body: profile.body * 1.7 },
    paintTrail: paintBead,
  }
}

// How many of each topping the selection asks for. The product's own
// toppings (cheese, egg) are included unless removed ("No cheese").
function wantedToppings(product, selection) {
  const base = product.hotdog.base ?? []
  const cheese = (base.includes('cheese') && !selection.has('no-cheese') ? 1 : 0) + (selection.has('cheese') ? 1 : 0) +
    (selection.has('extra-cheese') ? 1 : 0)
  const eggs = (base.includes('egg') ? 1 : 0) + (selection.has('egg') ? 1 : 0)
  return { cheese, eggs, halloumi: selection.has('halloumi'), onions: selection.has('fried-onions') }
}

// Where each topping lies. Halloumi slices are tucked in along the far side
// of the sausage, so they show above it whatever else is chosen. Eggs lie on
// top and share the sausage's length: one is centred, two take a half each.
function layoutToppings({ cheese, eggs, halloumi, onions }) {
  const items = []
  if (halloumi) items.push({ id: 'halloumi', asset: 'halloumi', dx: 0, scale: 1, z: 2 })
  if (cheese >= 1) items.push({ id: 'cheese', asset: 'cheese', dx: 0, scale: 1, z: 4 })
  if (cheese >= 2) items.push({ id: 'extra-cheese', asset: 'extra-cheese', dx: 0, scale: 1, z: 5 })
  // Two eggs overlap a little, the second laid over the first, as they would
  // be in a roll; side by side they would read as a pair of eyes.
  const slots = [[0], [-.13, .14]][eggs - 1] ?? []
  for (const [index, dx] of slots.entries()) {
    items.push({ id: 'egg-' + index, asset: 'egg', dx, dy: index ? .012 : -.004, scale: eggs > 1 ? .86 : 1, z: 7 + index })
  }
  if (onions && plate.boxes['fried-onions']) items.push({ id: 'fried-onions', asset: 'fried-onions', dx: 0, scale: 1, z: 6 })
  return items
}

const toppingNames = { cheese: 'cheese', 'extra-cheese': 'extra cheese', egg: 'egg', halloumi: 'halloumi', 'fried-onions': 'fried onions' }

export const HotDogScene = (() => {
  let stage
  let rig
  let status
  let base
  let product
  let options = []
  let selection = new Set()
  let engine
  const shown = new Map() // id -> { node, item, leaving }
  let busyUntil = 0
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

  function setStatus(phase, label) {
    if (performance.now() < busyUntil && phase === 'ready') return
    stage.dataset.phase = phase
    if (status.textContent !== label) status.textContent = label
  }

  function layer(name, z, className = '') {
    const [left, top, width] = plate.boxes[name]
    const node = document.createElement('img')
    node.className = 'hd-layer' + (className ? ' ' + className : '')
    node.alt = ''
    node.decoding = 'async'
    node.draggable = false
    node.src = assets + name + '.webp'
    Object.assign(node.style, {
      left: left * 100 + '%', top: top / plate.aspect * 100 + '%', width: width * 100 + '%', zIndex: String(z),
    })
    return node
  }

  function place(node, item) {
    const [left, top, width] = plate.boxes[item.asset]
    // Scaled about the item's own centre, then moved along the sausage.
    const centre = left + width / 2 + item.dx
    const w = width * item.scale
    Object.assign(node.style, {
      left: (centre - w / 2) * 100 + '%', width: w * 100 + '%',
      top: (top + (1 - item.scale) * width * .12 + (item.dy ?? 0)) / plate.aspect * 100 + '%', zIndex: String(item.z),
    })
  }

  function animate(node, keyframes, options) {
    if (reducedMotion.matches) return null
    for (const running of node.getAnimations()) running.cancel()
    return node.animate(keyframes, { fill: 'both', ...options })
  }

  // Lands an item on the sausage: it falls a short way, squashes a touch on
  // contact and settles. Its shadow is part of the layer, so it lands with it.
  function drop(node, delay = 0) {
    const run = animate(node, [
      { transform: 'translateY(-38%) scale(1.03)', opacity: 0, offset: 0 },
      { opacity: 1, offset: .25 },
      { transform: 'translateY(3%) scale(1.02, .96)', opacity: 1, offset: .72 },
      { transform: 'translateY(0) scale(1)', opacity: 1, offset: 1 },
    ], { duration: 460, delay, easing: 'cubic-bezier(.3, .0, .5, 1)' })
    run?.finished.then(() => run.cancel(), () => {})
    return 460 + delay
  }

  function update(selected, { stagger = 0 } = {}) {
    selection = new Set(selected)
    const wanted = layoutToppings(wantedToppings(product, selection))
    const ids = new Set(wanted.map(({ id }) => id))
    let longest = 0
    let added = null
    // Remove what is no longer chosen: it lifts away and fades.
    for (const [id, entry] of shown) {
      if (ids.has(id) || entry.leaving) continue
      entry.leaving = true
      const run = animate(entry.node, [
        { transform: 'translateY(0)', opacity: 1 },
        { transform: 'translateY(-26%)', opacity: 0 },
      ], { duration: 240, easing: 'cubic-bezier(.4, 0, 1, 1)' })
      const done = () => {
        if (shown.get(id) === entry) shown.delete(id)
        entry.node.remove()
      }
      if (run) run.finished.then(done, () => {})
      else done()
    }
    let order = 0
    for (const item of wanted) {
      const entry = shown.get(item.id)
      if (entry && !entry.leaving) {
        // Already there: slide to its new place if the layout changed.
        const before = entry.node.getBoundingClientRect()
        place(entry.node, item)
        const after = entry.node.getBoundingClientRect()
        const dx = before.left - after.left
        const s = before.width / (after.width || 1)
        if (Math.abs(dx) > .5 || Math.abs(s - 1) > .01) {
          animate(entry.node, [
            { transform: `translateX(${dx}px) scale(${s})`, transformOrigin: 'left center' },
            { transform: 'translateX(0) scale(1)', transformOrigin: 'left center' },
          ], { duration: 320, easing: 'cubic-bezier(.2, .7, .3, 1)' })
        }
        entry.item = item
        continue
      }
      if (entry) {
        entry.node.remove()
        shown.delete(item.id)
      }
      const node = layer(item.asset, item.z)
      place(node, item)
      base.append(node)
      shown.set(item.id, { node, item, leaving: false })
      longest = Math.max(longest, drop(node, stagger + order++ * 140))
      added = item
    }
    if (added && !reducedMotion.matches) {
      busyUntil = performance.now() + longest
      stage.dataset.phase = 'assembling'
      status.textContent = 'Adding ' + toppingNames[added.asset] + '…'
      setTimeout(() => engine.paint(), longest + 20)
    }
    showDrink()
    engine.reconcile({ delay: Math.max(60, longest - 120) })
  }

  // Meal deals: the chosen drink stands beside the chips; a new choice drops in.
  let drink = null
  function showDrink() {
    if (!product.hotdog.meal) return
    const choice = options.find(option => selection.has(option.id) && option.layerKeys?.some(key => key.startsWith('drink-')))
    const src = choice ? choice.cutout ?? choice.image : null
    if (drink?.dataset.choice === choice?.id) return
    const old = drink
    if (old) {
      const run = animate(old, [{ opacity: 1 }, { opacity: 0, transform: 'translateY(-12%)' }], { duration: 200 })
      if (run) run.finished.then(() => old.remove(), () => {})
      else old.remove()
    }
    drink = null
    if (!src) return
    drink = document.createElement('img')
    drink.className = 'hd-side hd-drink'
    drink.alt = ''
    drink.src = src
    drink.dataset.choice = choice.id
    drink.style.width = (choice.sceneWidth ? choice.sceneWidth * .36 : .12) * 100 + '%'
    rig.append(drink)
    drop(drink, 0)
  }

  function targets() {
    const saucy = options.filter(option => (option.layerKeys ?? []).some(key => sauceLanes[key]))
    return [...selection].flatMap(id => {
      const option = saucy.find(choice => choice.id === id)
      if (!option) return []
      const key = option.layerKeys.find(k => sauceLanes[k])
      return [{ key: id, layer: laneLayer(key, saucy.indexOf(option)) }]
    })
  }

  function init({ profile, selection: selected = [], options: list = [] }) {
    stage = document.querySelector('#stage')
    rig = document.querySelector('#rig')
    status = document.querySelector('#status')
    product = profile.product
    options = list
    document.querySelector('.builder')?.setAttribute('data-scene', 'hotdog')
    stage.dataset.visual = 'hotdog'
    stage.setAttribute('aria-label', profile.name + ' preview')
    base = document.createElement('div')
    base.className = 'hd-plate'
    base.style.aspectRatio = String(1 / plate.aspect)
    if (product.hotdog.meal) {
      // The roll moves left and shrinks so the chips and the drink fit beside it.
      stage.dataset.meal = 'true'
      const chips = document.createElement('img')
      chips.className = 'hd-side hd-chips'
      chips.alt = ''
      chips.src = product.hotdog.meal.chips
      rig.append(chips)
    }
    base.append(layer('ground', 0), layer('back', 1), layer('sausage-shadow', 3, 'hd-sausage'),
      layer('sausage', 3, 'hd-sausage'), layer('front-shadow', 9), layer('front', 10))
    rig.prepend(base)
    engine = createSauceEngine({
      stage, host: base, layer: rig, bottle: document.querySelector('#bottle'), targets, onStatus: setStatus, reducedMotion,
    })
    engine.preload(Object.keys(sauceLanes))
    engine.measure()
    // The first view is shown at rest, already made.
    selection = new Set(selected)
    for (const item of layoutToppings(wantedToppings(product, selection))) {
      const node = layer(item.asset, item.z)
      place(node, item)
      base.append(node)
      shown.set(item.id, { node, item, leaving: false })
    }
    showDrink()
    engine.settle()
    new ResizeObserver(() => {
      engine.measure()
      engine.paint()
    }).observe(stage)
  }

  // Replay: the sausage goes into the roll, then each topping lands and each
  // sauce is squeezed again, in the customer's order. The choices stay as they are.
  function replay() {
    for (const [, entry] of shown) entry.node.remove()
    shown.clear()
    engine.clear()
    engine.paint()
    let delay = 0
    for (const node of base.querySelectorAll('.hd-sausage')) delay = drop(node, 0)
    const current = selection
    if (reducedMotion.matches) update(current)
    else update(current, { stagger: delay - 120 })
  }

  return { init, update, replay }
})()
