/**
 * Shared building blocks of the `automas` package: errors and configuration types.
 *
 * Services live in their own entry points so that you only load what you use.
 * SMS is in {@link https://anisafifi.github.io/automas/guide/getting-started | `automas/sms`}.
 *
 * @packageDocumentation
 */
export type { AutomasOptions, Env, FetchLike, Logger } from './core/config.js'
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
} from './core/errors.js'
