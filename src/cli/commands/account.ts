import pc from 'picocolors'

import { getSmsBalance } from '../../sms/balance.js'
import { configPath, readConfig, writeConfig } from '../config-file.js'
import type { CliContext } from '../context.js'
import { CliError, cancelled, EXIT } from '../errors.js'
import { type GlobalFlags, smsOptions } from '../session.js'

/** `automas sms balance` */
export async function balance(ctx: CliContext, flags: GlobalFlags): Promise<number> {
  const result = await getSmsBalance(smsOptions(ctx, flags))
  ctx.stdout(
    flags.json
      ? JSON.stringify({ balance: result.balance })
      : `Balance: ${pc.green(String(result.balance))}`,
  )
  return EXIT.ok
}

/** `automas init` */
export async function init(ctx: CliContext): Promise<number> {
  if (!ctx.interactive) {
    throw new CliError('`init` needs a terminal. Set AUTOMAS_API_KEY and AUTOMAS_SENDER_ID.')
  }
  const path = configPath(ctx.env)
  const saved = readConfig(path)

  ctx.prompt.intro('automas setup')
  const apiKey = await ctx.prompt.password('API key from the Automas panel')
  if (apiKey === undefined) throw cancelled()
  const senderId = await ctx.prompt.text(
    saved.senderId ? `Sender ID (empty keeps ${saved.senderId})` : 'Approved sender ID',
    (value) => (value.trim() || saved.senderId ? undefined : 'Required'),
  )
  if (senderId === undefined) throw cancelled()

  writeConfig(path, { apiKey: apiKey.trim(), senderId: senderId.trim() || (saved.senderId ?? '') })
  ctx.prompt.outro(`Saved to ${path}. The key is stored as plain text, readable by your user.`)
  return EXIT.ok
}
