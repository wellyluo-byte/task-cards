// What stands where nothing is, on both pages: one quiet line in an empty section, and what this panel is to someone with no items yet.
// The board is what the bots wrote down as items. Without a word about that, a bot that works without one looks like a fault of this page.
const HINTS = { you: 'Nothing needs your answer right now.', do: 'No item is in progress right now.', wait: 'Nothing is waiting on something outside.', todo: 'No item is waiting to be started.', done: 'Finished items will show up here.' }
/** With a filter on, the section may well have cards that it leaves out. */
export const hint = (k, some1) => `<p class="empty">${some1 ? 'No tasks like that.' : HINTS[k]}</p>`

/** No bot has an item, also none that is put away or that the board had no room for. */
export const isNew = m => !m.shown.some1 && !m.tasks.length && !m.hidden && !m.archivedMore

/** What he can say to a bot, word for word: it stands on the page and is what the button copies. */
export const ASK = 'Please open an item in Orca for the work you are doing now and for each new task I give you, and keep its status up to date.'
export const first = board => `<section class="first" aria-label="About this panel"><h2>${board?.bots?.length ? 'No items yet' : 'No bots yet'}</h2>${board?.bots?.length ? '' : '<p>Create a bot in Orca and tell it what you want done.</p>'}<p>This panel shows the items your bots open. A bot that works without opening an item shows only while it is working, and leaves nothing here afterwards.</p><p>To see its work, send your bot this:</p><blockquote>${ASK}</blockquote><button class="btn" data-copy-ask>Copy</button></section>`
