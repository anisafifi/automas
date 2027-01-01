import type { SmsOptions } from '../sms/types.js'
import { configPath, readConfig } from './config-file.js'
import type { CliContext } from './context.js'
import { CliError } from './errors.js'

/** Global command line flags. */
export interface GlobalFlags {
  senderId?: string
  baseUrl?: string
  envFile?: string
  json?: boolean
}

/**
 * Builds the SMS options. Order of precedence: flags, environment (including `--env-file`),
 * then the file saved by `automas init`.
 *
 * A `.env` file in the current directory is deliberately not loaded on its own: one in an
 * untrusted folder could point `AUTOMAS_BASE_URL` elsewhere and receive your saved key.
 */
export function smsOptions(ctx: CliContext, flags: GlobalFlags): SmsOptions {
  const env = { ...ctx.env }
  const saved = readConfig(configPath(env))

  const apiKey = env.AUTOMAS_API_KEY || saved.apiKey
  if (!apiKey) {
    throw new CliError('No API key. Run `automas init` or set AUTOMAS_API_KEY.')
  }

  const options: SmsOptions = { apiKey, env }
  const senderId = flags.senderId || env.AUTOMAS_SENDER_ID || saved.senderId
  if (senderId) options.senderId = senderId
  if (flags.baseUrl) options.baseUrl = flags.baseUrl
  if (ctx.fetch) options.fetch = ctx.fetch
  return options
}

/** Runs a send that Ctrl+C can stop while keeping the report of what already went out. */
export async function interruptible<T>(work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController()
  const abort = () => controller.abort()
  process.once('SIGINT', abort)
  try {
    return await work(controller.signal)
  } finally {
    process.removeListener('SIGINT', abort)
  }
}
