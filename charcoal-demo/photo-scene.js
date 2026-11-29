// Photo scenes: a product shown in its approved photograph (the chicken shish
// boxes), with the chosen sauces squeezed over the food by the shared bottle
// from sauce-motion.js. Other choices do not change the photograph.
//
// State-driven: the sauces on the food always converge to the selection.
// New sauces queue and pour one at a time; a deselected sauce fades away,
// even mid-pour, so rapid taps never leave the picture out of step.
//
// A product opts in with `photo: { src, small, sauceArea, sauceAmounts }`:
// sauceArea is [left, top, right, bottom] of the food the sauce goes on, as
// shares of the photo; sauceAmounts maps option ids to 'little' or 'extra'.
import { sauceProfiles } from './sauce-motion.js'
import { createSauceEngine, paintGlossyTrail } from './sauce-engine.js'

// How each sauce is squeezed over food seen from above. Creamy sauces go on
// as a full zigzag, burger sauce as one stripe down the middle, thinner
// sauces as a tighter, finer zigzag.
// thickness is the line's width as a share of the photo's width.
const sauceStyles = {
  'garlic-mayo': { path: 'drizzle', turns: 6, width: .74, thickness: .0135 },
  mayo: { path: 'drizzle', turns: 6, width: .74, thickness: .013 },
  'burger-sauce': { path: 'stripe', width: 0, thickness: .017 },
  ketchup: { path: 'drizzle', turns: 7, width: .66, thickness: .0085 },
  'bbq-sauce': { path: 'drizzle', turns: 7, width: .66, thickness: .0085 },
  'chilli-sauce': { path: 'drizzle', turns: 8, width: .68, thickness: .0075 },
  mustard: { path: 'drizzle', turns: 7, width: .62, thickness: .0075 },
}

// The sauces to show for a selection, in the order they were chosen. Each
// sauce choice keeps its own lane (a small shift and phase), so a line never
// moves when other sauces come and go.
function sauceTargets(photo, options, selectedIds) {
  const saucy = options.filter(option => (option.layerKeys ?? []).some(key => sauceProfiles[key]))
  return [...selectedIds].flatMap(id => {
    const option = saucy.find(choice => choice.id === id)
    if (!option) return []
    const sauceKey = option.layerKeys.find(key => sauceProfiles[key])
    return [{ id, sauceKey, lane: saucy.indexOf(option), amount: photo.sauceAmounts?.[id] ?? 'normal' }]
  })
}

// Rig units: x from the photo's centre, y up from its foot, both in photo widths.
function sauceLayers(target, photo, aspect) {
  const [left, top, right, bottom] = photo.sauceArea
  const style = sauceStyles[target.sauceKey] ?? sauceStyles.ketchup
  const profile = sauceProfiles[target.sauceKey]
  const span = right - left
  const lane = ((target.lane * 3) % 5 - 2)
  const centre = (left + right) / 2 - .5 + lane * span * .035
  const head = (1 - top) * aspect
  const length = (bottom - top) * aspect
  // Each lane slants a little differently and turns at its own rate, so two
  // sauces cross each other instead of running in step.
  const slant = [0, .05, -.06, .08, -.03][target.lane % 5] * span
  const layer = ({ share = 1, body = 1, phase = 0, inset = .06, turns = 0 } = {}) => ({
    key: target.sauceKey, path: style.path, turns: (style.turns + (target.lane % 3) - 1 + turns) * share, samples: 160, slant,
    offset: centre, width: span * style.width, phase: lane * .7 + phase,
    y: head - length * (inset + lane * .012), height: length * (1 - inset * 2) * share,
    thickness: style.thickness * body, sauce: { ...profile, body: profile.body * body }, paintTrail: paintGlossyTrail,
  })
  if (target.amount === 'little') return [layer({ share: .55, body: .7, inset: .14 })]
  if (target.amount === 'extra') return [layer({ body: 1.3 }), layer({ body: 1.1, phase: 2.2, turns: -1, share: .6, inset: .2 })]
  return [layer()]
}

export const PhotoScene = (() => {
  let stage
  let rig
  let status
  let image
  let photo
  let aspect = .642
  let options = []
  let selection = new Set()
  let engine
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

  function setStatus(phase, label) {
    stage.dataset.phase = phase
    if (status.textContent !== label) status.textContent = label
  }

  function targets() {
    return sauceTargets(photo, options, selection).flatMap(target =>
      sauceLayers(target, photo, aspect).map((layer, pass) => ({ key: target.id + '#' + pass, layer })))
  }

  function showPhoto() {
    image.classList.remove('is-entering')
    if (reducedMotion.matches) return
    void image.offsetWidth
    image.classList.add('is-entering')
  }

  function init({ profile, selection: selected = [], options: list = [] }) {
    stage = document.querySelector('#stage')
    rig = document.querySelector('#rig')
    status = document.querySelector('#status')
    document.querySelector('.builder')?.setAttribute('data-scene', 'photo')
    photo = profile.photo
    aspect = photo.height / photo.width
    options = list
    selection = new Set(selected)
    stage.dataset.visual = 'shish-photo'
    stage.setAttribute('aria-label', profile.name + ' preview')
    image = document.createElement('img')
    image.className = 'stage-photo'
    image.alt = ''
    image.decoding = 'async'
    image.width = photo.width
    image.height = photo.height
    image.srcset = photo.small + ' 700w, ' + photo.src + ' 1400w'
    image.sizes = '(min-width: 900px) 760px, 100vw'
    image.src = photo.src
    rig.prepend(image)
    engine = createSauceEngine({
      stage, host: rig, bottle: document.querySelector('#bottle'), targets, onStatus: setStatus, reducedMotion,
    })
    engine.preload(Object.keys(sauceStyles))
    showPhoto()
    engine.measure()
    // Sauces already chosen (e.g. after "Make another") are shown at rest.
    engine.settle()
    new ResizeObserver(() => {
      engine.measure()
      engine.paint()
    }).observe(stage)
    reducedMotion.addEventListener('change', () => {
      if (reducedMotion.matches) engine.reconcile()
    })
  }

  function update(selected) {
    selection = new Set(selected)
    engine.reconcile()
  }

  function replay() {
    showPhoto()
    engine.clear()
    engine.reconcile({ delay: reducedMotion.matches ? 0 : 320 })
  }

  return { init, update, replay }
})()
