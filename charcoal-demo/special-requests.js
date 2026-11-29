// Special requests: one free-text note per basket line, shared by every product.
// The note is shown to the kitchen exactly as written. It never changes the
// item's choices or price; the shop decides whether a request can be met.
export const requestLimit = 140

const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('en-GB', { granularity: 'grapheme' }) : null

// Plain single-line text: control characters dropped, line breaks become " / ",
// spaces collapsed, cut to the limit without splitting an emoji.
export function cleanRequest(value) {
  if (typeof value !== 'string') return ''
  const text = value
    .replace(/[\u0000-\u0009\u000B\u000C\u000E-\u001F\u007F\u2028\u2029]/g, ' ')
    .replace(/\s*[\r\n]+\s*/g, ' / ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s/]+|[\s/]+$/g, '')
  const parts = segmenter ? Array.from(segmenter.segment(text), part => part.segment) : Array.from(text)
  return parts.length > requestLimit ? parts.slice(0, requestLimit).join('').trim() : text
}

let fieldCount = 0

// The field used on product pages and in the basket. Text is only ever set
// with value/textContent, so nothing typed is read as HTML.
export function createRequestField({ value = '', compact = false } = {}) {
  const id = 'special-request-' + (++fieldCount)
  const field = document.createElement('div')
  field.className = 'request-field' + (compact ? ' request-field--compact' : '')
  const label = document.createElement('label')
  label.htmlFor = id
  label.append('Special requests ')
  const optional = document.createElement('span')
  optional.textContent = '(optional)'
  label.append(optional)
  const input = document.createElement('textarea')
  input.id = id
  input.rows = 2
  input.maxLength = requestLimit
  input.autocomplete = 'off'
  input.setAttribute('autocapitalize', 'sentences')
  input.setAttribute('enterkeyhint', 'done')
  input.placeholder = 'Any special requests? e.g. no onions, sauce on the side, extra napkins…'
  input.value = value
  const help = document.createElement('p')
  help.className = 'request-help'
  help.id = id + '-help'
  help.textContent = 'Special requests are subject to availability and may incur an additional charge.'
  const count = document.createElement('span')
  count.className = 'request-count'
  count.setAttribute('aria-live', 'polite')
  input.setAttribute('aria-describedby', help.id)
  const refreshCount = () => {
    const used = cleanRequest(input.value).length
    const full = used >= requestLimit
    count.textContent = full ? requestLimit + ' characters maximum' : used ? used + ' / ' + requestLimit : ''
    count.classList.toggle('is-full', full)
  }
  input.addEventListener('input', refreshCount)
  // Enter finishes the note on phones instead of adding a line break.
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey && matchMedia('(pointer: coarse)').matches) {
      event.preventDefault()
      input.blur()
    }
  })
  refreshCount()
  const foot = document.createElement('div')
  foot.className = 'request-foot'
  foot.append(help, count)
  field.append(label, input, foot)
  return {
    node: field,
    input,
    get value() { return cleanRequest(input.value) },
    set value(text) { input.value = text; refreshCount() },
  }
}
