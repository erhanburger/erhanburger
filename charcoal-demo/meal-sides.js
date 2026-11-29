// The chips and the drink that stand beside the main item in a meal deal.
// Shared by every scene that shows a meal (hot dog, chicken nuggets), so a
// meal is always "the main item's own scene + these sides".
//
// - The chips are the standard portion photo.
// - The drink is the customer's choice. Until one is chosen, a plain neutral
//   bottle stands in its place, so no brand is shown as if it were chosen.
// - A new drink choice drops in; the previous one lifts away.
const placeholder = './assets/props/drink-placeholder.webp'

export function createMealSides({ rig, options, chips, chipsTray = false, drinkScale: sizeOf = .36, animate, drop }) {
  // Soft contact shadows on the board under the chips and the drink.
  for (const kind of ['chips', 'drink']) {
    const shadow = document.createElement('span')
    shadow.className = 'meal-contact meal-contact--' + kind
    rig.append(shadow)
  }
  if (chipsTray) {
    // The chips on the same tray as the Chips product, not loose on the board.
    const tray = document.createElement('img')
    tray.className = 'meal-side meal-chips-tray'
    tray.alt = ''
    tray.src = './assets/props/tray.webp'
    rig.append(tray)
  }
  const chipsNode = document.createElement('img')
  chipsNode.className = 'meal-side meal-chips' + (chipsTray ? ' on-tray' : '')
  chipsNode.alt = ''
  chipsNode.src = chips
  rig.append(chipsNode)
  let drink = null

  function update(selection) {
    const choice = options.find(option => selection.has(option.id) && option.layerKeys?.some(key => key.startsWith('drink-')))
    const id = choice?.id ?? 'none'
    if (drink?.dataset.drink === id) return
    const old = drink
    if (old) {
      const run = animate(old, [{ opacity: getComputedStyle(old).opacity }, { opacity: 0, transform: 'translateY(-12%)' }], { duration: 200 })
      if (run) run.finished.then(() => old.remove(), () => {})
      else old.remove()
    }
    drink = document.createElement('img')
    drink.className = 'meal-side meal-drink' + (choice ? '' : ' is-placeholder')
    drink.alt = ''
    drink.src = choice ? choice.cutout ?? choice.image : placeholder
    drink.dataset.drink = id
    drink.style.width = (choice?.sceneWidth ? choice.sceneWidth * sizeOf : .19) * 100 + '%'
    rig.append(drink)
    if (choice && old) drop(drink, 0)
  }

  return { update }
}
