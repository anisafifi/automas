/** Status codes documented by the Automas SMS API, with their meanings. */
export const SMS_STATUS = Object.freeze({
  0: 'Success',
  101: 'Invalid Message Length',
  102: 'Sender Not Valid',
  103: 'Authentication Failed',
  104: 'Invalid User',
  105: 'Invalid MSISDN',
  106: 'Incorrect API Key',
  107: 'User Account Suspended',
  108: 'IP Address Not Allowed',
  109: 'API Access Not Allowed',
  110: 'Do Not Disturb (DND)',
  111: 'Spam Word Detected in Message',
  1000: 'Insufficient Balance',
  2000: 'Destination Provider Unavailable',
  2300: 'Destination Route Issue',
  2400: 'Destination Route Not Permitted',
  3000: 'Destination Provider Unavailable',
  3300: 'System Error',
  4000: 'Destination Provider Unavailable',
} as const)

/** A status code listed in the Automas documentation. */
export type SmsStatusCode = keyof typeof SMS_STATUS

/** Codes that apply to the whole account, so sending further batches cannot succeed. */
const ACCOUNT_CODES = new Set([102, 103, 104, 106, 107, 108, 109, 1000])

/**
 * Returns the meaning of a status code.
 *
 * @example
 * ```ts
 * describeSmsStatus(1000) // 'Insufficient Balance'
 * ```
 */
export function describeSmsStatus(code: number): string {
  return (SMS_STATUS as Record<number, string>)[code] ?? `Unknown status ${code}`
}

/** Whether a status code means the account or sender itself is the problem. */
export function isAccountStatus(code: number | undefined): boolean {
  return code !== undefined && ACCOUNT_CODES.has(code)
}
