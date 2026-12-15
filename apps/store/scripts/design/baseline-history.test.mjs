import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { checkBaselineHistory } from './baseline-history.mjs'

test('application cwd cannot hide an increased or newly added baseline entry', () => {
  const root = mkdtempSync(join(tmpdir(), 'frontend-baseline-'))
  try {
    const app = join(root, 'apps/store')
    mkdirSync(app, { recursive: true })
    writeFileSync(join(app, 'eslint.design-baseline.json'), JSON.stringify({ 'components/Header.tsx': 2 }))
    const git = (...args) => execFileSync('git', args, { cwd: root, stdio: 'pipe' })
    git('init', '-q')
    git('add', '.')
    git('-c', 'core.hooksPath=/dev/null', '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', 'commit', '-qm', 'fixture')
    assert.throws(() => checkBaselineHistory({ 'components/Header.tsx': 3 }, 'HEAD', app), /may only shrink/)
    assert.throws(() => checkBaselineHistory({ 'components/New.tsx': 1 }, 'HEAD', app), /may only shrink/)
    assert.doesNotThrow(() => checkBaselineHistory({ 'components/Header.tsx': 1 }, 'HEAD', app))
    assert.doesNotThrow(() => checkBaselineHistory({}, 'HEAD', app))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
