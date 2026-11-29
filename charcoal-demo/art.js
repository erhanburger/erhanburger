// Product pictures for cards (menu, home, deals). Each card shows the builder
// scene frozen at rest, built from the same layer data (product-profiles.js and
// burger-layers.js) on the same dark pass, so a card always matches what the
// customer will build: a Half Pounder has two patties, a hot dog with cheese
// shows its cheese, a meal deal shows its main, chips and a drink. A product
// may give its own `art` (cut-outs with src, w, x, base, z, rotate) when it has
// no scene of its own. If every picture fails to load, the tile shows the
// Er-Han grill mark instead of an empty box.
import { productProfile } from './product-profiles.js'
import { burgerProfile } from './burger-layers.js'
import { createDefaultSelections } from './catalog.js'
import { nuggetLayout, placeNugget, plateAspect, trayAsset, nuggetVariant } from './nugget-layout.js'
// Lazy pictures still arrive even if the page is never scrolled (for example a
// full-page capture or a preview that cannot detect scrolling).
let sweepScheduled = false
function scheduleSweep() {
  if (sweepScheduled) return
  sweepScheduled = true
  const sweep = () => setTimeout(() => {
    for (const image of document.querySelectorAll('.art img[loading="lazy"]')) image.loading = 'eager'
  }, 600)
  if (document.readyState !== 'loading') sweep()
  else addEventListener('DOMContentLoaded', sweep, { once: true })
}

// The layers on show at rest, with their height above the surface.
export function restingLayers(product) {
  let profile = productProfile(product, burgerProfile)
  if (!profile.layers) profile = { ...burgerProfile, ...profile }
  const options = product.optionGroups.flatMap(group => group.options)
  const selected = createDefaultSelections(product, product.cardChoices ?? [])
  const keys = new Set(profile.fixedLayerKeys ?? [])
  for (const option of options) if (selected.has(option.id)) for (const key of option.layerKeys ?? []) keys.add(key)
  for (const option of options) if (selected.has(option.id)) for (const key of option.removeLayerKeys ?? []) keys.delete(key)
  let height = 0
  const layers = []
  for (const layer of profile.layers) {
    if (!(layer.required || keys.has(layer.key))) continue
    const y = layer.positionY ?? height
    height += layer.step ?? 0
    if (!layer.sauce && layer.asset) layers.push({ ...layer, y })
  }
  const closing = layers.find(layer => layer.key === profile.closingLayerKey)
  // The lid sits slightly open on cards so the fillings (cheese, egg, a second
  // patty) can be told apart at a glance.
  if (closing) Object.assign(closing, { y: closing.y + .12, restingAngle: -6 })
  return { visual: profile.visual ?? 'burger', layers, tall: Boolean(closing && closing.y >= .685) }
}

function image(src, eager, onError) {
  const node = document.createElement('img')
  node.alt = ''
  node.decoding = 'auto'
  node.loading = eager ? 'eager' : 'lazy'
  node.draggable = false
  node.addEventListener('error', onError, { once: true })
  node.src = src
  return node
}

