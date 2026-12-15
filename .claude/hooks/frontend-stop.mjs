import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const input = JSON.parse(readFileSync(0, 'utf8') || '{}')
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd()
const cfg = JSON.parse(readFileSync(join(root, '.claude/frontend.json'), 'utf8'))
const changed = execFileSync('git', ['status', '--porcelain=v1', '-z', '--untracked-files=all'], { cwd: root, encoding: 'utf8' })
if (changed.split('\0').some((entry) => entry.slice(3).startsWith(cfg.app + '/') && /\.(tsx|jsx|css)$/.test(entry))) {
  console.error('界面改动须提交到独立分支，由 ' + cfg.workflow + ' 在 CI 构建与截图；读取中英三尺寸产物完成视觉审核后才能收工。共享主机不启动构建或截图。')
  process.exit(2)
}
const files = execFileSync('git', ['diff', '--name-only', 'origin/main...HEAD', '--', cfg.app], { cwd: root, encoding: 'utf8' })
if (files.split('\n').some((file) => /\.(tsx|jsx|css)$/.test(file))) {
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim()
  const runs = JSON.parse(execFileSync('gh', ['run', 'list', '--workflow', cfg.workflow, '--commit', head, '--json', 'status,conclusion,url', '--limit', '1'], { cwd: root, encoding: 'utf8' }))
  if (!runs.length || runs[0].status !== 'completed' || runs[0].conclusion !== 'success') {
    console.error('当前提交的 CI 截图尚未成功；等待 ' + cfg.workflow + ' 并读取实际图像后再收工。')
    process.exit(2)
  }
  console.error('CI 截图：' + runs[0].url + '；完成定义还要求读取实际图像作视觉审核。')
}
