/** How a message will be encoded and billed. */
export interface MessageInfo {
  /** `unicode` when the text contains any non-ASCII character, such as Bangla or emoji. */
  encoding: 'ascii' | 'unicode'
  /** Length in the units that count towards the limit. */
  length: number
  /** Estimated number of SMS parts. The Automas panel is authoritative for billing. */
  segments: number
  /** Whether the message does not fit in a single SMS. */
  long: boolean
}

// Characters that take two units in the GSM 7-bit alphabet.
const GSM_EXTENDED = /[\^{}\\[\]~|\f]/g
// biome-ignore lint/suspicious/noControlCharactersInRegex: the ASCII range starts at NUL.
const ASCII = /^[\x00-\x7f]*$/

/**
 * Inspects a message: encoding, length and number of parts.
 * Limits are 160 for ASCII and 70 for Unicode; parts of a long message hold 153 and 67.
 *
 * @param text - The message.
 * @param unicode - Forces the encoding instead of detecting it.
 *
 * @example
 * ```ts
 * analyzeMessage('আপনার কোড ১২৩৪') // { encoding: 'unicode', length: 14, segments: 1, long: false }
 * ```
 */
export function analyzeMessage(text: string, unicode?: boolean): MessageInfo {
  const isUnicode = unicode ?? !ASCII.test(text)
  const length = isUnicode ? text.length : text.length + (text.match(GSM_EXTENDED)?.length ?? 0)
  const [single, part] = isUnicode ? [70, 67] : [160, 153]
  const long = length > single
  return {
    encoding: isUnicode ? 'unicode' : 'ascii',
    length,
    segments: long ? Math.ceil(length / part) : 1,
    long,
  }
}
