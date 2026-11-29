// Chicken nuggets scene: the tray with 6 or 9 nuggets (nugget-layout.js), and
// for the meal deal the same tray with chips and the chosen drink beside it
// (meal-sides.js). Sauces are squeezed in lines along the portion, riding over
// the nuggets and sagging into the gaps between them; each sauce keeps its
// own row and height, so several sauces stay apart.
//
// State-driven like the other scenes: the selection decides the picture;
// animations (nuggets dropping in or lifting out, bottles squeezing) are only
// the way there and can be interrupted at any point.
import { nuggetLayout, placeNugget, surfaceAt, onNugget, portionSpan, plateAspect, trayAsset, nuggetVariant } from './nugget-layout.js'
import { sauceProfiles } from './sauce-motion.js'
import { createSauceEngine, paintBead } from './sauce-engine.js'
import { createMealSides } from './meal-sides.js'

// row: which nuggets the line rides on; lift: how high on them (0–1);
// pattern and size give each sauce its own character.
const sauceLines = {
  ketchup: { row: 'front', lift: .78, turns: 5, amp: .006, thickness: 0.0131 },
  mayo: { row: 'back', lift: .84, turns: 4, amp: .005, thickness: 0.0131 },
  'garlic-mayo': { row: 'front', lift: .5, turns: 3, amp: .008, thickness: 0.0156,
    colours: ['#8c7d58', '#eadcae', '#fffbe8'] },
  'burger-sauce': { row: 'back', lift: .3, turns: 2, amp: .003, thickness: 0.0163,
    colours: ['#9a5a3c', '#f0a982', '#ffe0cc'] },
  // On 6 pieces there is no middle row: BBQ then rides between mayo and burger sauce.
  'bbq-sauce': { row: 'middle', lift: .75, alt: { row: 'back', lift: .5 }, turns: 6, amp: .006, thickness: 0.0119 },
  mustard: { row: 'back', lift: .95, turns: 5, amp: .004, thickness: 0.0106 },
  'chilli-sauce': { row: 'back', lift: .1, turns: 7, amp: .003, thickness: 0.0106,
    colours: ['#4c0d06', '#a8190c', '#ff7a4a'] },
}

function laneLayer(sauceKey, index, layout) {
  const base = sauceLines[sauceKey] ?? sauceLines.ketchup
  const line = base.alt && !layout.some(n => n.row === base.row) ? { ...base, ...base.alt } : base
  const [from, to] = portionSpan(layout)
  const start = from + (index % 3) * .012
  const end = to - ((index + 1) % 3) * .012
  const phase = index * 1.7
  // The line's height follows the nuggets, smoothed so it flows over them.
  const weights = [1, 2, 3, 4, 3, 2, 1]
  const height = x => weights.reduce((sum, w, i) => sum + w * surfaceAt(layout, line.row, line.lift, x + (i - 3) * .012), 0) / 16
  const point = (t, width) => {
    const x = start + (end - start) * t
    const a = t * Math.PI * 2 * line.turns + phase + .5 * Math.sin(t * 7.3 + phase)
    const y = height(x) + Math.sin(a) * line.amp * (.75 + .25 * Math.sin(t * 13 + phase))
    // Rig units: from the plate's centre, up from its foot, in plate widths.
    return { x: (x - .5) * width, y: y * width }
  }
  const profile = sauceProfiles[sauceKey]
  return {
    // Squeezed across a gap the sauce does not hang in the air: the line
    // breaks off at a nugget's edge and starts again on the next.
    visible: t => onNugget(layout, line.row, start + (end - start) * t),
    key: sauceKey, point, samples: 260, phase, turns: line.turns,
    y: height((start + end) / 2), width: end - start, thickness: line.thickness,
    sauce: { ...profile, colours: line.colours ?? profile.colours, body: profile.body * 1.5 },
    paintTrail: paintBead,
  }
}

