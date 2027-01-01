import * as clack from '@clack/prompts'

import type { FetchLike } from '../core/config.js'

/** The prompts the CLI uses. Each returns `undefined` when the user cancels. */
export interface Prompter {
  intro(title: string): void
  outro(message: string): void
  text(
    message: string,
    validate?: (value: string) => string | undefined,
  ): Promise<string | undefined>
  password(message: string): Promise<string | undefined>
  confirm(message: string): Promise<boolean | undefined>
  select<T extends string>(
    message: string,
    options: Array<{ value: T; label: string }>,
  ): Promise<T | undefined>
}

/** Everything the CLI takes from the outside world, so that tests can replace it. */
export interface CliContext {
  env: Record<string, string | undefined>
  /** Whether prompting is possible. */
  interactive: boolean
  stdout(text: string): void
  stderr(text: string): void
  prompt: Prompter
  fetch?: FetchLike
}

// Clack returns a symbol when the user cancels.
const answer = <T>(value: T): Exclude<T, symbol> | undefined =>
  clack.isCancel(value) ? undefined : (value as Exclude<T, symbol>)

const clackPrompter: Prompter = {
  intro: (title) => clack.intro(title),
  outro: (message) => clack.outro(message),
  text: async (message, validate) =>
    answer(await clack.text({ message, validate: (v) => validate?.(v ?? '') })),
  password: async (message) =>
    answer(
      await clack.password({
        message,
        validate: (v) => (v?.trim() ? undefined : 'Required'),
      }),
    ),
  confirm: async (message) => answer(await clack.confirm({ message, initialValue: false })),
  select: async <T extends string>(message: string, options: Array<{ value: T; label: string }>) =>
    answer(await clack.select<string>({ message, options })) as T | undefined,
}

/** The real process environment. */
export function createContext(): CliContext {
  return {
    env: process.env,
    interactive: Boolean(process.stdin.isTTY && process.stdout.isTTY),
    stdout: (text) => void process.stdout.write(`${text}\n`),
    stderr: (text) => void process.stderr.write(`${text}\n`),
    prompt: clackPrompter,
  }
}
