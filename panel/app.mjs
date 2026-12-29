import { aim, answerOf, closed, named, questions } from './adapt.mjs'
import { ASK } from './empty.mjs'
import { boxKey, linkKey, movable, pack, parcel, settle, unchanged, unpack, unparcel } from './keep.mjs'
import { looks } from './look.mjs'
import { sees } from './see.mjs'
import { freshness, hinted } from './fresh.mjs'
import { build } from './md.mjs'
import { patch } from './patch.mjs'
import { inside, shots } from './shots.mjs'
import { teach } from './teach.mjs'
import { atOnce, page, nameOf, ran } from './view.mjs'

const s = { board: null, seen: null, open: null, past: null, result: null, bodies: {}, q: '', f: {}, finding: false, folds: {}, more: {}, pasts: {}, loose: null, can: [], reading: false, note: null, held: {}, mine: [], hushed: new Set(), drafts: {}, picked: {}, sent: {}, moved: {}, whose: {}, say: null, latest: null, spoke: new Set(), wide: true, chat: null, newer: false, seeing: {}, swapped: false, full: false, arch: false, undo: null,
  // Only in this page's memory, never kept: what he ticked and picked by hand, what he pressed, and what of it may be tried again.
  list: false, came: new Set(), ticks: new Map(), conf: {}, asking: {}, redo: new Set(), tries: new Map(), batch: null, atOpen: null }
const place = document.documentElement.dataset.place === 'full' ? 'full' : 'side'
const broad = matchMedia('(min-width:1180px)')
const $ = id => document.getElementById(id)
const drawn = {}
const all = q => [...document.querySelectorAll(q)]
const seen = x => !!x && x.getClientRects().length > 0
const near = x => [...x.attributes].filter(a => a.name.startsWith('data-') && a.name !== 'data-on' && a.name !== 'data-to').map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join('')
const same = (el, root) => { const at = near(el), l = at ? [...root.querySelectorAll(at)] : []; return l.find(seen) ?? l[0] }

/* Where things are scrolled to, by a name that still fits after a redraw or a reload: its column, its id, the result or line it opens under, or how its text begins. */
const boxes = root => [...root.querySelectorAll('*')]
const everything = () => [document.documentElement, ...boxes(document.body)]
const spot = x => {
  if (x === document.documentElement) return '/'
  const col = x.classList.contains('list') && x.parentElement?.dataset.col
  return x.id ? `#${x.id}` : col ? `@${col}` : x.classList.contains('scroll') ? `${x.closest('[id]')?.id} scroll` : `${x.closest('[id]')?.id} ${x.previousElementSibling?.dataset.result ?? x.previousElementSibling?.dataset.fold ?? x.textContent.slice(0, 60)}`
}
const scrolled = l => Object.fromEntries(l.filter(x => x.scrollTop || x.scrollLeft).map(x => [spot(x), [x.scrollTop, x.scrollLeft]]))
const scroll = (l, to) => { if (Object.keys(to).length) for (const x of l) { const p = to[spot(x)]; if (p) { x.scrollTop = p[0]; x.scrollLeft = p[1] } } }
const scrolls = x => /auto|scroll/.test(getComputedStyle(x).overflowY)
/** What moves when he scrolls over `x`: a box around it, or the page. */
const frame = x => { for (let p = x.parentElement; p && p !== document.body; p = p.parentElement) if (scrolls(p)) return p; return document.scrollingElement }

/** What moves the whole list, when the columns do not scroll by themselves. */
const pager = () => scrolls($('cards')) ? $('cards') : frame($('cards'))
// A card that is moved starts its ring again, and a new ring starts at the top. All count from the same moment, so none jumps.
const together = () => { for (const a of document.getAnimations()) if (a.animationName === 'turn' && a.startTime !== 0) a.startTime = 0 }
// Tiles stand two in a row, so one card that comes or goes moves others, and the browser then follows whichever it picked. Here most of the cards he
// sees whole stay where they are (`overflow-anchor` is off in list.css).
const hold = root => {
  const { top, bottom } = root.getBoundingClientRect(), was = [...root.querySelectorAll('[data-t]')].map(x => [x, x.getBoundingClientRect()]).filter(([, r]) => r.top >= top + 48 && r.bottom <= bottom).map(([x, r]) => [x.dataset.t, r.top])
  return () => {
    const n = new Map()
    for (const [t, y] of was) { const x = root.querySelector(`[data-t="${CSS.escape(t)}"]`); if (x) { const by = Math.round(x.getBoundingClientRect().top - y); n.set(by, (n.get(by) ?? 0) + 1) } }
    const by = [...n].reduce((a, b) => b[1] > a[1] ? b : a, [0, 0])[0]
    if (by) root.scrollTop += by
  }
}
/** His hand is on the list now, perhaps about to press: the row under it stays there, whatever comes above it. */
let hand = { at: -Infinity }
const handy = () => Date.now() - hand.at < 1500
for (const ev of ['pointermove', 'pointerdown']) addEventListener(ev, x => { hand = $('cards').contains(x.target) ? { at: Date.now(), x: x.clientX, y: x.clientY } : { at: -Infinity } }, { passive: true, capture: true })
const under = () => {
  const x = handy() && document.elementFromPoint(hand.x, hand.y)?.closest('#cards [data-t]')
  if (!x) return null
  const y = x.getBoundingClientRect().top
  return () => { if (x.isConnected) frame(x).scrollTop += x.getBoundingClientRect().top - y }
}
// How long each agent runs counts on by itself: only the text that changes is written, the list is not drawn again.
const tick = () => { for (const x of all('[data-since]')) { const t = ran(Date.now() - x.dataset.since); if (x.textContent !== t) x.textContent = t } freshly() }
// Only what is different is changed, so a press, a scroll or a selection in the middle of it goes on.
const put = (id, html) => {
  if (drawn[id] === html) return
  drawn[id] = html
  const root = $(id), had = document.activeElement, inside = had !== root && root.contains(had)
  const back = id !== 'cards' ? null : under() ?? (place === 'side' && root.scrollTop > 0 ? hold(root) : null)
  patch(root, html)
  tick()
  if (root.hidden !== !html) root.hidden = !html
  back?.()
  together()
  if (inside && document.activeElement !== had) (had.isConnected ? had : same(had, root))?.focus({ preventScroll: true })
}

const putBack = to => scroll(everything(), to)
// What stands over the page at its top or bottom hides what is under it.
const edges = box => {
  const page = box === document.scrollingElement, r = box.getBoundingClientRect()
  return { top: page ? 0 : r.top, bottom: page ? innerHeight : r.bottom }
}
/** Brings `x` where he sees it, clear of what stands over the page and of the heading that stays on top of its cards. */
const reveal = (x, center) => {
  for (let box = frame(x); box; box = box === document.scrollingElement ? null : frame(box)) {
    const { top: from, bottom } = edges(box), top = from + (place === 'side' && box.id === 'cards' && !x.matches('.col') ? 52 : 0), r = x.getBoundingClientRect(), room = bottom - top
    if (center && r.top >= top && r.bottom <= bottom) continue
    box.scrollTop += r.top - top - (center ? Math.max(8, (room - r.height) / 2) : 8)
  }
}

/** Some of `x` can be seen, more than its edge. */
const inSight = x => { const { top, bottom } = edges(frame(x)), r = x.getBoundingClientRect(); return r.bottom > top + 72 && r.top < bottom - 20 }

