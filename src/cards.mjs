// Turns a snapshot into cards. Pure: no reads, no clock.
import { createHash } from 'node:crypto'
import { poses } from './consent.mjs'
import { fields, PRIORITIES } from './fields.mjs'
import { handedOf } from './handed.mjs'
import { linksOf } from './links.mjs'
import { faces, filesIn, picturesOf } from './shown.mjs'
import { takenOver } from './taken.mjs'

export const CLOSED = ['done', 'canceled']
const BLOCKED = ['blocked', 'waiting'] // both mean the agent is stopped on a person
const HOUR = 36e5, QUARTER = 9e5, STARTING = 12e4

export const firstLine = (text, max = 140) => {
  let s = ''
  text = text?.trim().slice(0, 2000) // enough for a first sentence
  // "過。" or "1." alone says nothing, so keep going until there is a real sentence.
  for (const part of (text ?? '').trim().split(/(?<=[。！？!?])|\n+|(?<=\.)\s/)) { s += part.replace(/^[#>*\s-]+/, ''); if ([...s].length >= 8) break; s += ' ' }
  s = s.trim()
  return [...s].length > max ? [...s].slice(0, max).join('') + '…' : s
}

const verdictsOf = i => i.log.filter(e => e.what === 'verdict')

// Which items an agent belongs to. `by: 'link'`: items link it, or a verdict names it; it can be several.
// Otherwise a guess: the same agent's other work (a reused agent gets new dispatches no item links),
// else whoever sent it, else the item that agent was on just before or right after.
// (walk up the parents: from orca-goals/goals.mjs)
const owners = S => {
  const linked = new Map(), session = new Map(), bySession = new Map(), startedAt = new Map(), endedAt = new Map([...S.lost, ...S.mail].map(m => [m.d, m.at]))
  const link = (id, n) => id && linked.set(id, (linked.get(id) ?? new Set()).add(n))
  for (const i of S.items) for (const l of i.links) if (l.kind === 'dispatch') { link(l.ref, i.n); link(l.latest, i.n); startedAt.set(l.ref, l.startedAt); if (l.settledAt) endedAt.set(l.latest ?? l.ref, l.settledAt) }
  const told = new Set(linked.keys())
  for (const i of S.items) for (const v of verdictsOf(i)) if (!told.has(v.id)) link(v.id, i.n)
  for (const x of [...S.workers, ...S.mail]) if (x.s) {
    session.set(x.d, x.s)
    if (linked.has(x.d)) bySession.set(x.s, (bySession.get(x.s) ?? new Set()).add(x.d))
  }
  const byTask = Map.groupBy(S.workers, w => w.t), byId = new Map(S.workers.map(w => [w.d, w]))
  const itemsOf = (d, seen = new Set()) => {
    if (linked.has(d)) return [...linked.get(d)]
    // What the agent did before says whose this is; an item it got much later does not.
    const end = endedAt.get(d) ?? Infinity, before = [...bySession.get(session.get(d)) ?? []].filter(x => (endedAt.get(x) ?? Infinity) < end).sort((a, b) => endedAt.get(a) - endedAt.get(b))
    const on = new Set(before.flatMap(x => [...linked.get(x)])), parent = byId.get(d)?.parent
    if (on.size === 1) return [...on]
    if (parent && !seen.has(parent)) {
      seen.add(parent)
      for (const p of byTask.get(parent) ?? []) { const l = itemsOf(p.d, seen); if (l.length) return l }
    }
    if (before.length) return [...linked.get(before.at(-1))]
    // Work an item grew out of: the agent got its first linked job within the hour after.
    const next = [...bySession.get(session.get(d)) ?? []].filter(x => startedAt.get(x) >= end && startedAt.get(x) - end < HOUR).sort((a, b) => startedAt.get(a) - startedAt.get(b))[0]
    return next ? [...linked.get(next)] : []
  }
  return x => owned(S.known?.get(x.d), { items: itemsOf(x.d).sort((a, b) => a - b), by: linked.has(x.d) ? 'link' : 'guess' })
}
/** What was known about whose an agent is, and what a new read says. Known is never lost: Orca drops
 *  records, and the same agent goes on to other items. Only a link outdoes a guess. */
export const owned = (was, is) => {
  if (!was?.items.length) return is
  if (is.by !== 'link') return { items: was.items, by: was.by }
  return { items: was.by === 'link' ? [...new Set([...was.items, ...is.items])].sort((a, b) => a - b) : is.items, by: 'link' }
}

/** Every finished agent Orca still knows about. `items` is empty when it belongs to none. `told`: it did not succeed, and said so itself in a report. */
export const results = S => {
  const whose = owners(S), out = new Map()
  for (const l of S.lost) out.set(l.d, { id: l.d, ...whose(l), title: S.tasks[l.t] ?? '', state: 'failed', subject: 'Stopped without handing in', body: l.why, at: l.at })
  for (const m of S.mail) out.set(m.d, { id: m.d, ...whose(m), title: S.tasks[m.t] ?? m.subject, state: m.outcome === 'failed' ? 'failed' : 'done', subject: m.subject, body: m.body ?? '', at: m.at, ...m.outcome === 'failed' && { told: true } })
  for (const i of S.items) for (const l of i.links) {
    if (l.kind !== 'dispatch' || !l.settledAt) continue
    const id = l.latest ?? l.ref, had = out.get(id)
    out.set(id, { id, ...whose({ d: id }), title: l.title ?? had?.title ?? '', state: l.state === 'completed' ? 'done' : l.state, subject: l.subject ?? had?.subject ?? '', body: l.body ?? had?.body ?? l.reason ?? '', at: l.settledAt, ...l.state === 'failed' && (had?.told || l.body && l.body === l.reason) && { told: true } })
  }
  return [...out.values()].sort((a, b) => b.at - a.at)
}
const byItem = list => { const m = new Map(); for (const x of list) for (const n of x.items.length ? x.items : [null]) m.get(n)?.push(x) ?? m.set(n, [x]); return m }

/**
 * What a running agent is really doing. `for`: how long in ms. `stuckAt`: from when it needs a
 * look because it will not go on by itself, else null. The waits are goals.mjs's: 15 minutes once
 * it stopped, an hour of silence.
 *   working | helpers (stopped while agents it sent go on) | needs_you (asks for permission or an answer)
 *   paused (ended its turn well and has not handed in: a message wakes it) | stopped (Orca says it failed, was interrupted, or its process is gone)
 *   unclear (its turn is over or its chat is not there, and no record says why) | quiet (says working, nothing for an hour)
 */
const BROKE = ['failure', 'cancellation'] // how Orca says a turn ended; `success` is the third
const pulse = (w, a, helpers, since, now) => {
  const is = (state, from = null, wait = 0) => ({ state, for: from === null ? null : now - from, stuckAt: wait !== null && from !== null && now - from >= wait ? from + wait : null })
  // A terminal that Orca calls live but lists nowhere: nobody knows what is done in it.
  if (!a) return w.alive && !w.handle?.startsWith('term_') || now - (since ?? 0) < STARTING ? is('working') : w.exited ? { ...is('stopped', w.heard ?? since), stuckAt: w.heard ?? since ?? 0 } : is('unclear', w.heard ?? since, null)
  const from = a.since ?? a.seen ?? now
  if (BLOCKED.includes(a.state)) return is('needs_you', from)
  if (a.state === 'done') return helpers ? is('helpers', from, null) : BROKE.includes(a.end) || w.exited && a.end !== 'success' ? is('stopped', from, QUARTER) : is(a.end === 'success' && !w.exited ? 'paused' : 'unclear', from, null)
  return a.seen && now - a.seen > HOUR ? is('quiet', a.seen, HOUR) : is('working')
}

const QUIET = ['answer', 'now', 'step', 'comment', 'linked', 'did']
/** What waits for his answer, whole. `key` changes with any change in the card as it is written, understood or not, but for the lines of `ROW` in fields.mjs: an answer is only for what he saw.
 *  On a card that says Public the pictures, videos and links he is shown with it count too, also when a newer comment brought them or took them away: he may say yes to what is there. */
const questionOf = (i, f, links) => {
  if (i.status !== 'needs_you' || !i.question) return null
  const open = f?.risk?.includes('Public'), shown = open ? picturesOf(i).map(p => p.id) : [], to = open ? links.map(l => l.url) : []
  return { ...i.question, text: filesIn(i.question.text, i.question.decisions[0]?.question).words, decisions: i.question.decisions.map(d => ({ ...d, ...poses(d) && { poses: true } })), key: createHash('sha256').update(JSON.stringify([i.n, i.botId, i.question, f?.risk ?? null, ...f ? [f.raw] : [], ...shown.length ? [{ shown }] : [], ...to.length ? [{ to }] : []])).digest('hex').slice(0, 24) }
}

/** When it first became In progress. Null when it never did, or when its log is not read from the beginning. */
export const startedOf = log => log.some(e => e.what === 'step' && e.to === 'new') ? log.find(e => e.what === 'step' && (e.to === 'in_progress' || e.begun))?.at ?? null : null

/** What changed after `since`, newest first; the owner's own changes are not in it. */
const news = (i, agents, old, since) => since === null ? [] : [
  ...i.log.filter(e => e.at > since && !QUIET.includes(e.what)),
  ...old.filter(r => r.at > since).map(r => ({ at: r.at, what: 'result', id: r.id, state: r.state, title: r.title })),
  ...agents.filter(a => a.pulse.stuckAt > since).map(a => ({ at: a.pulse.stuckAt, what: 'stuck', id: a.id, title: a.title }))
].sort((a, b) => b.at - a.at)

/** When work on an item last went on: its status changed, a result came in or was judged, an agent got
 *  stuck. A bot rewriting its card is not work, and when the owner looked does not matter. Most closed
 *  items' logs are not read, so for those only what is always known counts. */
const moved = (i, agents, old, closed) => Math.max(...closed ? [i.closedAt ?? 0] : i.log.filter(e => e.what === 'status' || e.what === 'verdict').map(e => e.at), old[0]?.at ?? 0, ...agents.map(a => a.pulse.stuckAt ?? 0)) || i.createdAt

/** The bots at work in a chat of their own, whatever their cards say, each with its cards in progress in
 *  such a chat. An agent a bot started may run in the bot's home; that is not the bot. `itemless`: it has no
 *  open item at all, so no card tells of it. `chat` is the one at work the longest, `since` when that began. */
const atWork = S => {
  const agents = new Set(S.workers.map(w => w.s)), chats = Object.entries(S.agents).filter(([id, a]) => a.home && a.state === 'working' && !agents.has(id))
  return S.bots.flatMap(b => {
    const own = chats.filter(([, a]) => a.home === b.name).sort(([, x], [, y]) => (x.since ?? S.at) - (y.since ?? S.at)), mine = new Set(own.map(([id]) => id)), [chat, a] = own[0] ?? []
    return mine.size ? [{ botId: b.id, bot: b.name, chat, since: a.since ?? null, ws: a.ws ?? null, handle: a.term?.startsWith('term_') ? a.term : null, itemless: !S.items.some(i => i.botId === b.id && !CLOSED.includes(i.status)), cards: S.items.filter(i => i.botId === b.id && i.status === 'in_progress' && mine.has(i.chat)).map(i => i.n).sort((x, y) => x - y) }] : []
  })
}

/** Every agent somebody sent whose chat Orca shows as working, each once. A bot's own chat was sent by nobody. */
const sentChats = S => { const sent = new Set(S.workers.filter(w => w.live).map(w => w.s)); return Object.entries(S.agents).filter(([id, a]) => a.parent || sent.has(id)) }
/** Whose agent a chat is: up from whoever sent it to the bot whose home that is, else the bot of the workspace it runs in. */
const senderOf = (S, a) => {
  const seen = new Set()
  for (let id = a?.parent; id && !seen.has(id); id = S.agents[id]?.parent) { seen.add(id); if (S.agents[id]?.home) return S.agents[id].home }
  return a?.bot ?? null
}
/** What the list says of an agent: 'working'; 'permission'; 'asked' and 'helpers', whose turn is over but who will go on by themselves; 'paused', 'unclear' and 'stopped' as in `pulse`; null when Orca does not show its chat (yet). */
const runOf = (w, a, p, S, since) => !a ? p.state === 'working' ? null : p.state : BLOCKED.includes(a.state) ? 'permission' : a.state !== 'done' ? a.state
  : p.state === 'helpers' ? 'helpers' : S.asked?.some(q => q.d === w.d || q.s === w.s && q.at >= (since ?? 0)) ? 'asked' : p.state

/** `saved` is the priority the owner picked; `history` is every result, including ones Orca has dropped; `since` is when the owner last looked. */
export const cards = (S, saved = {}, history = results(S), since = null) => {
  const whose = owners(S), linkOf = new Map(S.items.flatMap(i => i.links.filter(l => l.kind === 'dispatch').map(l => [l.latest ?? l.ref, l])))
  const live = S.workers.filter(w => w.live), sent = new Set(live.map(w => w.parent).filter(Boolean))
  // One chat can have more than one job open. Its line is the job Orca names at the chat, else the newest.
  const jobs = Map.groupBy(live.filter(w => w.s), w => w.s), started = w => linkOf.get(w.d)?.startedAt ?? 0
  const pick = (l, a) => l.find(w => a?.title && S.tasks[w.t] === a.title) ?? l.reduce((x, w) => started(w) > started(x) ? w : x)
  const running = live.map(w => {
    const a = S.agents[w.s], l = linkOf.get(w.d), since = l?.startedAt ?? w.started ?? a?.since ?? null, p = pulse(w, a, sent.has(w.t), since, S.at)
    return {
      id: w.d, handle: w.handle, ws: w.ws ?? a?.ws ?? null, home: a?.home ?? null, session: w.s, ...whose(w), title: S.tasks[w.t] ?? l?.title ?? a?.title ?? 'No title', helper: !!w.parent, agent: w.agent ?? l?.agent ?? null,
      since, says: firstLine(a?.says), pulse: p, run: !w.s || pick(jobs.get(w.s), a) === w ? runOf(w, a, p, S, since) : null, from: senderOf(S, a),
      asksPermission: BLOCKED.includes(a?.state) // it waits for a yes or an answer, which is not the same as having stopped
    }
  })
  // Handed in, or never in Orca's list of jobs, and at work all the same: it still runs, so it has a line, on the card of its last job.
  for (const [id, a] of sentChats(S)) if (a.state !== 'done' && !jobs.has(id)) {
    const l = S.workers.filter(w => w.s === id), w = l.length ? pick(l, a) : null
    running.push({
      id: w?.d ?? id, handle: w?.handle ?? null, ws: w?.ws ?? a.ws, home: a.home, session: id, ...w ? whose(w) : { items: [], by: 'guess' }, title: a.title ?? S.tasks[w?.t] ?? 'No title', helper: !!w?.parent, agent: w?.agent ?? null,
      since: a.since ?? null, says: firstLine(a.says), pulse: { state: BLOCKED.includes(a.state) ? 'needs_you' : 'working', for: null, stuckAt: null }, run: BLOCKED.includes(a.state) ? 'permission' : a.state, from: senderOf(S, a), asksPermission: BLOCKED.includes(a.state)
    })
  }
  // One agent can be linked to several items, and it still is one agent: `main` is the one item it is shown on, the first it was put on. A closed one only when no other is open.
  const itemOf = new Map(S.items.map(i => [i.n, i])), joined = (i, d) => { const refs = i.links.filter(l => l.kind === 'dispatch' && (l.latest ?? l.ref) === d).map(l => l.ref); return Math.min(...i.log.filter(e => e.what === 'linked' && e.refs.some(r => refs.includes(r))).map(e => e.at)) }
  const mainOf = a => a.by !== 'link' ? null : a.items.map(n => itemOf.get(n)).filter(Boolean).map(i => ({ n: i.n, over: CLOSED.includes(i.status), at: joined(i, a.id) })).sort((x, y) => x.over - y.over || (x.at === y.at ? 0 : x.at - y.at) || x.n - y.n)[0]?.n ?? null
  for (const a of running) a.main = mainOf(a)
  // A second job of the same chat has no line of its own (`run` is null): it is where that chat is shown.
  for (const a of running) if (a.session && a.run === null && a.main !== null) a.main = running.find(x => x !== a && x.session === a.session && x.run !== null)?.main ?? a.main
  const past = byItem(history), now = byItem(running)
  const list = S.items.map(i => {
    const f = fields(i.about), old = past.get(i.n) ?? [], crew = now.get(i.n) ?? [], agents = crew.map(a => a.run === 'stopped' && takenOver(i, a.id, S.at - (a.pulse.for ?? 0), crew, old) ? { ...a, taken: true } : a), closed = CLOSED.includes(i.status), links = linksOf(i, f?.made), mine = saved[i.n]?.priority
    // Orca's own question first; the card's line only when Orca has none, as it is mostly the same one retold.
    const asks = closed ? [] : i.status === 'needs_you' && i.asks.length ? i.asks : f?.ask ? [f.ask] : f?.you ? [f.you] : i.status === 'needs_you' ? ['The bot says it needs you, but did not write what to decide'] : []
    return {
      n: i.n, title: f?.task ?? i.title, name: i.title, short: f?.short ?? null, now: f?.now ?? null, nowAt: i.log.findLast(e => e.what === 'now')?.at ?? null, risk: f?.risk ?? null, question: questionOf(i, f, links), ...faces(i),
      what: f?.what ?? null, steps: f?.steps ?? [], before: f?.before ?? null, after: f?.after ?? null, doing: f?.doing ?? null, reason: f?.reason ?? null, meaning: f?.meaning ?? null, public: f?.public ?? null, publicMore: f?.publicMore ?? [], publicBroken: f?.publicBroken ?? false, where: f?.where ?? null, bot: i.bot, botId: i.botId, status: i.status, dropped: i.status === 'canceled',
      stage: closed ? '完成' : f?.stage ?? null, // null: nobody wrote one
      // The owner's own pick wins over what the bot wrote.
      priority: PRIORITIES.includes(mine) ? mine : f?.priority ?? '中', priorityBy: PRIORITIES.includes(mine) ? 'owner' : f?.priority ? (f.guessedPriority ? 'guess' : 'bot') : 'none',
      byOwner: PRIORITIES.includes(mine) || !!f?.ownPriority, // he picked it, or the bot wrote that he said it
      todo: f?.todo ?? null, waits: f?.waits ?? null, result: f?.result ?? null, outside: f?.outside ?? null, links,
      goals: f?.goals ?? [], gap: f?.gap ?? null, worst: f?.worst ?? null, next: f?.next ?? null, said: f?.said ?? null, guesses: f?.guesses ?? null, overturned: f?.overturned ?? null, doneMeans: i.doneMeans,
      asks, // What follows the first "；" is the bot's note to itself.
      waitingFor: i.status === 'waiting' ? i.wait?.split(/[；;]/)[0].trim() || null : null,
      agents, handedTo: handedOf(i, f?.given, running, itemOf), botWorking: !closed && !agents.length && i.status === 'in_progress' && S.agents[i.chat]?.state === 'working',
      past: old.length, last: old[0] ? face(line(old[0], verdictsOf(i))) : null, at: i.closedAt ?? i.updatedAt, moved: moved(i, agents, old, closed), started: startedOf(i.log), closeNote: i.closeNote,
      news: news(i, agents, old, since)
    }
  })
  const over = c => CLOSED.includes(c.status) // not the stage: a bot may write "完成" and still ask the owner
  const rank = c => [over(c) ? 1 : 0, c.asks.length || c.agents.some(a => a.pulse.stuckAt !== null) ? 0 : 1, over(c) ? 0 : PRIORITIES.indexOf(c.priority), c.agents.length || c.botWorking ? 0 : 1, -c.at]
  const order = (a, b) => { const x = rank(a), y = rank(b), k = x.findIndex((v, j) => v !== y[j]); return k < 0 ? 0 : x[k] - y[k] }
  return { at: S.at, since, bots: S.bots, busy: atWork(S), working: sentChats(S).filter(([, a]) => a.state === 'working').length, cards: list.sort(order), loose: { agents: now.get(null) ?? [], past: (past.get(null) ?? []).length } }
}

/** One past result as the card lists it. Handing in is not passing: `verdict` is null until a bot judged it. `agents` are those on it now: one of them may have `taken` over what another did not finish. */
export const pastOf = (i, history, agents = []) => {
  const l = history.filter(r => i ? r.items.includes(i.n) : !r.items.length)
  return l.map(r => ({ ...line(r, i ? verdictsOf(i) : []), ...i && r.state !== 'done' && takenOver(i, r.id, r.at, agents, l) && { taken: true } }))
}
const face = ({ body, ...r }) => r // the text is read when the card is opened
const line = (r, judged) => ({ ...r, first: firstLine(r.body) || r.subject, verdict: (v => v ? { state: v.state, why: v.why } : null)(judged.findLast(v => v.id === r.id)) })
