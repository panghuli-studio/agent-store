import { checkBaselineHistory } from './baseline-history.mjs'
import { ESLint } from 'eslint'
import { readFile, writeFile } from 'node:fs/promises'

const file = new URL('../../eslint.design-baseline.json', import.meta.url)
const baseline = JSON.parse(await readFile(file, 'utf8'))
const base = process.env.GITHUB_BASE_REF ? 'origin/' + process.env.GITHUB_BASE_REF : 'origin/main'
checkBaselineHistory(baseline, base)
const results = await new ESLint().lintFiles(['.'])
const counts = Object.fromEntries(results.flatMap((result) => {
  const count = result.messages.filter((message) => message.ruleId === 'no-restricted-syntax').length
  const name = result.filePath.slice(process.cwd().length + 1).replaceAll('\\', '/')
  return count ? [[name, count]] : []
}).sort(([a], [b]) => a.localeCompare(b)))
if (process.argv.includes('--init')) {
  if (Object.keys(baseline).length) throw new Error('Baseline already exists')
  await writeFile(file, JSON.stringify(counts, null, 2) + '\n')
} else {
  const increased = Object.entries(counts).filter(([name, count]) => count > (baseline[name] ?? 0))
  if (increased.length) throw new Error('New native controls or SVGs: ' + JSON.stringify(increased))
  if (process.argv.includes('--update')) await writeFile(file, JSON.stringify(counts, null, 2) + '\n')
}
console.log('Component baseline checked: ' + Object.keys(counts).length + ' files')
