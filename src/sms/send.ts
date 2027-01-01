import { AutomasValidationError } from '../core/errors.js'
import { type HttpRequest, request } from '../core/http.js'
import { sendInBatches } from './batch.js'
import { requireSenderId, resolveSmsConfig } from './config.js'
import { analyzeMessage } from './message.js'
import { normalizeAll } from './msisdn.js'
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
  const unicode = info.encoding === 'unicode'

  const useJson =
    input.scheduledAt !== undefined ||
    config.transport === 'json' ||
    (config.transport === 'auto' && !unicode && !info.long)

  const result = await sendInBatches(config, recipients, (batch) => {
    const numbersInBatch = batch.map((r) => r.to)
    const req: HttpRequest = useJson
      ? {
          path: '/smsapiv4',
          json: {
            api_key: config.apiKey,
            senderid: senderId,
            type: info.long ? 'long' : 'text',
            scheduledDateTime: input.scheduledAt ?? '',
            msg: input.message,
            contacts: numbersInBatch.join('+'),
            ...(unicode && { smsformat: '8' }),
          },
        }
      : {
          path: '/smsapiv3',
          query: {
            apikey: config.apiKey,
            sender: senderId,
            msisdn: numbersInBatch.join(','),
            smstext: input.message,
            ...(info.long && { type: 'long' }),
            ...(unicode && { smsformat: '8' }),
          },
        }
    return request(config, { ...req, signal: input.signal })
  })

  return { ...result, info }
}