// Two boxes: the one on top speaks to any bot, the one in an open card to the bot of that card. What he types in the second
// stays with the card it was typed on: "stop this one" must not follow him to another card. And both stay with the bot they were typed for.
let talking = false, last = null
const openCard = () => s.open === null ? null : (s.board?.ok ? s.board : s.seen)?.cards.find(c => c.n === s.open) ?? null
const BOX = { text: { key: () => boxKey(s.say?.bot), form: 'say', error: 'oops' }, words: { key: () => { const c = openCard(); return c ? boxKey(c.botId, c.n) : null }, form: 'write', error: 'fail' } }
const draft = k => s.drafts[k] ??= { text: '', error: null, sending: false }
const showing = {}
const swap = () => { for (const id in BOX) { const k = BOX[id].key(); if (showing[id] === k) continue; showing[id] = k; $(id).value = s.drafts[k]?.text ?? '' } }
// Writing what is already there counts as a change for whoever watches the page, so it is not done.
const set = (x, k, v) => { if (x[k] !== v) x[k] = v }
const flag = (x, k, on) => { if (x.classList.contains(k) !== !!on) x.classList.toggle(k, !!on) }
// The boxes themselves are never redrawn; only what stands around his words follows them.
let names = ''
const box = (b, t) => {
  const key = JSON.stringify(b.bots), { bot, cards } = s.say
  if (key !== names) { names = key; $('bot').replaceChildren(...b.bots.map(x => new Option(x.name, x.id))) }
  set($('bot'), 'value', bot)
  const some = place === 'full' && s.wide && (b.cards.find(c => c.status === 'waiting' || c.status === 'planned') ?? b.cards.find(c => !closed(c)))
  set($('text'), 'placeholder', some ? `Message, e.g. Do #${some.n} first` : 'Message')
  set($('about'), 'textContent', s.chat === 'list' ? cards.map(n => nameOf(b.cards.find(c => c.n === n) ?? { title: `#${n}` })).join(', ') : cards.map(n => `#${n}`).join(', '))
  if (s.chat === 'list') set($('text'), 'placeholder', `Message ${b.bots.find(x => x.id === bot)?.name ?? ''}, or paste a picture`)
  if (t) { set($('words'), 'placeholder', `Message ${t.bot}${s.chat === 'card' ? ', or paste a picture' : ''}`); set($('words'), 'ariaLabel', `Message ${t.bot} about this task`) }
  for (const id in BOX) {
    const { key, form, error } = BOX[id], d = s.drafts[key()]
    set($(error), 'textContent', d?.error ? `Couldn't send, your message is still here: ${d.error}` : d?.bad ?? (s.sent[key()]?.held && !s.chat ? 'May not have arrived. Click the box to see what you can do.' : ''))
    pics.strip(strips[id], d?.pics)
    flag($(form), 'busy', !!d?.sending || !!s.sent[key()] && !s.sent[key()].held)
    flag($(form), 'ready', !!d && (!!d.text.trim() || !!d.pics?.length))
  }
}
const unsent = bot => { const d = s.drafts[boxKey(bot)]; return !!d && (!!d.text.trim() || !!d.pics?.length) }
const draw = () => {
  const b = s.board?.ok ? s.board : s.seen
  s.wide = broad.matches
  // The bot he is talking to stays, whatever he writes. With the chat closed it is the one he has unsent words for, else the one he spoke to last.
  if (b && s.chat !== 'list' && !unsent(s.picked.list)) { const x = b.bots.find(x => unsent(x.id)); if (x) s.picked.list = x.id; else delete s.picked.list }
  const to = b && aim(b, { picked: s.picked.list, talk: s.mine })
  s.say = to && aim(b, { text: s.drafts[boxKey(to.bot)]?.text, picked: to.bot })
  if (to && s.chat === 'list') s.picked.list = to.bot
  if (b) swap()
  s.atOpen = s.list && b ? s.atOpen ?? questions(b) : null
  if (s.chat === 'card' && s.open === null) s.chat = null
  if (s.open === null) s.full = false
  const p = shown = page({ ...s, place, now: Date.now() })
  if (!p.full) s.full = false
  if ($('detail').hidden !== !p.detail) $('detail').hidden = !p.detail
  for (const [id, k] of [['bots'], ['sum'], ['who'], ['goals'], ['told'], ['top'], ['ways'], ['cards'], ['info', 'detail'], ['full'], ['list'], ['own'], ['note']]) if ($(id)) put(id, p[k ?? id] ?? '')
  for (const x of document.querySelectorAll('select[data-level]')) if (x.value !== x.dataset.is) x.value = x.dataset.is
  for (const words of $('info').querySelectorAll('.cut')) { const more = words.nextElementSibling, short = words.scrollHeight <= words.clientHeight + 1; if (more.hidden !== short) more.hidden = short }
  flag(document.body, 'opened', !!p.detail); flag(document.body, 'wider', !!p.pics); flag($('detail'), 'wide', !!p.pics); flag($('detail'), 'big', s.full)
  for (const x of document.querySelectorAll('header:not(.room>header),#find,#top,#told,#who,aside,#board')) set(x, 'inert', s.full || !s.wide && (!!p.detail || s.chat === 'list' && x.tagName !== 'HEADER'))
  set($('say'), 'hidden', !p.can)
  set($('write'), 'hidden', !s.can.includes('say'))
  if (p.can) box(b, p.one)
  flag(document.body, 'talking', talking && p.can)
  flag($('cards'), 'old', !!p.old)
  set($('find'), 'hidden', !s.finding)
  set(document.querySelector('[data-find]'), 'ariaExpanded', String(s.finding))
  set(document.querySelector('[data-full]'), 'hidden', place === 'full' || !s.can.includes('full.open'))
  if (s.chat !== 'card' && s.chat && !p.list || s.chat === 'card' && !p.own) s.chat = null
  flag(document.body, 'chat-list', s.chat === 'list'); flag(document.body, 'chat-card', s.chat === 'card')
  set($('info'), 'inert', s.chat === 'card' || s.full); set($('write'), 'inert', s.full)
  for (const x of document.querySelectorAll('#sum,.tools')) set(x, 'inert', !s.wide && s.chat === 'list')
  written()
  roomed()
  see.drawn()
  freshly()
  if (wanted) putBack(wanted)
  keep()
}
let shown = {}
broad.addEventListener('change', () => draw())
const ask = async (name, input, timeoutMs = 20000) => { try { return await orca.plugin.request(name, input, { timeoutMs }) } catch (e) { return { ok: false, error: e.message, threw: true, at: Date.now() } } }
const look = looks({ ask, draw: () => draw() })
s.looks = look.of
const see = sees({ s, draw: () => draw(), look, shown: () => shown })
addEventListener('resize', () => see.settle())
const freshly = freshness({ s, again: () => load(true) })
/* The pictures over his words. The row stands in the form, before the box; the page itself has nothing of it. */
const pics = shots({ s, ask, draft, draw }), strips = {}
for (const id in BOX) { const x = strips[id] = document.createElement('div'); x.className = 'pics'; x.hidden = true; $(id).before(x) }
/* The answers. `view` leaves an empty place with the id of each; the words go in here, as elements and text nodes. A long one of which the list had only the beginning is read whole. */
const full = {}, wants = new Set()
/** The newest message; when it is taller than the place, its beginning, with his own words above it. */
const toNew = () => {
  const g = logOf(), me = [...g?.querySelectorAll('.me') ?? []].at(-1)
  if (!g) return
  g.scrollTop = g.scrollHeight
  const top = me ? me.getBoundingClientRect().top - g.getBoundingClientRect().top : 0
  if (top < 0) g.scrollTop += top - 12
  atEnd = top >= 0; lastTop = g.scrollTop
  if (s.newer) { s.newer = false; draw() }
}
let newest = null, atEnd = true, lastTop = 0
const roomed = () => {
  const g = logOf()
  if (!g) { newest = null; atEnd = true; return }
  // What he sees here is read: its line is not shown again once the chat is closed.
  for (const x of g.querySelectorAll('[data-said]')) { const e = [...s.board?.talk ?? [], ...s.mine].find(e => e.id === x.dataset.said); if (e && (e.state === 'answered' || e.state === 'failed')) { s.hushed.add(e.id); if (s.latest === e.id) s.latest = null } }
  if (newest === null) grows.observe(g.querySelector('.talk'))
  const now = [g.querySelectorAll('.msg').length, g.querySelectorAll('.md').length, g.querySelectorAll('.wrong').length].join(), was = newest
  newest = now
  if (was === now) return
  if (was === null && wanted) return
  if (was === null || atEnd) toNew(); else if (!s.newer && now > was) { s.newer = true; draw() }
}
const written = () => {
  const said = new Map([...s.board?.talk ?? [], ...s.mine].reverse().map(x => [x.id, x]))
  const title = n => shown.names?.[n] ?? null
  for (const x of document.querySelectorAll('[data-down]')) {
    const e = said.get(x.dataset.down), text = e?.part ? full[e.id] ?? e.reply : e?.reply, key = JSON.stringify([text, [...(text ?? '').matchAll(/item:(\d+)/g)].map(m => title(Number(m[1])))])
    if (!text || x.said === key) continue
    x.said = key; x.replaceChildren(...build(text, { title }))
    if (e.part && !full[e.id] && !wants.has(e.id)) { wants.add(e.id); void ask('say.whole', { id: e.id }).then(r => { if (r.ok) { full[e.id] = r.reply; draw() } }) }
  }
  void pics.need([...[...document.querySelectorAll('[data-pic]')].map(x => x.dataset.pic), ...Object.keys(BOX).flatMap(id => (s.drafts[BOX[id].key()]?.pics ?? []).map(p => p.id))])
}
/* Another tab and back: Orca unloads the page without a word, so what he sees is kept while it changes. */
// Where things were scrolled to, until all is read again or he scrolls himself.
let wanted = null, returned = false
// A worker that cannot keep it says so at the first question, and is not asked again.
let keeping = false, kept = '', timer = null
const save = async () => {
  clearTimeout(timer); timer = null
  if (!keeping) return
  const view = { ...pack(s, Date.now()), list: rest, needs: shown.needs, came: [...s.came].filter(k => shown.needs?.includes(k)), sat: Object.entries(sat), scroll: { ...scrolled(everything()), ...wanted } }, text = JSON.stringify(view)
  if (text === kept) return
  kept = text
  const r = await ask('view.save', { at: place, view }, 3000)
  if (!r.ok && kept === text) kept = ''
}
// Not after the last change but after the first: he may type on for a minute.
const keep = () => { if (keeping) timer ??= setTimeout(save, 350) }
const recall = async () => {
  const get = () => ask('view.get', { at: place }, 3000)
  let r = await get()
  if (!r.ok && !/unknown/.test(r.error)) r = await get()
  keeping = !!r.ok
  if (!r.ok) return
  if (!onShow()) late = true
  const came = late ? {} : await ask('view.take', { at: place }, 3000)
  if (!r.view && !came.view) return
  r.view ??= {}
  Object.assign(s, unpack(r.view))
  needed = Array.isArray(r.view.needs) ? r.view.needs : null; s.came = new Set(Array.isArray(r.view.came) ? r.view.came : [])
  if (came.view) { const { open, chat } = unparcel(s, came.view); if (open !== s.open) { s.result = null; r.view.scroll = {}; if (s.open !== null) r.view.list = r.view.sat = null } Object.assign(s, { open, chat }) }
  $('q').value = s.q
  want = s.more.past ?? 0
  swap()
  const spots = x => Object.fromEntries(Object.entries(x ?? {}).filter(([, p]) => Array.isArray(p) && p.every(Number.isFinite)))
  wanted = spots(r.view.scroll)
  if (s.open !== null) { rest = spots(r.view.list); sat = Object.fromEntries((r.view.sat ?? []).filter(([, n]) => Number.isFinite(n))) }
  returned = true
}
/* The full page and the side panel: one key and one button to go from each to the other. */
const other = place === 'full' ? 'side' : 'full'
const refill = () => { swap(); for (const id in BOX) { const text = s.drafts[showing[id]]?.text ?? ''; if ($(id).value !== text) $(id).value = text } }
// Orca may hold a page he cannot see, one of another tab too: what comes along is for the one he looks at.
const onShow = () => innerWidth > 0 && !document.hidden
let crossing = false, late = false
const cross = async () => {
  if (crossing) return
  crossing = true
  try {
    // The worker has the words before they leave their box here; when it does not take them they stay.
    const keys = movable(s), sent = parcel(s, keys), had = await ask('view.hand', { at: other, view: sent }, 3000)
    if (had.ok) {
      // What he typed in that moment is his next message: it stays.
      for (const k of keys) { const d = s.drafts[k], was = sent.drafts[k]; if (d.sending || s.sent[k]) continue; d.text = d.text.startsWith(was.text) ? d.text.slice(was.text.length) : d.text; d.pics = d.pics?.filter(p => !was.pics?.includes(p.id)); if (!d.pics?.length) delete d.pics }
      refill(); draw()
    }
    kept = ''; void save()
    const r = await ask(place === 'full' ? 'full.shut' : 'full.open')
    if (r.ok || r.threw) return
    const back = had.ok && await ask('view.take', { at: other }, 3000)
    if (back?.view) { unparcel(s, back.view); refill() }
    say(`Couldn't open the ${place === 'full' ? 'side panel' : 'full page'}: ${r.error}`)
  } finally { crossing = false }
}
/** This page was there all along when he came over from the other one. */
const arrive = async () => {
  late = !onShow()
  if (late) return
  const r = await ask('view.take', { at: place }, 3000)
  if (!r.view) return
  const { open, chat } = unparcel(s, r.view)
  if (s.open !== open && s.open !== null) leave()
  if (open !== null && s.open !== open && (s.board?.ok ? s.board : s.seen)?.cards.some(c => c.n === open)) await enter(open, null)
  refill()
  if (chat && (chat === 'list' || s.open !== null)) openChat(chat); else { s.chat = null; draw() }
}
for (const [x, ev] of [[window, 'resize'], [document, 'visibilitychange']]) x.addEventListener(ev, () => { if (late) void arrive() })
/* The keys are Orca's, so that they work anywhere in it: it tells the worker, and the worker asks the pages which one is to go. While a page
   has the keyboard, that page tells the worker. Should a press come while Chinese is being composed there, the page says that too. */
