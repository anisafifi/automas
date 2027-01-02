import {
  AutomasApiError,
  AutomasError,
  AutomasHttpError,
  AutomasResponseError,
} from '../core/errors.js'
import { type HttpResult, request } from '../core/http.js'
import { resolveSmsConfig } from './config.js'
import { isRecord, isServerError, toInteger } from './response.js'
import { describeSmsStatus, SMS_STATUS } from './status.js'
import type { Balance, CallOptions, SmsOptions } from './types.js'

const ATTEMPTS = 3

/**
 * Reads the account balance. Being read-only, it is retried up to twice on network errors,
 * timeouts and HTTP 5xx responses.
 *
 * @throws {@link AutomasApiError} when Automas reports a status code, such as a wrong API key.
 *
 * @example
 * ```ts
 * const { balance } = await getSmsBalance({ apiKey })
 * ```
 */
export async function getSmsBalance(
  options: SmsOptions = {},
  callOptions: CallOptions = {},
): Promise<Balance> {
  const config = resolveSmsConfig(options)
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await request(config, {
        path: '/getbalancev3',
        query: { apikey: config.apiKey },
        signal: callOptions.signal,
      })
      return parseBalance(response)
    } catch (error) {
      const retryable =
        error instanceof AutomasError &&
        (error.code === 'NETWORK' ||
          error.code === 'TIMEOUT' ||
          (error instanceof AutomasHttpError && error.status >= 500))
      if (!retryable || attempt >= ATTEMPTS) {
        // A balance check sends nothing, so there is no delivery to be unsure about.
        if (error instanceof AutomasError) Object.assign(error, { deliveryUnknown: false })
        throw error
      }
      await new Promise((resolve) => setTimeout(resolve, 250 * attempt))
    }
  }
}

function parseBalance(response: HttpResult): Balance {
  const { body } = response
  const value = isRecord(body) ? body.response : undefined

  const code = isServerError(body) ? undefined : errorCode(isRecord(body) ? body : {}, value)
  if (code !== undefined) throw new AutomasApiError(describeSmsStatus(code), code, body)
  if (!response.ok) throw new AutomasHttpError(response.status, body)

  const balance =
    typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')
      ? Number(String(value).replaceAll(',', ''))
      : Number.NaN
  if (!Number.isFinite(balance)) {
    throw new AutomasResponseError('Unrecognized balance response from Automas', body)
  }
  return { balance, raw: body }
}

/**
 * Error shapes for this endpoint are undocumented. A balance has decimals (`xxxx.xx`), so a
 * bare whole number equal to a documented error code is read as that error.
 */
function errorCode(body: Record<string, unknown>, value: unknown): number | undefined {
  const entry = Array.isArray(value) ? value[0] : value
  const explicit = toInteger(isRecord(entry) ? entry.status : body.status)
  if (explicit !== undefined) return explicit === 0 ? undefined : explicit

  const bare = toInteger(value)
  return bare !== undefined && bare !== 0 && bare in SMS_STATUS ? bare : undefined
}
