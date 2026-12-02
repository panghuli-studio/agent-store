import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { equalUnderRule } from '../configs'
import { run } from '../proc'
import { preflight } from '../real'
import { Reporter } from '../report'
import { isolatedRoots, realRoots, suspiciousRealRoot } from '../roots'

const quiet = () => new Reporter(() => {})

test('exit code: 0 when every required item passed', () => {
  const r = quiet()
  r.record('recognition', 'a', 'PASS')
  r.record('usage', 'optional', 'SKIP', undefined, false)
  expect(r.exitCode()).toBe(0)
})

test('exit code: 1 on any FAIL, even with skips', () => {
  const r = quiet()
  r.record('usage', 'u1', 'SKIP')
  r.record('lifecycle', 'b', 'FAIL')
  expect(r.exitCode()).toBe(1)
})

test('exit code: 2 (INCOMPLETE) when a required item was skipped', () => {
  const r = quiet()
  r.record('recognition', 'a', 'PASS')
  r.record('usage', 'u1', 'SKIP')
  expect(r.exitCode()).toBe(2)
  expect(r.summary()['result']).toBe('INCOMPLETE')
})

test('comparison rule: empty args/env (and Claude headers) equal their absence', () => {
  expect(equalUnderRule('claude', { command: 'node', args: [] }, { command: 'node' })).toBe(true)
  expect(equalUnderRule('claude', { type: 'http', url: 'u', headers: {} }, { type: 'http', url: 'u' })).toBe(true)
  expect(equalUnderRule('codex', { command: 'node', args: [], env: {} }, { command: 'node' })).toBe(true)
})

test('comparison rule: nothing else is normalized', () => {
  expect(equalUnderRule('claude', { command: 'node', args: ['x'] }, { command: 'node' })).toBe(false)
  expect(equalUnderRule('claude', { command: 'node', env: { K: '' } }, { command: 'node' })).toBe(false)
  expect(equalUnderRule('codex', { command: 'node', http_headers: {} }, { command: 'node' })).toBe(false)
  expect(equalUnderRule('codex', { command: 'node', headers: {} }, { command: 'node' })).toBe(false)
  expect(equalUnderRule('claude', { command: 'node', timeout: 5 }, { command: 'node' })).toBe(false)
  expect(equalUnderRule('codex', { command: 'node', startup_timeout_sec: 1 }, { command: 'node', startup_timeout_sec: '1' })).toBe(false)
})

test('--real refuses temp dirs and agent profiles', () => {
  expect(suspiciousRealRoot('/tmp/x')).toContain('temp')
  expect(suspiciousRealRoot('/Users/u/.config/ai-team/claude-coder-profile')).toContain('profile')
  expect(suspiciousRealRoot('/Users/u/.paperclip/instances/x')).toContain('profile')
  expect(suspiciousRealRoot('/Users/u')).toBeUndefined()
})

test('run() kills a hanging child at the bound', async () => {
  const res = await run(['sh', '-c', 'sleep 30'], { env: { PATH: process.env['PATH'] ?? '' }, cwd: '/', timeoutMs: 300 })
  expect(res.timedOut).toBe(true)
  expect(res.code).toBeNull()
  expect(res.ms).toBeLessThan(3000)
})

test('acceptance roots keep the private library outside native shared skills', () => {
  const base = mkdtempSync(join(tmpdir(), 'as-accept-roots-'))
  try {
    const roots = isolatedRoots(base, 'probe')
    expect(roots.asHome).toBe(join(roots.home, '.agent-store'))
    expect(realRoots({ HOME: roots.home }, roots.cwd).asHome).toBe(roots.asHome)
    const custom = join(base, 'custom-library')
    expect(realRoots({ HOME: roots.home, AS_HOME: custom }, roots.cwd).asHome).toBe(custom)
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test.each(['claude', 'shared'] as const)('real-mode preflight refuses a user directory at the deployed name in %s', async target => {
  const base = mkdtempSync(join(tmpdir(), 'as-accept-preflight-'))
  try {
    const roots = isolatedRoots(base, 'probe')
    mkdirSync(roots.cwd, { recursive: true })
    const dir = target === 'claude' ? join(roots.claudeConfigDir, 'skills') : join(roots.home, '.agents', 'skills')
    mkdirSync(join(dir, 'as-probe-codeword'), { recursive: true })
    const report = quiet()
    await preflight(roots, report, 500)
    expect(report.items.find(item => item.name === 'preflight: probe name as-probe-codeword is free')?.status).toBe('FAIL')
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})
