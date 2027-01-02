import { describe, expect, it } from 'vitest'

import {
  AutomasApiError,
  AutomasHttpError,
  AutomasResponseError,
  analyzeMessage,
  describeSmsStatus,
  getSmsBalance,
  normalizeMsisdn,
  sendManySms,
} from '../../src/sms/index.js'
import { base, callOf, mockFetch } from '../helpers.js'

describe('sendMany', () => {
  const A = '8801712345678'
  const B = '8801812345678'
  const accepted = (msisdn: string, id: number) => [{ status: 0, id, msisdn }]
  const two = [
    { to: '01712345678', message: 'one' },
    { to: '01812345678', message: 'দুই' },
  ]

  it('sends one request per message, choosing the endpoint for each', async () => {
    const fetch = mockFetch(accepted(A, 11), accepted(B, 12))
    const result = await sendManySms({ ...base, fetch }, two)

    expect(callOf(fetch, 0).url.pathname).toBe('/smsapiv4')
    expect(callOf(fetch, 0).json).toMatchObject({ msg: 'one', contacts: A })
    expect(callOf(fetch, 1).url.pathname).toBe('/smsapiv3')
    expect(callOf(fetch, 1).url.searchParams.get('smsformat')).toBe('8')
    expect(result.messages.map((m) => [m.clientId, m.id])).toEqual([
      [1, 11],
      [2, 12],
    ])
  })

  it('assigns IDs that do not collide with yours', async () => {
    const fetch = mockFetch(accepted(A, 11), accepted(B, 12))
    const result = await sendManySms({ ...base, fetch }, [
      { to: A, message: 'one' },
      { to: B, message: 'two', id: 1 },
    ])
    expect(result.messages.map((m) => m.clientId)).toEqual([2, 1])
  })

  it('stops after a failure in transit and reports what was sent', async () => {
    const fetch = mockFetch(accepted(A, 11), new TypeError('reset'))
    const result = await sendManySms({ ...base, fetch }, [...two, { to: A, message: 'three' }])
    expect(result.messages.map((m) => m.status)).toEqual([
      'Success',
      'Delivery unknown',
      'Not sent',
    ])
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('rejects repeated or invalid IDs', async () => {
    const fetch = mockFetch(accepted(A, 1))
    const message = { to: A, message: 'x' }
    for (const ids of [[5, 5], [0], [1.5]]) {
      await expect(
        sendManySms(
          { ...base, fetch },
          ids.map((id) => ({ ...message, id })),
        ),
      ).rejects.toThrow('unique positive integer')
    }
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('getBalance', () => {
  it('parses the balance and needs no sender ID', async () => {
    const fetch = mockFetch({ response: '1,234.50' })
    await expect(getSmsBalance({ apiKey: 'test-key', fetch })).resolves.toMatchObject({
      balance: 1234.5,
    })
    expect(callOf(fetch).url.searchParams.get('apikey')).toBe('test-key')
  })

  it.each([{ response: '106' }, { response: [{ status: 106 }] }, { status: 106 }])(
    'reads %j as an API error',
    async (body) => {
      const error = await getSmsBalance({ ...base, fetch: mockFetch(body) }).catch((e) => e)
      expect(error).toBeInstanceOf(AutomasApiError)
      expect(error.statusCode).toBe(106)
    },
  )

  it('rejects an unreadable body', async () => {
    await expect(getSmsBalance({ ...base, fetch: mockFetch({ response: '' }) })).rejects.toThrow(
      AutomasResponseError,
    )
  })

  it('never reports an uncertain delivery, since nothing is sent', async () => {
    for (const reply of [new TypeError('reset'), { response: '' }]) {
      const error = await getSmsBalance({ ...base, fetch: mockFetch(reply) }).catch((e) => e)
      expect(error.deliveryUnknown).toBe(false)
    }
  })

  it('reads a server error page as HTTP, not as an Automas code', async () => {
    const page = { status: 500, error: 'Internal Server Error', path: '/getbalancev3' }
    const fetch = mockFetch(new Response(JSON.stringify(page), { status: 500 }))
    await expect(getSmsBalance({ ...base, fetch })).rejects.toThrow(AutomasHttpError)
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('retries transient failures', async () => {
    const fetch = mockFetch(new TypeError('reset'), { response: '10.00' })
    await expect(getSmsBalance({ ...base, fetch })).resolves.toMatchObject({ balance: 10 })
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})

describe('helpers', () => {
  it.each(['01712345678', '8801712345678', '+880 (17) 1234-5678', '008801712345678'])(
    'normalizes %s',
    (input) => expect(normalizeMsisdn(input)).toBe('8801712345678'),
  )

  it.each(['', '0171234567', '01212345678', '+14155552671', '01712345678x'])(
    'rejects "%s"',
    (input) => expect(normalizeMsisdn(input)).toBeUndefined(),
  )

  it.each([
    ['a'.repeat(160), 'ascii', 1],
    ['a'.repeat(161), 'ascii', 2],
    [`${'a'.repeat(159)}€`, 'unicode', 3],
    [`${'a'.repeat(159)}[`, 'ascii', 2],
    ['ক'.repeat(70), 'unicode', 1],
    ['ক'.repeat(71), 'unicode', 2],
  ])('analyzes case %#', (text, encoding, segments) => {
    expect(analyzeMessage(text)).toMatchObject({ encoding, segments })
  })

  it('describes status codes', () => {
    expect(describeSmsStatus(1000)).toBe('Insufficient Balance')
    expect(describeSmsStatus(42)).toBe('Unknown status 42')
  })
})
