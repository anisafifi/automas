import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { beforeEach, describe, expect, it } from 'vitest'

import type { CliContext, Prompter } from '../../src/cli/context.js'
import { run } from '../../src/cli/program.js'
import { parseCsv } from '../../src/cli/recipients.js'
import { callOf, mockFetch, ok } from '../helpers.js'

const A = '8801712345678'
const B = '8801812345678'
let directory: string

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'automas-'))
})

const file = (name: string, content: string) => {
  const path = join(directory, name)
  writeFileSync(path, content)
  return path
}

function setup(options: { answers?: unknown[]; replies?: unknown[]; env?: object } = {}) {
  const out: string[] = []
  const err: string[] = []
  const answers = [...(options.answers ?? [])]
  const next = async <T>() => answers.shift() as T
  const prompt: Prompter = {
    intro: () => {},
    outro: () => {},
    text: () => next(),
    password: () => next(),
    confirm: () => next(),
    select: () => next(),
  }
  const fetch = mockFetch(...(options.replies ?? [ok(A)]))
  const ctx: CliContext = {
    env: {
      AUTOMAS_CONFIG: join(directory, 'config.json'),
      AUTOMAS_API_KEY: 'test-key',
      AUTOMAS_SENDER_ID: 'SENDER',
      ...options.env,
    },
    interactive: options.answers !== undefined,
    stdout: (t) => out.push(t),
    stderr: (t) => err.push(t),
    prompt,
    fetch,
  }
  return { ctx, fetch, out, err, text: () => [...out, ...err].join('\n') }
}

const SEND = ['sms', 'send', '--to', '01712345678', '-m', 'Hi']

describe('send', () => {
  it('sends with --yes', async () => {
    const t = setup()
    expect(await run([...SEND, '-y'], t.ctx)).toBe(0)
    expect(callOf(t.fetch).json).toMatchObject({ contacts: A, senderid: 'SENDER' })
    expect(t.text()).toContain('1 accepted')
  })

  it('refuses to send unconfirmed when it cannot prompt', async () => {
    const t = setup()
    expect(await run(SEND, t.ctx)).toBe(2)
    expect(await run([...SEND, '--json'], t.ctx)).toBe(2)
    expect(t.fetch).not.toHaveBeenCalled()
  })

  it('prompts for what is missing', async () => {
    const t = setup({ answers: ['01712345678', 'Hello', true] })
    expect(await run(['sms', 'send'], t.ctx)).toBe(0)
    expect(callOf(t.fetch).json.msg).toBe('Hello')
  })

  it('sends nothing when declined', async () => {
    const t = setup({ answers: [false] })
    expect(await run(SEND, t.ctx)).toBe(130)
    expect(t.fetch).not.toHaveBeenCalled()
  })

  it('dry run needs no credentials', async () => {
    const t = setup({ env: { AUTOMAS_API_KEY: '' } })
    expect(await run([...SEND, '--dry-run', '--json'], t.ctx)).toBe(0)
    expect(JSON.parse(t.out[0] as string)).toMatchObject({ dryRun: true, recipients: [A] })
    expect(t.fetch).not.toHaveBeenCalled()
  })

  it('combines --to and --to-file', async () => {
    const t = setup({ replies: [ok(A, B)] })
    const list = file('numbers.txt', '# team\n01812345678\n')
    expect(await run([...SEND, '--to-file', list, '-y'], t.ctx)).toBe(0)
    expect(callOf(t.fetch).json.contacts).toBe(`${A}+${B}`)
  })

  it.each([
    ['partial failure', { response: [{ status: 0, id: 1, msisdn: A }] }, 3],
    ['rejection', { response: [{ status: 1000 }] }, 1],
  ])('exit code for %s', async (_, reply, code) => {
    const t = setup({ replies: [reply] })
    expect(await run([...SEND, '--to', '01812345678', '-y'], t.ctx)).toBe(code)
  })

  it('warns when delivery is unknown', async () => {
    const t = setup({ replies: [new TypeError('reset')] })
    expect(await run([...SEND, '-y'], t.ctx)).toBe(4)
    expect(t.text()).toContain('before resending')
  })

  it('shows an unrecognized reply, without the API key', async () => {
    const t = setup({ replies: ['odd reply for test-key'] })
    expect(await run([...SEND, '-y'], t.ctx)).toBe(4)
    expect(t.text()).toContain('Automas replied: "odd reply for [redacted]"')
  })

  it('names invalid numbers', async () => {
    const t = setup()
    expect(await run(['sms', 'send', '-t', '123', '-m', 'x', '-y'], t.ctx)).toBe(2)
    expect(t.text()).toContain('123')
  })
})

