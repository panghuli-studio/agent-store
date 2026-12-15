import { PRICING } from '@as/types'
import content from './legal-content.json'

export function legalContent(page: 'terms' | 'privacy', locale: string) {
  const document = content[page][locale === 'zh' ? 'zh' : 'en']
  const values: Record<string, string> = {
    monthly: PRICING.monthly.amount, yearly: PRICING.yearly.amount,
    lifetime: PRICING.lifetime.amount, days: String(PRICING.trialDays),
  }
  const fill = (text: string) => text.replace(/\{(monthly|yearly|lifetime|days)\}/g, (_, key: string) => values[key]!)
  return {
    title: document.title,
    sections: document.sections.map((section) => ({
      ...section,
      body: typeof section.body === 'string' ? fill(section.body) : undefined,
    })),
  }
}
