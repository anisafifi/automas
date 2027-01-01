import type { AutomasOptions } from '../core/config.js'
import type { AutomasError } from '../core/errors.js'
import type { MessageInfo } from './message.js'

/** Settings for the SMS service. */
export interface SmsOptions extends AutomasOptions {
  /** Approved sender ID. Defaults to the `AUTOMAS_SENDER_ID` environment variable. */
  senderId?: string
  /**
   * Which Automas endpoint `send` uses.
   *
   * - `auto` (default): JSON (`/smsapiv4`) for short ASCII and scheduled messages, query string
   *   (`/smsapiv3`) for Unicode and long messages, which are only fully documented there.
   * - `json`: always `/smsapiv4`. Keeps the API key out of the URL.
   * - `query`: always `/smsapiv3`, except for scheduled messages.
   */
  transport?: 'auto' | 'json' | 'query'
  /** Maximum recipients per HTTP request. Larger lists are split. Defaults to `100`. */
  batchSize?: number
}

/** Options that apply to one call. */
export interface CallOptions {
  /** Cancels the call. */
  signal?: AbortSignal
}

/** Input of `send`. */
export interface SendInput extends CallOptions {
  /** One number or a list. Duplicates are sent once. */
  to: string | readonly string[]
  /** Message text. Bangla and emoji are detected automatically. */
  message: string
  /** Overrides the configured sender ID. */
  senderId?: string
  /** Forces Unicode on or off instead of detecting it. */
  unicode?: boolean
  /**
   * Passed to Automas as `scheduledDateTime`. The API documentation does not specify a format
   * or timezone, so confirm both with Automas before relying on this.
   */
  scheduledAt?: string
}

/** One entry of `sendMany`. */
export interface OutgoingMessage {
  to: string
  message: string
  /** Your reference, returned as `clientId`. A unique positive integer; assigned if omitted. */
  id?: number
}

/** Options of `sendMany`. */
export interface SendManyOptions extends CallOptions {
  /** Overrides the configured sender ID. */
  senderId?: string
}

/** Outcome for one recipient. */
export interface MessageResult {
  /** Recipient in `8801XXXXXXXXX` form. */
  to: string
  /** `true` when Automas accepted the message. This is not a delivery receipt. */
  ok: boolean
  /** Automas status code. Absent when Automas gave no answer for this recipient. */
  statusCode?: number
  /** Meaning of the status. */
  status: string
  /** Message ID assigned by Automas. */
  id?: number | string
  /** Your reference (`sendMany` only). */
  clientId?: number
}

/** Outcome of `send` or `sendMany`. */
export interface SendResult {
  /** `true` only when every recipient was accepted. */
  ok: boolean
  accepted: number
  failed: number
  /** One entry per recipient, in the order requested. */
  messages: MessageResult[]
  /** Response bodies exactly as Automas returned them, one per HTTP request. */
  raw: unknown[]
  /** Set when a later batch failed after earlier messages had already been accepted. */
  error?: AutomasError
}

/** Result of `send`, with information about the text. */
export interface SingleMessageSendResult extends SendResult {
  info: MessageInfo
}

/** Account balance. */
export interface Balance {
  /** Balance as a number, in the account's currency. */
  balance: number
  /** Response body exactly as Automas returned it. */
  raw: unknown
}
