import { getSmsBalance } from './balance.js'
import { resolveSmsConfig } from './config.js'
import { sendSms } from './send.js'
import { sendManySms } from './send-many.js'
import type {
  Balance,
  CallOptions,
  OutgoingMessage,
  SendInput,
  SendManyOptions,
  SendResult,
  SingleMessageSendResult,
  SmsOptions,
} from './types.js'

/** A configured SMS client. Its methods can be destructured and passed around. */
export interface SmsClient {
  /** Sends one message to one or many numbers. See {@link sendSms}. */
  send(input: SendInput): Promise<SingleMessageSendResult>
  /** Sends a different message to each number. See {@link sendManySms}. */
  sendMany(messages: readonly OutgoingMessage[], options?: SendManyOptions): Promise<SendResult>
  /** Reads the account balance. See {@link getSmsBalance}. */
  getBalance(options?: CallOptions): Promise<Balance>
}

/**
 * Creates an SMS client. Settings are validated immediately, so a missing API key fails at
 * startup instead of at the first message.
 *
 * @param options - Everything is optional when the `AUTOMAS_*` variables are set.
 * @throws {@link AutomasConfigError} when the API key is missing or a setting is invalid.
 *
 * @example Node.js or Bun
 * ```ts
 * const sms = createSmsClient()
 * await sms.send({ to: '01712345678', message: 'Your code is 1234' })
 * ```
 *
 * @example Cloudflare Workers
 * ```ts
 * const sms = createSmsClient({ env })
 * ```
 */
export function createSmsClient(options: SmsOptions = {}): SmsClient {
  resolveSmsConfig(options)
  return {
    send: (input) => sendSms(options, input),
    sendMany: (messages, callOptions) => sendManySms(options, messages, callOptions),
    getBalance: (callOptions) => getSmsBalance(options, callOptions),
  }
}
