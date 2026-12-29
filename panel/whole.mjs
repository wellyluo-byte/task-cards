// The full page only: five columns and the bots at the left, as they were in 0.6.3. The side panel's list is in view.mjs.
import { answered, columnOf, COLUMNS, crewOf, isStuck, STAGES, STEPS } from './adapt.mjs'
import { all as allAway, entry, view as away } from './away.mjs'
import { alone, busy } from './busy.mjs'
import { first, hint, isNew } from './empty.mjs'
import { hands } from './handed.mjs'
import { heads, isRow, row, some as finished } from './rows.mjs'
import { aimsLow, awayIn, began, came, clock, count, cut, doneOf, e, face, fold, halted, lines, list, loose, many, mineIs, nameOf, open, picks, plain, results, span, there, tile, who } from './view.mjs'

const AT = STAGES.slice(0, 4)
const bar = (t, m) => { const k = AT.indexOf(t.stage), says = e(k < 0 ? STEPS[t.stage] ?? t.stage : `Step ${k + 1} of 4: ${STEPS[t.stage]}`); return !t.stage ? '<p class="unset">Stage: Not recorded</p>' : `<div class="bar" role="img" aria-label="${says}" title="${says}" data-tile="${tile(m.board, t.botId)}"><span aria-hidden="true">${e(STEPS[t.stage] ?? t.stage)}</span>${AT.map((_, i) => `<u class="${i < k ? 'on' : i === k && t.status !== 'planned' ? 'at' : ''}"></u>`).join('')}</div>` }
const NONE = '<p>No agent on it</p>'
const nowOf = (t, m) => {
  const k = columnOf(t)
  // What came of his own answer is not the bot's sentence, so it stays.
  if (t.handed) return `<p>${t.unheard}</p>`
  if (k === 'do') return t.agents.length || t.elsewhere.length || t.handedTo.length ? '' : (alone(t, m) || NONE) + (t.unheard ? `<p>${t.unheard}</p>` : '')
  const old = t.now && t.nowAt && m.now - t.nowAt > 864e5 ? ` <span class="s">${span(m.now - t.nowAt)} ago</span>` : ''
  const says = t.now ? e(cut(plain(t.now), 200)) + old : t.unheard ?? ''
  return says && `<p${t.nowAt ? ` title="Written ${clock(t.nowAt)}"` : ''}>${says}</p>`
}
const card = (t, m, s) => {
  if (isRow(t)) return row(t, m, s)
  const k = columnOf(t), body = lines(t.agents, t.bot, `ags-${t.n}`, m, s) + there(t) + hands(t) + (k === 'you' ? mineIs(t, m, s) : nowOf(t, m) + bar(t, m))
  return `<div class="card${s.open === t.n ? ' open' : ''}${m.moved(t) ? ' moved' : ''}" data-t="${t.n}">${open(t, k === 'do' ? began(t, m.now) : '')}${who(t, m)}${body}${came(t, m)}</div>`
}
const section = (k, n, body, m, s, more = '') => {
  const all = k === 'you' && m.can.has('approve') && picks(m, s), on = all && !!s.list, tight = k === 'you' && m.shown.cols.you.length > 2
  if (!n && !body && !more && isNew(m)) return ''
  return `<section class="col ${k}${n ? '' : ' none'}${body || more ? '' : m.shown.some1 ? ' bare sift' : ' bare'}${tight ? ' tight' : ''}${on ? ' picking' : ''}" data-col="${k}"><div class="head"><h2>${COLUMNS[k]}</h2><b>${many(n, 'card')}</b>${all && !on ? '<button class="btn" data-list aria-expanded="false">Approve all</button>' : ''}${k === 'done' ? allAway(doneOf(m).length) : k === 'wait' ? heads : ''}</div>${on ? list(m, s) : ''}<div class="list">${body || (more ? '' : hint(k, m.shown.some1))}${more}</div></section>`
}
const WIDE = ['todo', 'do', 'wait', 'you', 'done'], NARROW = ['you', 'do', 'wait', 'todo', 'done']
const home = (m, s) => {
  const { cols, some1, hidden } = m.shown, past = some1 ? 0 : m.loose.past
  if (isNew(m) && !cols.you.length && !cols.do.length && !past) return first(m.board)
  if (!Object.keys(COLUMNS).some(k => cols[k].length) && !past && !hidden && !awayIn(m)) return '<p class="empty">No tasks like that.</p>'
  const dropped = cols.done.filter(({ t }) => t.dropped), done = cols.done.filter(({ t }) => !t.dropped), one = ({ t }) => t ? card(t, m, s) : ''
  const more = { done: (hidden ? `<p class="empty">${many(hidden, 'older task')} not listed</p>` : '') + (dropped.length ? `<div class="loose">${fold('dropped', 'Dropped', dropped.length, () => dropped.map(one).join(''), s)}</div>` : '') + (past ? `<div class="loose">${fold('done', 'Results not on a task', past, () => !s.loose ? '<p class="empty">Loading…</p>' : s.loose.ok ? `<div class="past">${results(s.loose, m, s, 'loose')}</div>` : `<p class="empty red">Couldn't load: ${e(s.loose.error)}</p>`, s)}</div>` : '') + entry(awayIn(m)) }
  return (isNew(m) ? first(m.board) : '') + (s.wide === false ? NARROW : WIDE).map(k => k === 'done' && s.arch ? away(m, one) : section(k, count(m, k), (k === 'done' ? finished(done, one, s) : cols[k].map(one).join('')) + busy(cols[k].filter(x => x.b), m) + loose(cols[k].flatMap(x => x.a ?? []), k, m, s), m, s, more[k])).join('') + aimsLow(m, s)
}

/* On top: how many agents run now, on the whole board, and what needs him. On the left: every bot and what it is on */
const sum = m => {
  const n = m.working ?? new Set(crewOf(m).filter(x => x.a.run === 'working').map(x => x.a.id)).size, y = count(m, 'you'), live = n && m.board.ok && !m.old
  return `<i class="mark run${live ? '' : ' off'}" aria-hidden="true"></i><b>${n ? many(n, 'agent') : 'No agents'} running</b>${y ? `<button class="you" data-jump="you">${many(y, 'card')} ${y === 1 ? 'needs' : 'need'} you</button>` : ''}`
}
const rail = (m, s) => {
  const all = m.all.cols, of = (k, id) => all[k].map(x => x.t).filter(t => t?.botId === id), busy = new Set(m.busy.map(b => b.botId)), bots = new Map([...(m.board.bots ?? []).map(b => [b.id, b.name]), ...m.busy.map(b => [b.botId, b.bot])])
  const lines = [...bots].map(([id, name]) => {
    const on = of('do', id), halt = on.find(isStuck), y = of('you', id).filter(t => !answered(t, m, s)).length, w = of('wait', id).length
    const [color, says] = y ? ['amber', `${y} ${y === 1 ? 'needs' : 'need'} you`] : halt ? ['red', halted(halt.agents.find(a => a.stuck))] : on.length ? ['', nameOf(on[0])] : busy.has(id) ? ['', 'Working, but not on a card'] : ['', w ? `${w} waiting` : 'Nothing to do']
    return { on: on.length ? 0 : 1, html: `<button class="bot ${color}" data-way="bot" data-v="${e(name)}" aria-pressed="${s.f?.bot === name}" title="Show only the tasks of this bot">${face(m, id)}<b>${e(cut(name, 80))}</b><span>${e(cut(says, 120))}</span></button>` }
  }).sort((a, b) => a.on - b.on)
  return lines.length ? `<h4>Bots</h4>${lines.map(x => x.html).join('')}` : ''
}

export const whole = { home, rail, sum }
