import pc from 'picocolors'

import type { MessageResult, SendResult } from '../sms/types.js'
import type { CliContext } from './context.js'
import { EXIT } from './errors.js'

const MAX_ROWS = 20

/** Prints a send result and returns the matching exit code. */
export function printResult(ctx: CliContext, result: SendResult, json: boolean): number {
  const uncertain = result.error?.deliveryUnknown === true
  const code = uncertain
    ? EXIT.unknown
    : result.ok
      ? EXIT.ok
      : result.accepted > 0
        ? EXIT.partial
        : EXIT.failed

  if (json) {
    const { accepted, failed, messages } = result
    ctx.stdout(JSON.stringify({ ok: result.ok, accepted, failed, messages }, null, 2))
    return code
  }

  // Failures matter most, so they are listed first and never cut off.
  const failures = result.messages.filter((m) => !m.ok)
  const successes = result.messages.filter((m) => m.ok)
  for (const message of failures) ctx.stdout(row(message))
  for (const message of successes.slice(0, MAX_ROWS)) ctx.stdout(row(message))
  if (successes.length > MAX_ROWS) {
    ctx.stdout(pc.dim(`  … and ${successes.length - MAX_ROWS} more accepted (use --json for all)`))
  }

  const summary = `${result.accepted} accepted, ${result.failed} failed`
  ctx.stdout(result.ok ? pc.green(summary) : pc.yellow(summary))
  if (uncertain) warnUncertain(ctx)
  return code
}

export function warnUncertain(ctx: CliContext): void {
  ctx.stderr(
    pc.yellow('Some messages may have been sent. Check the Automas panel before resending.'),
  )
}

function row(m: MessageResult): string {
  const mark = m.ok ? pc.green('✔') : pc.red('✖')
  const id = m.id === undefined ? '' : pc.dim(` id ${m.id}`)
  const reference = m.clientId === undefined ? '' : pc.dim(` ref ${m.clientId}`)
  return `${mark} ${m.to}  ${m.status}${id}${reference}`
}
