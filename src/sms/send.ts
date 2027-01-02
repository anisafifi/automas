import { AutomasValidationError } from '../core/errors.js'
import { request } from '../core/http.js'
import { sendInBatches } from './batch.js'
import { requireSenderId, resolveSmsConfig } from './config.js'
import { analyzeMessage } from './message.js'
import { normalizeAll } from './msisdn.js'
import { buildSendRequest } from './request.js'
import type { SendInput, SingleMessageSendResult, SmsOptions } from './types.js'

/**
 * Sends the same message to one or many numbers.
 *
 * This is the tree-shakable form of `createSmsClient(options).send(input)`.
 *
 * @param options - Credentials and settings. Pass `{}` to read everything from the environment.
 * @param input - Recipients and message.
 * @returns Per-recipient results. `ok` is `false` if any recipient failed.
 * @throws {@link AutomasValidationError} for a bad number or empty message (nothing is sent).
 * @throws {@link AutomasSmsError} when Automas accepts none of the recipients.
 * @throws {@link AutomasError} subclasses for configuration, network and timeout failures.
 *
 * @example
 * ```ts
 * const result = await sendSms({ apiKey, senderId }, { to: '01712345678', message: 'Hello' })
 * console.log(result.messages[0]?.id)
 * ```
 */
export async function sendSms(
  options: SmsOptions,
  input: SendInput,
): Promise<SingleMessageSendResult> {
  const config = resolveSmsConfig(options)
  const senderId = requireSenderId(config, input.senderId)
  if (input.message.trim() === '') throw new AutomasValidationError('`message` must not be empty')

  const numbers = normalizeAll(typeof input.to === 'string' ? [input.to] : input.to)
  const recipients = [...new Set(numbers)].map((to) => ({ to }))
  const info = analyzeMessage(input.message, input.unicode)

  const result = await sendInBatches(config, recipients, (batch) => {
    const req = buildSendRequest(config, {
      senderId,
      message: input.message,
      numbers: batch.map((r) => r.to),
      info,
      scheduledAt: input.scheduledAt,
    })
    return request(config, { ...req, signal: input.signal })
  })

  return { ...result, info }
}
