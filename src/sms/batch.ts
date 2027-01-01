import { AutomasApiError, AutomasError } from '../core/errors.js'
import type { HttpResult } from '../core/http.js'
import type { SmsConfig } from './config.js'
import { type Recipient, toMessageResults } from './response.js'
import { isAccountStatus } from './status.js'
import type { MessageResult, SendResult } from './types.js'

/** Thrown when Automas accepted none of the recipients. */
export class AutomasSmsError extends AutomasApiError {
  /** The per-recipient outcome. */
  readonly result: SendResult

  constructor(result: SendResult) {
    const first = result.messages[0]
    super(
      `Automas accepted no messages: ${first?.status ?? 'no status'}`,
      first?.statusCode,
      result.raw[0],
    )
    this.result = result
  }
}

/**
 * Sends recipients in batches, one request at a time. Sends are never retried.
 *
 * If a batch fails after earlier messages were accepted, the error is reported in the result
 * instead of thrown, so the caller never loses track of what was already sent.
 */
export async function sendInBatches<T extends Recipient>(
  config: SmsConfig,
  recipients: readonly T[],
  post: (batch: readonly T[]) => Promise<HttpResult>,
): Promise<SendResult> {
  const messages: MessageResult[] = []
  const raw: unknown[] = []
  let error: AutomasError | undefined

  for (let start = 0; start < recipients.length; start += config.batchSize) {
    const batch = recipients.slice(start, start + config.batchSize)
    try {
      const response = await post(batch)
      raw.push(response.body)
      const results = toMessageResults(response, batch)
      messages.push(...results)
      if (results.every((r) => !r.ok && isAccountStatus(r.statusCode))) {
        messages.push(...unsent(recipients.slice(start + batch.length)))
        break
      }
    } catch (caught) {
      // Nothing accepted yet: let the original error through, including abort reasons.
      if (!messages.some((m) => m.ok)) throw caught
      error =
        caught instanceof AutomasError
          ? caught
          : new AutomasError('NETWORK', 'Sending was interrupted', {
              cause: caught,
              deliveryUnknown: true,
            })
      const status = error.deliveryUnknown ? 'Delivery unknown' : error.message
      messages.push(...batch.map((r) => failure(r, status)))
      messages.push(...unsent(recipients.slice(start + batch.length)))
      break
    }
  }

  const accepted = messages.filter((m) => m.ok).length
  const result: SendResult = {
    ok: accepted === messages.length,
    accepted,
    failed: messages.length - accepted,
    messages,
    raw,
  }
  if (error) result.error = error
  if (accepted === 0) throw new AutomasSmsError(result)
  if (!result.ok) config.logger.warn?.('automas: some messages failed', { failed: result.failed })
  return result
}

function unsent(recipients: readonly Recipient[]): MessageResult[] {
  return recipients.map((r) => failure(r, 'Not sent'))
}

function failure(recipient: Recipient, status: string): MessageResult {
  const result: MessageResult = { to: recipient.to, ok: false, status }
  if (recipient.clientId !== undefined) result.clientId = recipient.clientId
  return result
}
