import { AutomasConfigError } from './errors.js'

/** Environment bindings, for example Cloudflare Workers `env` or Node.js `process.env`. */
export type Env = Record<string, unknown>

/** The subset of the Fetch API this package uses. */
export type FetchLike = (url: string, init: RequestInit) => Promise<Response>

/** Optional logger. `console` satisfies this shape. Secrets and message text are never logged. */
export interface Logger {
  debug?(message: string, data?: Record<string, unknown>): void
  warn?(message: string, data?: Record<string, unknown>): void
}

/** Options shared by every Automas service. All of them are optional. */
export interface AutomasOptions {
  /** API key from the Automas panel. Defaults to the `AUTOMAS_API_KEY` environment variable. */
  apiKey?: string
  /**
   * Environment to read `AUTOMAS_*` variables from. Defaults to `process.env` where it exists.
   * On Cloudflare Workers, pass the `env` argument of your handler.
   */
  env?: Env | object
  /**
   * API origin. Defaults to `AUTOMAS_BASE_URL`, then `https://api.automas.com.bd`.
   * Must use HTTPS, except for `localhost`.
   */
  baseUrl?: string
  /** Time limit per HTTP request in milliseconds. Defaults to `15000`. */
  timeoutMs?: number
  /** Custom `fetch`, for tests, proxies or instrumentation. Defaults to the global `fetch`. */
  fetch?: FetchLike
  /** Receives diagnostic messages. Silent by default. */
  logger?: Logger
}

/** Fully resolved settings used for a request. */
export interface CoreConfig {
  apiKey: string
  baseUrl: string
  timeoutMs: number
  fetch: FetchLike
  logger: Logger
}

const DEFAULT_BASE_URL = 'https://api.automas.com.bd'
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

/** Reads a string variable from `env`, falling back to `process.env` where available. */
export function readEnv(env: Env | object | undefined, name: string): string | undefined {
  const source =
    (env as Env | undefined) ?? (globalThis as { process?: { env?: Env } }).process?.env
  const value = source?.[name]
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined
}

/**
 * Applies defaults and validates the shared options.
 *
 * @throws {@link AutomasConfigError} when the API key is missing or a value is invalid.
 */
export function resolveCoreConfig(options: AutomasOptions): CoreConfig {
  const apiKey = options.apiKey?.trim() || readEnv(options.env, 'AUTOMAS_API_KEY')
  if (!apiKey) {
    throw new AutomasConfigError('Missing API key: pass `apiKey` or set AUTOMAS_API_KEY')
  }

  const timeoutMs = options.timeoutMs ?? 15_000
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new AutomasConfigError('`timeoutMs` must be a positive number')
  }

  const baseUrl = (
    options.baseUrl ??
    readEnv(options.env, 'AUTOMAS_BASE_URL') ??
    DEFAULT_BASE_URL
  ).replace(/\/+$/, '')
  let url: URL
  try {
    url = new URL(baseUrl)
  } catch {
    throw new AutomasConfigError('`baseUrl` is not a valid URL')
  }
  if (url.protocol !== 'https:' && !LOCAL_HOSTS.has(url.hostname)) {
    throw new AutomasConfigError(
      '`baseUrl` must use HTTPS so the API key is not sent in clear text',
    )
  }

  return {
    apiKey,
    baseUrl,
    timeoutMs,
    // Wrapped so that Workers does not throw "Illegal invocation" on a detached fetch.
    fetch: options.fetch ?? ((input, init) => fetch(input, init)),
    logger: options.logger ?? {},
  }
}
