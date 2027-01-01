#!/usr/bin/env node
// `bun run publish`: checks, versions, tags and pushes. GitHub Actions does the publishing.
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

import { distTagFor, nextVersion, parseArgs, releaseChangelog, USAGE } from './release.mjs'

const log = (message) => process.stdout.write(`${message}\n`)

// "publish" is also an npm lifecycle name: `npm publish` and `bun publish` run this script
// after publishing. Do nothing then, or a publish would start another release.
if (process.env.npm_command === 'publish') process.exit(0)

const fail = (message) => {
  console.error(`✖ ${message}`)
  process.exit(1)
}

function run(command, args, { capture = false } = {}) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    stdio: capture ? 'pipe' : 'inherit',
  })
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed\n${result.stderr ?? ''}`.trim())
  }
  return (result.stdout ?? '').trim()
}
const git = (...args) => run('git', args, { capture: true })

try {
  const { target, distTag, dryRun } = parseArgs(process.argv.slice(2), process.env)
  if (!target) fail(USAGE)

  const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
  const version = nextVersion(pkg.version, target)
  const tag = `v${version}`
  const npmTag = distTagFor(version, distTag)

  // In a dry run, repository problems are reported but do not stop the preview.
  const problem = (message) => (dryRun ? console.warn(`! ${message}`) : fail(message))
  if (git('branch', '--show-current') !== 'main') problem('Releases are made from the main branch')
  if (git('status', '--porcelain') !== '') problem('Commit or stash your changes first')
  try {
    git('fetch', '--quiet', '--tags', 'origin', 'main')
    if (git('rev-list', '--count', 'HEAD..origin/main') !== '0') problem('Pull origin/main first')
    if (target === 'tag' && git('rev-list', '--count', 'origin/main..HEAD') !== '0') {
      problem('Push your commits first')
    }
  } catch {
    problem('Could not fetch from origin')
  }
  if (git('tag', '--list', tag) !== '') problem(`Tag ${tag} already exists`)

  log(`\nReleasing ${pkg.name} ${pkg.version} → ${version} (dist-tag: ${npmTag})\n`)
  run('npm', ['run', 'verify'])

  if (dryRun) {
    run('npm', ['pack', '--dry-run'])
    log(`\nDry run: nothing changed. Would tag ${tag} and push it to origin.`)
    process.exit(0)
  }

  if (version !== pkg.version) {
    pkg.version = version
    writeFileSync('package.json', `${JSON.stringify(pkg, null, 2)}\n`)
    const date = new Date().toISOString().slice(0, 10)
    const changelog = readFileSync('CHANGELOG.md', 'utf8')
    writeFileSync('CHANGELOG.md', releaseChangelog(changelog, version, date))
    git('add', 'package.json', 'CHANGELOG.md')
    git('commit', '-m', `chore(release): ${tag}`)
  }

  git('tag', '--annotate', tag, '--message', tag, '--message', `npm-tag: ${npmTag}`)
  try {
    run('git', ['push', '--atomic', 'origin', 'main', tag])
  } catch (error) {
    git('tag', '--delete', tag)
    const hint =
      version === pkg.version && target !== 'tag' ? ' The release commit is kept locally.' : ''
    throw new Error(`${error.message}\nThe local tag was removed.${hint}`)
  }
  log(`\n✔ Pushed ${tag}. Follow: https://github.com/anisafifi/automas/actions`)
} catch (error) {
  fail(error.message)
}
