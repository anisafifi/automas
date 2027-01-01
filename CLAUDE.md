Default to using Bun instead of Node.js.

- Use `bun <file>` instead of `node <file>` or `ts-node <file>`
- Use `bun run test` (Vitest). Do not use `bun test`
- Use `bun run typecheck`
- Use `bun run build` (tsc); the published output is unbundled ESM
- Use `bun install` instead of `npm install` or `yarn install` or `pnpm install`
- Use `bun run <script>` instead of `npm run <script>` or `yarn run <script>` or `pnpm run <script>`
- Use `bunx <package> <command>` instead of `npx <package> <command>`
- Bun automatically loads .env, so don't use dotenv.

## This library

- The library (`src/`, except `src/cli/`) uses standard Web APIs only and imports no dependencies.
- `src/cli/` may use Node APIs, commander, @clack/prompts and picocolors. The library never imports it.
- Import with `.js` extensions. Keep modules side-effect free so tree shaking works.
- One folder per service (`src/sms/`), exposed as `automas/<service>` in `package.json`.
- Never retry sends. Never put the API key in logs or errors.
- `bun run publish` releases; `bun publish` uploads directly and is not the same thing.
- Run `bun run verify` before finishing.
