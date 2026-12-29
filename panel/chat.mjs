// The chat with a bot: the screen that opens from a message box, and the one line that stands for it while it is closed.
// The look and the words are the approved design. No DOM: the answer's place stays empty here and app.mjs fills it with elements (md.mjs).
import { closed, columnOf } from './adapt.mjs'
import { boxKey, linkKey } from './keep.mjs'
import { flat } from './md.mjs'
import { face } from './one.mjs'
import { CROSS, cut, e, icon, nameOf, stamp, TICK } from './view.mjs'

const NOW = { sent: 'Sent', seen: 'Sent' }
const STAGE = { sending: 'Sending', sent: 'Sent', approved: '<span class="green">Approved</span>', unsure: '<span class="amber">Not sure if this was sent</span>', failed: '<span class="red">Couldn\'t send</span>', cut: '<span class="amber">Sent, but not finished</span>' }
const ring = '<i class="ring"></i>', vh = x => `<span class="vh">${x}</span>`
const day = (at, now) => { const of = x => new Date(x).setHours(0, 0, 0, 0), n = Math.round((of(now) - of(at)) / 864e5); return n < 1 ? 'Today' : n === 1 ? 'Yesterday' : stamp(at).split(' ')[0] }
/** What a task is called and whether it waits for him, for the links in an answer. */
export const calls = tasks => Object.fromEntries(tasks.map(t => [t.n, { name: nameOf(t), needs: !closed(t) && (t.status === 'needs_you' && !t.handed || columnOf(t) === 'you') }]))

