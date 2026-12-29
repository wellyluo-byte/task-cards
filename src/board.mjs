// Keeps one current board: refreshes when an agent changes state, never answers old data as new.
import path from 'node:path'
import { cards, pastOf, results, startedOf } from './cards.mjs'
import { fields } from './fields.mjs'
import { cut, fitBoard, fitCard, fitPast, MAX, size } from './fit.mjs'
import { readPost } from './post.mjs'
import { faces, picturesOf, readShown } from './shown.mjs'
import { why } from './store.mjs'
import { trailOf } from './trail.mjs'

const SETTLE = 400       // one event is often followed by more
const GAP = 1500         // at most one read per this long when agents start, stop or ask
const BUSY_GAP = 4e3     // ... when they only report that they are still working, which they do all the time
const FRESH = 1000       // the panel asks right after it hears of a read; that read is the answer
const OPEN_FOR = 90e3    // the panel asks at least once a minute while it is open
const AWAY = 10 * 6e4    // untouched this long, the next touch is a new visit
const QUIET_GAP = 10 * 6e4 // panel closed: read only to keep results before Orca drops them

/** `readItem` reads one closed item's events, which `read` skips. */
export const board = ({ read, readItem = async () => {}, memo = {}, store, changed = () => {}, now = Date.now, timers = globalThis }) => {
  let chats = {}, full = null, state = { ok: false, error: 'Not read yet', at: 0 }, all = [], items = new Map(), reading = null, again = null, timer = null, dueAt = 0, askedAt = -Infinity, readAt = -Infinity, stopped = false, look = store.look(), saidAt = 0
  const states = new Map(), known = new Map() // known: whose each running agent is
  let lookError = null
  const before = new Map() // the bots an item belonged to earlier: a panel may still show one of them
  memo.since = look.since ?? null

  const refresh = () => reading ?? (reading = (async () => {
    const started = now()
    if (timer) { timers.clearTimeout(timer); timer = null } // this read answers it; a slow one set while the panel was closed must not swallow later events
    try {
      const S = { ...await read(), known }
      const kept = store.keep(results(S)), notes = []
      if (kept.error) notes.push(`Past results could not be saved: ${kept.error}. You can see them now, but after Orca restarts those older than a day may be gone`)
      if (lookError) saveLook()
      if (lookError && !kept.error) notes.push(`Could not remember where you left off: ${lookError}`)
      let saved = {}
      try { saved = store.saved() } catch (e) { notes.push(`Your priorities could not be read, so the bots' are used: ${e.message}`) }
      full = cards(S, saved, kept.all, look.since ?? null)
      for (const a of [...full.cards.flatMap(c => c.agents), ...full.loose.agents]) known.set(a.id, { items: a.items, by: a.by })
      state = { ok: true, ...fitBoard({ ...full, notes }) }
      all = kept.all
      for (const i of S.items) { const was = items.get(i.n)?.botId; if (was && was !== i.botId) before.set(i.n, [...before.get(i.n) ?? [], was]) }
      items = new Map(S.items.map(i => [i.n, i])); chats = S.agents
    } catch (e) {
      state = { ok: false, error: e.message, at: now(), lastOk: state.ok ? state.at : state.lastOk ?? null }
    }
    readAt = started
    reading = null
    if (again) { const gap = again; again = null; soon(gap) }
    return state
  })())

  const soon = (gap = GAP) => {
    if (stopped) return
    if (reading) { again = Math.min(again ?? gap, gap); return } // what changed mid-read may be missing from it
    const at = Math.max(now() + SETTLE, readAt + (now() - askedAt < OPEN_FOR ? gap : QUIET_GAP))
    if (timer && dueAt <= at) return
    if (timer) timers.clearTimeout(timer)
    dueAt = at
    timer = timers.setTimeout(() => { timer = null; void refresh().then(() => stopped || changed({ at: state.at })) }, at - now())
    timer?.unref?.()
  }

  const saveLook = () => { try { store.looked(look); lookError = null } catch (e) { lookError = why(e) } }
  // A touch after a long pause starts a new visit: what changed since the last one is news until the next.
  const touch = () => {
    const t = now(), fresh = !look.seen || t - look.seen > AWAY
    look = { seen: t, since: fresh ? look.seen ?? null : look.since ?? null }
    if (fresh || t - saidAt > 3e4) { saidAt = t; saveLook() }
    if (fresh) memo.since = look.since
    return fresh
  }

  const pastFull = async n => {
    if (!state.ok) await refresh()
    if (!state.ok) return { ok: false, error: state.error }
    if (n === null) return { ok: true, past: pastOf(null, all) }
    const i = items.get(n)
    if (!i) return { ok: false, error: 'There is no such item' }
    try { await readItem(i) } catch (e) { return { ok: false, error: e.message } }
    const log = memo.items?.get(n)?.log ?? i.log
    return { ok: true, i, log, past: pastOf({ ...i, log }, all, full.cards.find(c => c.n === n)?.agents) }
  }

  return {
    refresh, soon,
    /** A read that began after this was asked; one already on its way may have missed what just changed. */
    fresh: async () => { if (reading) await reading; return refresh() },
    had: (n, bot) => before.get(n)?.includes(bot) ?? false,
    /** An agent event: only a new state is urgent. */
    heard: ({ paneKey, state: to }) => { const was = states.get(paneKey); states.set(paneKey, to); soon(was === to ? BUSY_GAP : GAP) },
    /** `anew`: he asked for it to be read now, so what was read a moment ago, or began to be, is not the answer. */
    get: async ({ touched = false, anew = false } = {}) => {
      const fresh = touched && touch()
      askedAt = now()
      if (anew && reading) await reading
      return !anew && state.ok && !fresh && !timer && !reading && now() - readAt < FRESH ? state : refresh()
    },
    /** What a card shows only when opened. `n` null: the results that belong to no item. */
    past: async (n, from = 0) => {
      const r = await pastFull(n)
      if (!r.ok) return r
      const card = r.i ? fitCard({ ...full.cards.find(c => c.n === n), ...faces(r.i, r.log), started: startedOf(r.log) }, MAX / 3) : null, post = r.i ? await readPost(fields(r.i.about)?.posts, path.join(store.dir, 'posts')) : null
      const history = r.i ? r.log.filter(e => e.what === 'step').map(e => ({ at: e.at, to: e.to })).reverse().slice(0, 200) : []
      // Only for a card whose bot wrote no steps.
      const trail = r.i && !card.steps?.length ? trailOf(r.i, r.log, r.past, card.agents) : null
      return { ok: true, card, post, history, ...trail && { trail }, ...fitPast(r.past.slice(from), MAX - size(card) - size(post) - size(history) - size(trail) - 200) }
    },
    /** One part of a picture that Orca lists for this item now. The page gives an id; where the file is, only Orca says. */
    picture: async (n, id, from = 0) => {
      const i = items.get(n), x = i && picturesOf(i, memo.items?.get(n)?.log ?? i.log).find(x => x.id === id)
      return x ? readShown(x.path, from) : { ok: false, error: 'There is no such picture' }
    },
    /** One past result whole, for those `past` had to cut. */
    result: async (n, id) => {
      const r = await pastFull(n)
      if (!r.ok) return r
      const body = r.past.find(x => x.id === id)?.body
      return body === undefined ? { ok: false, error: 'There is no such result' } : { ok: true, body: size(body) > MAX - 100 ? cut(body, MAX / 3 - 100) : body }
    },
    card: n => state.ok ? full.cards.find(c => c.n === n) : undefined,
    /** What was read last: every bot, every item, and what the agent in a chat is doing. */
    bots: () => full?.bots ?? [], items: () => [...items.values()], chat: id => chats[id]?.state ?? null,
    agent: id => state.ok ? [...full.cards.flatMap(c => c.agents), ...full.loose.agents].find(a => a.id === id) ?? full.busy.filter(b => b.chat === id).map(b => ({ id, title: b.bot, handle: b.handle, ws: b.ws, home: b.bot, session: id }))[0] : undefined,
    stop: () => { stopped = true; if (timer) timers.clearTimeout(timer) }
  }
}
