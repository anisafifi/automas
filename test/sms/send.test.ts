import { describe, expect, it } from 'vitest'

import {
  AutomasConfigError,
  AutomasHttpError,
  AutomasNetworkError,
  AutomasResponseError,
  AutomasSmsError,
  AutomasTimeoutError,
  AutomasValidationError,
  createSmsClient,
  sendSms,
} from '../../src/sms/index.js'
import { base, callOf, mockFetch, ok } from '../helpers.js'

const A = '8801712345678'
const B = '8801812345678'

describe('send', () => {
  it('uses the JSON endpoint for short ASCII, keeping the key out of the URL', async () => {
    const fetch = mockFetch(ok(A))
    const result = await sendSms({ ...base, fetch }, { to: '01712345678', message: 'Hi' })

    const { url, init, json } = callOf(fetch)
    expect(url.href).toBe('https://api.automas.com.bd/smsapiv4')
    expect(init.method).toBe('POST')
    expect(json).toEqual({
      api_key: 'test-key',
      senderid: 'TESTSENDER',
      type: 'text',
      scheduledDateTime: '',
      msg: 'Hi',
      contacts: A,
    })
    expect(result).toMatchObject({ ok: true, accepted: 1, failed: 0 })
    expect(result.messages[0]).toMatchObject({ to: A, id: 100, statusCode: 0, status: 'Success' })
  })

  // Seen on the live /smsapiv4: no `response` wrapper, unlike the documentation.
  it.each(['json', 'query'] as const)('accepts a bare array reply (%s)', async (transport) => {
    const fetch = mockFetch([{ status: 0, id: 16765352, msisdn: A }])
    const result = await sendSms({ ...base, fetch, transport }, { to: A, message: 'Hi' })
    expect(result).toMatchObject({ ok: true, accepted: 1 })
    expect(result.messages[0]).toMatchObject({ id: 16765352, statusCode: 0 })
  })

  it('still reports a rejection sent as a bare array', async () => {
    const fetch = mockFetch([{ status: 1000 }])
    await expect(sendSms({ ...base, fetch }, { to: A, message: 'Hi' })).rejects.toMatchObject({
      statusCode: 1000,
    })
  })

  it('uses the query endpoint with smsformat=8 for Bangla', async () => {
    const fetch = mockFetch(ok(A))
    await sendSms({ ...base, fetch }, { to: A, message: 'হ্যালো' })

    const { url, init } = callOf(fetch)
    expect(url.pathname).toBe('/smsapiv3')
    expect(init.method).toBe('GET')
    expect(url.searchParams.get('smstext')).toBe('হ্যালো')
    expect(url.searchParams.get('smsformat')).toBe('8')
    expect(url.searchParams.has('type')).toBe(false)
  })

  it('marks long messages', async () => {
    const fetch = mockFetch(ok(A))
    const result = await sendSms({ ...base, fetch }, { to: A, message: 'a'.repeat(161) })
    expect(callOf(fetch).url.searchParams.get('type')).toBe('long')
    expect(result.info.segments).toBe(2)
  })

  it('joins bulk numbers with "+" for JSON and "," for query, without duplicates', async () => {
    const fetch = mockFetch(ok(A, B))
    const input = { to: [A, '+880 1812-345678', '01712345678'], message: 'Hi' }
    await sendSms({ ...base, fetch }, input)
    await sendSms({ ...base, fetch, transport: 'query' }, input)

    expect(callOf(fetch, 0).json.contacts).toBe(`${A}+${B}`)
    expect(callOf(fetch, 1).url.searchParams.get('msisdn')).toBe(`${A},${B}`)
  })

  it('sends scheduled messages through JSON even with transport "query"', async () => {
    const fetch = mockFetch(ok(A))
    await sendSms(
      { ...base, fetch, transport: 'query' },
      { to: A, message: 'Hi', scheduledAt: '2027-01-02 10:00:00' },
    )
    expect(callOf(fetch).json.scheduledDateTime).toBe('2027-01-02 10:00:00')
  })

  it('rejects bad input before any request', async () => {
    const fetch = mockFetch(ok(A))
    const options = { ...base, fetch }
    await expect(sendSms(options, { to: [A, '123'], message: 'Hi' })).rejects.toMatchObject({
      invalid: ['123'],
    })
    await expect(sendSms(options, { to: [], message: 'Hi' })).rejects.toThrow(
      AutomasValidationError,
    )
    await expect(sendSms(options, { to: A, message: '  ' })).rejects.toThrow(AutomasValidationError)
    await expect(sendSms({ apiKey: 'k', env: {}, fetch }, { to: A, message: 'x' })).rejects.toThrow(
      AutomasConfigError,
    )
    expect(fetch).not.toHaveBeenCalled()
  })

  it('reports partial failure without throwing', async () => {
    const fetch = mockFetch({
      response: [
        { status: 0, id: 1, msisdn: A },
        { status: '110', id: 2, msisdn: B },
      ],
    })
    const result = await sendSms({ ...base, fetch }, { to: [A, B], message: 'Hi' })
    expect(result).toMatchObject({ ok: false, accepted: 1, failed: 1 })
    expect(result.messages[1]).toMatchObject({ statusCode: 110, status: 'Do Not Disturb (DND)' })
  })

  it('does not assume success for a recipient missing from the response', async () => {
    const fetch = mockFetch(ok(A))
    const result = await sendSms({ ...base, fetch }, { to: [A, B], message: 'Hi' })
    expect(result.messages[1]).toMatchObject({ to: B, ok: false })
    expect(result.messages[1]?.statusCode).toBeUndefined()
  })

  it.each([
    ['list entry', { response: [{ status: 106 }] }],
    ['object', { response: { status: 106 } }],
    ['bare number', { response: 106 }],
    ['top level', { status: '106' }],
  ])('applies an account error to everyone (%s)', async (_, body) => {
    const fetch = mockFetch(body)
    const error = await sendSms(
      { ...base, fetch, batchSize: 1 },
      { to: [A, B], message: 'Hi' },
    ).catch((e) => e)

    expect(error).toBeInstanceOf(AutomasSmsError)
    expect(error.statusCode).toBe(106)
    expect(error.result.failed).toBe(2)
    expect(fetch).toHaveBeenCalledTimes(1) // later batches are not attempted
  })

  it('keeps earlier successes when a later batch fails, and never retries', async () => {
    const fetch = mockFetch(ok(A), new TypeError('socket hang up'))
    const result = await sendSms(
      { ...base, fetch, batchSize: 1 },
      { to: [A, B, '01912345678'], message: 'Hi' },
    )
    expect(result).toMatchObject({ ok: false, accepted: 1, failed: 2 })
    expect(result.error?.deliveryUnknown).toBe(true)
    expect(result.messages.map((m) => m.status)).toEqual([
      'Success',
      'Delivery unknown',
      'Not sent',
    ])
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('throws typed errors for transport problems', async () => {
    const send = (fetch: ReturnType<typeof mockFetch>) =>
      sendSms({ ...base, fetch }, { to: A, message: 'Hi' })

    await expect(send(mockFetch(new TypeError('boom')))).rejects.toThrow(AutomasNetworkError)
    await expect(send(mockFetch(new Response('oops', { status: 502 })))).rejects.toThrow(
      AutomasHttpError,
    )
    await expect(send(mockFetch('<html>'))).rejects.toThrow(AutomasResponseError)
  })

  // Seen live: the server crashed while writing its reply, so the message may have gone out.
  it.each([500, 200])(
    'treats a server error page as unknown delivery (HTTP %i)',
    async (status) => {
      const page = [
        { status: 500, error: 'Internal Server Error', message: 'x', path: '/smsapiv4' },
      ]
      const fetch = mockFetch(new Response(JSON.stringify(page), { status }))
      const error = await sendSms({ ...base, fetch }, { to: A, message: 'Hi' }).catch((e) => e)
      expect(error).toBeInstanceOf(status === 500 ? AutomasHttpError : AutomasResponseError)
      expect(error.deliveryUnknown).toBe(true)
    },
  )

  it('times out', async () => {
    const hang = (_: string, init: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(init.signal?.reason))
      })
    await expect(
      sendSms({ ...base, fetch: hang, timeoutMs: 10 }, { to: A, message: 'Hi' }),
    ).rejects.toThrow(AutomasTimeoutError)
  })

  it('honors the caller signal before sending', async () => {
    const fetch = mockFetch(ok(A))
    await expect(
      sendSms({ ...base, fetch }, { to: A, message: 'Hi', signal: AbortSignal.abort('stop') }),
    ).rejects.toBe('stop')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('never exposes the API key in errors', async () => {
    const apiKey = 'secret key+1'
    const leaky = mockFetch(new TypeError(`failed: ?apikey=${encodeURIComponent(apiKey)}`))
    const echo = mockFetch(new Response(`bad key ${apiKey}`, { status: 500 }))
    for (const fetch of [leaky, echo]) {
      const error = await sendSms({ ...base, apiKey, fetch }, { to: A, message: 'হাই' }).catch(
        (e) => e,
      )
      const dump = `${error.message} ${error.cause?.message} ${JSON.stringify(error.body)}`
      expect(dump).not.toContain('secret')
    }
  })
})

describe('createSmsClient', () => {
  it('reads settings from env and works when destructured', async () => {
    const fetch = mockFetch(ok(A))
    const { send } = createSmsClient({
      env: { AUTOMAS_API_KEY: 'from-env', AUTOMAS_SENDER_ID: 'ENVSENDER' },
      fetch,
    })
    await send({ to: A, message: 'Hi' })
    expect(callOf(fetch).json).toMatchObject({ api_key: 'from-env', senderid: 'ENVSENDER' })
  })

  it('fails fast on invalid settings', () => {
    expect(() => createSmsClient({ env: {} })).toThrow(AutomasConfigError)
    expect(() => createSmsClient({ apiKey: 'k', baseUrl: 'http://example.com' })).toThrow('HTTPS')
    expect(() => createSmsClient({ apiKey: 'k', batchSize: 0 })).toThrow(AutomasConfigError)
    expect(() => createSmsClient({ apiKey: 'k', timeoutMs: -1 })).toThrow(AutomasConfigError)
    expect(() => createSmsClient({ apiKey: 'k', baseUrl: 'http://localhost:8787' })).not.toThrow()
  })
})
