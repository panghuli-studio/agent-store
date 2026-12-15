import type { Metadata } from 'next'
import { getLocale } from 'next-intl/server'
import { pageMetadata } from '@/lib/seo'
import { legalContent } from '@/lib/legal'
import { LegalPage } from '@/components/LegalPage'

export const metadata: Metadata = pageMetadata({
  path: '/terms', title: '服务条款',
  description: 'Agent Store 服务条款测试准备稿；正式收费尚未开放，经营事项待确认。',
})

export default async function TermsPage() {
  const document = legalContent('terms', await getLocale())
  return <LegalPage {...document} updated="2026-12-15" other="privacy" />
}
