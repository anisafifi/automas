import pc from 'picocolors'

import { analyzeMessage } from '../../sms/message.js'
import { normalizeAll, normalizeMsisdn } from '../../sms/msisdn.js'
import { sendSms } from '../../sms/send.js'
import type { SendInput } from '../../sms/types.js'
import type { CliContext } from '../context.js'
import { CliError, cancelled, EXIT } from '../errors.js'
import { printResult } from '../output.js'
import { readNumbers, splitNumbers } from '../recipients.js'
import { type GlobalFlags, interruptible, smsOptions } from '../session.js'

export interface SendFlags extends GlobalFlags {
  to?: string[]
  toFile?: string
  message?: string
  unicode?: boolean
  schedule?: string
  dryRun?: boolean
  yes?: boolean
}

/** `automas sms send` */
export async function send(ctx: CliContext, flags: SendFlags): Promise<number> {
  const canPrompt = ctx.interactive && !flags.json

  let numbers = splitNumbers(flags.to ?? [])
  if (flags.toFile) numbers.push(...readNumbers(flags.toFile))
  if (numbers.length === 0) {
    if (!canPrompt) throw new CliError('Give recipients with --to or --to-file')
    const typed = await ctx.prompt.text('Recipient number(s), comma separated', (value) => {
      const list = splitNumbers([value])
      return list.length > 0 && list.every((n) => normalizeMsisdn(n))
        ? undefined
        : 'Enter Bangladeshi mobile numbers, such as 01712345678'
    })
    if (typed === undefined) throw cancelled()
    numbers = splitNumbers([typed])
  }

  let message = flags.message
  if (message === undefined) {
    if (!canPrompt) throw new CliError('Give the text with --message')
    message = await ctx.prompt.text('Message', (v) => (v.trim() ? undefined : 'Required'))
    if (message === undefined) throw cancelled()
  }
  if (message.trim() === '') throw new CliError('The message is empty')

  const recipients = [...new Set(normalizeAll(numbers))]
  const info = analyzeMessage(message, flags.unicode)
  const plan = `${recipients.length} recipient(s) × ${info.segments} part(s), ${info.encoding}`

  if (flags.dryRun) {
    ctx.stdout(
      flags.json
        ? JSON.stringify({ dryRun: true, recipients, ...info }, null, 2)
        : `${pc.cyan('Dry run, nothing sent:')} ${plan}\n${recipients.join('\n')}`,
    )
    return EXIT.ok
  }

  const options = smsOptions(ctx, flags)
  await confirm(ctx, flags, `Send ${plan}?`)

  const input: SendInput = { to: recipients, message }
  if (flags.unicode !== undefined) input.unicode = flags.unicode
  if (flags.schedule) input.scheduledAt = flags.schedule
  const result = await interruptible((signal) => sendSms(options, { ...input, signal }))
  return printResult(ctx, result, flags.json === true)
}

/** Sending costs money, so it needs a yes: typed, or given in advance with `--yes`. */
export async function confirm(
  ctx: CliContext,
  flags: { yes?: boolean; json?: boolean },
  question: string,
): Promise<void> {
  if (flags.yes) return
  if (!ctx.interactive || flags.json) {
    throw new CliError('Add --yes to send without a confirmation prompt')
  }
  if (!(await ctx.prompt.confirm(question))) throw cancelled()
}
