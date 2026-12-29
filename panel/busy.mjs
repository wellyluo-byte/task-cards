// What a bot does in its own chat, which no agent line can show: a bot that is at work and has no open item, and a card in progress with no agent on it. No DOM.
import { columnOf } from './adapt.mjs'
import { cut, e, face, runTime } from './view.mjs'

/** The bots at work with no open item, for the In progress column. With a filter only the bot he looks for: they have no stage, priority or goal. */
export const itemless = (board, f = {}) => f?.goal || f?.stage || f?.priority ? [] : (board.busy ?? []).filter(b => b.itemless && (!f?.bot || f.bot === b.bot)).map(b => ({ b }))
/** Not a task, so it is not counted as a card. A press opens the bot's chat. */
export const busy = (l, m) => l.map(({ b }) => {
  const time = runTime({ run: 'working', since: b.since }, m)
  return `<div class="card nocard busy" data-a="${e(b.chat)}"><button class="nm" data-open="${e(b.chat)}" title="Open its chat in Orca"><b>${e(cut(b.bot, 80))} is working, no item opened yet</b></button><p class="who">${face(m, b.botId)}<span class="el">In its own chat</span>${time && `<i>${time}</i>`}</p></div>`
}).join('')
/** Why a card in progress has no agent line. That the bot rests is said only when none of its chats is at work: Orca does not say which card a chat is on. */
export const alone = (t, m) => columnOf(t) !== 'do' || t.status !== 'in_progress' || t.handed || t.agents.length || t.elsewhere.length || t.handedTo.length ? ''
  : `<p class="alone">${e(cut(t.bot, 40))} does this in its own chat, so there is no agent to follow here.${m.busy.some(b => b.botId === t.botId) ? '' : ' It is not working right now.'}</p>`
