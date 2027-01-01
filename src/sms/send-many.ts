import { AutomasValidationError } from '../core/errors.js'
import { request } from '../core/http.js'
import { sendInBatches } from './batch.js'
import { requireSenderId, resolveSmsConfig } from './config.js'
import { normalizeAll } from './msisdn.js'
import type { OutgoingMessage, SendManyOptions, SendResult, SmsOptions } from './types.js'

/**
 * Sends a different message to each number ("dynamic SMS", `/smsapimany`).
 *
 * The Automas documentation lists no Unicode or long-message flag for this endpoint. Test
 * Bangla and long texts with your account, or use `sendSms` for them.
 *
 * @throws {@link AutomasValidationError} for bad numbers, empty texts or repeated IDs.
 * @throws {@link AutomasSmsError} when Automas accepts none of the messages.
 *
 * @example
 * ```ts
 * await sendManySms({}, [
 *   { to: '01712345678', message: 'Hi Rahim', id: 101 },
 *   { to: '01812345678', message: 'Hi Karim', id: 102 },
 * ])
 * ```
 */
export async function sendManySms(
  options: SmsOptions,
  messages: readonly OutgoingMessage[],
  callOptions: SendManyOptions = {},
): Promise<SendResult> {
  const config = resolveSmsConfig(options)
  const senderId = requireSenderId(config, callOptions.senderId)
  const numbers = normalizeAll(messages.map((m) => m.to))

  const used = new Set<number>()
  for (const { id, message } of messages) {
    if (message.trim() === '') throw new AutomasValidationError('Every `message` needs text')
    if (id === undefined) continue
    if (!Number.isSafeInteger(id) || id < 1 || used.has(id)) {
      throw new AutomasValidationError('Each `id` must be a unique positive integer', [String(id)])
    }
    used.add(id)
  }

  let next = 1
  const recipients = messages.map((m, index) => {
    let clientId = m.id
    if (clientId === undefined) {
      while (used.has(next)) next++
      clientId = next
      used.add(next)
    }
    return { to: numbers[index] as string, clientId, text: m.message }
  })

  return sendInBatches(config, recipients, (batch) =>
    request(config, {
      path: '/smsapimany',
      signal: callOptions.signal,
      json: {
        apikey: config.apiKey,
        sender: senderId,
        messages: batch.map((r) => ({ id: r.clientId, msisdn: r.to, smstext: r.text })),
      },
    }),
  )
}
