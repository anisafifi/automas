import { AutomasValidationError } from '../core/errors.js'

const LOCAL = /^01[3-9]\d{8}$/
const INTERNATIONAL = /^8801[3-9]\d{8}$/

/**
 * Converts a Bangladeshi mobile number to the `8801XXXXXXXXX` form.
 * Accepts `01…`, `8801…`, `+8801…` and `008801…`, with spaces, dashes, dots or brackets.
 *
 * @returns The normalized number, or `undefined` when it is not a Bangladeshi mobile number.
 *
 * @example
 * ```ts
 * normalizeMsisdn('+880 1712-345678') // '8801712345678'
 * normalizeMsisdn('12345')            // undefined
 * ```
 */
export function normalizeMsisdn(input: string): string | undefined {
  let digits = input.replace(/[\s\-.()]/g, '')
  if (digits.startsWith('+')) digits = digits.slice(1)
  else if (digits.startsWith('00')) digits = digits.slice(2)

  if (LOCAL.test(digits)) return `88${digits}`
  return INTERNATIONAL.test(digits) ? digits : undefined
}

/**
 * Normalizes a list of numbers, failing as a whole if any of them is invalid.
 *
 * @throws {@link AutomasValidationError} listing every invalid number.
 */
export function normalizeAll(numbers: readonly string[]): string[] {
  if (numbers.length === 0) throw new AutomasValidationError('At least one recipient is required')

  const invalid: string[] = []
  const valid: string[] = []
  for (const number of numbers) {
    const normalized = normalizeMsisdn(number)
    if (normalized) valid.push(normalized)
    else invalid.push(number)
  }
  if (invalid.length > 0) {
    throw new AutomasValidationError(
      `${invalid.length} invalid Bangladeshi mobile number(s); nothing was sent`,
      invalid,
    )
  }
  return valid
}
