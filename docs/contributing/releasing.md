# Releasing

`bun run publish` verifies the project, bumps the version, tags and pushes. The tag starts the
**Publish** workflow, which publishes to npm (trusted publishing), GitHub Packages and GitHub
Releases.

```sh
bun run publish patch             # 0.1.0 → 0.1.1
bun run publish minor             # 0.1.0 → 0.2.0
bun run publish major             # 0.1.0 → 1.0.0
bun run publish 0.2.0-beta.0      # exact version, dist-tag "beta"
bun run publish minor --tag next  # choose the npm dist-tag
bun run publish tag               # tag the current version as it is
bun run publish patch --dry-run   # run all checks, change nothing
```

Add your notes under `## Unreleased` in `CHANGELOG.md` before releasing.

Use `bun run publish`, not `bun publish`. The latter is Bun's built-in command and uploads to the
registry directly.

## First release

npm only lets you add a trusted publisher to a package that already exists, so publish `0.1.0` by
hand once.

1. Create the public repository `anisafifi/automas` and push `main`. Wait for CI to pass.
2. Publish from your machine, signing in with two-factor authentication:

   ```sh
   bun install
   bun run verify
   npm login
   npm publish --access public
   npm logout
   ```

3. Under **Settings → Environments**, create an environment named `npm`.
4. Under **Settings → Pages**, set the source to **GitHub Actions**, then run the **Docs** workflow.
5. Run `bun run publish tag`. npm already has `0.1.0`, so that step is skipped; GitHub Packages and
   the GitHub release are created.
6. On npmjs.com, open the package's **Settings → Trusted Publisher** and add GitHub Actions:
   owner `anisafifi`, repository `automas`, workflow `publish.yml`, environment `npm`.
   **Tick "Allow npm publish"**, which is off by default.
7. Publish a release with `bun run publish patch` **within 2 days**, or npm expires the trusted
   publisher and you must add it again.

## GitHub Packages

GitHub only accepts scoped names, so the same build is published there as `@anisafifi/automas`.
Installing from GitHub Packages requires a token, even for public packages; npm is the easier
source for users.

## If a release fails

Use **Re-run failed jobs**. Versions that are already published are skipped. If the code needs a
fix, release a new patch version; npm versions cannot be reused.
