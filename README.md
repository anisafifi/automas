# automas

[![npm](https://img.shields.io/npm/v/automas)](https://www.npmjs.com/package/automas)
[![CI](https://github.com/anisafifi/automas/actions/workflows/ci.yml/badge.svg)](https://github.com/anisafifi/automas/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Unofficial, tree-shakable TypeScript client for the [Automas](https://automas.com.bd) (Bangladesh)
SMS API. The library imports no dependencies; the bundled CLI uses three. Works on Node.js 22.12+, Bun and Cloudflare Workers.

**[Documentation](https://anisafifi.github.io/automas/)**

```sh
npm install automas
```

```sh
AUTOMAS_API_KEY=your-api-key
AUTOMAS_SENDER_ID=your-sender-id
```

```ts
import { createSmsClient } from 'automas/sms'

const sms = createSmsClient() // on Workers: createSmsClient({ env })

await sms.send({ to: '01712345678', message: 'Hello' })
await sms.send({ to: ['01712345678', '01812345678'], message: 'আগামীকাল অফিস বন্ধ' })
await sms.sendMany([{ to: '01712345678', message: 'Your invoice is ready' }])
const { balance } = await sms.getBalance()
```

## Command line

```sh
npm install -g automas
automas init                 # save your API key and sender ID
automas                      # interactive menu
automas sms send -t 01712345678 -m "Hello"
automas sms send-many messages.csv --dry-run
automas sms balance --json
```

See the [CLI guide](https://anisafifi.github.io/automas/cli/usage).

## Library notes

- Bangla, emoji and long messages are detected automatically.
- Bangladeshi numbers are validated and normalized before anything is sent.
- Results are reported per recipient; sends are never retried automatically.
- Use it server-side only: the API key can spend your balance.

## Development

```sh
bun install
bun run test        # Vitest (not "bun test", which is Bun's own runner)
bun run verify      # everything CI checks
bun run docs:dev
```

See [CONTRIBUTING.md](CONTRIBUTING.md) and [releasing](docs/contributing/releasing.md).

## License

[MIT](LICENSE). Not affiliated with or endorsed by Automas.
