/** Process exit codes. */
export const EXIT = Object.freeze({
  ok: 0,
  failed: 1,
  usage: 2,
  partial: 3,
  unknown: 4,
  cancelled: 130,
})

/** An expected failure with its own exit code. */
export class CliError extends Error {
  readonly exitCode: number

  constructor(message: string, exitCode: number = EXIT.usage) {
    super(message)
    this.name = 'CliError'
    this.exitCode = exitCode
  }
}

export const cancelled = () => new CliError('Cancelled. Nothing was sent.', EXIT.cancelled)