export const NuggetScene = (() => {
  let stage
  let rig
  let status
  let plate
  let product
  let options = []
  let selection = new Set()
  let engine
  let sides = null
  let count = 6
  let layout = nuggetLayout(6)
  const shown = new Map() // nugget id -> node
  let busyUntil = 0
  let settleTimer = 0
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

  function setStatus(phase, label) {
    if (performance.now() < busyUntil && phase === 'ready') return
    stage.dataset.phase = phase
    if (status.textContent !== label) status.textContent = label
  }

  function animate(node, keyframes, settings) {
    if (reducedMotion.matches) return null
    for (const running of node.getAnimations()) running.cancel()
    return node.animate(keyframes, { fill: 'both', ...settings })
  }

  // A nugget falls a short way onto the tray, settles with a small bounce.
  function drop(node, delay = 0) {
    // Solid from the first frame: it falls in from just above, never a ghost.
    const run = animate(node, [
      { translate: '0 -42%', opacity: 0, offset: 0 },
      { opacity: 1, offset: .08 },
      { translate: '0 3%', offset: .72 },
      { translate: '0 0', opacity: 1, offset: 1 },
    ], { duration: 380, delay, easing: 'cubic-bezier(.4, 0, .6, 1)' })
    run?.finished.then(() => run.cancel(), () => {})
    return 380 + delay
  }

  function wantedCount() {
    return selection.has('nuggets-9') ? 9 : 6
  }

  function targets() {
    const saucy = options.filter(option => (option.layerKeys ?? []).some(key => sauceLines[key]))
    return [...selection].flatMap(id => {
      const option = saucy.find(choice => choice.id === id)
      if (!option) return []
      const key = option.layerKeys.find(k => sauceLines[k])
      return [{ key: id + '@' + count, layer: laneLayer(key, saucy.indexOf(option), layout) }]
    })
  }

  // Places the portion. Nuggets that stay slide to their new spots, new ones
  // drop in one after another, removed ones lift away.
  function arrange(animated) {
    let longest = 0
    let order = 0
    const ids = new Set(layout.map(({ id }) => id))
    for (const [id, node] of shown) {
      if (ids.has(id)) continue
      shown.delete(id)
      const run = animated ? animate(node, [{ translate: '0 0', opacity: 1 }, { translate: '0 -40%', opacity: 0 }],
        { duration: 260, delay: (8 - id) * 60, easing: 'cubic-bezier(.4, 0, 1, 1)' }) : null
      if (run) run.finished.then(() => node.remove(), () => {})
      else node.remove()
      longest = Math.max(longest, 320)
    }
    for (const nugget of layout) {
      let node = shown.get(nugget.id)
      if (node) {
        const before = node.getBoundingClientRect()
        placeNugget(node, nugget)
        const after = node.getBoundingClientRect()
        const dx = before.left - after.left
        const dy = before.top - after.top
        if (animated && (Math.abs(dx) > .5 || Math.abs(dy) > .5)) {
          animate(node, [{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: 300, easing: 'cubic-bezier(.2, .7, .3, 1)' })
        }
        continue
      }
      node = document.createElement('img')
      node.className = 'ng-nugget'
      node.alt = ''
      node.src = nuggetVariant(nugget)
      placeNugget(node, nugget)
      plate.append(node)
      shown.set(nugget.id, node)
      if (animated) longest = Math.max(longest, drop(node, 120 + order++ * 150))
    }
    return longest
  }

  function update(selected) {
    selection = new Set(selected)
    sides?.update(selection)
    const next = wantedCount()
    if (next !== count) {
      // The sauces are lifted while the portion changes, then laid again on
      // the new arrangement once the nuggets have settled.
      count = next
      layout = nuggetLayout(count)
      engine.clear()
      engine.canvas.style.opacity = '0'
      engine.paint()
      const longest = arrange(!reducedMotion.matches)
      busyUntil = performance.now() + longest
      if (longest) {
        stage.dataset.phase = 'assembling'
        status.textContent = count === 9 ? 'Adding three more nuggets…' : 'Taking three nuggets out…'
      }
      clearTimeout(settleTimer)
      settleTimer = setTimeout(() => {
        engine.settle()
        engine.canvas.style.opacity = '1'
        engine.reconcile()
      }, longest + 40)
      return
    }
    engine.reconcile()
  }

  function init({ profile, selection: selected = [], options: list = [] }) {
    stage = document.querySelector('#stage')
    rig = document.querySelector('#rig')
    status = document.querySelector('#status')
    product = profile.product
    options = list
    selection = new Set(selected)
    document.querySelector('.builder')?.setAttribute('data-scene', 'nuggets')
    stage.dataset.visual = 'nuggets'
    stage.setAttribute('aria-label', profile.name + ' preview')
    plate = document.createElement('div')
    plate.className = 'ng-plate'
    plate.style.aspectRatio = String(1 / plateAspect)
    const tray = document.createElement('img')
    tray.className = 'ng-tray'
    tray.alt = ''
    tray.src = trayAsset
    plate.append(tray)
    rig.prepend(plate)
    if (product.nuggets.meal) {
      stage.dataset.meal = 'true'
      sides = createMealSides({ rig, options, chips: product.nuggets.meal.chips, chipsTray: true, drinkScale: .5, animate, drop: node => drop(node) })
      sides.update(selection)
    }
    count = wantedCount()
    layout = nuggetLayout(count)
    arrange(false)
    engine = createSauceEngine({
      stage, host: plate, layer: rig, bottle: document.querySelector('#bottle'), targets, onStatus: setStatus, reducedMotion,
    })
    engine.canvas.classList.add('ng-sauce')
    engine.preload(Object.keys(sauceLines))
    engine.settle()
    new ResizeObserver(() => {
      engine.measure()
      engine.paint()
    }).observe(stage)
  }

  // Replay: the tray is filled again nugget by nugget, then the sauces are squeezed again.
  function replay() {
    for (const [, node] of shown) node.remove()
    shown.clear()
    engine.clear()
    engine.paint()
    const longest = arrange(!reducedMotion.matches)
    busyUntil = performance.now() + longest
    engine.reconcile({ delay: reducedMotion.matches ? 0 : longest })
  }

  return { init, update, replay }
})()
