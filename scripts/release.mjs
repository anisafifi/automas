// Pure release logic, kept apart from publish.mjs so it can be tested.

const VERSION = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/
const DIST_TAG = /^[a-z][a-z0-9-]*$/

export const USAGE = `Usage: bun run publish <patch|minor|major|x.y.z|tag> [--tag <dist-tag>] [--dry-run]

  patch|minor|major  bump the version, commit, tag and push
  x.y.z[-pre.n]      release exactly this version
  tag                tag the version already in package.json, without a new commit
  --tag <name>       npm dist-tag (default: latest, or the prerelease name)
  --dry-run          run every check and show the plan without changing anything`

export function parseArgs(argv, env = {}) {
  const options = {
    target: undefined,
    distTag: undefined,
    dryRun: env.npm_config_dry_run === 'true',
  }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--dry-run') options.dryRun = true
    else if (arg === '--tag' || arg.startsWith('--tag=')) {
      options.distTag = arg === '--tag' ? argv[++i] : arg.slice('--tag='.length)
      if (!options.distTag || !DIST_TAG.test(options.distTag)) {
        throw new Error('--tag needs a name such as latest, next or beta')
      }
    } else if (arg.startsWith('-')) throw new Error(`Unknown option: ${arg}`)
    else if (options.target) throw new Error(`Unexpected argument: ${arg}`)
    else options.target = arg
  }
  return options
}

export function nextVersion(current, target) {
  const match = VERSION.exec(current)
  if (!match) throw new Error(`Invalid current version: ${current}`)
  if (target === 'tag') return current
  if (VERSION.test(target)) return target

  const [major, minor, patch] = match.slice(1, 4).map(Number)
  const pre = match[4] !== undefined
  // Bumping a prerelease first promotes it to its own final version, as npm does.
  if (target === 'patch') return `${major}.${minor}.${pre ? patch : patch + 1}`
  if (target === 'minor') return `${major}.${pre && patch === 0 ? minor : minor + 1}.0`
  if (target === 'major') {
    return `${pre && minor === 0 && patch === 0 ? major : major + 1}.0.0`
  }
  throw new Error(`Unknown release type: ${target}`)
}

export function distTagFor(version, explicit) {
  const pre = VERSION.exec(version)?.[4]
  if (pre && explicit === 'latest') throw new Error('A prerelease cannot be tagged "latest"')
  if (explicit) return explicit
  if (!pre) return 'latest'
  const name = pre.split('.')[0]
  return DIST_TAG.test(name) && name !== 'latest' ? name : 'next'
}

/** Moves the "Unreleased" notes under a heading for the new version. */
export function releaseChangelog(text, version, date) {
  if (text.includes(`## ${version} `)) return text
  return text.replace('## Unreleased', `## Unreleased\n\n## ${version} - ${date}`)
}
