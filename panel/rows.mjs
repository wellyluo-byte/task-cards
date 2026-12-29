// The rows of Waiting and Done, on both pages: the approved design. No DOM.
// Every word is the bot's or Orca's own. What nobody wrote has an empty place: a level is never guessed, and what was only sent never looks accepted.
import { columnOf, COLUMNS, LEVELS } from './adapt.mjs'
import { hands } from './handed.mjs'
import { sign } from './links.mjs'
import { came, cut, e, open, plain, who } from './view.mjs'

const STEP = 20
const LOOK = { 高: 'h', 中: 'm', 低: 'l' }
const tag = t => t.priorityBy === 'none' || !LOOK[t.priority] ? '<span class="pr n tip" title="No priority yet">Not set</span>' : `<span class="pr ${LOOK[t.priority]} tip" title="${t.byOwner ? 'Set by you' : 'Set by the bot'}">${LEVELS[t.priority]}</span>`
const text = (x, kind = '') => x ? `<p class="cut tip${kind}" title="${e(cut(plain(x), 1000))}">${e(cut(plain(x), 300))}</p>` : ''
const cell = (kind, label, body) => body && `<div class="cell ${kind}"><span class="lab">${label}</span>${body}</div>`
const date = (ms, now) => { const d = new Date(ms); return d.toDateString() === new Date(now).toDateString() ? 'today' : `${d.toLocaleString('en-US', { month: 'short' })} ${d.getDate()}` }

/** Among the archived ones a task that is still open stands in the same row as the finished, and says so. */
export const isRow = t => !!t.archived || ['wait', 'done'].includes(columnOf(t))
export const row = (t, m, s) => {
  const k = columnOf(t), waits = k === 'wait' && !t.archived, over = k === 'done' && !t.dropped
  const quiet = t.dropped ? 'Dropped' : !over ? COLUMNS[k] : t.result ? '' : [`Done ${date(t.at, m.now)}`, plain(m.goals?.tasks[t.n]?.outcome)].filter(Boolean).join('. ') // what came of a guess about a goal
  // `unheard`: he answered and the bot has not written since, so what it says it waits for may be that answer.
  const body = waits ? cell('todo', 'Still to do', text(t.todo)) + cell('for', 'Waiting for', t.unheard ? text(t.unheard) : text(t.waits?.who) + (t.waits?.when ? `<p class="when">${e(cut(plain(t.waits.when), 100))}</p>` : '') + hands(t))
    : `<div class="res">${k === 'done' ? sign(t) : ''}${quiet ? `<p class="none cut tip" title="${e(cut(quiet, 1000))}">${e(cut(quiet, 300))}</p>` : text(t.result)}${over ? text(t.outside, ' out') : ''}</div>`
  return `<div class="card${s.open === t.n ? ' open' : ''}${m.moved(t) ? ' moved' : ''}" data-t="${t.n}">${waits ? tag(t) : ''}${open(t)}${who(t, m)}${body}${came(t, m)}</div>`
}
/** Beside the name of Waiting, and over its columns where the section is wide enough for them. */
export const heads = '<em class="sub">Not finished yet</em><div class="heads" aria-hidden="true"><span>Priority</span><span>Item</span><span>Still to do</span><span>Waiting for</span></div>'
/** The newest finished ones, and more of them by the press. */
export const some = (l, draw, s) => {
  const first = s.place === 'full' ? 10 : 6, n = Math.max(first, s.more?.finished ?? first), left = l.length - n
  const more = left > 0 ? `<button data-more="finished" data-to="${n + STEP}" data-left="${left}">Show ${Math.min(STEP, left)} more<svg class="v" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5l3 3 3-3"/></svg></button>` : '', fewer = n > first && l.length > first ? `<button data-more="finished" data-to="${first}" data-fewer>Show fewer</button>` : ''
  return l.slice(0, n).map(draw).join('') + (more || fewer ? `<div class="tail">${more}${fewer}</div>` : '')
}
