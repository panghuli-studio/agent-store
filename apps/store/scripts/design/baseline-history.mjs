import { execFileSync } from 'node:child_process'

export function checkBaselineHistory(baseline, base, cwd = process.cwd()) {
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  git('rev-parse', '--verify', base)
  const entry = 'apps/store/eslint.design-baseline.json'
  const exists = git('ls-tree', '--full-tree', '--name-only', base, '--', entry).trim()
  const previous = exists ? JSON.parse(git('show', base + ':' + entry)) : null
  if (previous && Object.entries(baseline).some(([name, count]) => count > (previous[name] ?? 0))) {
    throw new Error('Baseline may only shrink relative to ' + base)
  }
}
