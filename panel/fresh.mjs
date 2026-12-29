// When the list was last read, with a button that reads it now, and the hint after an install or update. Both stand in elements of their own, made here.
// There is no timer here: app.mjs draws them with everything else, and once a second with the running times.
import { ran } from './view.mjs'

/** `read` is when the last good read began: what he sees was true then. */
export const says = (read, now, busy) => busy ? 'Reading…' : !read ? 'Not read yet' : now - read < 5e3 ? 'Updated just now' : `Updated ${ran(now - read)} ago`

const make = (tag, props, ...inside) => { const x = Object.assign(document.createElement(tag), props); x.append(...inside); return x }

/** `again` reads anew. While that goes on `s.anew` is true. */
export const freshness = ({ s, again }) => {
  const words = make('span'), button = make('button', { type: 'button', title: 'Refresh now', ariaLabel: 'Refresh now', innerHTML: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.5-3.6M13 2.5v3h-3"/></svg>' })
  document.querySelector('header').append(make('div', { id: 'fresh' }, words, button))
  button.addEventListener('click', () => { if (!s.anew) void again() })
  return () => {
    const busy = !!s.anew || !s.board, text = says((s.board?.ok ? s.board : s.seen)?.at, Date.now(), busy)
    if (words.textContent !== text) words.textContent = text
    if (button.ariaDisabled !== String(busy)) button.ariaDisabled = String(busy) // not `disabled`, which would take the keyboard from it
  }
}

/** In the side panel, until he closes it: the key, as orca-plugin.json has it, and where the full page is. */
export const hinted = async ({ ask, mac, say }) => {
  const r = await ask('hint.get', undefined, 5000)
  if (!r.ok || !r.show) return
  const close = make('button', { type: 'button', className: 'btn', textContent: 'Got it' }), key = mac && r.key?.replace('Alt', 'Option')
  const box = make('div', { id: 'hint', className: 'L' }, make('div', {},
    ...key ? [make('p', {}, 'Press ', make('b', { textContent: key }), ' to expand or shrink Task Cards.')] : [],
    make('p', { className: 'in-menu', textContent: 'For the full page, press “…” at the top, then Open full page.' }), make('p', { className: 'on-top', textContent: 'For the full page, press the arrows at the top right.' })), close)
  box.setAttribute('role', 'note')
  document.querySelector('header').after(box)
  close.addEventListener('click', async () => { box.remove(); const r = await ask('hint.shut', undefined, 5000); if (!r.ok) say(`The hint will come back: ${r.error}`) })
}
