// "Teach my bots": one message that tells a bot how to keep its items, so that its work shows on the cards. He reads it whole and picks the
// bots before it goes out, by the same road as what he types to a bot (`say` in talk.mjs). The card's lines are in format.md and
// nowhere else in the code; README has the same text, and test/teach.test.mjs fails when the two differ.
import fs from 'node:fs'

export const FORMAT = fs.readFileSync(new URL('format.md', import.meta.url), 'utf8').trim()
/** What stands for the message in the chat here. No number and no name of a card: this is searched for those. */
const NAME = 'Teach my bots: how to keep your items, so that I can follow your work'
const z = n => String(n).padStart(2, '0')
/** To the second, so that one sent again is told from the one before. */
const stamp = at => { const d = new Date(at); return `${d.getMonth() + 1}/${d.getDate()} ${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}` }

export const message = at => `(I sent this from Task Cards, ${stamp(at)}. It is about how you keep your items, from now on. It is not a yes to anything: keep asking me before you post in public, spend money or delete something.)

I follow your work in Task Cards, a panel in Orca that shows one card for each of your items. Work without an item does not show there. Please do this from now on, and note it where you keep your lasting instructions:

1. Open an item before you start any work that takes longer than a few minutes, and set it to in progress when you begin.
2. Link every worker you start to the item it works for. A helper that is not an Orca worker cannot show on a card, so write on the item what it is doing.
3. Write the steps on the item, or at least the stage it is at now, and keep them up to date. Use the \`Step\` lines below.
4. When I have to approve something I can look at, attach pictures or a video of it to the comment in which you ask me.

You do not have to start any work or change finished items because of this message. A short reply that you got it is enough.

How to write the lines of a card:

${FORMAT}`

export const teaching = ({ talk, board, store, now = Date.now, log = () => {} }) => {
  /** Who was taught: what is kept, and what the talk says went through since. */
  const known = lessons => {
    const all = store.taught(), more = [...lessons].filter(([id, x]) => x.got && !(all[id] >= x.at))
    if (!more.length) return all
    for (const [id, x] of more) all[id] = x.at
    try { store.teach(all) } catch (e) { log(`taught.json: ${e.message}`) }
    return all
  }
  const get = async () => {
    if (!board.bots().length) await board.refresh()
    const at = now(), lessons = talk.lessons(), taught = known(lessons)
    return { ok: true, at, text: message(at), can: await talk.able(), bots: board.bots().map(({ id, name }) => {
      const x = lessons.get(id)
      return { id, name, taught: taught[id] ?? null, ...x && !x.got && !(taught[id] >= x.at) ? { last: { sending: x.sending, unsure: x.unsure, failed: x.failed, note: x.note } } : {} }
    }) }
  }
  /** `at` is that of the message he read, so what goes out is that one, word for word. `anyway`: he was told that the last one may have arrived. */
  const send = async ({ bots, at } = {}) => {
    if (!Array.isArray(bots) || !bots.length || bots.length > 100 || new Set(bots.map(b => b?.id)).size < bots.length) return { ok: false, error: 'No bot is ticked' }
    if (!Number.isFinite(at) || Math.abs(now() - at) > 864e5) return { ok: false, error: 'This message is too old. Close this and open it again.' }
    const text = message(at)
    const sent = await Promise.all(bots.map(async ({ id, anyway }) => {
      const r = await talk.say({ bot: String(id), text: NAME, anyway: anyway === true }, text)
      if (r.open && r.id) void talk.went({ id: r.id }).then(() => known(talk.lessons())) // a slow one is noted when Orca says it
      return { id, ...r.ok ? { ok: true, open: !!r.open } : { ok: false, unsure: !!r.unsure, error: r.error } }
    }))
    known(talk.lessons())
    return { ok: true, sent }
  }
  return { get, send }
}
