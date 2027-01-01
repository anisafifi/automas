import { createRequire } from 'node:module'

import { Command, CommanderError, Option } from 'commander'
import pc from 'picocolors'

import { AutomasError, AutomasHttpError, AutomasResponseError } from '../core/errors.js'
import { AutomasSmsError } from '../sms/batch.js'
import { analyzeMessage } from '../sms/message.js'
import { describeSmsStatus } from '../sms/status.js'
import { balance, init } from './commands/account.js'
import { send } from './commands/send.js'
import { sendMany } from './commands/send-many.js'
import type { CliContext } from './context.js'
import { CliError, EXIT } from './errors.js'
import { printResult, warnUncertain } from './output.js'

const { version } = createRequire(import.meta.url)('../../package.json') as { version: string }

/** Builds the command tree. `done` receives the exit code of the command that ran. */
function createProgram(ctx: CliContext, done: (code: number) => void): Command {
  const program = new Command('automas')
    .description('Send SMS through Automas from the command line')
    .version(version)
    .option('--sender-id <id>', 'approved sender ID')
    .option('--base-url <url>', 'API origin')
    .option('--json', 'print JSON and never prompt')
    .addOption(new Option('--no-color', 'disable colors'))
    // Before the subcommands, which inherit these settings.
    .exitOverride()
    .configureOutput({
      writeOut: (text) => ctx.stdout(text.trimEnd()),
      writeErr: (text) => ctx.stderr(text.trimEnd()),
    })
    .addHelpText(
      'after',
      '\nSettings: AUTOMAS_API_KEY and AUTOMAS_SENDER_ID, or `automas init`.\n' +
        'Exit codes: 0 ok, 1 failed, 2 usage, 3 partly failed, 4 delivery unknown, 130 cancelled.',
    )

  program
    .command('init')
    .description('save your API key and sender ID')
    .action(async () => done(await init(ctx)))

  const sms = program.command('sms').description('SMS commands')

  sms
    .command('send')
    .description('send one message to one or more numbers')
    .option('-t, --to <numbers...>', 'recipients, space or comma separated')
    .option('-f, --to-file <path>', 'file with one number per line')
    .option('-m, --message <text>', 'message text')
    .option('--unicode', 'force Unicode encoding')
    .option('--schedule <datetime>', 'scheduledDateTime, passed to Automas unchanged')
    .option('--dry-run', 'show what would be sent')
    .option('-y, --yes', 'skip the confirmation')
    .action(async (_, command: Command) => done(await send(ctx, command.optsWithGlobals())))

  sms
    .command('send-many')
    .description('send a different message to each number, from a CSV or JSON file')
    .argument('<file>', 'CSV with a "to,message[,id]" header, or a JSON array')
    .option('--dry-run', 'validate the file and show the totals')
    .option('-y, --yes', 'skip the confirmation')
    .action(async (file: string, _, command: Command) =>
      done(await sendMany(ctx, file, command.optsWithGlobals())),
    )

  sms
    .command('balance')
    .description('show the account balance')
    .action(async (_, command: Command) => done(await balance(ctx, command.optsWithGlobals())))

  sms
    .command('analyze')
    .description('show encoding, length and parts of a message')
    .argument('<message>')
    .action((message: string, _, command: Command) => {
      const info = analyzeMessage(message)
      ctx.stdout(
        command.optsWithGlobals().json
          ? JSON.stringify(info)
          : `${info.encoding}, ${info.length} characters, ${info.segments} part(s)`,
      )
    })

  sms
    .command('status')
    .description('explain a status code')
    .argument('<code>')
    .action((code: string) => {
      if (!/^\d+$/.test(code)) throw new CliError('A status code is a number, such as 1000')
      ctx.stdout(describeSmsStatus(Number(code)))
    })

  return program
}

/** The menu shown when `automas` is run alone in a terminal. */
async function menu(ctx: CliContext): Promise<string[] | undefined> {
  ctx.prompt.intro(`automas ${version}`)
  const choice = await ctx.prompt.select('What would you like to do?', [
    { value: 'send', label: 'Send an SMS' },
    { value: 'balance', label: 'Check balance' },
    { value: 'init', label: 'Set up API key and sender ID' },
  ])
  if (choice === undefined) return undefined
  return choice === 'init' ? ['init'] : ['sms', choice]
}

/** Runs the CLI and returns the exit code. It never calls `process.exit`. */
export async function run(argv: readonly string[], ctx: CliContext): Promise<number> {
  let code: number = EXIT.ok
  try {
    let args = [...argv]
    if (args.length === 0 && ctx.interactive) {
      const picked = await menu(ctx)
      if (!picked) return EXIT.cancelled
      args = picked
    }
    const program = createProgram(ctx, (result) => {
      code = result
    })
    await program.parseAsync(args, { from: 'user' })
    return code
  } catch (error) {
    return report(ctx, error, argv.includes('--json'))
  }
}

function report(ctx: CliContext, error: unknown, json: boolean): number {
  // Commander has already printed its message. Help and version exit with 0.
  if (error instanceof CommanderError) return error.exitCode === 0 ? EXIT.ok : EXIT.usage
  if (error instanceof AutomasSmsError) return printResult(ctx, error.result, json)

  // The only abort the CLI itself causes is Ctrl+C during a send.
  if (error instanceof Error && error.name === 'AbortError') {
    warnUncertain(ctx)
    return EXIT.cancelled
  }

  const message = error instanceof Error ? error.message : String(error)
  const invalid = (error as { invalid?: string[] }).invalid
  ctx.stderr(pc.red(invalid?.length ? `${message}: ${invalid.join(', ')}` : message))

  // The library redacts the API key; JSON.stringify neutralizes terminal control characters.
  if (error instanceof AutomasResponseError || error instanceof AutomasHttpError) {
    const body = JSON.stringify(error.body) ?? ''
    ctx.stderr(`Automas replied: ${body.length > 1000 ? `${body.slice(0, 1000)}…` : body}`)
  }

  if (error instanceof CliError) return error.exitCode
  if (!(error instanceof AutomasError)) return EXIT.failed
  if (error.deliveryUnknown) {
    warnUncertain(ctx)
    return EXIT.unknown
  }
  return error.code === 'CONFIG' || error.code === 'VALIDATION' ? EXIT.usage : EXIT.failed
}