const pictures = (x, m) => (x.pics ?? []).map((id, i) => { const src = m.s?.small?.[id]; return `<span class="pic" data-pic="${e(id)}">${src ? `<img src="${e(src)}" alt="Picture ${i + 1} you sent">` : `Picture ${i + 1}`}</span>` }).join('')
/** A reply comes as words only. That a picture belongs to it can be told when the bot wrote one in (`![words](file)`), outside of code; the file itself is never opened. */
const hasPicture = words => /!\[[^\]\n]*\]\([^)\n]+\)/.test(words.replace(/^(```|~~~)[^]*?(^\1|$(?![^]))/gm, '').replace(/(`+)[^`\n]+\1/g, ''))
const unseen = (x, m) => !hasPicture(x.reply ?? '') ? '' : `<p class="s">This reply has a picture.${x.n == null ? '' : m.can.has('item.open') ? ` <button class="link" data-item="${x.n}">Open the item in Orca</button>` : ' Open the item in Orca'}</p>`
const UNSURE = 'May not have arrived. Check in Orca.', ANYWAY = 'Send it again anyway'
const alike = (x, y) => x.bot === y.bot && (x.n ?? null) === (y.n ?? null) && x.text === y.text && String(x.pics ?? []) === String(y.pics ?? [])
const newer = (m, x) => m.said.some(y => y.at > x.at && alike(x, y))
/** Whether his words are still in the box they were sent from: then the question stands there. */
const inBox = (m, x) => [boxKey(x.bot), boxKey(x.bot, x.n ?? null)].some(k => m.s?.sent?.[k]?.held && alike(x, m.s.sent[k]))
/** How far it came, under his own words. Only `again: true` is certain that the bot did not get it; else he is not offered to say it twice. */
const came = (x, m) => {
  if (x.kind === 'answer') return `${x.stage === 'approved' ? TICK : ''}${STAGE[x.stage] ?? ''}`
  const link = m.s?.sent?.[linkKey(x.id)], own = x.n == null ? null : m.tasks.find(t => t.n === x.n), can = m.can.has('say') && x.kind !== 'lesson' // that one is sent again from its own page
  // It was said to one bot. When the card has another one now, that one does not get it from here.
  const press = (what, says) => !can ? '' : own && own.botId !== x.bot ? `<span>#${x.n} is with ${e(cut(own.bot, 40))} now.</span>` : `<button class="link" data-${what}="${e(x.id)}">${says}</button>`
  if (link) return link.held ? `<span class="amber">${UNSURE}</span>${press('anyway', ANYWAY)}` : 'Sending'
  if (x.state === 'failed') return `<span class="red">${e(cut(x.note ?? 'Not sent', 200))}</span>${x.again === true ? press('again', 'Try again') : ''}`
  return x.unsure ? `<span class="amber">${e(cut(x.note, 200))}</span>${inBox(m, x) || newer(m, x) ? '' : press('anyway', ANYWAY)}` : NOW[x.state] ? e(cut(x.note ?? NOW[x.state], 200)) : ''
}
/** One thing said and what came of it: his words at the right in a box, the bot's under its name at the left, whole. */
export const turn = (x, m, about = false) => {
  const t = about && x.n && m.tasks.find(t => t.n === x.n), state = came(x, m), who = says => `<p class="by">${face(m.board, x.bot)}<span>${says}</span></p>`, bot = `<b>${e(cut(m.botName(x.bot), 40))}</b>`
  const left = x.kind === 'answer' && x.note || x.state === 'answered' && !x.reply ? `<p class="s">${e(cut(x.note ?? 'Done, it left no words', 200))}</p>` : ''
  return `<div class="msg me" data-said="${e(x.id)}">${vh('You: ')}${t ? `<p class="s">About <button class="link" data-card="${t.n}">${e(cut(nameOf(t), 80))}</button></p>` : ''}${pictures(x, m)}${x.text ? `<div class="say">${e(cut(x.text, 6000))}</div>` : ''}${state ? `<p class="s st">${state}</p>` : ''}</div>${x.reply || left ? `<div class="msg its" data-reply="${e(x.id)}">${who(bot)}${x.reply ? `<div class="md" data-down="${e(x.id)}"></div>${unseen(x, m)}` : ''}${left}</div>` : x.state === 'seen' ? `<div class="msg its" data-reply="${e(x.id)}"><p class="by">${face(m.board, x.bot)}<span>${bot} is working</span>${ring}</p></div>` : ''}`
}
/** What stands in the open chat, the oldest first. From a card: what is about that card. From the list: all that was said with that bot. */
export const between = (m, { n = null, bot }) => m.said.filter(x => (n === null ? x.bot === bot : x.home === n) && !again(m, x)).reverse()
/** One that never arrived and that he sent again since: it stands there once, and is not offered a third time. */
const again = (m, x) => x.state === 'failed' && x.again === true && newer(m, x)
/** The whole screen but for the message box, which is the page's own and is only put at its foot (chat.css). `d` is what is in that box. */
export const room = (m, { n = null, bot, d = null, lost = null, left = [], newer = false }) => {
  const l = between(m, { n, bot }).filter(x => !(d?.error && x.state === 'failed' && x.again && x.text === d.text.trim())), // what is back in the box is said there
     t = n === null ? null : m.tasks.find(t => t.n === n), name = m.botName(bot)
  let last = null
  const rows = l.map(x => { const to = day(x.at, m.now), sep = to !== last ? `<p class="s day">${to}</p>` : ''; last = to; return sep + turn(x, m, n === null) }).join('')
  const way = lost && l.find(x => alike(x, lost) && x.at >= lost.since - 1e4)
  const wrong = d?.sending || way?.sending ? '<p class="s wrong">Sending</p>' : lost ? `<div class="wrong"><div>${way ? '' : `<span class="amber">${UNSURE}</span>`}<p class="s">Your message is still in the box. Enter does not send it twice.</p></div>${m.can.has('say') ? `<button class="btn" data-anyway>${ANYWAY}</button>` : ''}</div>` : d?.error ? `<div class="wrong">${CROSS}<div>Not sent. Your message is still in the box.<p class="s">${e(cut(d.error, 300))}</p></div><button class="btn" data-resend>Try again</button></div>` : d?.bad ? `<div class="wrong">${CROSS}<div>${e(cut(d.bad, 300))}</div></div>` : ''
  const old = left.map(x => `<div class="wrong">${CROSS}<div>Not sent. You wrote this for ${e(cut(m.botName(x.bot), 40))}, who had this task before.<p class="s">${e(cut(x.text, 300))}${x.pics ? ` (${x.pics} ${x.pics === 1 ? 'picture' : 'pictures'})` : ''}</p></div><button class="btn" data-bring="${e(x.key)}">Put it in the box</button></div>`).join('')
  return `<header>${t ? '' : face(m.board, bot)}<h2 id="${t ? 'rc' : 'rl'}">${e(cut(t ? nameOf(t) : name, 120))}</h2>${t ? `<span class="s">#${t.n}</span>` : ''}${newer ? '<button class="link newer" data-newer>New reply</button>' : ''}<button class="shut" data-shut title="Close (Esc)">Close${CROSS}</button></header><div class="log scroll" tabindex="0" role="log" aria-label="Conversation"><div class="talk">${rows}${old}${wrong}</div></div>`
}
/** While it is closed: what came last, in one line that opens it. */
export const line = (x, m) => {
  const bot = e(cut(m.botName(x.bot), 40)), bad = x.state === 'failed'
  const [says, more] = x.unsure ? [`Not sure ${bot} got it`, x.note] : bad && x.again !== true ? [bot, x.note] : bad ? [`Not sent to ${bot}`, x.note] : x.reply ? [`${bot} replied`, cut(flat(x.reply.slice(0, 2000), n => m.tasks.find(t => t.n === n) && { name: nameOf(m.tasks.find(t => t.n === n)) }), 160)] : x.state === 'answered' ? [bot, x.note ?? 'Done, it left no words'] : x.state === 'seen' ? [`${bot} is working`, x.note] : [`Sent to ${bot}`, x.note]
  return `<button class="said told${bad ? ' bad' : ''}" data-talk="${e(x.id)}"${x.home != null ? ` data-home="${x.home}"` : ''} data-bot="${e(x.bot)}">${bad ? CROSS : face(m.board, x.bot)}<b>${says}</b>${more ? `<span>${e(cut(more, 200))}</span>` : ''}${icon('M6 3.5L10.5 8 6 12.5')}</button>`
}
