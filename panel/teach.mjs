// "Teach my bots": the whole message, the bots with a tick each, and one button that sends. It stands over the page as a dialog and
// draws itself; nothing goes out before he presses Send.
import { patch } from './patch.mjs'
import { clock, CROSS, cut, e, many, picture } from './view.mjs'

/** Where a bot stands. `error` is why the last press did not reach it. */
const stateOf = (b, error) => error ? ['red', `Not sent: ${error}`] : b.last?.sending ? ['', 'Sending'] : b.last?.unsure ? ['amber', 'May not have arrived. Look in its chat before you send it again.'] : b.last?.failed ? ['red', b.last.note ?? 'Not sent'] : b.taught ? ['green', `Taught ${clock(b.taught)}`] : ['', 'Not taught yet']
/** No DOM. `x` is what the worker said, `on` the bots that are ticked. */
export const view = ({ x, on, errors = {}, busy = false, done = null }) => {
  const bots = x?.bots ?? [], n = bots.filter(b => on.has(b.id)).length, can = x?.ok && x.can
  const row = (b, i) => { const [color, says] = stateOf(b, errors[b.id]); return `<button class="te-bot" role="checkbox" aria-checked="${on.has(b.id)}" data-row="${e(b.id)}"${busy || !can || b.last?.sending ? ' disabled' : ''}><i class="te-tick" aria-hidden="true"></i>${picture(i % 6)}<span><b>${e(cut(b.name, 80))}</b><em class="${color}">${e(cut(says, 300))}</em></span></button>` }
  const body = !x ? '<p class="te-p">Loading…</p>' : !x.ok ? `<p class="te-p red">Couldn't load: ${e(cut(x.error, 300))}</p>` : `<p class="te-p">A task shows here only when a bot opened an item for it. This message asks your bots to do that, and to write their steps and pictures on it.</p><h3>Send to</h3>${bots.length ? `<div role="group" aria-label="Bots">${bots.map(row).join('')}</div>` : '<p class="te-p">No bots yet. Create a bot in Orca first.</p>'}${can ? '' : '<p class="te-p amber">This Orca cannot take messages from here. You can still copy the message to your bots yourself.</p>'}<h3>The message, word for word</h3><pre class="te-text" tabindex="0" aria-label="The message">${e(x.text)}</pre>`
  return `<div class="te-head"><h2 id="tt">Teach my bots</h2><button class="te-x" data-close aria-label="Close" title="Close (Esc)">${CROSS}</button></div><div class="te-body">${body}</div><div class="te-foot"><span role="status">${busy ? 'Sending…' : done ? e(done) : 'Nothing is sent until you press Send.'}</span><button class="btn" data-close>${done ? 'Close' : 'Cancel'}</button><button class="btn main" data-send${n && can && !busy ? '' : ' disabled'}>Send to ${many(n, 'bot')}</button></div>`
}

export const teach = ({ ask }) => {
  const box = document.getElementById('teach')
  let s = { x: null, on: new Set() }
  const draw = () => patch(box, view(s))
  /** The message he reads stays the same while it is open; only what is known of the bots is new. */
  const load = async () => {
    const mine = s, x = await ask('teach.get')
    if (mine !== s) return
    if (!s.x?.ok) { s.x = x; if (x.ok) s.on = new Set(x.bots.filter(b => !b.taught && !b.last).map(b => b.id)) }
    else if (x.ok) { s.x = { ...s.x, can: x.can, bots: x.bots }; for (const id of s.on) if (!x.bots.some(b => b.id === id)) s.on.delete(id) }
    draw()
  }
  const send = async () => {
    const mine = s, { x } = s, bots = x.bots.filter(b => s.on.has(b.id)).map(b => ({ id: b.id, ...(b.last?.unsure || s.warned?.has(b.id)) && { anyway: true } }))
    if (!bots.length || s.busy) return
    s.busy = true; s.done = null; s.errors = {}; draw()
    const r = await ask('teach.send', { bots, at: x.at }, 60000), sent = r.ok ? r.sent : []
    // Nobody knows how it went when the plugin did not answer: then nothing stays ticked.
    if (r.ok || r.threw) s.on = new Set(sent.filter(b => !b.ok && !b.unsure).map(b => b.id))
    s.errors = Object.fromEntries(sent.filter(b => !b.ok).map(b => [b.id, b.error]))
    s.warned = new Set(sent.filter(b => b.unsure).map(b => b.id))
    const went = sent.filter(b => b.ok && !b.open).length, slow = sent.filter(b => b.open).length, not = sent.length - went - slow
    s.done = r.threw ? 'The plugin did not answer. Look below how it went before you send again.' : !r.ok ? `Not sent: ${r.error}` : [went && `Sent to ${many(went, 'bot')}`, slow && `${slow} on the way`, not && `${not} not sent`].filter(Boolean).join(', ')
    s.x = null // the next one has its own time in it
    const on = s.on
    await load()
    if (mine !== s) return
    s.on = on; s.busy = false; draw()
  }
  document.addEventListener('click', ev => { if (!ev.target.closest('[data-teach]') || box.open) return; s = { x: null, on: new Set() }; draw(); box.showModal(); void load() })
  // The page under it has keys and presses of its own. They must not hear these.
  for (const k of ['keydown', 'paste', 'drop']) box.addEventListener(k, ev => ev.stopPropagation())
  box.addEventListener('click', ev => {
    ev.stopPropagation()
    const t = ev.target.closest('button'), d = t?.dataset
    if (!d || t.disabled) return
    if ('close' in d) box.close()
    else if (d.row) { if (s.on.has(d.row)) s.on.delete(d.row); else s.on.add(d.row); s.done = null; draw() }
    // Only his own press sends, and not the second half of a double click.
    else if ('send' in d && ev.isTrusted && ev.detail <= 1) void send()
  })
  orca.plugin.on('board.changed', () => { if (box.open && !s.busy && s.x) void load() })
}
