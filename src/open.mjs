import { execFile } from 'node:child_process'

// Shows a running agent in Orca. `what` is how close it got: its own chat or terminal ('agent'), or
// only the workspace it is in ('workspace'), where it is one of the tabs; `note` tells the owner so.
// Orca 1.4.323 has no way to select a chat's tab outside a bot's own page: `terminal switch`
// refuses chats, `bot chats open` knows only the bot's page, and `tab move` looks the tab up by
// `agent-session:<id>` and then moves `structured-agent-session-<id>`, so it always fails.
export const open = async (a, orca, o) => {
  const chat = a.handle?.startsWith('structworker_') || !a.handle && !!a.home // a bot's own chat has no handle
  try {
    if (!chat) {
      const r = await o.call('Open the agent', null, 'terminal', 'switch', '--terminal', a.handle)
      if (r.focus?.navigated !== false) return { ok: true, what: 'agent', note: null }
    } else if (a.home && a.session) {
      const r = await o.call('Open the agent', null, 'bot', 'chats', 'open', '--bot', a.home, '--chat', a.session, '--focus')
      if (r.focused) return { ok: true, what: 'agent', note: null }
    }
  } catch (e) { orca.log(e.message) }
  if (!a.ws) return { ok: false, error: 'This agent cannot be found' }
  try {
    await orca.host.call('workspace.open', { workspaceId: a.ws })
    return { ok: true, what: 'workspace', note: `Its workspace is open. Now click the tab “${a.title}” at the top` }
  } catch (e) { return { ok: false, error: e.message } }
}

// Orca's own link to one item, so the owner answers there himself. Handed to macOS without a shell.
const mac = url => new Promise((ok, no) => execFile('/usr/bin/open', [url], { timeout: 10e3 }, e => e ? no(e) : ok()))
export const openItem = async (c, launch = mac) => {
  if (!/^[\w-]{1,128}$/.test(c?.botId ?? '') || !Number.isInteger(c.n) || c.n < 1) return { ok: false, error: 'This item cannot be found' }
  try { await launch(`orca://bot/${c.botId}?botItem=${c.n}`); return { ok: true } } catch (e) { return { ok: false, error: e.message } }
}