export function productArt(product, { eager = false, className = '' } = {}) {
  const art = document.createElement('div')
  art.className = 'art' + (className ? ' ' + className : '')
  art.setAttribute('aria-hidden', 'true')
  const rig = document.createElement('div')
  rig.className = 'art-rig'
  art.append(rig)
  let count = 0
  let failed = 0
  const onError = event => {
    event.target.remove()
    if (++failed === count) art.classList.add('art--missing')
  }
  const profile = productProfile(product, burgerProfile)
  if (profile.layout === 'photo') {
    // The same approved photograph as the builder, whole, on the card's pass.
    art.dataset.visual = 'shish-photo'
    const node = image(profile.photo.small, eager, onError)
    node.className = 'art-shish'
    art.append(node)
    count++
  } else if (profile.layout === 'nuggets') {
    // The builder's tray of 6 nuggets, from the same layout; a meal adds its
    // chips and the card's drink beside it.
    art.dataset.visual = 'nuggets'
    const plate = document.createElement('div')
    plate.className = 'art-nuggets'
    plate.style.aspectRatio = String(1 / plateAspect)
    const tray = image(trayAsset, eager, onError)
    tray.className = 'ng-tray'
    plate.append(tray)
    count++
    for (const nugget of nuggetLayout(6)) {
      const node = image(nuggetVariant(nugget), eager, onError)
      node.className = 'ng-nugget'
      placeNugget(node, nugget)
      plate.append(node)
      count++
    }
    art.append(plate)
    if (product.nuggets.meal) {
      // The same composition as the builder: chips on their tray, then the drink.
      art.dataset.meal = 'true'
      const chipsTray = image(trayAsset, eager, onError)
      chipsTray.className = 'art-nuggets-chips-tray'
      const chips = image(product.nuggets.meal.chips, eager, onError)
      chips.className = 'art-nuggets-chips'
      art.append(chipsTray, chips)
      count += 2
      const choice = product.optionGroups.flatMap(group => group.options).find(option => option.id === product.cardChoices?.[0])
      if (choice) {
        const can = image(choice.cutout ?? choice.image, eager, onError)
        can.className = 'art-nuggets-drink'
        can.style.width = (choice.sceneWidth ? choice.sceneWidth * .42 : .12) * 100 + '%'
        art.append(can)
        count++
      }
    }
  } else if (profile.layout === 'hotdog') {
    // A still of the builder's hot dog scene, made from the same layers.
    art.dataset.visual = 'hotdog'
    const node = image(product.hotdog.card, eager, onError)
    node.className = 'art-hotdog'
    art.append(node)
    count++
    if (product.hotdog.meal) {
      // Meal deal: the same hot dog with its chips and the card's drink.
      art.dataset.meal = 'true'
      const chips = image(product.hotdog.meal.chips, eager, onError)
      chips.className = 'art-hotdog-chips'
      const drinkId = product.cardChoices?.[0]
      const choice = product.optionGroups.flatMap(group => group.options).find(option => option.id === drinkId)
      art.append(chips)
      count++
      if (choice) {
        const can = image(choice.cutout ?? choice.image, eager, onError)
        can.className = 'art-hotdog-drink'
        can.style.width = (choice.sceneWidth ? choice.sceneWidth * .3 : .1) * 100 + '%'
        art.append(can)
        count++
      }
    }
  } else if (product.art) {
    // Hand-placed cut-outs: positions are shares of the tile width.
    art.dataset.visual = 'art'
    for (const { src, w = 1, x = 0, base = .14, z = 1, rotate = 0 } of product.art) {
      const node = image(src, eager, onError)
      Object.assign(node.style, {
        width: w * 100 + '%', left: (50 + x * 100) + '%', bottom: base * 100 + 'cqw',
        zIndex: String(z), transform: 'translateX(-50%)' + (rotate ? ' rotate(' + rotate + 'deg)' : ''),
      })
      rig.append(node)
      count++
    }
  } else {
    const { visual, layers, tall } = restingLayers(product)
    art.dataset.visual = visual
    if (tall) art.dataset.tall = 'true'
    rig.append(Object.assign(document.createElement('span'), { className: 'art-contact' }))
    for (const [index, layer] of layers.entries()) {
      const node = image(layer.asset, eager, onError)
      if (layer.menuPhoto) node.className = 'art-photo'
      Object.assign(node.style, {
        width: layer.width * 100 + '%',
        left: 'calc(50% + ' + layer.offset * 100 + '%)',
        bottom: layer.y * 100 + 'cqw',
        zIndex: String(index + 1),
        transform: 'translateX(-50%)' + (layer.restingAngle ? ' rotate(' + layer.restingAngle + 'deg)' : ''),
      })
      rig.append(node)
      count++
    }
  }
  if (!eager) scheduleSweep()
  return art
}