let typing = false
const me = String(Math.random())
for (const [ev, on] of [['compositionstart', true], ['compositionend', false]]) document.addEventListener(ev, () => { typing = on }, true)
// The first board after coming back says whether the open card is still there.
const settled = b => {
  if (returned && b.ok) { returned = false; if (s.open !== null && !b.cards.some(c => c.n === s.open)) { s.open = s.result = null; wanted = rest; rest = null; swap() } }
  if (!b.talk || !Object.keys(s.sent).length) return
  if (settle(s, b.talk, Date.now())) setTimeout(load, 1500)
  for (const id in BOX) { const text = s.drafts[showing[id]]?.text ?? ''; if ($(id).value !== text) $(id).value = text }
}
// A card that went to another bot says so for half an hour. When it was his own words that did it, he is shown the card; else nothing moves under his eyes.
const HIS = 6e5, SHOWS = 18e5
let owed = new Set()
const moves = b => {
  const now = Date.now(), whose = {}
  for (const c of b.cards) if (!closed(c)) {
    const was = s.whose[c.n]
    if (was && was[0] !== c.botId) { s.moved[c.n] = { from: was[1], until: now + SHOWS }; owed.add(c.n) }
    whose[c.n] = [c.botId, c.bot]
  }
  s.whose = whose
  for (const n in s.moved) if (!(s.moved[n].until > now)) delete s.moved[n]
  if (!owed.size) return []
  const said = [...s.mine, ...b.talk ?? []].filter(x => now - x.at < HIS && s.spoke.has(x.id))
  const his = [...owed].filter(n => said.some(x => x.n === n || named(x.text, b.cards).includes(n) || named(x.changed, b.cards).includes(n)))
  for (const n of his) owed.delete(n)
  return his
}
/** New ones in Needs you since `had`. */
const fresh = had => (shown.needs ?? []).some(k => !had.includes(k))
/** Needs you, or the place where it would stand, is where he looks. */
const byNeeds = () => { const x = document.querySelector('#cards .col.you'), p = pager(); return x ? x.getBoundingClientRect().bottom > edges(p).top : seen($('cards')) && p.scrollTop < p.clientHeight / 2 }
/** Its beginning in sight, now and when he comes back to the list. */
const toNeeds = () => { for (const x of [pager(), document.querySelector('#cards .col.you > .list')]) if (x) { x.scrollTop = 0; for (const to of [wanted, rest]) if (to) delete to[spot(x)] } }
let bringing = null
const bring = () => { clearTimeout(bringing); if (handy()) bringing = setTimeout(bring, 300); else if (!s.list && byNeeds()) toNeeds() }
let needed = null // what stood in Needs you when he left the page
const take = b => {
  const before = s.board?.ok ? shown.needs : null, had = b.ok && s.board?.ok && !s.list && byNeeds() ? shown.needs : null
  s.board = b; if (b.ok) s.seen = b; if (b.can) s.can = b.can
  // What the worker's list says is kept there, so what this page noted itself is let go.
  for (const x of b.ok ? b.talk ?? [] : []) if (x.kind === 'answer' && x.stage !== 'sending') for (const { i } of x.answers) { const k = `${x.key}:${i}`; if (x.at >= s.asking[k]?.since) delete s.asking[k] }
  for (const [n, at] of going) marked([n], at)
  settled(b)
  if (b.ok && s.arch && !b.archivedMore && !b.cards.some(c => c.archived)) shutAway()
  const his = b.ok ? moves(b) : []
  draw()
  const was = b.ok && (needed ?? before)
  if (was && fresh(was)) { for (const k of shown.needs) if (!was.includes(k)) s.came.add(k); draw() }
  // A new question is never put above what he sees without a sign, nor is he brought back into the middle of the questions.
  if (had && fresh(had)) bring(); else if (b.ok && needed && !s.list && (fresh(needed) || s.open === null && byNeeds())) toNeeds()
  if (b.ok) needed = null
  const x = his.length && s.open === null && document.querySelector(`#cards [data-t="${his[0]}"]`)
  if (seen(x)) { wanted = null; reveal(x, true) }
} // only 'board.get' says what the worker can do
// One answer holds only so many results, newest first; `enough` says when to stop asking for older ones.
const readPast = async (n, enough) => {
  const p = await ask('card.past', { n })
  while (p.ok && p.left && !enough(p.past)) { const q = await ask('card.past', { n, from: p.past.length }); if (!q.ok || !q.past.length) break; p.past.push(...q.past); p.left = q.left }
  return p
}
let want = 0
const loadPast = async () => {
  const n = s.open
  if (n === null) return
  const p = await readPast(n, l => l.length >= want)
  if (n !== s.open) return
  s.past = p
  if (p.ok && !(s.pasts[n]?.length > p.past.length)) s.pasts[n] = p.past
  draw()
  await loadBody()
}
// A long result comes with only its beginning; the rest is read when he opens it.
const loadBody = async () => {
  const id = s.result, inPast = s.open !== null, r = (inPast ? s.past : s.loose)?.past?.find(r => r.id === id)
  if (!r?.cut || s.bodies[id]) return
  const p = await ask('card.result', { n: inPast ? s.open : null, id })
  s.bodies[id] = p.ok ? p.body : `${r.body}\n\nThe rest couldn't be loaded: ${p.error}`
  draw()
}
// Results on no task: read when he opens that list or searches, and again when there are more of them.
let hadLoose = 0
const loadLoose = async () => {
  const n = s.board?.ok ? s.board.loose.past : 0, searching = !!s.q.trim()
  if (!n || !s.folds.done && !searching || n === hadLoose && s.loose?.ok && !(s.loose.left && (searching || s.loose.past.length < (s.more.loose ?? 5)))) return
  s.loose = await readPast(null, l => !searching && l.length >= (s.more.loose ?? 5))
  if (s.loose.ok) hadLoose = n
  draw()
}
// The board carries only each card's last result. Searching needs them all, so they are read when first
// searched. A closed item costs the worker one CLI call, so only the newest of those, a few at a time.
const CLOSED_TOO = 60
const read = new Map()
const mark = c => JSON.stringify([c.past, c.at, c.last?.id, c.last?.verdict, c.news.length])
const loadAll = async () => {
  if (s.reading || !s.board?.ok || !s.q.trim()) return
  const cards = s.board.cards, due = [...cards.filter(c => !closed(c)), ...cards.filter(closed).sort((a, b) => b.at - a.at).slice(0, CLOSED_TOO)]
  const todo = due.filter(c => c.past && read.get(c.n) !== mark(c)).reverse()
  if (!todo.length) return
  s.reading = true
  draw()
  await Promise.all(Array.from({ length: 4 }, async () => { for (let c; (c = todo.pop());) { const p = await readPast(c.n, () => false); if (p.ok) { s.pasts[c.n] = p.past; read.set(c.n, mark(c)) } } }))
  s.reading = false
  draw()
}
// Orca keeps a hidden panel alive and he may leave it open all day, so only a hand on it counts as looking.
let touched = true, touchedAt = 0
const touch = () => { if (!touched) { touched = true; if (Date.now() - touchedAt > 6e4) void load() } }
/** `anew`: he pressed Refresh, so not the read that is already on its way but one after it; hence the longer wait. */
const load = async (anew = false) => { const t = touched; if (t) { touched = false; touchedAt = Date.now() } if (anew) { s.anew = true; freshly() } const b = await ask('board.get', { touched: t, ...anew && { anew } }, anew ? 40000 : 20000); if (anew) s.anew = false; take(b); await Promise.all([loadPast(), loadLoose(), loadAll()]); if (wanted && s.board.ok) { await loadBody(); draw(); wanted = null } }
for (const ev of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'click']) addEventListener(ev, () => { wanted = null }, { passive: true, capture: true })
addEventListener('scroll', ev => { if (ev.target.classList?.contains('one')) see.stick(); const g = logOf(); if (g && ev.target === g) { const low = g.scrollHeight - g.scrollTop - g.clientHeight < 80; atEnd = low || atEnd && g.scrollTop >= lastTop; lastTop = g.scrollTop; if (atEnd && s.newer) { s.newer = false; draw() } } keep() }, { passive: true, capture: true })
// The box grows with a picture or a long text, and the talk when a picture has come: who is at the end stays at the end.
const grows = new ResizeObserver(() => { document.documentElement.style.setProperty('--box', `${$('say').offsetHeight}px`); const g = logOf(); if (g && atEnd) g.scrollTop = g.scrollHeight })
grows.observe($('say')); grows.observe($('write'))
for (const ev of ['pointermove', 'keydown', 'wheel']) addEventListener(ev, touch, { passive: true })
document.addEventListener('visibilitychange', () => { if (!document.hidden) touch() })
// The words leave the box only once they are sent.
const send = async (n, bot, text, ids = [], anyway = false) => {
  const r = await ask('say', { n, bot, text, ...ids.length ? { pics: ids } : {}, ...anyway && { anyway: true } })
  if (r.ok) { const x = { id: r.id, n, bot, text, ...ids.length ? { pics: ids } : {}, at: Date.now(), state: 'sent', reply: null, changed: null, ...!r.open && { mine: true } }; s.mine = [x, ...s.mine].slice(0, 20); s.latest = r.id; s.spoke.add(r.id); if (r.open) void ask('say.went', { id: r.id }, 150000).then(w => { if (w.ok && !w.open) { x.mine = true; x.at = Date.now(); draw() } }) }
  return r
}
// While the page goes, what it asked for may fail only because it goes. That says nothing about the bot, so the words stay
// in `sent`, and `settle` looks at what the bot really got: when he opens the page again, or here if this very page comes back.
let leaving = false
const unsure = new Set()
addEventListener('pagehide', () => { leaving = true })
addEventListener('pageshow', () => { leaving = false; if (!unsure.size) return; for (const d of unsure) d.sending = false; unsure.clear(); void load() })
/** Whether nobody can say how a send went: then it is neither sent nor not sent. */
const open = r => !!(r.threw || r.ok && r.open || r.unsure)
const speak = async (id, anyway = false) => {
  const box = BOX[id].key()
  if (box === null) return
  const d = draft(box), text = d.text.trim(), t = id === 'words' && openCard(), was = s.sent[box], stuck = !!was?.held && unchanged(d, was), { n, bot } = t ? { n: t.n, bot: t.botId } : id === 'text' ? s.say ?? {} : {}
  if (!text && !d.pics?.length || !bot || d.sending || was && !(was.held && (!stuck || anyway))) { if (stuck) toNew(); return } // the reason stands at the end of the chat
  d.sending = true; d.error = d.bad = null
  const had = [...d.pics ?? []]
  draw()
  const got = await pics.ready(had)
  if (got.error) { d.sending = false; d.error = got.error; draw(); return }
  s.sent[box] = { text, said: text, since: Date.now(), n, bot, pics: got.ids }
  // Kept as sent before it is sent: if the page goes now, the words must not be in the box when he comes back.
  await Promise.race([save(), new Promise(r => setTimeout(r, 500))])
  const r = await send(n, bot, text, got.ids, anyway)
  // Nobody knows yet whether the bot got them, or only the plugin's answer got lost. They stay in the box, which does not send them again; `settle` takes them out, or says that they did not go.
  if (!leaving && open(r)) { d.sending = false; s.sent[box].held = true; if (r.unsure && r.at) s.sent[box].since = r.at; draw(); void save(); void load(); return }
  if (leaving && !r.ok) { if (d.text.trim() === text) d.text = ''; d.pics = d.pics?.filter(p => !had.includes(p)); unsure.add(d); return }
  d.sending = false
  delete s.sent[box]
  if (r.ok) { d.pics = d.pics?.filter(p => !had.includes(p)); if (d.text.trim() === text) { d.text = ''; if (d === s.drafts[BOX[id].key()]) $(id).value = '' } } else d.error = r.error
  draw()
  void save()
  if (r.ok) void load()
}

