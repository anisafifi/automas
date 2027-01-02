/**
 * Automas SMS: single, bulk and personalized messages, and account balance.
 *
 * @example
 * ```ts
 * import { createSmsClient } from 'automas/sms'
 *
 * const sms = createSmsClient()
 * await sms.send({ to: '01712345678', message: 'Hello' })
 * ```
 *
 * @packageDocumentation
 */

export type { AutomasOptions, Env, FetchLike, Logger } from '../core/config.js'
export {
  AutomasApiError,
  AutomasConfigError,
  AutomasError,
  type AutomasErrorCode,
  AutomasHttpError,
  AutomasNetworkError,
  AutomasResponseError,
  AutomasTimeoutError,
  AutomasValidationError,
} from '../core/errors.js'
export { getSmsBalance } from './balance.js'
export { AutomasSmsError } from './batch.js'
export { createSmsClient, type SmsClient } from './client.js'
export { analyzeMessage, type MessageInfo } from './message.js'
export { normalizeMsisdn } from './msisdn.js'
export { sendSms } from './send.js'
export { sendManySms } from './send-many.js'
export { describeSmsStatus, SMS_STATUS, type SmsStatusCode } from './status.js'
export type {
  Balance,
  CallOptions,
  MessageResult,
  OutgoingMessage,
  SendInput,
  SendManyOptions,
  SendResult,
  SingleMessageSendResult,
  SmsOptions,
} from './types.js'
