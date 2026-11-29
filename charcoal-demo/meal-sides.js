// The chips and the drink that stand beside the main item in a meal deal.
// Shared by every scene that shows a meal (hot dog, chicken nuggets), so a
// meal is always "the main item's own scene + these sides".
//
// - The chips are the standard portion photo.
// - The drink is the customer's choice. Until one is chosen, a plain neutral
//   bottle stands in its place, so no brand is shown as if it were chosen.
// - A new drink choice drops in; the previous one lifts away.
const placeholder = './assets/props/drink-placeholder.webp'

export function createMealSides({ rig, options, chips, animate, drop }) {
  const chipsNode = document.createElement('img')
  chipsNode.className = 'meal-side meal-chips'
  chipsNode.alt = ''
  chipsNode.src = chips
  rig.append(chipsNode)
  let drink = null

  function update(selection) {
    const choice = options.find(option => selection.has(option.id) && option.layerKeys?.some(key => key.startsWith('drink-')))
    const id = choice?.id ?? 'none'
    if (drink?.dataset.choice === id) return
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
    drink.dataset.choice = id
    drink.style.width = (choice?.sceneWidth ? choice.sceneWidth * .36 : .15) * 100 + '%'
    rig.append(drink)
    if (choice && old) drop(drink, 0)
  }

  return { update }
}
