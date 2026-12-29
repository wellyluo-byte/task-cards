// The hint on how to open Task Cards: after an install, and once more after each update, until the owner closes it.
// hint.json in the plugin's own folder: { "version": the one it was closed in }.
import fs from 'node:fs'
import path from 'node:path'
import { why } from './store.mjs'

const MANIFEST = new URL('../orca-plugin.json', import.meta.url)

export const hint = ({ dir, manifest = () => JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) }) => {
  const file = path.join(dir, 'hint.json')
  // A file that is missing or broken only means that the hint is shown again.
  const shut = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8'))?.version ?? null } catch { return null } }
  return {
    get: () => { const { version, contributes } = manifest(); return { ok: true, show: shut() !== version, key: contributes?.keybindings?.find(k => k.command === 'turn')?.key ?? null } },
    shut: () => {
      try { fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); fs.writeFileSync(file + '.new', JSON.stringify({ version: manifest().version }) + '\n', { mode: 0o600 }); fs.renameSync(file + '.new', file); return { ok: true } } catch (e) { return { ok: false, error: why(e) } }
    }
  }
}
