// Board data in, HTML out. No DOM, so tests read what the owner would see.
// Titles, comments and what agents say come from outside: every one goes through e(), hl() or rich().
// A task is in one section only. The list here is the side panel's; the full page (`s.place` is 'full') has its own in whole.mjs, and both open the same card. It is the approved design: one block for what needs him, tiles for what goes on, a row for each of the others.
import { adapt, answered, answerOf, closed, COLUMNS, columnOf, columns, crewOf, DONE, handed, HOW, isStuck, left, LEVELS, PRIORITIES, search, STAGES, stateName, STEPS, isPublic, lacks, publicOf, returned, shut, tickOf, withTalk, works } from './adapt.mjs'
import { all as allAway, entry, swap, undo, view as away } from './away.mjs'
import { calls, line, room } from './chat.mjs'
import { alone, busy, itemless } from './busy.mjs'
import { boxKey } from './keep.mjs'
import { drafts, parts } from './drafts.mjs'
import { one } from './one.mjs'
import { counted, over, seenOf } from './frames.mjs'
import { hands } from './handed.mjs'
import { heads, isRow, row, some as finished } from './rows.mjs'
import { whole } from './whole.mjs'

export const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
export const cut = (s, max = 160) => { s = String(s ?? ''); return s.length > max ? [...s.slice(0, max * 2)].slice(0, max).join('') + '…' : s }
const z = n => String(n).padStart(2, '0')
export const clock = ms => { const d = new Date(ms); return `${d.getMonth() + 1}/${d.getDate()} ${z(d.getHours())}:${z(d.getMinutes())}` }
export const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`
export const span = ms => { const m = Math.max(1, Math.floor(ms / 6e4)); return m < 60 ? `${m} min` : m < 2880 ? `${Math.floor(m / 60)} hr` : `${Math.floor(m / 1440)} days` }
/** How long an agent runs: 45s, 12m, 1h 05m, 2d 3h */
export const ran = ms => { const s = Math.max(0, Math.floor(ms / 1e3)), m = Math.floor(s / 60), h = Math.floor(m / 60); return s < 60 ? `${s}s` : m < 60 ? `${m}m` : h < 24 ? `${h}h ${z(m % 60)}m` : `${Math.floor(h / 24)}d ${h % 24}h` }
/** Only for one that runs and whose start Orca recorded. It is empty here: app.mjs writes it and lets it count on. On an old board it stands still, as the ring does. */
export const runTime = (a, m) => a.run !== 'working' || !a.since ? '' : m.old ? `<time class="ran">${ran(m.board.at - a.since)}</time>` : `<time class="ran" data-since="${a.since}"></time>`
/** When the task began: Started 19:55, or only the date when that was another day; `whole` is both. */
export const began = (t, now, whole) => {
  if (!t.started) return ''
  const d = new Date(t.started), at = `${z(d.getHours())}:${z(d.getMinutes())}`, date = `${d.toLocaleString('en-US', { month: 'short' })} ${d.getDate()}`
  return `<time class="began" datetime="${d.toISOString()}">Started ${whole ? `${date}, ${at}` : d.toDateString() === new Date(now).toDateString() ? at : date}</time>`
}
/** 12-28 15:11 */
export const stamp = ms => { const d = new Date(ms); return `${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}` }
const when = (ms, now) => clock(ms).split(' ')[new Date(ms).toDateString() === new Date(now).toDateString() ? 1 : 0]
/** Escapes, and marks the words being searched for. */
export const hl = (s, q) => {
  const words = (q ?? '').toLowerCase().trim().split(/\s+/).filter(Boolean)
  if (!words.length) return e(s)
  s = String(s ?? '')
  const low = s.toLowerCase()
  if (low.length !== s.length) return e(s)
  let out = '', i = 0
  for (;;) {
    const next = words.map(w => [low.indexOf(w, i), w.length]).filter(x => x[0] >= 0).sort((a, b) => a[0] - b[0] || b[1] - a[1])[0]
    if (!next) return out + e(s.slice(i))
    out += e(s.slice(i, next[0])) + `<mark>${e(s.slice(next[0], next[0] + next[1]))}</mark>`
    i = next[0] + next[1]
  }
}
// Agents write Markdown. In a sentence its signs are only noise; in a full text the bold parts are kept.
export const plain = s => String(s ?? '').replace(/\*\*|`/g, '')
export const rich = (s, q) => hl(String(s ?? '').replace(/`/g, '').replace(/^\|[-:| ]+\|\n?/gm, '').replace(/^\| *(.*?) *\|$/gm, (_, x) => x.replace(/ *\| */g, '　')), q).replace(/\*\*([^*\n<>]+)\*\*/g, '<b>$1</b>').replace(/^#{1,6} (.+)$/gm, '<b>$1</b>')

/** An explanation whole. What is quoted in it stands apart by its line, not by the bare sign. */
export const note = (text, q) => parts(text).list.map(x => { const l = x.lines.join('\n').trim(); return !l ? '' : x.kind === 'text' ? `<div>${rich(l, q)}</div>` : `<div class="quote">${rich(l, q)}</div>` }).join('')
/** The same with every character of it, for what goes out in public. */
const asWritten = text => parts(text).list.map(x => { const l = x.lines.join('\n').replace(/^(?:[ \t]*\n)+|\s+$/g, ''); return !l ? '' : `<div${x.kind === 'text' ? '' : ' class="quote"'}>${exact(l)}</div>` }).join('')
/** What goes out, word for word: every draft in it, or all of it when it is not certain which part that is. */
export const goesOut = text => drafts(text)?.map(d => `<div><span class="s">${e(d.label)}</span>${exact(d.text)}</div>`).join('') ?? asWritten(text)

/** The text for the public as the bot wrote it, every character of it. */
export const exact = text => `<div class="exact">${e(text)}</div>`

export const nameOf = t => t.short ?? t.name ?? t.title
/** Which picture stands for a bot, the same everywhere on the page; -1 is none of them. */
/** Nobody has a task yet: what to do first. */
export const nothing = board => board?.bots?.length ? 'No tasks yet. Tell a bot what you want done.' : 'No bots yet. Create a bot in Orca and tell it what you want done. Its tasks show up here.'
export const tile = (board, botId) => { const i = (board?.bots ?? []).findIndex(b => b.id === botId); return i < 0 ? -1 : i % 6 }
const SHAPES = ['<path class="o" d="M4 5l4 3-4 3M9 11.5h4"/>', '<path d="M8 3.2l5 9.3H3z"/>', '<circle cx="5.7" cy="8" r="3"/><circle cx="10.3" cy="8" r="3"/>', '<path d="M3 3h6v6H3zM7 7h6v6H7z"/>', '<path d="M8 2.6L13.4 8 8 13.4 2.6 8z"/>', '<path d="M3 13V8a5 5 0 0 1 10 0v5z"/>']
export const picture = k => `<svg class="ic" viewBox="0 0 16 16" data-tile="${k}" aria-hidden="true">${SHAPES[k] ?? '<circle cx="8" cy="8" r="4.5"/>'}</svg>`
export const face = (m, id) => picture(tile(m.board, id))
export const icon = d => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`
export const TICK = icon('M3 8.5l3.3 3.3L13 4.5'), ARROW = icon('M2.5 8h11M9.5 4l4 4-4 4'), CROSS = icon('M4 4l8 8M12 4l-8 8')
export const halted = a => `Stuck${a.idle ? ` for ${span(a.idle)}` : ''}`
export const time = (a, m) => {
  const run = runTime(a, m)
  return a.allow ? 'Needs your OK' : a.stuck ? halted(a) : a.quiet ? `No activity for ${span(a.idle)}${run && `, running ${run}`}` : a.doing ?? (run ? `Working for ${run}` : 'Working')
}
export const who = (t, m) => `<p class="who">${face(m, t.botId)}<span class="el" title="${e(cut(t.bot, 80))}">${e(cut(t.bot, 40))}</span>${swap(t, ref(t))}</p>`

/* The cards */
// While he types to a bot a click on the number of a task puts it in the sentence.
const ref = t => `<span class="ref" data-ref="${t.n}" title="Put it in the message">#${t.n}</span>`
export const open = (t, at = '') => `<button class="nm" data-card="${t.n}" title="${e(cut(nameOf(t) === t.title ? t.title : `${nameOf(t)}\n${t.title}`, 300))}" aria-label="${e(`Open task ${t.n}: ${cut(nameOf(t))}`)}">${at}<b>${e(cut(nameOf(t)))}</b></button>`
export const came = (t, m) => m.moved(t) ? `<p class="from">Moved from ${e(cut(m.from(t), 40))}</p>` : ''
// Orca does not say what an agent wants permission for, so its task stands for it and nothing here says for what.
export const wants = a => `“${e(cut(a.title, 80))}” is waiting for your permission`
export const state = (x, t, i, gone = false) => {
  const say = { sending: `<span class="state">Sending…</span>`, sent: `<span class="state">${ARROW}${x.closed ? 'Sent to bot, no longer asked' : 'Sent to bot'}</span>`, approved: `<span class="state green">${TICK}Approved</span>`, unsure: `<span class="state amber"><span>Not sure,</span><button class="link" data-chat="${t.n}">check chat</button></span>`, failed: `<span class="state red"><span>Couldn't send${gone ? '' : ','}</span>${gone ? '' : `<button class="link" data-redo="${e(t.question.key)}:${i}" data-n="${t.n}">try again</button>`}</span>`, cut: `<span class="state amber"><span>Sent, but not finished,</span><button class="link" data-chat="${t.n}">check chat</button></span>` }[x.stage] ?? ''
  return say + (x.note && (['failed', 'unsure', 'cut'].includes(x.stage) || x.closed) ? `<span class="s">${e(cut(x.note, 200))}</span>` : '')
}
/** That there is something to look at before he answers. */
const pics = t => t.question && t.pictures?.length ? ` <span class="s">${counted(t.pictures, t.picturesSay)}</span>` : ''
const UNREAD = "Couldn't read the question. Open the card to see it in the chat."
export const mineIs = (t, m, s) => {
  const rest = left(t, m, s), q = t.question, asks = q ? rest.map(i => q.decisions[i].question) : closed(t) ? [] : t.asks, l = asks.map(x => e(cut(plain(x), 600)).trim() || UNREAD)
  const back = q ? rest.map(i => answerOf(m, s, q.key, i)).find(x => x?.stage === 'cut') : null // answered, and then nothing came of it
  const wrote = returned(t, m)
  if (l.length) return `<p class="q">${l[0]}${l.length > 1 ? ` <span class="s">+${l.length - 1}</span>` : ''}${pics(t)}</p>${wrote ? `<p class="${wrote.state === 'answered' ? 'amber' : 'red'}">${e(cut(wrote.back, 200))}</p>` : ''}${back ? `<p class="${back.replied ? 'amber' : 'red'}">${e(cut(back.note ?? (back.replied ? 'The bot replied, but this is still open' : 'Sent, but not finished'), 200))}</p>` : ''}`
  if (!q) return ''
  return q.decisions.every((_, i) => answerOf(m, s, q.key, i)?.stage === 'approved') ? `<p class="ok">${TICK}Approved</p>` : '<p class="q">Sent to bot</p>'
}
/** The bot's "Ready for your OK", written before he answered, is over once he has: then it says how far his answer came. "Approved" only when Orca's record has it. */
const WAITS = /\b(?:your (?:ok|okay|yes|approval|answer|decision|go-ahead|reply|choice|call|sign-?off|permission|confirmation)|needs? you|(?:wait(?:s|ing)?|ready) (?:for|on) you|up to you|you (?:to )?(?:decide|approve|choose|pick|confirm|answer))\b|等\s*(?:你|主人|owner)|待你|(?:你|主人)(?:來)?(?:同意|決定|確認|點頭|答應|回覆|選)/i
// `unheard`, not `after`: that is the bot's own 改後.
const AFTER = { approved: 'Approved. No update from the bot yet.', sent: 'Sent to bot. No update from it yet.' }
const since = (t, m, s) => {
  if (t.handed) return { ...t, now: null, nowAt: null, unheard: AFTER[m.answers.find(x => x.n === t.n && x.event === t.question?.event)?.stage] ?? AFTER.sent }
  if (!t.now || !WAITS.test(t.now) || columnOf(t) === 'you' && !answered(t, m, s)) return t
  const x = m.answers.find(x => x.n === t.n && ['approved', 'sent', 'unsure', 'cut'].includes(x.stage) && x.at >= (t.nowAt ?? 0)) // the newest is first
  return x ? { ...t, now: null, nowAt: null, unheard: AFTER[x.stage] ?? 'No update from the bot yet.' } : t
}
/* The agents on a card, a line each. Orca does not say what one wants permission for, so neither does the line. */
// What waits for him, then what stopped, then who works, then who waits. One that stopped and whose work somebody took over is the last.
const turn = a => a.taken ? 4 : a.run === 'permission' ? 0 : a.run === 'stopped' ? 1 : a.rests ? 3 : 2
/** The sign of how an agent stands. */
export const sign = (is, taken) => `<i class="mark ${is}${taken ? ' taken' : ''}" aria-hidden="true"></i>`
const MOST = 4 // lines on one card; with more, all but three are behind the last line
/** `bot` is the one the card belongs to: only another one is named on a line. */
export const lines = (agents, bot, key, m, s) => {
  const l = agents.filter(a => a.run).sort((a, b) => turn(a) - turn(b)), all = l.length <= MOST || !!s.folds?.[key], rest = all ? [] : l.slice(MOST - 1)
  const line = a => `<li data-a="${e(a.id)}"><button data-open="${e(a.id)}" title="${e(cut(a.title, 1000))}\nOpen in Orca">${sign(HOW[a.run] ? a.run : 'run', a.taken)}<span><span class="job">${e(a.title)}</span>${HOW[a.run] ? `<em class="${a.run}${a.taken ? ' taken' : ''}">${HOW[a.run]}</em>` : ''}${a.from && a.from !== bot ? `<em>Sent by ${e(cut(a.from, 40))}</em>` : ''}</span></button>${runTime(a, m)}</li>`
  return l.length ? `<ul class="ags">${(all ? l : l.slice(0, MOST - 1)).map(line).join('')}${rest.length ? `<li><button class="rest" data-fold="${key}" data-on="1" aria-expanded="false">${rest.length} more${rest.every(a => !HOW[a.run]) ? ' running' : ''}</button></li>` : ''}</ul>` : ''
}
/** No ring and no time: that agent is counted on the other card. */
export const there = t => t.elsewhere.length && !closed(t) ? `<p class="there">Being done in ${t.elsewhere.map(n => `#${n}`).join(', ')}</p>` : ''
/** The one sentence of a card: what the bot wrote it does now, else the step it is at, else nothing. What came of his own answer goes first, and a step that still asks him after he answered is not shown. */
const sentence = (t, m, s) => {
  if (t.unheard) return t.unheard
  const step = t.now ? null : t.steps?.find(x => x.state === 'now')?.text
  return plain(t.now ?? (step && !since({ ...t, now: step, nowAt: null }, m, s).unheard ? step : ''))
}
/** The step it is at, under the same rule. */
export const stepNow = (t, m, s) => { const x = t.steps?.find(x => x.state === 'now')?.text; return x && !(WAITS.test(x) && since({ ...t, now: x, nowAt: null }, m, s).unheard) ? plain(x) : '' }
const line1 = text => text ? `<p class="says" title="${e(cut(text, 1000))}">${e(cut(text, 300))}</p>` : ''
const card = (t, m, s) => {
  if (isRow(t)) return row(t, m, s)
  const k = columnOf(t), crew = lines(t.agents, t.bot, `ags-${t.n}`, m, s) + there(t), hand = hands(t)
  const body = k === 'you' ? mineIs(t, m, s) + crew + hand : t.handed ? line1(t.unheard) + crew + hand : crew + hand + (crew || t.handedTo.some(h => h.on) ? '' : line1(sentence(t, m, s))) + alone(t, m)
  return `<div class="card${s.open === t.n ? ' open' : ''}${m.moved(t) ? ' moved' : ''}" data-t="${t.n}">${open(t, k === 'do' ? began(t, m.now) : '')}${who(t, m)}${body}${came(t, m)}</div>`
}
/** What runs for no card, or for one that is only a guess: each says who sent it. */
export const loose = (l, k, m, s) => l.some(a => a.run) ? `<div class="card nocard"><p class="nm">No card</p>${lines(l, null, `ags-${k}`, m, s)}</div>` : ''

const some = (l, s, key, n, draw) => { const to = s.more?.[key] ?? n, end = l.length - to <= 2 ? l.length : to; return l.slice(0, end).map(draw).join('') + (end < l.length ? `<button class="more link s" data-more="${key}" data-to="${end + 30}">Show ${l.length - end} more</button>` : '') }
export const fold = (key, label, count, body, s) => { const on = !!s.folds?.[key]; return `<button class="fold" data-fold="${key}" data-on="${on ? '' : 1}" aria-expanded="${on}">${label}${count ? ` ${count}` : ''}</button>${on ? body() : ''}` }

/** He can look at one bot, stage or priority only. A finished task has no stage or priority left to look for. */
const KEYS = { goal: t => t.aims, bot: t => t.bot, stage: t => t.stage, priority: t => t.priorityBy === 'none' ? 'none' : t.priority }
const LABEL = { bot: v => v, stage: v => STEPS[v] ?? v, priority: v => LEVELS[v] ?? 'Not set' }
const chosen = f => Object.keys(KEYS).filter(k => f?.[k])
const only = (tasks, f) => { const on = chosen(f); return on.length ? tasks.filter(t => on.every(k => k === 'goal' ? t.aims.includes(f[k]) : KEYS[k](t) === f[k] && (k === 'bot' || !closed(t)))) : tasks }
const ways = (m, s) => {
  if (s.q?.trim() && !chosen(s.f).length) return ''
  const open = m.tasks.filter(t => !closed(t) && !t.archived), line = (label, k, all) => { const l = all.map(v => [v, open.filter(t => KEYS[k](t) === v).length]).filter(([v, n]) => n || s.f?.[k] === v); return l.length > 1 || s.f?.[k] ? `<span>${label}</span><div>${l.map(([v, n]) => `<button data-way="${k}" data-v="${e(v)}" aria-pressed="${s.f?.[k] === v}">${e(cut(LABEL[k](v), 40))}<span> ${n}</span></button>`).join('')}</div>` : '' }
  return line('Bot', 'bot', [...new Set(open.map(t => t.bot))]) + line('Stage', 'stage', STAGES) + line('Priority', 'priority', [...PRIORITIES, 'none'])
}

/* Approve all: every open question, what goes out for it, and a tick. Nothing here is sent before he presses Approve. */
export const RISK = { Public: 'Public', 'Spends money': 'Spends money', Deletes: 'Deletes' }
const tags = t => `<span class="tags">${t.risk ? t.risk.map(r => `<span class="tag">${RISK[r] ?? e(r)}</span>`).join('') : '<span class="tag gray">Risk not stated</span>'}</span>`
/** Where it goes, in the words of the bot. Not when the text itself is missing: that is said already. */
const goesTo = t => t.publicBroken || t.publicCut || !isPublic(t) ? '' : `<p class="to">${t.where ? `Destination: ${e(t.where)}` : 'Destination not written'}</p>`
const FILL = new Set(['yes', 'ok', 'please', 'it', 'this', 'the', 'a', 'an']), said1 = s => s.toLowerCase().split(/[^\p{L}\p{N}'’]+/u).filter(w => w && !FILL.has(w)), starts = (a, b) => b.length > 0 && b.every((w, i) => a[i] === w)
/** An option and what goes with it. When one of the two only repeats the other, the fuller one stands alone: no word that says anything is lost. In doubt both stay. */
export const goes = o => {
  if (!o.detail) return e(o.label)
  const a = said1(o.label), b = said1(o.detail)
  return starts(a, b) ? e(o.label) : starts(b, a) && o.detail.length <= 300 ? e(o.detail) : `${e(o.label)}<span class="s"> ${e(cut(o.detail, 300))}</span>`
}
export { isPublic, lacks }
/** Why the text for the public is not there. One that is not written as it should be only the bot can put right. */
export const lacking = t => t.publicBroken ? `${LACKS}. The bot must write this card again.` : LACKS
const LACKS = 'Full text not available here'
export const POSES = 'This text reads like your own consent, so it cannot be answered here. Use Open in Orca.'
/** The cards it asks about. One he answered keeps its rows until Orca closes the question, though it has left Needs you; one he only wrote about has none. */
const rowCards = (m, s) => m.shown.asking.filter(({ t }) => t && (!t.handed || t.question?.decisions.some((_, i) => answerOf(m, s, t.question.key, i))))
/** Every row the list has: the questions still open, then those he answered since he opened it, which Orca may already have closed. */
export const rowsOf = (m, s) => {
  const rows = rowCards(m, s).flatMap(({ t }) => t?.question ? t.question.decisions.map((d, i) => ({ t, i, d, key: `${t.question.key}:${i}`, was: answerOf(m, s, t.question.key, i), tick: tickOf(t, i, s) })) : [])
  return [...rows, ...(s.batch ?? []).filter(b => !rows.some(r => r.key === b.key)).map(b => ({ ...b, gone: true, was: answerOf(m, s, b.t.question.key, b.i) ?? { stage: 'sent' }, tick: { picks: b.picks, on: true, hand: true } }))]
}
const details = (key, t, s, m, ticked) => {
  const own = publicOf(t), text = t.publicCut ? null : own[0] ?? t.question.text?.trim(), on = !!text && (s.folds?.[`q-${key}`] ?? (ticked && isPublic(t))), l = own.length ? own : isPublic(t) && !t.publicBroken ? drafts(text) : null, whole = !!s.folds?.[`all-${key}`]
  const what = !l ? 'details' : l.length > 1 ? `${l.length} drafts` : 'draft', more = l && !t.public ? `<button class="link s" data-fold="all-${e(key)}" data-on="${whole ? '' : 1}" aria-expanded="${whole}">${whole ? `Show only the ${l.length > 1 ? 'drafts' : 'draft'}` : 'Show the whole explanation'}</button>` : ''
  return `<div class="drafts"><span class="s">#${t.n} ${e(cut(nameOf(t), 60))}</span>${text ? `<button class="link" data-fold="q-${e(key)}" data-on="${on ? '' : 1}" aria-expanded="${on}">${on ? `Hide ${what}` : l ? `Show ${what}` : 'Details'}</button>` : ''}${m.can.has('item.open') ? `<button class="link" data-item="${t.n}">Open in Orca</button>` : ''}</div>${lacks(t) ? `<p class="lacks">${lacking(t)}</p>` : ''}${on ? `<div class="draft">${t.public ? `${t.meaning ? `<div>${e(plain(t.meaning))}</div>` : ''}${own.map((x, i) => `<div>${own.length > 1 ? `<span class="s">Text ${i + 1} of ${own.length}</span>` : ''}${exact(x)}</div>`).join('')}` : l && !whole ? goesOut(text) : isPublic(t) ? asWritten(text) : note(text)}${more}</div>` : ''}`
}
/** The pressed answer says itself what is picked; a line stands there only for what it does not say. */
const says = (r, o, q, no) => {
  if (r.was) return `<div class="a set">${o.length ? `<span>${o.map(goes).join('<br>')}</span>` : ''}</div>`
  const more = no ? q.poses ? POSES : 'Open it to answer' : !o.length ? 'Pick an answer first' : o.filter(x => x.detail).map(goes).join('<br>')
  return more ? `<div class="a${o.length ? ' set' : ''}"><span>${more}</span></div>` : ''
}
export const list = (m, s) => {
  const rows = rowsOf(m, s), free = rows.filter(r => !r.was && !shut(r.t, r.d)), n = free.filter(r => r.tick.on && r.tick.picks.length).length, stage = f => rows.filter(r => r.was && f(r.was.stage)).length
  const sent = stage(x => DONE.includes(x)), bad = stage(x => x === 'failed'), busy = stage(x => x === 'sending'), why = free.some(r => r.t.risk?.length !== 0) ? 'Public, paid, deleting or unclear ones are left for you to tick.' : ''
  const none = m.shown.cols.you.filter(({ t }) => t && !t.question && !closed(t) && t.asks.length)
  const row = r => {
    const q = r.d, closed1 = !r.was && shut(r.t, r.d), on = r.tick.on && r.tick.picks.length > 0, o = (r.was?.labels?.length ? r.was.labels.map(label => q.options.find(x => x.label === label) ?? { label }) : r.tick.picks.map(k => q.options[k])).filter(Boolean)
    return `<div class="row" data-row="${e(r.key)}">${closed1 ? '<i></i>' : `<button class="tick" role="checkbox" aria-checked="${r.was ? DONE.includes(r.was.stage) || r.was.stage === 'sending' : on}" data-tick="${e(r.key)}" aria-label="${e(`Select ${cut(q.question, 200)}`)}"${r.was || !r.tick.picks.length ? ' disabled' : ''}></button>`}<p class="q">${e(q.question)}${pics(r.t)}</p>${tags(r.t)}${goesTo(r.t)}${says(r, o, q, closed1)}${r.was ? `<div class="opts">${state(r.was, r.t, r.i, r.gone)}</div>` : closed1 ? '' : `<div class="opts">${q.options.map((o, k) => `<button class="btn${r.tick.picks.includes(k) ? ' on' : ''}" aria-pressed="${r.tick.picks.includes(k)}" data-pick="${e(r.key)}" data-k="${k}">${e(o.label)}${o.suggested ? '<small>Suggested</small>' : ''}</button>`).join('')}</div>`}${details(r.key, r.t, s, m, on && !r.was)}</div>`
  }
  const loose = none.map(({ t }) => `<div class="row"><i></i><p class="q">${e(cut(plain(t.asks[0]), 600))}</p>${tags(t)}<div class="a"><span>No answers to pick from. Open it to answer.</span></div><div class="drafts"><span class="s">#${t.n} ${e(cut(nameOf(t), 60))}</span>${m.can.has('item.open') ? `<button class="link" data-item="${t.n}">Open in Orca</button>` : ''}</div></div>`).join('')
  // The count and the two buttons stand over the rows and stay there while these move.
  return `<div class="pick" id="pick" role="group" aria-label="Approve all"><div class="foot"><span role="status">${sent || bad ? `${sent} sent to bots${bad ? `, ${bad} couldn't send` : ''}` : `${n} of ${free.length} selected`}</span><button class="btn" data-list>${sent ? 'Close' : 'Cancel'}</button><button class="btn main" data-approve${n && !busy ? '' : ' disabled'}>Approve ${n}</button>${why ? `<p class="why">${why}</p>` : ''}</div><div class="rows scroll"><p class="hint">Nothing is sent until you press Approve.</p>${rows.map(row).join('')}${loose}${rows.length || loose ? '' : '<p class="empty">Nothing to approve</p>'}</div></div>`
}

/* The sections */
/** The cards in a column. What he answered no longer needs him, what was dropped is not done, and what waits for his permission on no card is one more that needs him. */
const cardsIn = (m, k) => m.shown.cols[k].filter(({ t }) => t && (!t.dropped || columnOf(t) !== 'done') && (k !== 'you' || !answered(t, m, m.s))).length + (k === 'you' && m.shown.cols.you.some(x => x.a) ? 1 : k === 'done' ? m.shown.hidden : 0)
/** With the post drafts that wait for him. */
export const count = (m, k) => cardsIn(m, k)
/** The finished ones he sees under Done. */
export const doneOf = m => m.shown.cols.done.flatMap(({ t }) => t && !t.dropped ? [t.n] : [])
/** Whether there is anything to answer in the list, or to see of what he just sent from it. */
export const picks = (m, s) => m.shown.cols.you.some(({ t }) => t?.question) || !!s.list && rowCards(m, s).some(({ t }) => t.question)
const section = (k, n, body, m, s, more = '') => {
  const all = k === 'you' && m.can.has('approve') && picks(m, s), on = all && !!s.list
  if (!n && !body && !more && !on) return ''
  return `<section class="col ${k}${n ? '' : ' none'}${on ? ' picking' : ''}" data-col="${k}" aria-label="${COLUMNS[k]}, ${many(n, 'card')}"><div class="head"><h2>${COLUMNS[k]}</h2><b>${n}</b>${all && !on ? '<button class="btn" data-list aria-expanded="false">Approve all</button>' : ''}${k === 'done' ? allAway(doneOf(m).length) : k === 'wait' ? heads : ''}</div>${on ? list(m, s) : ''}<div class="list">${body}${more}</div></section>`
}
export const LEFT = ['you', 'do'], LOW = ['wait', 'todo', 'done']
/** How many are put away, also those the board had no room for. */
export const awayIn = m => m.shown.away.length + m.shown.awayMore
const FOLD = 4 // cards that need him; with more, the others are behind a button that says how many
const DOWN = '<svg class="v" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5l3 3 3-3"/></svg>'
const home = (m, s) => {
  const { cols, some1, hidden } = m.shown, past = some1 ? 0 : m.loose.past, done = cols.done.filter(({ t }) => !t.dropped), dropped = cols.done.filter(({ t }) => t.dropped), one = ({ t }) => card(t, m, s)
  if (s.arch) return `<div class="low">${away(m, one)}</div>`
  const more = { done: (hidden ? `<p class="empty">${many(hidden, 'older task')} not listed</p>` : '') + (dropped.length ? `<div class="loose">${fold('dropped', 'Dropped', dropped.length, () => dropped.map(one).join(''), s)}</div>` : '') + (past ? `<div class="loose">${fold('done', 'Results not on a task', past, () => !s.loose ? '<p class="empty">Loading…</p>' : s.loose.ok ? `<div class="past">${results(s.loose, m, s, 'loose')}</div>` : `<p class="empty red">Couldn't load: ${e(s.loose.error)}</p>`, s)}</div>` : '') }
  const cards = k => {
    if (k === 'done') return finished(done, one, s)
    // One that came while he was here stands before the button, whatever its priority: a new question is never only a higher number.
    const l = cols[k].filter(x => x.t), all = k !== 'you' || !!s.folds?.you, first = all ? l : l.filter(({ t }, i) => i < FOLD || s.came?.has(`t${t.n}`)), rest = k === 'you' ? l.length - (all ? FOLD : first.length) : 0
    return first.map(one).join('') + (rest > 0 ? `<button class="unfold" data-fold="you" data-on="${all ? '' : 1}" aria-expanded="${all}">${all ? 'Show fewer' : `Show ${rest} more`}${DOWN}</button>` : '')
  }
  const draw = l => l.map(k => section(k, count(m, k), cards(k) + busy(cols[k].filter(x => x.b), m) + loose(cols[k].flatMap(x => x.a ?? []), k, m, s), m, s, more[k])).join('')
  const none = ['you', 'do', 'wait', 'todo'].every(k => !cols[k].length) ? `<p class="empty">${some1 ? 'No tasks like that.' : cols.done.length ? 'No open cards.' : nothing(m.board)}</p>` : '', left = draw(LEFT), low = none + draw(LOW) + entry(awayIn(m)) + aimsLow(m, s)
  return (left && `<div class="left">${left}</div>`) + (low && `<div class="low">${low}</div>`)
}

/* On top: how many agents run now, on the whole board, which ones when he opens it, and what needs him. */
const runs = m => crewOf(m).filter(x => x.a.run === 'working')
const sum = (m, s) => {
  const l = runs(m), n = m.working ?? l.length, y = count(m, 'you'), live = n && m.board.ok && !m.old, on = !!s.folds?.who
  const says = `<i class="mark run${live ? '' : ' off'}" aria-hidden="true"></i><b>${n ? many(n, 'agent') : 'No agents'} running</b>`
  return `${l.length ? `<button class="n" data-fold="who" data-on="${on ? '' : 1}" aria-expanded="${on}" aria-controls="who">${says}${DOWN}</button>` : `<span class="n">${says}</span>`}${y ? `<button class="you" data-jump="you">${y} <span class="w">${y === 1 ? 'card' : 'cards'} </span>${y === 1 ? 'needs' : 'need'} you</button>` : ''}`
}
/** The agents that run, each with the card it is on. */
const crewList = (m, s) => s.folds?.who ? runs(m).map(({ a, t }) => `<button data-open="${e(a.id)}" title="${e(cut(a.title, 1000))}\nOpen in Orca"><i class="mark run" aria-hidden="true"></i><span>${e(cut(a.title, 300))}<em>${t ? e(cut(nameOf(t))) : 'No card'}</em></span>${runTime(a, m)}</button>`).join('') : ''

/* The long-term goals. The first line is what he wants; under it is what the bot made of it, its guess included. */
const step = g => !g.stages.length ? '' : g.at === null ? many(g.stages.length, 'step') : `Step ${g.at + 1} of ${g.stages.length}`
const aims = (m, s) => {
  const x = m.goals, list = x?.list ?? [], open = s.more?.goal ?? 0 // 0 is none, else which one
  if (!list.length) return ''
  const rules = [...new Map(list.flatMap(g => g.rules).map(r => [r.text, r])).values()].sort((a, b) => b.isNew - a.isNew)
  const one = (g, i) => {
    const on = open === i + 1, id = e(g.id), press = s.f?.goal === g.id, name = `<button class="aim" data-more="goal" data-v="${id}" data-to="${on ? 0 : i + 1}" aria-expanded="${on}" title="${e(cut([g.text, step(g), g.gap].filter(Boolean).join('\n'), 400))}">${e(cut(g.text, 300))}</button>`
    if (!on) return name
    const plan = [step(g) && `<p>${step(g)}${g.at === null ? '' : `: ${e(cut(g.stages[g.at], 60))}`}</p>`, g.because && `<p>${e(cut(g.because, 300))}</p>`, g.gap && `<p>${e(cut(g.gap, 200))}</p>`, g.bet && `<p>The bot's guess: ${e(cut(g.bet.replace(/^\s*bot\s*猜\s*[，,：:]?\s*/, ''), 300))}</p>`].filter(Boolean).join('')
    const links = (g.changes.length ? fold(`plan-${id}`, `Plan changed ${g.changes.length === 1 ? 'once' : `${g.changes.length} times`}`, '', () => g.changes.map(c => `<p>${e(cut(c.what, 300))}${c.why ? `<small>${e(cut(c.why, 300))}</small>` : ''}</p>`).join(''), s) : '') + (g.cards.length ? `<button class="link" data-way="goal" data-v="${id}" aria-pressed="${press}">${press ? 'Show all tasks' : `Show ${many(g.cards.length, 'task')}`}</button>` : '')
    return `${name}<div class="plan">${plan}${links ? `<div class="links">${links}</div>` : ''}</div>`
  }
  return `<h4>Long-term goals${x.sample ? ' <span class="tag gray">Sample</span>' : ''}</h4>${list.map(one).join('')}${rules.length ? fold('rules', 'Rules learned', rules.length, () => `<div class="plan">${rules.map(r => `<p>${e(cut(r.text, 200))}${r.isNew ? ' <span class="tag gray">New</span>' : ''}</p>`).join('')}</div>`, s) : ''}`
}
/** The goals stand after the cards, as one line that opens. */
export const aimsLow = (m, s) => { const h = aims(m, s); return h ? `<section class="aims">${fold('aims', 'Long-term goals', m.goals.list.length, () => h, s)}</section>` : '' }
export const toward = (t, m) => (m.goals?.tasks[t.n]?.goals ?? []).map(g => `${g.text}${g.stage === null ? '' : `, step ${g.stage + 1}`}`).join('; ')

/* Search: one list, best match first, each saying what state it is in */
const found = (m, s) => {
  const r = search(only(m.tasks, s.f), s.q, s.pasts), some1 = chosen(s.f).length, words = s.q.toLowerCase().trim().split(/\s+/), has = x => words.every(w => x.toLowerCase().includes(w))
  const alone = some1 ? [] : m.loose.agents.filter(a => has(`${a.title} ${a.says ?? ''}`)), old = some1 || !s.loose?.ok ? [] : s.loose.past.filter(x => has(`${x.title} ${x.first} ${x.body ?? ''}`))
  const COLOR = { you: 'amber', do: '', wait: '', todo: '', done: '' }
  const line = ({ t, hit }) => `<div class="card hit" data-t="${t.n}"><button class="nm" data-card="${t.n}" title="${e(cut(t.title, 300))}"><b>${hl(cut(nameOf(t)), s.q)}</b></button><p class="who">${face(m, t.botId)}<span class="el">${e(cut(t.bot, 40))}</span><i><em class="${t.archived ? '' : isStuck(t) ? 'red' : COLOR[columnOf(t)]}">${t.archived ? 'Archived' : stateName(t)}</em>${ref(t)}</i></p>${hit ? `<p>${hit[0]}: ${hl(cut(plain(hit[1])), s.q)}</p>` : ''}</div>`
  const none = r.length || alone.length || old.length ? '' : `<p class="empty">${s.reading ? 'Still reading past results…' : 'Nothing found. Try fewer words.'}</p>`
  return `<section class="col found" data-col="found"><div class="head"><h2>Found</h2><b>${r.length + alone.length}</b></div><div class="list">${some(r, s, 'found', 30, line)}${alone.map(a => `<div class="card hit" data-a="${e(a.id)}"><button class="nm" data-open="${e(a.id)}"><b>${hl(cut(a.title, 80), s.q)}</b></button><p class="who">${face(m, null)}<span class="el">Not on a task</span><i><em class="${a.stuck ? 'red' : a.allow ? 'amber' : ''}">${time(a, m)}</em></i></p></div>`).join('')}${old.length ? `<div class="loose"><h4>Results not on a task: ${old.length}</h4><div class="past">${results({ past: old }, m, s, 'loose')}</div></div>` : ''}${none || (s.reading ? '<p class="empty">Still reading past results…</p>' : '')}</div></section>`
}

/* One task */
const VERDICT = { 過: ['Passed', 'green'], 退回: ['Sent back', 'red'], 沒過: ['Failed', 'red'], 沒驗: ['Not checked', 's'] }
/** What became of an agent. Failed is only what Orca calls failed; one that was stopped or closed may have handed over its work before. */
export const verdict = r => r.verdict ? VERDICT[r.verdict.state] ?? [r.verdict.state, 's'] : r.state === 'done' ? ['No review', 's'] : r.told ? [HOW.problem, r.taken ? 's' : 'red'] : r.state === 'failed' ? ['Failed', r.taken ? 's' : 'red'] : ['Stopped', 's']
export const results = (p, m, s, key) => {
  const n = s.more?.[key] ?? 3, total = p.past.length + (p.left ?? 0), left = total - Math.min(n, p.past.length) // fewer than `n` may have been read
  return p.past.slice(0, n).map(r => { const on = r.id === s.result, [says, color] = verdict(r), first = r.verdict?.why ?? r.first; return `<button class="r" data-result="${e(r.id)}" aria-expanded="${on}"><span>${hl(cut(r.title, 120), s.q)}</span><em class="${color}" title="${clock(r.at)}">${e(cut(says, 40))}</em>${first ? `<p>${hl(cut(plain(first)), s.q)}</p>` : ''}</button>${on ? `<div class="body">${rich((s.bodies?.[r.id] ?? r.body) || r.subject, s.q)}</div>` : ''}` }).join('')
    + (left > 0 ? `<button class="link s more" data-more="${key}" data-to="${n + 20}">Show ${left} more</button>` : '')
}
export const long = (v, q) => v ? `<p class="long">${hl(plain(v), q)}</p>` : ''
/** Whether pressing an answer sends it at once: only when the bot wrote that there is no risk. */
export const atOnce = t => t.risk?.length === 0

/** The open card's long texts come with its past results; what moves comes from the newer board. */
const LIVE = ['status', 'stage', 'priority', 'priorityBy', 'agents', 'handedTo', 'botWorking', 'past', 'last', 'news', 'at', 'moved', 'short', 'now', 'nowAt', 'risk', 'asks', 'bot', 'botId', 'waitingFor', 'archived', 'byOwner', 'todo', 'waits', 'result', 'outside']
const same = (a = [], b = []) => a.length === b.length && a.every((p, i) => p.id === b[i].id)
// What he reads before he answers belongs to the question he answers: when that is another one by now, all of it is from the newer board.
const full = (b, n, c) => c?.n === n ? { ...b, cards: b.cards.map(x => x.n !== n || x.question && (x.question.key !== c.question?.key || c.publicCut) ? x : { ...c, name: x.name, ...Object.fromEntries(LIVE.map(k => [k, x[k]])), started: x.started ?? c.started, question: x.question && c.question, ...closed(x) ? {} : { pictures: x.pictures, picturesSay: same(x.pictures, c.pictures) ? c.picturesSay : x.picturesSay } }) } : b // the board's own words may be cut

/** What is in a message box, and whether it is still not known if that arrived. */
const boxed = (s, k) => ({ d: s.drafts?.[k], lost: s.sent?.[k]?.held ? s.sent[k] : null })
/** What he wrote on this card for the bot that had it before. It does not go to the new one by itself. */
const leftOn = (s, t) => Object.entries(s.drafts ?? {}).filter(([k, d]) => k.startsWith(`${t.n}:`) && k !== boxKey(t.botId, t.n) && !s.sent?.[k] && (d.text?.trim() || d.pics?.length)).map(([key, d]) => ({ key, bot: key.slice(key.indexOf(':') + 1), text: d.text, pics: d.pics?.length ?? 0 }))

/** `seen` is the last board that was read fine; it is only ever shown marked as old. */
export const page = s => {
  const { board, seen, now, open } = s, note = s.undo ? undo(s.undo.length) : s.note ? e(cut(s.note, 200)) : '', none = { bots: '', who: '', goals: '', top: '', cards: '', ways: '', detail: '', list: '', own: '', told: '', note }
  if (!board) return { ...none, sum: '<span>Loading tasks…</span>' }
  const last = board.ok ? board : seen
  const top = (board.notes ?? []).map(n => `<p>${e(cut(n, 200))}</p>`).join('') + (board.ok ? '' : `<p><em class="red">Couldn't refresh: ${e(board.error)}</em>${seen ? ` Showing tasks from ${clock(seen.at)}.` : ' It tries again by itself.'}</p>`)
  if (!last) return { ...none, sum: "<span>Couldn't load tasks</span>", top }
  const been = t => s.moved?.[t.n]?.until > now
  const m = { ...withTalk(adapt(full(last, open, s.past?.card), now, s.can, s.held), last, s), board: last, old: !board.ok, busy: last.busy ?? [], kept: last.kept, moved: been, from: t => s.moved[t.n].from, s }
  m.tasks = m.tasks.map(t => ({ ...t, handed: handed(t, m, s) })).map(t => since(t, m, s))
  const t = open == null ? null : m.tasks.find(x => x.n === open)
  const of = f => { const some1 = chosen(f).length, all = only(m.tasks, f), tasks = all.filter(t => !t.archived), cols = columns(tasks, some1 ? [] : m.loose.agents, been); cols.do.push(...itemless(last, f)); return { some1, tasks, cols, asking: columns(tasks.map(t => t.handed ? { ...t, handed: false } : t)).you.map(({ t }) => ({ t: tasks.find(x => x.n === t.n) })), away: all.filter(t => t.archived).sort((a, b) => b.archived - a.archived || b.moved - a.moved), awayMore: some1 ? 0 : m.archivedMore, hidden: some1 ? 0 : m.hidden } }
  m.all = of(null); m.shown = s.q?.trim() || !chosen(s.f).length ? m.all : of(s.f)
  // What a filter leaves out may still need him, so it is counted beside the way back.
  const halts = x => x.cols.do.filter(({ t, a }) => t ? isStuck(t) : a?.stuck).length, mine = x => count({ ...m, shown: x }, 'you'), some1 = m.shown.some1
  const away = some1 ? [[mine(m.all) - mine(m.shown), x => `${x} more ${x === 1 ? 'needs' : 'need'} you`], [halts(m.all) - halts(m.shown), x => `${x} more stuck`]].filter(x => x[0]).map(([n, say]) => say(n)).join(', ') : ''
  const back = some1 ? `<p class="only"><span>Only ${chosen(s.f).map(k => e(cut(k === 'goal' ? `“${m.goals?.list.find(g => g.id === s.f.goal)?.text ?? 'a goal that is gone'}”` : k === 'priority' ? `${LABEL.priority(s.f[k])} priority` : LABEL[k](s.f[k]), 60))).join(', ')}</span>${away ? `<b>${away}</b>` : ''}<button class="link" data-all title="Esc">Show all</button></p>` : ''
  const pics = t && seenOf(t, s), opened = t ? one(t, m, s, pics) : null
  const big = s.place === 'full', n = last.bots?.length ?? 0
  return { bots: big && n ? many(n, 'bot') : '', sum: big ? whole.sum(m) : sum(m, s), who: big ? whole.rail(m, s) : crewList(m, s), goals: aims(m, s), top: top + back, can: m.can.has('say') && !!s.say?.bot, told: m.told && s.chat !== 'list' ? line(m.told, m) : '', old: !board.ok, cards: s.q?.trim() ? found(m, s) : big ? whole.home(m, s) : home(m, s), ways: s.finding ? ways(m, s) : '', detail: opened?.html ?? '', pics, row: opened?.row ?? false, full: s.full && pics ? over(t, m, pics, opened.ask) : '', list: s.chat === 'list' && s.say?.bot ? room(m, { bot: s.say.bot, ...boxed(s, boxKey(s.say.bot)), newer: s.newer }) : '', own: s.chat === 'card' && t ? room(m, { n: t.n, bot: t.botId, ...boxed(s, boxKey(t.botId, t.n)), left: leftOn(s, t), newer: s.newer }) : '', asks: t ? { bot: t.bot, botId: t.botId } : null, rows: s.list ? rowsOf(m, s) : [], done: doneOf(m), needs: m.shown.cols.you.map(({ t, a }) => t ? `t${t.n}` : `a${a.id}`), one: t, names: calls(m.tasks), note }
}
