import type { Metadata } from 'next'

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://agent-store.panghuli.tech'
export const SITE_NAME = 'Agent Store'

// A page that sets openGraph replaces its parent's whole openGraph, including the image from
// app/opengraph-image.tsx, so every page names the image again.
export const OG_IMAGE = {
  url: '/opengraph-image',
  width: 1200,
  height: 630,
  alt: 'Agent Store: skills, MCP servers and providers for your agents',
}

interface PageMetadata {
  /** Path of the page's canonical URL, resolved against metadataBase. */
  path: string
  title: string
  description: string
  /** The title is used as is, without the " · Agent Store" suffix. */
  absoluteTitle?: boolean
  type?: 'website' | 'article'
}

export function pageMetadata({ path, title, description, absoluteTitle, type = 'website' }: PageMetadata): Metadata {
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type,
      siteName: SITE_NAME,
      url: path,
      title: absoluteTitle ? title : `${title} · ${SITE_NAME}`,
      description,
      images: [OG_IMAGE],
    },
  }
}

/** Home page: the site name Google shows in results, and who publishes it. */
export function siteJsonLd(description: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: SITE_NAME, url: `${SITE_URL}/`, description, publisher: { '@id': `${SITE_URL}/#organization` } },
      { '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: SITE_NAME, url: `${SITE_URL}/`, logo: `${SITE_URL}/icon.png` },
    ],
  }
}

/** The desktop client: free, on the three systems the download page offers. */
export function clientJsonLd(description: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: SITE_NAME,
    url: `${SITE_URL}/client`,
    description,
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'macOS, Windows, Linux',
    downloadUrl: `${SITE_URL}/download`,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher: { '@id': `${SITE_URL}/#organization` },
  }
}
