import { describe, expect, it } from 'vitest'

// @ts-expect-error -- plain JavaScript module without type declarations
import { distTagFor, nextVersion, parseArgs, releaseChangelog } from '../scripts/release.mjs'

describe('release helpers', () => {
  it.each([
    ['0.1.0', 'patch', '0.1.1'],
    ['0.1.9', 'minor', '0.2.0'],
    ['0.9.9', 'major', '1.0.0'],
    ['1.0.0-beta.1', 'patch', '1.0.0'],
    ['1.0.0-beta.1', 'major', '1.0.0'],
    ['0.1.0', '0.2.0-beta.0', '0.2.0-beta.0'],
    ['0.1.0', 'tag', '0.1.0'],
  ])('%s + %s = %s', (current, target, expected) => {
    expect(nextVersion(current, target)).toBe(expected)
  })

  it('rejects unknown targets', () => {
    expect(() => nextVersion('0.1.0', 'pach')).toThrow('Unknown release type')
  })

  it('parses arguments', () => {
    expect(parseArgs(['patch', '--dry-run', '--tag', 'beta'])).toEqual({
      target: 'patch',
      distTag: 'beta',
      dryRun: true,
    })
    expect(parseArgs(['minor'], { npm_config_dry_run: 'true' }).dryRun).toBe(true)
    expect(() => parseArgs(['patch', '--dryrun'])).toThrow('Unknown option')
    expect(() => parseArgs(['patch', '--tag'])).toThrow('--tag')
    expect(() => parseArgs(['patch', 'minor'])).toThrow('Unexpected')
  })

  it('chooses the dist-tag', () => {
    expect(distTagFor('1.0.0')).toBe('latest')
    expect(distTagFor('1.0.0-beta.0')).toBe('beta')
    expect(distTagFor('1.0.0-0')).toBe('next')
    expect(() => distTagFor('1.0.0-rc.1', 'latest')).toThrow('prerelease')
  })

  it('updates the changelog once', () => {
    const once = releaseChangelog('## Unreleased\n\n- x\n', '0.2.0', '2027-01-01')
    expect(once).toBe('## Unreleased\n\n## 0.2.0 - 2027-01-01\n\n- x\n')
    expect(releaseChangelog(once, '0.2.0', '2027-01-02')).toBe(once)
  })
})