describe('send-many', () => {
  const reply = [{ status: 0, id: 1, msisdn: A }]

  it('reads CSV with a byte order mark and quoted text', async () => {
    const path = file('m.csv', '\uFEFFto,message,id\r\n01712345678,"Hi, ""Rahim""",7\r\n')
    const t = setup({ replies: [reply] })
    expect(await run(['sms', 'send-many', path, '-y'], t.ctx)).toBe(0)
    expect(callOf(t.fetch).json).toMatchObject({ contacts: A, msg: 'Hi, "Rahim"' })
    expect(t.text()).toContain('ref 7')
  })

  it('reads JSON', async () => {
    const path = file('m.json', '[{"to":"01712345678","message":"x","id":7}]')
    expect(await run(['sms', 'send-many', path, '-y'], setup({ replies: [reply] }).ctx)).toBe(0)
  })

  it.each([
    ['m.csv', 'number,text\n1,2'],
    ['m.csv', 'to,message\n'],
    ['m.json', '{'],
    ['m.json', '[{"to":1}]'],
  ])('rejects a bad %s', async (name, content) => {
    const t = setup()
    expect(await run(['sms', 'send-many', file(name, content), '-y'], t.ctx)).toBe(2)
    expect(t.fetch).not.toHaveBeenCalled()
  })

  it('keeps line breaks inside quotes', () => {
    expect(parseCsv('a,b\n"x\ny",z')).toEqual([
      ['a', 'b'],
      ['x\ny', 'z'],
    ])
    expect(() => parseCsv('"open')).toThrow('unclosed')
  })
})

describe('account and tools', () => {
  it('init saves a private file that later commands use', async () => {
    const env = { AUTOMAS_API_KEY: '', AUTOMAS_SENDER_ID: '' }
    const t = setup({ answers: ['saved-key', 'SAVED'], env })
    expect(await run(['init'], t.ctx)).toBe(0)
    const path = join(directory, 'config.json')
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({
      apiKey: 'saved-key',
      senderId: 'SAVED',
    })
    if (process.platform !== 'win32') expect(statSync(path).mode & 0o777).toBe(0o600)
    expect(t.text()).not.toContain('saved-key')

    const later = setup({ env })
    expect(await run([...SEND, '-y'], later.ctx)).toBe(0)
    expect(callOf(later.fetch).json).toMatchObject({ api_key: 'saved-key', senderid: 'SAVED' })
  })

  it('does not quote a corrupt config file', async () => {
    file('config.json', 'secret-key{')
    const t = setup({ env: { AUTOMAS_API_KEY: '' } })
    expect(await run(['sms', 'balance'], t.ctx)).toBe(2)
    expect(t.text()).not.toContain('secret-key')
  })

  it('shows the balance from the menu', async () => {
    const t = setup({ answers: ['balance'], replies: [{ response: '12.50' }] })
    expect(await run([], t.ctx)).toBe(0)
    expect(t.text()).toContain('12.5')
  })

  it('analyzes, explains codes, and handles help and unknown commands', async () => {
    const t = setup()
    expect(await run(['sms', 'analyze', 'হ্যালো'], t.ctx)).toBe(0)
    expect(await run(['sms', 'status', '1000'], t.ctx)).toBe(0)
    expect(await run(['--help'], t.ctx)).toBe(0)
    expect(await run(['nope'], t.ctx)).toBe(2)
    expect(t.text()).toContain('Insufficient Balance')
  })
})
