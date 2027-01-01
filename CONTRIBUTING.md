# Contributing

1. `bun install`
2. Make your change, with tests and docs.
3. Add a line under `## Unreleased` in `CHANGELOG.md`.
4. `bun run verify`
5. Open a pull request using [Conventional Commits](https://www.conventionalcommits.org).

Layout: shared code in `src/core/`, one folder per service in `src/<service>/` with its own entry in
`package.json` `exports`. Source uses standard Web APIs only and has no runtime dependencies.

Never commit real API keys or phone numbers.
