import { vi } from 'vitest'

import type { FetchLike } from '../src/core/config.js'

/** A fake `fetch` that replays the given bodies in order; the last one repeats. */
export function mockFetch(...replies: Array<unknown | Error | Response>) {
  let call = 0
  return vi.fn<FetchLike>(async () => {
    const reply = replies[Math.min(call++, replies.length - 1)]
    if (reply instanceof Error) throw reply
    if (reply instanceof Response) return reply.clone()
    return new Response(typeof reply === 'string' ? reply : JSON.stringify(reply))
  })
}

export const ok = (...numbers: string[]) => ({
  response: numbers.map((msisdn, i) => ({ status: 0, id: 100 + i, msisdn })),
})

export const base = { apiKey: 'test-key', senderId: 'TESTSENDER' }

export function callOf(fetch: ReturnType<typeof mockFetch>, index = 0) {
  const [url, init] = fetch.mock.calls[index] as [string, RequestInit]
  return {
    url: new URL(url),
    init,
    json: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
  }
}
