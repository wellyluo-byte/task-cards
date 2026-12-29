// Six files in ~/.orca-task-cards (another, archive.json, is in archive.mjs). taught.json: when each bot was last sent the message of “Teach my bots”. settings.json: the language of what the plugin writes to bots. talk.json: what the owner said from the list and what came of it. cards.json: the priorities the owner picked on a card, because
// Orca lets only a bot write an item. Bots read them with bin/cards.mjs. look.json: when the owner last
// looked. history.jsonl: every agent result ever seen, append-only, because
// Orca drops a settled batch about 24 hours after its last activity.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { owned } from './cards.mjs'
import { PRIORITIES } from './fields.mjs'

const STALE = 1e4 // a write takes milliseconds; a lock this old was left by a crash
const WHY = { EACCES: 'no permission', EPERM: 'no permission', EROFS: 'the disk is read-only', ENOSPC: 'the disk is full' }
/** The reason in the owner's words. */
export const why = e => WHY[e.code] ? `${WHY[e.code]} (${e.path ?? e.code})` : e.message

export const home = () => path.join(os.homedir(), '.orca-task-cards')

export const store = (dir = home()) => {
  const file = path.join(dir, 'cards.json'), log = path.join(dir, 'history.jsonl')
  const read = (f, empty) => { try { return fs.readFileSync(f, 'utf8') } catch (e) { if (e.code === 'ENOENT') return empty; throw e } }
  // A broken file throws: treating it as empty would wipe every priority on the next write.
  const saved = () => {
    try { const all = JSON.parse(read(file, '{}')); if (!all || typeof all !== 'object' || Array.isArray(all)) throw new Error('there are no cards in it'); return all } catch (e) { throw new Error(`The file of cards is broken (${file}): ${why(e)}`) }
  }
  // Read again only when the file changed: it grows for good and is asked for at every refresh.
  let had = { mark: '', map: new Map() }
  const mark = () => { try { const s = fs.statSync(log); return `${s.size} ${s.mtimeMs}` } catch (e) { if (e.code === 'ENOENT') return 'none'; throw e } }
  const history = () => {
    const m = mark()
    if (m !== had.mark) had = { mark: m, map: new Map(read(log, '').split('\n').flatMap(l => { try { const r = JSON.parse(l); return r?.id && Array.isArray(r.items) ? [[r.id, r]] : [] } catch { return [] } })) } // a torn last line is re-added by keep()
    return had.map
  }
  const change = (n, edit) => {
    const lock = file + '.lock'
    try {
      ready()
      for (let i = 0; ; i++) {
        try { fs.closeSync(fs.openSync(lock, 'wx')); break } catch (e) {
          if (e.code !== 'EEXIST') throw e
          const age = Date.now() - (fs.statSync(lock, { throwIfNoEntry: false })?.mtimeMs ?? Date.now())
          if (age > STALE) { fs.rmSync(lock, { force: true }); continue }
          if (i > 50) throw new Error('another program is writing it, try again in a moment')
          Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20)
        }
      }
    } catch (e) { throw new Error(why(e)) }
    try {
      const all = saved()
      all[n] = edit(all[n] ?? {})
      fs.writeFileSync(file + '.new', JSON.stringify(all, null, 1) + '\n', { mode: 0o600 })
      fs.renameSync(file + '.new', file)
      return all[n]
    } catch (e) { throw new Error(why(e)) } finally { fs.rmSync(lock, { force: true }) }
  }
  const unsaved = new Map()
  /** "English" or "Chinese", from settings.json, which he can change. Before 0.14.0 it was always Chinese, so a folder from then says Chinese; a new one says English.
   *  Written down with the first thing that is kept, for after that a new folder looks like an old one. */
  const settings = path.join(dir, 'settings.json')
  const language = () => { try { const s = read(settings, null); return s === null ? first : JSON.parse(s)?.messagesToBots === 'Chinese' ? 'Chinese' : 'English' } catch { return 'English' } }
  const first = ['look.json', 'talk.json', 'history.jsonl', 'cards.json'].some(x => fs.existsSync(path.join(dir, x))) ? 'Chinese' : 'English'
  const ready = () => { fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); try { fs.writeFileSync(settings, JSON.stringify({ messagesToBots: first }, null, 1) + '\n', { flag: 'wx', mode: 0o600 }) } catch {} }
  return {
    dir, saved, history, language,
    /** null takes the owner's pick back, so the bot's shows again. */
    set: (n, priority) => {
      if (priority !== null && !PRIORITIES.includes(priority)) throw new Error(`A priority is one of ${PRIORITIES.join(', ')}`)
      return change(n, () => priority === null ? undefined : { priority, at: Date.now() })
    },
    /** When the owner last touched the panel (`seen`) and the time before this visit (`since`). */
    look: () => { try { return JSON.parse(read(path.join(dir, 'look.json'), '{}')) } catch { return {} } },
    looked: look => { ready(); fs.writeFileSync(path.join(dir, 'look.json.new'), JSON.stringify(look), { mode: 0o600 }); fs.renameSync(path.join(dir, 'look.json.new'), path.join(dir, 'look.json')) },
    /** What the owner said from the list. A broken file is set aside, never written over: his words are in it. */
    talk: () => {
      const f = path.join(dir, 'talk.json')
      try { const l = JSON.parse(read(f, '[]')); if (!Array.isArray(l)) throw new SyntaxError('not a list'); return l.filter(e => e && typeof e === 'object') } catch (e) { if (!(e instanceof SyntaxError)) throw new Error(why(e)); fs.renameSync(f, `${f}.broken-${Date.now()}`); return [] }
    },
    talked: list => { try { ready(); const f = path.join(dir, 'talk.json'); fs.writeFileSync(f + '.new', JSON.stringify(list, null, 1) + '\n', { mode: 0o600 }); fs.renameSync(f + '.new', f) } catch (e) { throw new Error(why(e)) } },
    /** When each bot was last taught, by its id. A broken file only means that nobody is known to be. */
    taught: () => { try { const all = JSON.parse(read(path.join(dir, 'taught.json'), '{}')); return all && typeof all === 'object' && !Array.isArray(all) ? all : {} } catch { return {} } },
    teach: all => { try { ready(); const f = path.join(dir, 'taught.json'); fs.writeFileSync(f + '.new', JSON.stringify(all, null, 1) + '\n', { mode: 0o600 }); fs.renameSync(f + '.new', f) } catch (e) { throw new Error(why(e)) } },
    /** Adds what a read found to everything known, newest first, and appends what is new or changed.
     *  `error`: why it could not be kept on disk; it is then still known until a restart. */
    keep: list => {
      let known, error = null
      try { known = history() } catch (e) { known = had.map; error = why(e) }
      for (const u of unsaved.values()) known.set(u.id, { ...u, ...owned(known.get(u.id), u) })
      const fresh = []
      for (const r of list) {
        const was = known.get(r.id), is = { ...was, ...r, ...owned(was, r) }
        if (was) for (const k of ['title', 'subject', 'body', 'at']) is[k] = r[k] || was[k] // Orca forgets the text first
        if (JSON.stringify(was) !== JSON.stringify(is)) fresh.push(is)
      }
      for (const r of fresh) { known.set(r.id, r); unsaved.set(r.id, r) }
      if (unsaved.size && !error) try {
        ready()
        const torn = tail(log) !== '\n'
        fs.appendFileSync(log, (torn ? '\n' : '') + [...unsaved.values()].map(r => JSON.stringify(r) + '\n').join(''), { mode: 0o600 })
        unsaved.clear()
        had = { mark: mark(), map: known }
      } catch (e) { error = why(e) }
      return { all: [...known.values()].sort((a, b) => b.at - a.at), error }
    }
  }
}
/** The last character of a file; a missing one ends well. */
const tail = f => {
  let d
  try { d = fs.openSync(f, 'r') } catch (e) { if (e.code === 'ENOENT') return '\n'; throw e }
  try { const { size } = fs.fstatSync(d), b = Buffer.alloc(1); if (!size) return '\n'; fs.readSync(d, b, 0, 1, size - 1); return b.toString('latin1') } finally { fs.closeSync(d) }
}