/** One from the chat again, to the bot it was said to. What holds for the box holds here: while nobody knows how it went, it is not offered as if it had failed. */
const resend = async (x, anyway) => {
  const k = linkKey(x.id), was = s.sent[k]
  if (was && !(was.held && anyway)) return
  const l = s.sent[k] = { text: x.text, said: x.text, since: Date.now(), n: x.n ?? null, bot: x.bot, ...x.pics && { pics: x.pics }, going: true }
  draw()
  await Promise.race([save(), new Promise(r => setTimeout(r, 500))])
  const r = await send(x.n, x.bot, x.text, x.pics, anyway)
  delete l.going
  if (open(r)) { l.held = true; if (r.unsure && r.at) l.since = r.at } else { delete s.sent[k]; if (r.ok) s.hushed.add(x.id); else say(`Still couldn't send: ${r.error}`) }
  draw()
  void save()
  if (r.ok || open(r)) void load()
}

/* His answers. Only a real press of his gets here (see `HAND`), and only with what he picked: rows are { key, t, i, d, picks, hand }.
   Each card is one message. Whatever is not certain is shown as not sure and is not offered again. */
const approve = async rows => {
  const since = Date.now(), cards = new Map(), put = (l, x) => { for (const r of l) s.asking[r.key] = { ...s.asking[r.key], ...x } }
  rows = rows.filter(r => r.picks.length && !['sending', 'sent', 'approved', 'unsure', 'cut'].includes(s.asking[r.key]?.stage))
  if (!rows.length) return
  for (const r of rows) {
    s.redo.delete(r.key); s.tries.set(r.key, r); delete s.conf[r.key]
    const c = cards.get(r.t.question.key) ?? { n: r.t.n, key: r.t.question.key, answers: [], rows: [] }
    c.answers.push({ i: r.i, picks: r.picks, hand: r.hand === true }); c.rows.push(r); cards.set(c.key, c)
    s.asking[r.key] = { stage: 'sending', note: null, labels: r.picks.map(k => r.d.options[k].label), since }
  }
  draw()
  const all = [...cards.values()], r = await ask('approve', { cards: all.map(({ n, key, answers }) => ({ n, key, answers })) }, 60000)
  if (r.threw) put(rows, { stage: 'unsure', note: 'The plugin did not answer.' })
  else if (!r.ok) put(rows, { stage: 'failed', note: r.error })
  else for (const c of all) {
    const no = r.not?.find(x => x.n === c.n)
    if (no && /already answered/.test(no.error)) for (const x of c.rows) delete s.asking[x.key]
    else if (no) put(c.rows, { stage: 'failed', note: no.error })
    else if (!r.sent?.some(x => x.n === c.n)) put(c.rows, { stage: 'unsure', note: null })
    // The worker's own list says what becomes of it; how the sending went is asked for at once.
    else for (const { id } of r.sent.filter(x => x.n === c.n)) void ask('say.went', { id }, 150000).then(w => { if (w.threw) return; put(c.rows, w.ok ? { stage: w.open ? 'unsure' : 'sent', note: null } : { stage: 'failed', note: w.error }); draw() })
  }
  draw()
  void load()
}
const cardOf = n => shown.one?.n === n ? shown.one : shown.rows?.find(r => r.t.n === n)?.t
const showList = on => { s.list = on; if (!on) s.batch = null; draw(); if (on) $('pick')?.querySelector('.tick:not(:disabled)')?.focus({ preventScroll: true }) }
/* The chat over the page. It opens from a message box, which goes on being the same box, only at the foot of it. */
const roomOf = () => s.chat && $(s.chat === 'card' ? 'own' : 'list'), logOf = () => roomOf()?.querySelector('.log')
const openChat = (chat, at = null) => {
  if (s.chat !== chat) { s.chat = chat; s.newer = false; newest = null }
  draw()
  const x = $(chat === 'card' ? 'words' : 'text')
  if (document.activeElement !== x) x.focus({ preventScroll: true })
  if (at !== null && logOf()) logOf().scrollTop = at
}
const shutChat = () => { if (document.activeElement?.closest?.('#say,#write,.room')) document.activeElement.blur(); s.chat = null; s.newer = false; talking = false; draw() }
let hide
const say = note => { s.note = note; s.undo = null; draw(); clearTimeout(hide); hide = setTimeout(() => { s.note = null; draw() }, 8000) }
/* What he puts away. The worker keeps it; Orca is not told. The line with Undo stays while the mouse or the keyboard is on it. */
const undoOver = () => { if ($('note').matches(':hover') || $('note').contains(document.activeElement)) hide = setTimeout(undoOver, 1000); else { s.undo = null; draw() } }
// Done here at once; the worker reads Orca first and may refuse one that needs him by now. `going`: what it has not answered yet, over any board that comes meanwhile.
const going = new Map()
const marked = (ns, at) => { for (const b of new Set([s.board, s.seen])) for (const c of b?.cards ?? []) if (ns.includes(c.n)) { if (at) c.archived = at; else delete c.archived } }
let queue = Promise.resolve()
const change = (ns, at, name) => {
  for (const n of ns) going.set(n, at)
  marked(ns, at)
  return queue = queue.then(async () => { const r = await ask(name, { ns }, 60000); for (const n of ns) if (going.get(n) === at) going.delete(n); return r })
}
const putAway = async (ns, keys) => {
  const sent = change(ns, Date.now(), 'card.archive')
  if (s.open !== null && ns.includes(s.open)) leave()
  s.note = null; s.undo = ns; draw()
  clearTimeout(hide); hide = setTimeout(undoOver, 8000)
  if (keys) document.querySelector('[data-undo]')?.focus({ preventScroll: true })
  const r = await sent, done = r.ok ? r.done : []
  marked(ns.filter(n => !done.includes(n) && !going.has(n)))
  if (!done.length) say(`Couldn't archive: ${r.ok ? r.not[0]?.error : r.error}`)
  else if (s.undo === ns) { s.undo = done; draw() } else draw()
  void load()
}
const bringBack = async ns => {
  const sent = change(ns, 0, 'card.restore')
  s.undo = null; draw()
  const r = await sent
  if (!r.ok) say(`Couldn't restore: ${r.error}`)
  void load()
}
/** The archived ones stand where the list was; it comes back where he left it. */
let below = null
const showAway = () => { if (s.open !== null) leave(); below = here(); s.arch = true; draw(); toTop(); document.querySelector('.aw-back')?.focus({ preventScroll: true }) }
const shutAway = () => { s.arch = false; draw(); if (below) putBack(below); below = null }
const HOLD = 18e5
let from = null
// Where the list was when he opened a card, or looked at one bot only; `sat` is where the columns that stay were right after.
let rest = null, sat = {}, whole = null
const columns = () => all('#cards .col > .list')
const here = () => ({ [spot(pager())]: [0, 0], ...scrolled(everything()) })
const toTop = () => { pager().scrollTop = 0; for (const x of columns()) x.scrollTop = 0 }
const leave = () => {
  const n = s.open, back = { ...rest }
  // A column he moved while the card was open stays where he put it.
  // One at its end that only got shorter was moved by the page, not by him.
  const his = (now, was, x) => Math.abs(now - was) > 1 && !(now < was && x.scrollHeight - x.clientHeight - now <= 1)
  for (const x of columns()) if (seen(x) && his(x.scrollTop, sat[spot(x)] ?? 0, x)) back[spot(x)] = [x.scrollTop, x.scrollLeft]
  s.open = s.past = s.result = rest = null; trail = []; s.chat = null; s.newer = false
  s.full = s.swapped = false; swap(); draw()
  putBack(back)
  return n
}
// An answer's link to a task closes the chat; Back opens it again where it was.
let trail = [], had = []
const close = () => {
  const back = [...trail], step = back.pop()
  if (!step) return closeCard()
  if (step.open === null) leave(); else { void enter(step.open, from) }
  trail = back
  if (step.bot && step.chat === 'list') s.picked.list = step.bot
  openChat(step.chat, step.at)
}
const closeCard = () => { const n = leave(), x = from?.isConnected && seen(from) ? from : from && same(from, $('cards')); const to = seen(x) ? x : $('cards').querySelector(`[data-card="${n}"]`); if (place === 'side' && s.wide && seen(to) && !inSight(to.closest('.card') ?? to)) reveal(to, true); to?.focus({ preventScroll: true }) }
const enter = async (n, by) => {
  from = by; had = trail; trail = []; s.chat = null; s.newer = false
  if (s.list) { s.list = false; s.batch = null }
  if (s.open === null) rest = here()
  s.open = n; s.past = s.result = null; s.conf = {}; s.full = s.swapped = false; want = 0; swap()
  for (const k of ['pics', 'past', 'd-said', 'd-checks', 'd-history']) delete s.more[k]
  for (const k in s.folds) if (k === 'det' || k === 'steps' || k.startsWith('chk-') || k.startsWith('tr-')) delete s.folds[k]
  draw()
  for (const x of $('detail').querySelectorAll('.scroll')) x.scrollTop = 0
  $('detail').focus({ preventScroll: true })
  // Beside an open card there is less room and the list is laid out again: the card stays in sight.
  const x = s.wide && document.querySelector(`#cards [data-t="${n}"]`), col = place === 'full' && x && x.closest('.col')
  if (col) { const a = col.getBoundingClientRect(), b = $('cards').getBoundingClientRect(); if (a.right > b.right - 10) $('cards').scrollLeft += a.right - b.right + 16; else if (a.left < b.left + 10) $('cards').scrollLeft -= b.left - a.left + 16 } // on the full page, the column it is in
  else if (seen(x)) reveal(x, true)
  sat = Object.fromEntries(columns().filter(seen).map(x => [spot(x), x.scrollTop]))
  await loadPast()
}
/** Only one bot, stage or priority, or everything again where he left it. */
const only = f => {
  const was = Object.values(s.f).some(Boolean), on = Object.values(f).some(Boolean)
  if (s.open !== null) leave()
  if (!was && on) whole = here()
  s.f = f; delete s.more.found; draw()
  if (on) toTop(); else if (whole) { putBack(whole); whole = null }
}
const find = on => { if (on && s.open !== null) leave(); s.finding = on; if (!on) { s.q = $('q').value = ''; delete s.more.found; if (Object.values(s.f).some(Boolean)) only({}) } draw(); if (on) $('q').focus(); else document.querySelector('[data-find]').focus(); toTop() }
const jump = col => { if (s.open !== null) leave(); if (s.arch && place === 'side') shutAway(); const x = document.querySelector(`#cards .col[data-col="${col}"]`); if (!seen(x)) return; const l = x.querySelector('.list'); if (l) l.scrollTop = 0; reveal(x) }

