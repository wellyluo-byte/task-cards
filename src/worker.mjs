import { archive } from './archive.mjs'
import { board } from './board.mjs'
import { full } from './full.mjs'
import { goals } from './goals.mjs'
import { hint } from './hint.mjs'
import { pics } from './pics.mjs'
import { memory, reader, readItem, snapshot } from './read.mjs'
import { store } from './store.mjs'
import { KEEPS, talks } from './talk.mjs'
import { teaching } from './teach.mjs'
import { views } from './view.mjs'

let stop = () => {}

export default function activate(orca) {
  const files = store(), memo = memory()
  const b = board({ read: () => snapshot(reader(), Date.now, memo), readItem: i => readItem(reader(), i, memo), memo, store: files, changed: p => orca.panels.post('board.changed', p) })
  const shots = pics({ dir: files.dir, used: () => t.pictures(), log: s => orca.log(s) })
  const t = talks({ o: reader(), store: files, zh: files.language() === 'Chinese', board: b, pics: shots, changed: () => orca.panels.post('board.changed', { at: Date.now() }), log: s => orca.log(s) })
  shots.tidy()
  const wide = full({ o: reader(), dir: files.dir, back: () => orca.host.call('commands.run', { action: 'worktree.history.back' }), show: workspaceId => orca.host.call('workspace.open', { workspaceId }), log: s => orca.log(s) }), aims = goals({ dir: files.dir, log: s => orca.log(s) }), seen = views()
  const away = archive({ dir: files.dir, card: n => b.card(n), log: s => orca.log(s) })
  orca.events.on('agent.status.changed', e => { b.heard(e); t.poke() })
  stop = () => { b.stop(); t.stop() }

  const item = n => { if (!Number.isInteger(n) || n < 1) throw new Error('That is not an item number'); return n }
  // No goals file, no `goals` at all: the page must not show an empty plan as if he had one.
  const aimed = () => { const have = new Set(b.items().map(i => i.n)); return aims.get(n => have.has(n)) ?? undefined }
  // One part that breaks is left out and named in the log; the board and the other parts still come.
  const part = (name, get, none) => { try { return get() } catch (e) { orca.log(`${name}: ${e.message}`); return none } }
  const able = () => Promise.all([t, wide].map(async x => { try { return await x.able() } catch { return false } }))
  const answer = async (s, asked = able()) => {
    const [say, opens] = await asked
    s = part('archive', () => away.mark(s, b.items()), s)
    const aims = s.ok ? part('goals', aimed) : undefined
    return { ...s, ...aims ? { goals: aims } : {}, can: [...process.platform === 'darwin' ? ['item.open'] : [], ...say ? ['say', 'approve'] : [], ...opens ? ['full.open'] : []], talk: part('talk', t.list, []), kept: KEEPS }
  }
  orca.panels.handle('board.get', async look => { const asked = able(); return answer(await b.get(look ?? {}), asked) })
  // Only when the other place is there: a page that was open all along hears of it, a new one asks by itself.
  const cross = at => async go => { const r = await go(); if (r.ok) orca.panels.post('view.handed', { at }); return r }
  orca.panels.handle('full.open', () => cross('full')(wide.open))
  orca.panels.handle('full.shut', () => cross('side')(wide.shut))
  // The key, which works anywhere in Orca. Every page that is there says where it stands and whether he sees it, each time anew: one that
  // was closed or reloaded says nothing. The full page he sees shrinks; else the side panel expands; with neither, the full page opens from here.
  // Each page has a name of its own (`me`): Orca gives all the full pages that are open one and the same id.
  let there = null, turning = false
  orca.panels.handle('turn.here', x => { there?.(x); return { ok: true } })
  const pages = () => new Promise(ok => {
    const l = [], end = () => { there = null; ok(l) }
    there = x => { l.push(x); if (x.at === 'full' && x.shown) end() }
    setTimeout(end, 300); orca.panels.post('turn.who', {})
  })
  const turn = async () => {
    if (turning) return
    turning = true
    try {
      const l = await pages(), of = at => l.find(x => x.at === at && x.shown), page = of('full') ?? of('side') ?? l.find(x => x.at === 'side')
      if (page) { if (!page.typing) orca.panels.post('turn.go', { me: page.me }); return }
      const undo = seen.move(), r = await cross('full')(wide.open)
      if (!r.ok) { undo(); throw new Error(r.error) } // Orca says that the command failed
    } finally { turning = false }
  }
  orca.commands.register('turn', turn)
  // Pressed in one of the pages, it does not become the command: Orca passes on only its own keys from there. So the page tells of it.
  orca.panels.handle('turn.key', async () => { await turn(); return { ok: true } })
  orca.panels.handle('view.hand', input => seen.hand(input))
  orca.panels.handle('view.take', input => seen.take(input))
  orca.panels.handle('view.save', input => seen.save(input))
  orca.panels.handle('view.get', input => seen.get(input))
  const tip = hint({ dir: files.dir })
  orca.panels.handle('hint.get', () => tip.get())
  orca.panels.handle('hint.shut', () => tip.shut())
  orca.panels.handle('say', input => t.say(input ?? {}))
  orca.panels.handle('say.went', input => t.went(input ?? {}))
  orca.panels.handle('say.whole', input => t.whole(input ?? {}))
  for (const k of ['put', 'small', 'get', 'drop']) orca.panels.handle(`pic.${k}`, input => shots[k](input ?? {}))
  orca.panels.handle('approve', input => t.approve(input ?? {}))
  const lesson = teaching({ talk: t, board: b, store: files, log: s => orca.log(s) })
  orca.panels.handle('teach.get', () => lesson.get())
  orca.panels.handle('teach.send', input => lesson.send(input ?? {}))
  orca.panels.handle('item.open', async ({ n }) => { const { openItem } = await import('./open.mjs'); return openItem(b.card(item(n))) })
  orca.panels.handle('card.past', ({ n, from = 0 }) => { if (!Number.isInteger(from) || from < 0) throw new Error('That is not a place to start from'); return b.past(n === null ? null : item(n), from) })
  orca.panels.handle('card.result', ({ n, id }) => b.result(n === null ? null : item(n), String(id)))
  orca.panels.handle('card.picture', ({ n, id, from = 0 }) => b.picture(item(n), String(id), from))
  orca.panels.handle('card.set', async ({ n, priority }) => {
    let error = null
    try { files.set(item(n), priority) } catch (e) { error = e.message }
    const s = await b.refresh()
    return answer(error && s.ok ? { ...s, notes: [`The priority was not saved: ${error}`, ...s.notes] } : s)
  })
  const numbers = l => { if (!Array.isArray(l) || !l.length || l.length > 5000) throw new Error('Those are not item numbers'); return [...new Set(l.map(item))] }
  orca.panels.handle('card.archive', async ({ ns }) => { ns = numbers(ns); await b.fresh(); return away.put(ns) }) // by how they stand now, not by what the page showed
  orca.panels.handle('card.restore', ({ ns }) => away.back(numbers(ns)))
  orca.panels.handle('agent.open', async ({ id }) => {
    const a = b.agent(id)
    if (!a) return { ok: false, error: 'This agent is no longer running' }
    const { open } = await import('./open.mjs')
    return open(a, orca, reader())
  })
}

export const deactivate = () => stop()
