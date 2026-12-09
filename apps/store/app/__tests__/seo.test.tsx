import { test, expect, mock } from 'bun:test'
import type { Metadata } from 'next'
import { renderToStaticMarkup } from 'react-dom/server'
import { intlMock, intlServerMock } from '../../test-intl'

mock.module('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}))
mock.module('next/navigation', () => ({
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {} }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
  redirect: () => {
    throw new Error('NEXT_REDIRECT')
  },
}))
mock.module('next/headers', () => ({ headers: async () => new Headers() }))
mock.module('next-intl', () => intlMock)
mock.module('next-intl/server', () => intlServerMock)

const { OG_IMAGE, SITE_URL, siteJsonLd, clientJsonLd } = await import('../../lib/seo')
const { ARTICLES } = await import('../../lib/docs')
const { JsonLd } = await import('../../components/JsonLd')
const { default: robots } = await import('../robots')
const { default: sitemap, dynamic: sitemapDynamic } = await import('../sitemap')

const noSearch = { searchParams: Promise.resolve({}) }

// One entry per indexable page the sitemap lists, so a new page there needs its metadata here.
const pages: Record<string, () => Promise<Metadata>> = {
  '': async () => (await import('../page')).generateMetadata(),
  '/store': async () => (await import('../store/page')).generateMetadata(noSearch),
  '/client': async () => (await import('../client/page')).generateMetadata(),
  '/docs': async () => (await import('../docs/page')).generateMetadata(),
  '/pricing': async () => (await import('../pricing/layout')).generateMetadata(),
  '/download': async () => (await import('../download/page')).generateMetadata(),
  '/privacy': async () => (await import('../privacy/page')).metadata,
  '/terms': async () => (await import('../terms/page')).metadata,
  ...Object.fromEntries(
    ARTICLES.map((a) => [
      `/docs/${a.id}`,
      async () => (await import('../docs/[article]/page')).generateMetadata({ params: Promise.resolve({ article: a.id }) }),
    ])
  ),
}

test('the site URL is the https production host', () => {
  expect(SITE_URL).toBe('https://agent-store.panghuli.tech')
})

test('robots lets crawlers in and names the sitemap', () => {
  const r = robots()
  expect(r.rules).toEqual({ userAgent: '*', allow: '/' })
  expect(r.sitemap).toBe(`${SITE_URL}/sitemap.xml`)
})

test('the sitemap is built per request, when the catalog API is reachable', () => {
  expect(sitemapDynamic).toBe('force-dynamic')
})

test('every sitemap page has its own canonical, title, description and og image', async () => {
  const urls = (await sitemap()).map((e) => e.url)
  const statics = urls.filter((u) => !u.startsWith(`${SITE_URL}/store/`))
  expect(statics.sort()).toEqual(Object.keys(pages).map((p) => `${SITE_URL}${p}`).sort())

  const titles = new Set<string>()
  const descriptions = new Set<string>()
  for (const [path, load] of Object.entries(pages)) {
    const m = await load()
    const canonical = path || '/'
    expect(m.alternates?.canonical).toBe(canonical)
    expect(m.robots).toBeUndefined()
    const og = m.openGraph as { url?: string; images?: unknown[]; title?: string }
    expect(og.url).toBe(canonical)
    expect(og.images).toEqual([OG_IMAGE])
    const title = typeof m.title === 'string' ? m.title : (m.title as { absolute: string }).absolute
    expect(titles.has(title)).toBe(false)
    titles.add(title)
    expect(m.description?.length ?? 0).toBeGreaterThan(20)
    expect(descriptions.has(m.description!)).toBe(false)
    descriptions.add(m.description!)
  }
})

test('store search results and sort orders are not indexed; categories are', async () => {
  const { generateMetadata } = await import('../store/page')
  const search = await generateMetadata({ searchParams: Promise.resolve({ q: 'git' }) })
  expect(search.robots).toEqual({ index: false, follow: true })
  const sorted = await generateMetadata({ searchParams: Promise.resolve({ sort: 'stars' }) })
  expect(sorted.robots).toEqual({ index: false, follow: true })
  const category = await generateMetadata({ searchParams: Promise.resolve({ category: 'mcp' }) })
  expect(category.robots).toBeUndefined()
  expect(category.alternates?.canonical).toBe('/store?category=mcp')
})

test('sign-in pages are not indexed', async () => {
  const { metadata } = await import('../auth/layout')
  expect(metadata.robots).toEqual({ index: false, follow: false })
})

test('structured data uses absolute https URLs and cannot break out of its script tag', () => {
  for (const data of [siteJsonLd('d'), clientJsonLd('d')]) {
    const urls = JSON.stringify(data).match(/"https?:[^"]+"/g) ?? []
    for (const url of urls.filter((u) => u !== '"https://schema.org"')) expect(url.startsWith(`"${SITE_URL}/`)).toBe(true)
  }
  const html = renderToStaticMarkup(<JsonLd data={{ name: '</script><b>' }} />)
  expect(html).not.toContain('</script><b>')
  expect(JSON.parse(html.replace(/^<script[^>]*>|<\/script>$/g, ''))).toEqual({ name: '</script><b>' })
})
