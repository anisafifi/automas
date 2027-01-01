// Bundles small consumers of the built package and fails if unrelated code comes along.
import { build } from 'esbuild'

const log = (message) => process.stdout.write(`${message}\n`)

const cases = [
  {
    code: "import { normalizeMsisdn } from 'automas/sms'; log(normalizeMsisdn)",
    max: 900,
    absent: ['/smsapiv', '/getbalancev3'],
  },
  {
    code: "import { getSmsBalance } from 'automas/sms'; log(getSmsBalance)",
    max: 6000,
    absent: ['/smsapiv', '/smsapimany'],
  },
  {
    code: "import { sendSms } from 'automas/sms'; log(sendSms)",
    max: 8000,
    absent: ['/getbalancev3', '/smsapimany'],
  },
]

let failed = false
for (const { code, max, absent } of cases) {
  const result = await build({
    stdin: { contents: code, resolveDir: process.cwd() },
    bundle: true,
    minify: true,
    format: 'esm',
    platform: 'neutral',
    write: false,
  })
  const output = result.outputFiles[0].text
  const leaked = absent.filter((text) => output.includes(text))
  const name = code.match(/\{ (\w+) \}/)[1]
  log(`${name}: ${output.length} bytes minified`)
  if (output.length > max || leaked.length > 0) {
    console.error(`  ✖ limit ${max} bytes; unexpected: ${leaked.join(', ') || 'none'}`)
    failed = true
  }
}
process.exit(failed ? 1 : 0)
