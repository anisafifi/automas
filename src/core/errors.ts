/** Stable, machine-readable identifier carried by every {@link AutomasError}. */
export type AutomasErrorCode =
  'CONFIG' | 'VALIDATION' | 'NETWORK' | 'TIMEOUT' | 'HTTP' | 'RESPONSE' | 'API'

/**
 * Base class of every error thrown by this package.
 *
 * @example
 * ```ts
 * try {
 *   await sms.send({ to: '01712345678', message: 'Hello' })
 * } catch (error) {
 *   if (error instanceof AutomasError) console.error(error.code, error.message)
 * }
 * ```
 */
export class AutomasError extends Error {
  /** Category of the failure. */
  readonly code: AutomasErrorCode

  /**
   * `true` when the request may have reached Automas, so a message may have been sent.
   * Do not blindly retry a send when this is set, or the recipient may get it twice.
   */
  readonly deliveryUnknown: boolean

  constructor(
    code: AutomasErrorCode,
    message: string,
    options: { cause?: unknown; deliveryUnknown?: boolean } = {},
  ) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause })
    this.name = new.target.name
    this.code = code
    this.deliveryUnknown = options.deliveryUnknown ?? false
  }
}

/** A required setting, such as the API key or sender ID, is missing or invalid. */
export class AutomasConfigError extends AutomasError {
  constructor(message: string) {
    super('CONFIG', message)
  }
}

/** The input was rejected before any request was made. Nothing was sent. */
export class AutomasValidationError extends AutomasError {
  /** The offending values, for example the invalid phone numbers. */
  readonly invalid: readonly string[]

  constructor(message: string, invalid: readonly string[] = []) {
    super('VALIDATION', message)
    this.invalid = invalid
  }
}

/** The request failed in transit (DNS, TLS, connection reset and so on). */
export class AutomasNetworkError extends AutomasError {
  constructor(message: string, cause?: unknown) {
    super('NETWORK', message, { cause, deliveryUnknown: true })
  }
}

/** No complete response arrived within `timeoutMs`. */
export class AutomasTimeoutError extends AutomasError {
  constructor(timeoutMs: number) {
    super('TIMEOUT', `Automas did not respond within ${timeoutMs} ms`, { deliveryUnknown: true })
  }
}

/** Automas answered with a non-2xx HTTP status and no usable status code in the body. */
export class AutomasHttpError extends AutomasError {
  /** HTTP status of the response. */
  readonly status: number
  /** Parsed response body, or the raw text, with the API key redacted. */
  readonly body: unknown

  constructor(status: number, body: unknown) {
    super('HTTP', `Automas returned HTTP ${status}`, { deliveryUnknown: status >= 500 })
    this.status = status
    this.body = body
  }
}

/** Automas answered successfully, but the body does not match the documented format. */
export class AutomasResponseError extends AutomasError {
  /** Parsed response body, or the raw text, with the API key redacted. */
  readonly body: unknown

  constructor(message: string, body: unknown) {
    super('RESPONSE', message, { deliveryUnknown: true })
    this.body = body
  }
}

/** Automas processed the request and reported a non-zero status code. */
export class AutomasApiError extends AutomasError {
  /** Automas status code, for example `1000` for insufficient balance. */
  readonly statusCode: number | undefined
  /** Parsed response body with the API key redacted. */
  readonly body: unknown

  constructor(message: string, statusCode: number | undefined, body: unknown) {
    super('API', message)
    this.statusCode = statusCode
    this.body = body
  }
}
