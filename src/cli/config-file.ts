import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

import { CliError } from './errors.js'

/** Settings saved by `automas init`. */
export interface StoredConfig {
  apiKey?: string
  senderId?: string
}

/** `AUTOMAS_CONFIG`, else the platform's per-user configuration directory. */
export function configPath(env: Record<string, string | undefined>): string {
  if (env.AUTOMAS_CONFIG) return env.AUTOMAS_CONFIG
  const directory =
    env.XDG_CONFIG_HOME ??
    (process.platform === 'win32' && env.APPDATA ? env.APPDATA : join(homedir(), '.config'))
  return join(directory, 'automas', 'config.json')
}

/** Reads the saved settings. A missing file means none. */
export function readConfig(path: string): StoredConfig {
  let text: string
  try {
    text = readFileSync(path, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {}
    throw new CliError(`Cannot read ${path}`)
  }
  try {
    const data = JSON.parse(text) as Record<string, unknown>
    const config: StoredConfig = {}
    if (typeof data.apiKey === 'string') config.apiKey = data.apiKey
    if (typeof data.senderId === 'string') config.senderId = data.senderId
    return config
  } catch {
    // The parser's message could quote the file, which holds the API key.
    throw new CliError(`${path} is not valid JSON. Fix it or run \`automas init\`.`)
  }
}

/** Saves the settings readable by the current user only (POSIX permissions). */
export function writeConfig(path: string, config: StoredConfig): void {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
  writeFileSync(path, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 })
  chmodSync(path, 0o600) // `mode` above only applies to new files
}
