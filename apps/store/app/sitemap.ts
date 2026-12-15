import type { MetadataRoute } from 'next'
import { listResources } from '@/lib/catalog'
import { resourceHref } from '@/lib/resource'
import { ARTICLES } from '@/lib/docs'
import { SITE_URL } from '@/lib/seo'

// Built per request: prerendered at image build time the catalog API is unreachable, and the
// cached sitemap kept no resource pages at all.
export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // The catalog holds ~68k records; the sitemap lists the top page in the store's default order.
  const page = await listResources({ kind: null, q: '', sort: 'default' }, 0, 100).catch(() => null)
  const resources = page?.ok ? page.resources : []

  const staticRoutes: MetadataRoute.Sitemap = ['', '/store', '/client', '/docs', ...ARTICLES.map((a) => `/docs/${a.id}`), '/pricing', '/download', '/privacy', '/terms'].map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: 'weekly',
    priority: path === '' ? 1 : 0.7,
  }))

  const resourceRoutes: MetadataRoute.Sitemap = resources.map((r) => ({
    url: `${SITE_URL}${resourceHref(r)}`,
    lastModified: r.origin.upstreamUpdatedAt ?? r.origin.syncedAt,
    changeFrequency: 'weekly',
    priority: 0.6,
  }))

  return [...staticRoutes, ...resourceRoutes]
}
