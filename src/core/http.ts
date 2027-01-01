import type { CoreConfig } from './config.js'
import { AutomasNetworkError, AutomasTimeoutError } from './errors.js'

/** Description of a single HTTP call. */
export interface HttpRequest {
  path: string
  /** Query string parameters. */
  query?: Record<string, string>
  /** JSON body. Its presence makes the request a `POST`. */
  json?: unknown
  /** Caller's cancellation signal. */
  signal?: AbortSignal | undefined
}

/** Response with its body already read. */
export interface HttpResult {
  status: number
  ok: boolean
  /** Parsed JSON, or the raw text when the body is not JSON. */
  body: unknown
}

/**
 * Performs one request. The API key is removed from everything that comes back,
 * including error causes, because some runtimes put the full URL in error messages.
 *
 * @throws {@link AutomasTimeoutError} or {@link AutomasNetworkError}. If the caller's signal
 * aborts, its reason is thrown unchanged.
 */
export async function request(config: CoreConfig, req: HttpRequest): Promise<HttpResult> {
  req.signal?.throwIfAborted()

  const url = new URL(config.baseUrl + req.path)
  for (const [key, value] of Object.entries(req.query ?? {})) url.searchParams.set(key, value)

  const timeout = AbortSignal.timeout(config.timeoutMs)
  const init: RequestInit = {
    method: req.json === undefined ? 'GET' : 'POST',
    signal: req.signal ? AbortSignal.any([req.signal, timeout]) : timeout,
    headers:
      req.json === undefined
        ? { accept: 'application/json' }
        : { accept: 'application/json', 'content-type': 'application/json' },
  }
  if (req.json !== undefined) init.body = JSON.stringify(req.json)

  config.logger.debug?.('automas: request', { method: init.method, path: req.path })

  let status: number
  let ok: boolean
  let text: string
  try {
    const response = await config.fetch(url.toString(), init)
    status = response.status
    ok = response.ok
    text = await response.text()
  } catch (error) {
    if (req.signal?.aborted) throw req.signal.reason
    if (timeout.aborted) throw new AutomasTimeoutError(config.timeoutMs)
    const detail = error instanceof Error ? error.message : String(error)
    throw new AutomasNetworkError(
      'Could not complete the request to Automas',
      new Error(redact(detail, config.apiKey)),
    )
  }

  config.logger.debug?.('automas: response', { path: req.path, status })
  return { status, ok, body: parseBody(redact(text, config.apiKey)) }
}

function redact(text: string, secret: string): string {
  // Real keys are longer; replacing a very short string would corrupt unrelated text.
  if (secret.length < 6) return text
  return text.replaceAll(secret, '[redacted]').replaceAll(encodeURIComponent(secret), '[redacted]')
}

function parseBody(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}
