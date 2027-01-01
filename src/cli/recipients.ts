import { readFileSync } from 'node:fs'

import type { OutgoingMessage } from '../sms/types.js'
import { CliError } from './errors.js'

function read(path: string): string {
  try {
    return readFileSync(path, 'utf8').replace(/^\uFEFF/, '') // Excel adds a byte order mark
  } catch {
    throw new CliError(`Cannot read file: ${path}`)
  }
}

/** Splits `a,b c` style values into numbers. */
export function splitNumbers(values: readonly string[]): string[] {
  return values
    .flatMap((value) => value.split(/[,;\n]/))
    .map((v) => v.trim())
    .filter(Boolean)
}

/** One number per line or comma-separated. Lines starting with `#` are ignored. */
export function readNumbers(path: string): string[] {
  const lines = read(path).split(/\r?\n/)
  return splitNumbers(lines.filter((line) => !line.trim().startsWith('#')))
}

/** Parses CSV with quoted fields, doubled quotes and line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false

  for (let i = 0; i < text.length; i++) {
    const char = text[i] as string
    if (quoted) {
      if (char !== '"') field += char
      else if (text[i + 1] === '"') field += text[++i]
      else quoted = false
    } else if (char === '"' && field === '') quoted = true
    else if (char === ',') {
      row.push(field)
      field = ''
    } else if (char === '\n') {
      rows.push([...row, field])
      row = []
      field = ''
    } else if (char !== '\r') field += char
  }
  if (quoted) throw new CliError('CSV has an unclosed quote')
  if (field !== '' || row.length > 0) rows.push([...row, field])
  return rows.filter((r) => r.some((value) => value.trim() !== ''))
}

/**
 * Reads messages from a `.json` array of `{ to, message, id? }`, or from a CSV file with a
 * `to,message[,id]` header.
 */
export function readMessages(path: string): OutgoingMessage[] {
  const text = read(path)
  const messages = path.toLowerCase().endsWith('.json') ? fromJson(text) : fromCsv(text)
  if (messages.length === 0) throw new CliError('The file contains no messages')
  return messages
}

function fromJson(text: string): OutgoingMessage[] {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new CliError('The file is not valid JSON')
  }
  const valid = (item: unknown): item is OutgoingMessage => {
    const m = item as Partial<OutgoingMessage> | null
    return (
      typeof m?.to === 'string' &&
      typeof m.message === 'string' &&
      (m.id === undefined || typeof m.id === 'number')
    )
  }
  if (!Array.isArray(data) || !data.every(valid)) {
    throw new CliError(
      'Expected a JSON array of { "to": string, "message": string, "id"?: number }',
    )
  }
  return data
}

function fromCsv(text: string): OutgoingMessage[] {
  const [header = [], ...rows] = parseCsv(text)
  const names = header.map((name) => name.trim().toLowerCase())
  const to = names.indexOf('to')
  const message = names.indexOf('message')
  const id = names.indexOf('id')
  if (to === -1 || message === -1) throw new CliError('The CSV header must include "to,message"')

  return rows.map((row) => {
    const outgoing: OutgoingMessage = { to: (row[to] ?? '').trim(), message: row[message] ?? '' }
    const reference = row[id]?.trim()
    if (reference) outgoing.id = Number(reference)
    return outgoing
  })
}
