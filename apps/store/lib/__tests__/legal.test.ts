import { expect, test } from 'bun:test'
import { PRICING } from '@as/types'
import { legalContent } from '../legal'

for (const locale of ['zh', 'en']) {
  test(`${locale} legal drafts preserve the current prices and explicit pending business facts`, () => {
    const terms = legalContent('terms', locale)
    const privacy = legalContent('privacy', locale)
    const text = JSON.stringify(terms)
    for (const amount of [PRICING.monthly.amount, PRICING.yearly.amount, PRICING.lifetime.amount]) expect(text).toContain(amount)
    expect(text).toContain(String(PRICING.trialDays))
    expect(text).not.toMatch(/\{(?:monthly|yearly|lifetime|days)\}/)
    expect(text).not.toContain('129.00')
    expect(text).toContain(locale === 'zh' ? '待确认' : 'pending')
    expect(JSON.stringify(privacy)).toContain('GitHub')
    expect(JSON.stringify(privacy)).toContain('Cloudflare')
    expect(JSON.stringify(privacy)).not.toContain('Neon')
    expect(terms.sections.length).toBe(legalContent('terms', locale === 'zh' ? 'en' : 'zh').sections.length)
    expect(privacy.sections.length).toBe(legalContent('privacy', locale === 'zh' ? 'en' : 'zh').sections.length)
  })
}
