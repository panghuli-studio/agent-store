import designRules from './eslint.design.mjs'
import nextVitals from 'eslint-config-next/core-web-vitals'

export default [
  ...nextVitals,
  ...designRules,
  { ignores: ['.next/**', 'out/**', 'build/**', 'next-env.d.ts'] },
]
