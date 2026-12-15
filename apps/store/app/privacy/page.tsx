import type { Metadata } from 'next'
import { getLocale } from 'next-intl/server'
import { pageMetadata } from '@/lib/seo'
import { legalContent } from '@/lib/legal'
import { LegalPage } from '@/components/LegalPage'

export const metadata: Metadata = pageMetadata({
  path: '/privacy', title: '隐私政策',
  description: 'Agent Store 隐私政策测试准备稿；正式收费尚未开放，经营事项待确认。',
})

export default async function PrivacyPage() {
  const document = legalContent('privacy', await getLocale())
  return <LegalPage {...document} updated="2026-12-15" other="terms" />
}
