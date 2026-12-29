// Run with `node --test`. Orca is a stub here and the folder a new one: nothing reaches a bot.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'
import { view } from '../panel/teach.mjs'
import { fields } from '../src/fields.mjs'
import { store } from '../src/store.mjs'
import { talks } from '../src/talk.mjs'
import { FORMAT, message, teaching } from '../src/teach.mjs'

const dirs = []
after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }) })
const AT = new Date(2026, 11, 29, 14, 5, 7).getTime(), bots = [{ id: 'b1', name: 'Garden bot' }, { id: 'b2', name: 'Docs bot' }]
const setup = (answer = () => ({ ok: true, result: { receipt: { requestId: 'r1' } } })) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'teach-')), sent = [], files = store(dir); dirs.push(dir)
  const o = { able: async () => true, ask: async args => {
    if (args[0] === 'bot' && args[1] === 'chats') return { ok: true, result: { chats: [{ id: `home-${args[3]}`, home: true, homeOf: 'owner' }] } }
    if (args[0] === 'agent' && args[1] === 'send') { sent.push({ to: args[2], text: args[4], replay: args.includes('--retry-request') }); return answer(args) }
    return null
  } }
  let t = AT
  const clock = { now: () => t, on: ms => { t += ms } }, board = { bots: () => bots, items: () => [], card: () => undefined, chat: () => null, refresh: async () => {}, fresh: async () => ({ ok: true }) }
  const talk = talks({ o, store: files, board, now: clock.now }), lesson = teaching({ talk, board, store: files, now: clock.now })
  after(() => talk.stop())
  return { dir, sent, files, talk, lesson, clock }
}

test('README and the message have the same card lines', () => {
  assert.ok(fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8').includes(FORMAT), 'src/format.md and "Richer cards, for bots" in README.md differ: change both')
  assert.ok(message(AT).endsWith(FORMAT))
})
test('the example in it is a card that can be read', () => {
  const f = fields(/```\n([^]*?)\n```/.exec(FORMAT)[1])
  assert.equal(f.short, 'Reminder announcement'); assert.equal(f.steps.length, 2); assert.equal(f.publicBroken, false)
})
test('each picked bot, and no other, gets the message he saw, and that is remembered', async () => {
  const { sent, lesson, talk, dir, files } = setup(), seen = await lesson.get()
  assert.deepEqual(seen.bots.map(b => b.taught), [null, null]); assert.equal(sent.length, 0)
  const r = await lesson.send({ bots: [{ id: 'b2' }], at: seen.at })
  assert.deepEqual(r, { ok: true, sent: [{ id: 'b2', ok: true, open: false }] })
  assert.deepEqual(sent, [{ to: 'orca_session_id:home-b2', text: seen.text, replay: false }])
  assert.deepEqual(files.taught(), { b2: AT }); assert.deepEqual(store(dir).taught(), { b2: AT })
  assert.deepEqual((await lesson.get()).bots.map(b => b.taught), [null, AT])
  // Its example names #26 and a priority; his own words, as the page searches them, must not.
  const [x] = talk.list(); assert.equal(x.kind, 'lesson'); assert.doesNotMatch(x.text, /\d|priority/i)
})
test('it can be sent again', async () => {
  const { sent, lesson, files, clock } = setup()
  await lesson.send({ bots: [{ id: 'b1' }], at: AT }); clock.on(6e4)
  await lesson.send({ bots: [{ id: 'b1' }], at: AT + 6e4 })
  assert.equal(sent.length, 2); assert.notEqual(sent[0].text, sent[1].text); assert.deepEqual(files.taught(), { b1: AT + 6e4 })
})
test('a refused one is not taught', async () => {
  const { lesson, files } = setup(() => ({ ok: false, error: { code: 'busy', message: 'no', data: { effectsApplied: false } } }))
  const r = await lesson.send({ bots: [{ id: 'b1' }], at: AT })
  assert.equal(r.sent[0].ok, false); assert.match(r.sent[0].error, /Nothing was sent/); assert.deepEqual(files.taught(), {})
})
test('one that may have arrived is not taught and goes out again only when he says so', async () => {
  const { sent, lesson, files, clock } = setup(() => null)
  assert.equal((await lesson.send({ bots: [{ id: 'b1' }], at: AT })).sent[0].open, true)
  assert.deepEqual(files.taught(), {}); assert.equal((await lesson.get()).bots[0].last.unsure, true)
  clock.on(6e4)
  assert.equal((await lesson.send({ bots: [{ id: 'b1' }], at: AT + 6e4 })).sent[0].unsure, true); assert.equal(sent.length, 1)
  await lesson.send({ bots: [{ id: 'b1', anyway: true }], at: AT + 6e4 }); assert.equal(sent.length, 2)
})
test('nothing goes out without a bot or for an old page', async () => {
  const { sent, lesson } = setup()
  for (const input of [undefined, { bots: [], at: AT }, { bots: [{ id: 'b1' }] }, { bots: [{ id: 'b1' }], at: AT - 9e7 }, { bots: [{ id: 'b1' }, { id: 'b1' }], at: AT }]) assert.equal((await lesson.send(input)).ok, false)
  assert.equal(sent.length, 0)
})
test('the page shows the whole message and escapes names', () => {
  const x = { ok: true, can: true, text: message(AT), bots: [{ id: 'b1', name: '<b>x', taught: null }, { id: 'b2', name: 'Docs bot', taught: AT }] }, html = view({ x, on: new Set(['b1']) })
  assert.match(html, /&lt;b&gt;x/); assert.match(html, /Taught 12\/29 14:05/); assert.match(html, /data-send>Send to 1 bot</); assert.match(html, /&lt;!-- card --&gt;/)
  assert.match(view({ x, on: new Set() }), /data-send disabled/)
})