// Only the Mac has these keys: elsewhere Ctrl+Alt is how some keyboards type a letter.
const MAC = /^Mac/.test(navigator.platform), KEYS = '⌥⌘E'
if (MAC) for (const x of all('[data-full],[data-shrink]')) { x.ariaLabel += ` (${KEYS})`; if (x.title) x.title = x.ariaLabel; x.setAttribute('aria-keyshortcuts', 'Alt+Meta+E') }

const HAND = ['tick', 'pick', 'approve', 'ans', 'yes', 'redo']
/** On a narrow page the way to the full page is behind one button. */
const tools = on => { const x = document.querySelector('[data-tools]'); if ((x.ariaExpanded === 'true') === on) return; x.ariaExpanded = String(on); flag($('extra'), 'on', on) }
document.addEventListener('click', async ev => {
  tools(!!ev.target.closest('[data-tools]') && !$('extra').classList.contains('on'))
  const num = talking && ev.target.closest('[data-ref]')
  if (num) { const x = $(last ?? 'text'), a = x.selectionStart, word = `${a && !/\s$/.test(x.value.slice(0, a)) ? ' ' : ''}#${num.dataset.ref} `; x.setRangeText(word, a, x.selectionEnd, 'end'); draft(BOX[x.id].key()).text = x.value; x.focus(); draw(); return }
  const t = ev.target.closest('button,[role=link]') ?? ev.target.closest('.tip')?.closest('.card').querySelector('.nm') // a text with a tip of its own opens its card too
  if (!t) { if (s.list && s.wide && !ev.target.closest('.pick')) showList(false); return }
  const d = t.dataset
  // What he agrees to must be his own press: not a script's, and not the second half of a double click, which lands on what the first one brought.
  if (HAND.some(k => k in d) && (!ev.isTrusted || ev.detail > 1)) return
  if (d.tick) { const r = shown.rows.find(r => r.key === d.tick); if (r && !r.was && r.tick.picks.length) { s.ticks.set(r.key, { picks: r.tick.picks, on: !r.tick.on, hand: true }); draw() } return }
  if (d.pick) { const r = shown.rows.find(r => r.key === d.pick), k = Number(d.k); if (r && !r.was) { const had = r.tick.picks, picks = !r.d.multi ? [k] : had.includes(k) ? had.filter(x => x !== k) : [...had, k].sort((a, b) => a - b); s.ticks.set(r.key, { picks, on: r.tick.on && picks.length > 0, hand: true }); draw() } return }
  if ('approve' in d) { const rows = shown.rows.filter(r => !r.was && !r.gone && r.tick.on && r.tick.picks.length).map(r => ({ key: r.key, t: r.t, i: r.i, d: r.d, picks: r.tick.picks, hand: r.tick.hand })); s.batch = [...(s.batch ?? []).filter(b => !rows.some(r => r.key === b.key)), ...rows]; void approve(rows); return }
  if (d.ans || d.yes || d.no) {
    const c = shown.one, i = Number(d.ans ?? d.yes ?? d.no), key = `${c?.question?.key}:${i}`, q = c?.question?.decisions[i]
    if (!q) return
    if (d.no) { delete s.conf[key]; draw(); $('info').querySelector(`.ask [data-ans="${i}"]`)?.focus(); return }
    if (d.yes) { const picks = s.conf[key]; if (picks?.length) void approve([{ key, t: c, i, d: q, picks, hand: true }]); return }
    const k = Number(d.k), had = s.conf[key] ?? []
    // From the line that stands in for them: what comes next is shown where the question is.
    if (t.closest('.o-ask')) see.up()
    if (!q.multi && atOnce(c)) { void approve([{ key, t: c, i, d: q, picks: [k], hand: true }]); return }
    s.conf[key] = !q.multi ? [k] : had.includes(k) ? had.filter(x => x !== k) : [...had, k].sort((a, b) => a - b)
    draw()
    if (!q.multi) $('info').querySelector(`[data-no="${i}"]`)?.focus()
    return
  }
  if (d.redo) {
    // The same answer again, all of it that was in that message; what this page no longer knows he picked, he picks again.
    const key = d.redo.slice(0, d.redo.lastIndexOf(':')), c = cardOf(Number(d.n)), m = { answers: (s.board?.talk ?? []).filter(x => x.kind === 'answer').sort((a, b) => b.at - a.at) }
    const failed = (c?.question?.key === key ? c.question.decisions : []).map((_, i) => `${key}:${i}`).filter((k, i) => answerOf(m, s, key, i)?.stage === 'failed'), again = failed.map(k => s.tries.get(k)).filter(Boolean)
    for (const k of failed) { s.redo.add(k); delete s.asking[k] }
    if (again.length === failed.length && again.length) void approve(again); else draw()
    return
  }
  // The second half of a double click would land on the next card, which has moved up.
  if ((d.archive || d.restore || 'archiveAll' in d) && ev.detail > 1) return
  if (d.archive) { await putAway([Number(d.archive)], !ev.detail); return }
  if ('archiveAll' in d) { await putAway(shown.done, !ev.detail); return }
  if (d.restore) { await bringBack([Number(d.restore)]); return }
  if ('undo' in d) { await bringBack(s.undo); return }
  if ('away' in d) { if (d.away) showAway(); else shutAway(); return }
  if (see.click(d)) return
  if (d.chat) { const n = Number(d.chat); if (s.open !== n) await enter(n, t); openChat('card'); return }
  if (d.card) { const r = s.chat && t.closest('.room'), step = r && { open: s.open, chat: s.chat, bot: s.say?.bot, at: r.querySelector('.log').scrollTop }; await enter(Number(d.card), t); if (step) trail = [...had, step] }
  else if ('list' in d) showList(!s.list)
  else if (d.unpic) { const id = t.closest('#write') ? 'words' : 'text'; pics.remove(BOX[id].key(), d.unpic); $(id).focus({ preventScroll: true }) }
  else if (d.talk) { if (s.open !== null && s.open !== Number(d.home)) leave(); if (s.open === null) s.picked.list = d.bot; openChat(s.open === null ? 'list' : 'card') }
  else if ('shut' in d) shutChat()
  else if ('newer' in d) toNew()
  else if ('resend' in d) void speak(s.chat === 'card' ? 'words' : 'text')
  // Orca asks him before it opens an address; it must be called inside the click itself.
  else if (d.web) { try { const r = await orca.shell.openExternal(d.web); if (r?.reason === 'consent-unavailable') say("Couldn't open it: Orca could not ask you while its window is hidden") } catch (e) { say(`Couldn't open it: ${e?.message ?? e}`) } }
  else if (d.jump) jump(d.jump)
  else if ('back' in d) close()
  else if (d.result) { s.result = s.result === d.result ? null : d.result; draw(); await loadBody() }
  else if (d.more) { s.more[d.more] = Number(d.to); draw(); if (d.more === 'past' && s.past.left) { want = Number(d.to); await loadPast() } if (d.more === 'loose') await loadLoose(); if ('fewer' in d) { jump('done'); if (!ev.detail) document.querySelector('#cards .done .nm')?.focus({ preventScroll: true }) } }
  else if (d.fold) { const on = s.folds[d.fold] = !!d.on; draw(); if (d.fold === 'you') { const l = all('.you>.list>.card'); if (on) l[4]?.querySelector('.nm')?.focus({ preventScroll: true }); else { const x = document.querySelector('.unfold'); if (seen(x)) reveal(x, true) } } if (d.fold === 'det' && on) document.querySelector('.o-det').scrollIntoView({ block: 'start' }); await loadLoose() }
  else if (d.again || 'anyway' in d) {
    if (ev.detail > 1) return
    if (d.anyway === '') { void speak(s.chat === 'card' ? 'words' : 'text', true); return }
    const x = [...s.board.talk ?? [], ...s.mine].find(x => x.id === (d.again ?? d.anyway)); if (x) void resend(x, 'anyway' in d)
  }
  else if (d.bring) {
    // Only his own press gives the new bot what he wrote for the one before.
    const c = openCard(), had = s.drafts[d.bring]; if (!c || !had) return
    const to = draft(boxKey(c.botId, c.n)); to.text = [to.text, had.text].filter(x => x.trim()).join('\n'); if (had.pics?.length) to.pics = [...to.pics ?? [], ...had.pics]
    delete s.drafts[d.bring]; $('words').value = to.text; draw(); $('words').focus({ preventScroll: true })
  }
  else if ('full' in d || 'shrink' in d) void cross()
  else if ('find' in d) find(!s.finding)
  else if (d.way) only({ ...s.f, [d.way]: s.f[d.way] === d.v ? null : d.v })
  else if ('all' in d) only({})
  else if (d.copy) {
    const text = s.past.post.posts.find(p => p.id === d.copy).text, box = document.body.appendChild(Object.assign(document.createElement('textarea'), { value: text }))
    box.select() // the frame may not use navigator.clipboard
    const done = document.execCommand('copy')
    box.remove()
    say(done ? 'Post copied.' : "Couldn't copy. Select the text yourself.")
  }
  else if ('copyAsk' in d) {
    const box = document.body.appendChild(Object.assign(document.createElement('textarea'), { value: ASK }))
    box.select() // as above
    const done = document.execCommand('copy')
    box.remove(); t.focus({ preventScroll: true })
    say(done ? 'Copied. Paste it to your bot.' : "Couldn't copy. Select the text yourself.")
  }
  else if (d.item) { const r = await ask('item.open', { n: Number(d.item) }); say(r.ok ? 'Opened in Orca.' : `Couldn't open it: ${r.error}`) }
  else if (d.open) {
    const r = await ask('agent.open', { id: d.open })
    if (!r.ok || r.note) say(r.ok ? r.note : `Couldn't open it: ${r.error}`)
  }
})
$('q').addEventListener('input', () => { s.q = $('q').value; delete s.more.found; draw(); toTop(); void loadAll(); void loadLoose() })
document.addEventListener('change', async ev => {
  const x = ev.target.closest('select[data-level]')
  if (!x) return
  // Sorting it away at once would take the card from under his eyes.
  const n = Number(x.dataset.level), c = s.board.cards?.find(c => c.n === n), h = s.held[n]
  if (c) s.held[n] = { was: h?.until > Date.now() ? h.was : c.priority, until: Date.now() + HOLD }
  if (x.value !== 'bot') x.dataset.is = x.value
  const b = await ask('card.set', { n, priority: x.value === 'bot' ? null : x.value })
  delete drawn.info; take(b)
  await loadPast()
})
// Clicking a number must not take the keyboard, or half a word being composed, from the box.
for (const ev of ['pointerdown', 'mousedown']) document.addEventListener(ev, ev => { if (talking && ev.target.closest('[data-ref]')) ev.preventDefault() })
for (const id in BOX) {
  const x = $(id), form = $(BOX[id].form)
  x.addEventListener('input', () => { const d = draft(BOX[id].key()); d.text = x.value; d.error = d.bad = null; draw() })
  x.addEventListener('focus', () => { talking = true; last = id; openChat(id === 'words' ? 'card' : 'list') })
  form.addEventListener('focusout', ev => { if (!x.value.trim() && !draft(BOX[id].key()).pics?.length && !form.contains(ev.relatedTarget)) { talking = false; draw() } })
  x.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing && ev.keyCode !== 229) { ev.preventDefault(); void speak(id) } })
  form.addEventListener('submit', ev => { ev.preventDefault(); void speak(id) })
}
// A picture goes to the box he is at: where he drops it or has his cursor, else that of the open chat, else the one he can see.
const boxOf = x => x?.closest?.('#write,#own') ? 'words' : x?.closest?.('#say,#list') ? 'text' : null
const boxNow = ev => [boxOf(ev.target), boxOf(document.activeElement), s.chat && (s.chat === 'card' ? 'words' : 'text'), 'words', 'text'].find(id => id && seen($(id))) ?? null
const takes = (data, dropped, ev) => { if (s.full) return; const l = inside(data, dropped), id = l.length && !ev.target.closest?.('#q,[data-post]') && boxNow(ev); if (!id) return; ev.preventDefault(); $(id).focus({ preventScroll: true }); void pics.add(BOX[id].key(), l) }
document.addEventListener('paste', ev => takes(ev.clipboardData, false, ev))
document.addEventListener('dragover', ev => { if ([...ev.dataTransfer?.types ?? []].includes('Files')) ev.preventDefault() })
document.addEventListener('drop', ev => { if ([...ev.dataTransfer?.types ?? []].includes('Files')) { ev.preventDefault(); takes(ev.dataTransfer, true, ev) } })
$('bot').addEventListener('change', () => { s.picked.list = $('bot').value; openChat('list') })
document.addEventListener('keydown', ev => {
  if (ev.key === 'Enter' && ev.target.matches?.('[role=link]')) { ev.preventDefault(); ev.target.click(); return }
  if (ev.isComposing || ev.keyCode === 229) return
  // By where the key is: with Option down it types something else.
  if (MAC && ev.code === 'KeyE' && ev.metaKey && ev.altKey && !ev.ctrlKey && !ev.shiftKey) { ev.preventDefault(); if (!ev.repeat) void ask('turn.key', undefined, 5000); return }
  if (s.open !== null && see.key(ev)) { ev.preventDefault(); return }
  if (ev.key === 'Escape') { if (s.full) see.shut(); else if ($('extra').classList.contains('on')) { tools(false); document.querySelector('[data-tools]').focus() } else if (s.chat) shutChat(); else if (ev.target.closest('#say,#write')) { ev.target.blur(); talking = false; draw() } else if (ev.target.closest('.sure')) ev.target.closest('.sure').querySelector('[data-no]').click(); else if (s.list) { showList(false); document.querySelector('.head [data-list]')?.focus() } else if (s.open !== null) close(); else if (s.arch) shutAway(); else if (s.finding) find(false); else if (Object.values(s.f).some(Boolean)) only({}) }
  else if (ev.key === '/' && !ev.target.closest('input,textarea,select')) { ev.preventDefault(); if (s.chat) shutChat(); find(true) }
})

// The worker says when an agent changed; the 30-second tick keeps "how long" honest and catches
// what Orca sends no event for (a bot editing an item).
teach({ ask })
await recall()
orca.plugin.on('board.changed', () => void load())
orca.plugin.on('view.handed', p => { if (p?.at === place) void arrive() })
orca.plugin.on('turn.who', () => void ask('turn.here', { me, at: place, shown: onShow(), typing }, 3000))
orca.plugin.on('turn.go', p => { if (p?.me === me) void cross() })
setInterval(load, 30e3)
setInterval(tick, 1e3)
if (place === 'side') void hinted({ ask, mac: MAC, say })
void load()
