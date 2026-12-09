import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { pageMetadata } from '@/lib/seo'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('site.pricing')
  return pageMetadata({ path: '/pricing', title: t('metaTitle'), description: t('metaDescription') })
}

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children
}
