import { AutomasHttpError, AutomasResponseError } from '../core/errors.js'
import type { HttpResult } from '../core/http.js'
import { normalizeMsisdn } from './msisdn.js'
import { describeSmsStatus } from './status.js'
import type { MessageResult } from './types.js'

/** A recipient we expect an answer for. */
export interface Recipient {
  to: string
  clientId?: number
}

interface Entry {
  status: number
  id: number | string | undefined
  cid: number | undefined
  msisdn: string | undefined
}

/**
 * Turns an Automas send response into one result per recipient.
 * Handles the single-send (`id`) and dynamic-send (`cid`, `sid`) shapes.
 */
export function toMessageResults(
  response: HttpResult,
  recipients: readonly Recipient[],
): MessageResult[] {
  const entries = readEntries(response.body)
  if (!entries) {
    if (!response.ok) throw new AutomasHttpError(response.status, response.body)
    throw new AutomasResponseError('Unrecognized response from Automas', response.body)
  }

  // An account-level failure is reported once, without a number: it applies to everyone.
  const [first] = entries
  const global =
    entries.length === 1 && first && first.status !== 0 && !first.msisdn && first.cid === undefined
      ? first
      : undefined

  const unused = new Set(entries)
  return recipients.map((recipient) => {
    const entry = global ?? findEntry(unused, recipient)
    if (entry) unused.delete(entry)

    const result: MessageResult = {
      to: recipient.to,
      ok: entry?.status === 0,
      status: entry ? describeSmsStatus(entry.status) : 'No status returned for this recipient',
    }
    if (entry) result.statusCode = entry.status
    if (entry?.id !== undefined) result.id = entry.id
    if (recipient.clientId !== undefined) result.clientId = recipient.clientId
    return result
  })
}

function findEntry(entries: Set<Entry>, recipient: Recipient): Entry | undefined {
  for (const entry of entries) {
    if (recipient.clientId !== undefined && entry.cid !== undefined) {
      if (entry.cid === recipient.clientId) return entry
    } else if (entry.msisdn && normalizeMsisdn(entry.msisdn) === recipient.to) {
      return entry
    }
  }
  return undefined
}

/**
 * Reads the bare array the live `/smsapiv4` returns, the documented `{ response: [...] }`, and
 * the undocumented error shapes a gateway may use:
 * `{ response: { status } }`, `{ response: 103 }`, `{ status: 103 }`.
 */
function readEntries(body: unknown): Entry[] | undefined {
  let list: unknown[]
  if (Array.isArray(body)) list = body
  else if (isRecord(body)) {
    const inner = 'response' in body ? body.response : body
    list = Array.isArray(inner) ? inner : [isRecord(inner) ? inner : { status: inner }]
  } else return undefined

  const entries: Entry[] = []
  for (const item of list) {
    if (!isRecord(item)) return undefined
    const status = toInteger(item.status)
    if (status === undefined) return undefined
    const id = item.sid ?? item.id
    entries.push({
      status,
      id: typeof id === 'number' || typeof id === 'string' ? id : undefined,
      cid: toInteger(item.cid),
      msisdn: typeof item.msisdn === 'string' ? item.msisdn : undefined,
    })
  }
  return entries.length > 0 ? entries : undefined
}

/** Accepts `103` and `"103"`. */
export function toInteger(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isInteger(value) ? value : undefined
  return typeof value === 'string' && /^\d+$/.test(value.trim()) ? Number(value) : undefined
}

/** Narrows to a plain object. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
