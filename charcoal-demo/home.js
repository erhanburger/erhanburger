import { catalog, formatPrice } from './catalog.js'
import { createBasketUI } from './basket-ui.js'
import { orderContact, formatHours } from './order-config.js'
import { initShell, make, productHref } from './shell.js'
import { productArt } from './art.js'

const status = initShell({ active: 'home' })
const statusNode = document.querySelector('#open-status')
statusNode.textContent = status.open ? status.text + ' · Collection only' :
  status.text + '. Pre-order now and we confirm it when we open.'
statusNode.classList.toggle('is-closed', !status.open)
if (!status.open && status.opensAt) {
  document.querySelector('#start-order').textContent = 'Pre-order for ' + status.opensAt
}

const deals = document.querySelector('#popular-deals')
for (const deal of catalog.products.filter(({ popular }) => popular)) {
  const item = make('li', 'deal-card')
  const [, contents] = deal.name.split(' – ')
  const body = make('div', 'deal-body')
  const name = make('h3', 'deal-name')
  const link = make('a', 'deal-link', contents ?? deal.name)
  link.setAttribute('aria-label', deal.name)
  link.href = productHref(deal.id)
  name.append(link)
  const foot = make('div', 'deal-foot')
  foot.append(make('span', 'price', formatPrice(deal.basePricePence)), make('span', 'menu-customise', 'Choose a drink'))
  foot.lastChild.setAttribute('aria-hidden', 'true')
  body.append(make('p', 'label deal-no', 'Popular meal deal'), name, foot)
  item.append(productArt(deal, { eager: true }), body)
  deals.append(item)
}

// Explore the menu: one card per menu category, straight to that section.
const categoryGrid = document.querySelector('#category-grid')
const covers = {
  'meal-deals': 'deal-1', 'beef-burgers': 'half-pounder-with-cheese', 'chicken-burgers': 'chicken-burger',
  'veggie-burgers': 'veggie-burger', shish: 'chicken-shish-medium-with-chips', 'hot-dogs': 'hot-dog-with-cheese',
  sides: 'chips', drinks: 'coca-cola-classic',
}
for (const category of catalog.categories) {
  const items = catalog.products.filter(({ categoryId }) => categoryId === category.id)
  if (!items.length) continue
  const from = Math.min(...items.map(({ basePricePence }) => basePricePence))
  const item = make('li')
  const link = make('a', 'category-card')
  link.href = './menu.html#' + category.id
  const cover = items.find(product => product.id === covers[category.id]) ?? items[0]
  link.append(productArt(cover, { className: 'art--card', eager: true }),
    make('span', 'category-card-name', category.name),
    make('span', 'label category-card-meta', 'From ' + formatPrice(from)))
  item.append(link)
  categoryGrid.append(item)
}

for (const link of document.querySelectorAll('.phone-link')) {
  link.href = orderContact.phoneHref
  link.textContent = orderContact.phoneLabel
}
document.querySelector('#visit-address').textContent = orderContact.address
document.querySelector('#visit-map').href = orderContact.mapUrl
document.querySelector('#visit-hours').append(...orderContact.hours.map(hours => {
  const [days, ...times] = formatHours(hours).split(' ')
  const row = make('li')
  row.append(make('span', '', days), make('span', '', times.join(' ')))
  return row
}))

createBasketUI({ dialog: document.querySelector('#basket-dialog') })
