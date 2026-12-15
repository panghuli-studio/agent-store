import { readFileSync } from 'node:fs'

const baseline = JSON.parse(readFileSync(new URL('./eslint.design-baseline.json', import.meta.url), 'utf8'))
const controls = ['button', 'input', 'select', 'table', 'label', 'svg'].map((name) => ({
  selector: `JSXOpeningElement[name.name='${name}']`,
  message: name === 'svg' ? 'Use lucide-react icons.' : 'Use the documented component-library control.',
}))

const designRules = [
  { files: ['**/*.{tsx,jsx}'], rules: { 'no-restricted-syntax': ['error', ...controls] } },
  ...(Object.keys(baseline).length ? [{
    files: Object.keys(baseline).map((file) => file.replace(/[\[\]{}()*?!+@]/g, '\\$&')),
    rules: { 'no-restricted-syntax': ['warn', ...controls] },
  }] : []),
]

export default designRules
