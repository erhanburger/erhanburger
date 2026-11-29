// Sauce layer shared by scenes that show food as photographs (the chicken
// shish boxes, the hot dog). It owns a canvas over the stage, squeezes each
// chosen sauce with its own bottle (sauce-motion.js) and keeps the sauces on
// the food in step with the selection:
//
// - State-driven: reconcile() compares the wanted passes with those shown.
//   New passes queue and pour one at a time; a removed pass fades out, even
//   mid-pour, so rapid taps never leave the picture out of step.
// - The scene supplies the passes (targets()) with their geometry; each pass
//   is a sauce-motion layer, optionally with its own point(t, width) path.
// - Units: x from the host's centre, y up from its foot, in host widths.
import { paintSaucePour, paintSauceTrail, preloadSauceBottles, surfacePoint, sauceProfiles } from './sauce-motion.js'

const clamp = value => Math.max(0, Math.min(1, value))
const ease = value => value * value * (3 - 2 * value)

function mix(a, b, share) {
  const parse = hex => [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16))
  const [x, y] = [parse(a), parse(b)]
  return 'rgb(' + x.map((value, index) => Math.round(value + (y[index] - value) * share)).join(',') + ')'
}

// A squeezed line seen from above: a soft darker edge, the sauce's own
// colour, a paler rounded crown and a broken specular highlight from the
// upper left, so it reads as a glossy bead lying on the food.
export function paintGlossyTrail(context, layer, progress, alpha, width) {
  const count = Math.max(2, Math.round(layer.samples * progress))
  const points = []
  for (let index = 0; index < count; index++) {
    const t = progress * index / (count - 1)
    const p = surfacePoint(layer, width, t)
    const ends = Math.min(1, .25 + t * 14, .25 + (progress - t) * 30)
    const swell = 1 + .13 * Math.sin(t * 23 + layer.phase) + .07 * Math.sin(t * 61 + layer.phase * 2)
    points.push({ x: p.x, y: -p.y, w: layer.thickness * width * ends * swell, t })
  }
  // Where a line breaks off, its ends round off and thin like a real bead.
  if (layer.visible) {
    for (let index = 0; index < points.length; index++) {
      let gap = 99
      for (let k = 1; k < 14 && gap === 99; k++) {
        if (points[index - k] && !points[index - k].on) gap = k
        else if (points[index + k] && !points[index + k].on) gap = k
      }
      if (gap < 14) points[index].w *= .45 + .55 * gap / 14
    }
  }
  const [edge, body, light] = layer.sauce.colours
  const pass = (colour, scale, opacity, dx = 0, dy = 0, keep = () => true) => {
    context.strokeStyle = colour
    context.globalAlpha = alpha * opacity
    for (let index = 1; index < points.length; index++) {
      const a = points[index - 1]
      const b = points[index]
      if (!keep(b)) continue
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
  const fine = Math.min(1, layer.thickness / .012)
  pass(edge, 1.08, .55)
  pass(edge, .95, .5)
  pass(body, .8, 1, -.02, -.02)
  pass(mix(body, light, .2 + fine * .25), .42, .3 + fine * .25, -.1, -.1)
  const shine = layer.sauce.shine
  pass(light, .16, .55 + shine * .4, -.2, -.22, ({ t }) => Math.sin(t * 47 + layer.phase) > -.35)
  pass('#ffffff', .07, shine * .5, -.22, -.24, ({ t }) => Math.sin(t * 31 + layer.phase) > .3)
  context.restore()
}


// Used by the hot dog and nugget scenes: layers give point(t, width).
// A piped bead of sauce: thicker where the bottle paused at a turn, thinner
// on the straights, ends that thin and break off; a dark edge, the sauce's
// colour, a pale rounded crown and a broken glossy highlight from the upper
// left. The engine adds a soft shadow under it.
export function paintBead(context, layer, progress, alpha, width) {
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
    b.on = layer.visible ? layer.visible(b.t) : layer.gaps ? Math.sin(b.t * Math.PI * 2 * layer.turns * 2 + layer.phase) > -.25 : true
  }
  // Where a line breaks off, its ends round off and thin like a real bead.
  if (layer.visible) {
    for (let index = 0; index < points.length; index++) {
      let gap = 99
      for (let k = 1; k < 14 && gap === 99; k++) {
        if (points[index - k] && !points[index - k].on) gap = k
        else if (points[index + k] && !points[index + k].on) gap = k
      }
      if (gap < 14) points[index].w *= .45 + .55 * gap / 14
    }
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

export const sauceTimings = { enter: 240, pour: 900, exit: 215 }
const pourTime = sauceTimings.enter + sauceTimings.pour + sauceTimings.exit
const fadeTime = 260

export function sauceLabel(layer) {
  const label = layer.sauce.label
  return label.startsWith('BBQ') ? label : label.toLowerCase()
}

// host: the element whose box defines the units; layer: where the canvas
// lives (defaults to host), so it can sit above layers drawn in the host.
export function createSauceEngine({ stage, host, layer = host, bottle, targets, onStatus, reducedMotion }) {
  const canvas = document.createElement('canvas')
  canvas.className = 'stage-sauce'
  const context = canvas.getContext('2d')
  const buffer = document.createElement('canvas')
  const bufferContext = buffer.getContext('2d')
  layer.append(canvas)
  let view = { ox: 0, oy: 0, s: 0, scale: 1, bx: 0, by: 0 }
  let frame = 0
  let sauces = []
  const now = () => performance.now()

  function measure() {
    const stageBox = stage.getBoundingClientRect()
    const hostBox = host.getBoundingClientRect()
    const layerBox = layer.getBoundingClientRect()
    if (!stageBox.width || !hostBox.width) return
    const scale = Math.min(devicePixelRatio || 1, 2)
    Object.assign(canvas.style, {
      left: stageBox.left - layerBox.left + 'px', top: stageBox.top - layerBox.top + 'px',
      width: stageBox.width + 'px', height: stageBox.height + 'px',
    })
    for (const surface of [canvas, buffer]) {
      surface.width = Math.round(stageBox.width * scale)
      surface.height = Math.round(stageBox.height * scale)
    }
    view = {
      ox: hostBox.left + hostBox.width / 2 - stageBox.left, oy: hostBox.bottom - stageBox.top, s: hostBox.width, scale,
      // The bottle is placed from the layer's centre and foot; the sauce from the
      // host's. This is the shift between them (zero when they are the same box).
      bx: hostBox.left + hostBox.width / 2 - (layerBox.left + layerBox.width / 2), by: hostBox.bottom - layerBox.bottom,
    }
  }

  function progressOf(entry, time) {
    if (entry.state === 'rest') return 1
    if (entry.state === 'pouring') return ease(clamp((time - entry.t0 - sauceTimings.enter) / sauceTimings.pour))
    return entry.from ?? 0
  }

  function reconcile({ delay = 60 } = {}) {
    // The layout may have moved since the last measure without the stage
    // resizing (fonts, the price line), so measure again on every change.
    measure()
    const time = now()
    const wanted = targets()
    const keys = new Set(wanted.map(({ key }) => key))
    for (const entry of sauces) {
      if (keys.has(entry.key) && entry.state !== 'fading') continue
      if (entry.state === 'queued') entry.state = 'dropped'
      else if (entry.state !== 'fading') {
        entry.from = progressOf(entry, time)
        entry.state = 'fading'
        entry.t0 = time
      }
    }
    const showing = new Set(sauces.filter(({ state }) => state !== 'fading' && state !== 'dropped').map(({ key }) => key))
    for (const target of wanted) {
      if (!showing.has(target.key)) sauces.push({ ...target, state: 'queued', t0: time + delay })
    }
    sauces = sauces.filter(({ state }) => state !== 'dropped')
    if (reducedMotion.matches) sauces = wanted.map(target => ({ ...target, state: 'rest' }))
    start()
  }

  // Shows every wanted pass at rest (first paint, or after "Make another").
  function settle() {
    measure()
    sauces = targets().map(target => ({ ...target, state: 'rest' }))
    paint(now())
  }

  function clear() {
    sauces = []
  }

  function step(time) {
    let pouring = sauces.find(({ state }) => state === 'pouring')
    if (pouring && time - pouring.t0 >= pourTime) {
      pouring.state = 'rest'
      pouring = null
    }
    if (!pouring) {
      const next = sauces.find(({ state }) => state === 'queued')
      if (next && time >= next.t0) {
        next.state = 'pouring'
        next.t0 = time
        pouring = next
      }
    }
    for (const entry of sauces) if (entry.state === 'fading' && time - entry.t0 >= fadeTime) entry.state = 'dropped'
    sauces = sauces.filter(({ state }) => state !== 'dropped')
    return { pouring, moving: sauces.some(({ state }) => state !== 'rest') }
  }

  function paint(time) {
    if (!view.s) return false
    const { pouring, moving } = step(time)
    const { ox, oy, s, scale } = view
    // The sauce is painted on its own layer, then laid on the food with a
    // soft shadow so it sits on the food rather than floating over it.
    bufferContext.setTransform(1, 0, 0, 1, 0, 0)
    bufferContext.clearRect(0, 0, buffer.width, buffer.height)
    bufferContext.setTransform(scale, 0, 0, scale, ox * scale, oy * scale)
    for (const entry of sauces) {
      if (entry.state === 'rest') paintSauceTrail(bufferContext, entry.layer, 1, 1, s, 0)
      else if (entry.state === 'fading') {
        paintSauceTrail(bufferContext, entry.layer, entry.from, 1 - ease(clamp((time - entry.t0) / fadeTime)), s, 0)
      }
    }
    if (pouring) {
      paintSaucePour({
        context: bufferContext, bottle, canvas: { style: {} }, traceDepth: 0, layer: pouring.layer,
        elapsed: time - pouring.t0, timings: sauceTimings, width: s, canvasSize: 0, verticalRoom: s * 2,
      })
      if (view.bx || view.by) bottle.style.transform = `translate(${view.bx}px, ${view.by}px) ` + bottle.style.transform
      onStatus('saucing', 'Adding ' + sauceLabel(pouring.layer) + '…')
    } else {
      bottle.style.visibility = 'hidden'
      onStatus(moving ? 'assembling' : 'ready', moving ? 'Adjusting your order…' : 'Ready')
    }
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.save()
    context.shadowColor = 'rgba(28, 14, 6, .5)'
    context.shadowBlur = 3 * scale
    context.shadowOffsetY = 1.5 * scale
    context.drawImage(buffer, 0, 0)
    context.restore()
    return moving || Boolean(pouring)
  }

  function tick() {
    frame = 0
    if (paint(now())) frame = requestAnimationFrame(tick)
  }

  function start() {
    if (!frame) frame = requestAnimationFrame(tick)
  }

  function preload(keys) {
    if (!reducedMotion.matches) preloadSauceBottles(keys.map(key => ({ sauce: sauceProfiles[key] })))
  }

  return { canvas, measure, reconcile, settle, clear, paint: () => paint(now()), start, preload }
}

export { surfacePoint }
