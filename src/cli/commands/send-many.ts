import pc from 'picocolors'

import { analyzeMessage } from '../../sms/message.js'
import { normalizeAll } from '../../sms/msisdn.js'
import { sendManySms } from '../../sms/send-many.js'
import type { CliContext } from '../context.js'
import { EXIT } from '../errors.js'
import { printResult } from '../output.js'
import { readMessages } from '../recipients.js'
import { type GlobalFlags, interruptible, smsOptions } from '../session.js'
import { confirm } from './send.js'

export interface SendManyFlags extends GlobalFlags {
  dryRun?: boolean
  yes?: boolean
}

/** `automas sms send-many <file>` */
export async function sendMany(
  ctx: CliContext,
  file: string,
  flags: SendManyFlags,
): Promise<number> {
  const messages = readMessages(file)
  normalizeAll(messages.map((m) => m.to))

  const infos = messages.map((m) => analyzeMessage(m.message))
  const parts = infos.reduce((total, info) => total + info.segments, 0)
  const plan = `${messages.length} message(s), ${parts} part(s)`
  if (infos.some((info) => info.long || info.encoding === 'unicode')) {
    ctx.stderr(
      pc.yellow('Warning: Automas documents no Unicode or long-message support for this endpoint.'),
    )
  }

  if (flags.dryRun) {
    ctx.stdout(
      flags.json
        ? JSON.stringify({ dryRun: true, messages: messages.length, parts }, null, 2)
        : `${pc.cyan('Dry run, nothing sent:')} ${plan}`,
    )
    return EXIT.ok
  }

  const options = smsOptions(ctx, flags)
  await confirm(ctx, flags, `Send ${plan}?`)
  const result = await interruptible((signal) => sendManySms(options, messages, { signal }))
  return printResult(ctx, result, flags.json === true)
}
