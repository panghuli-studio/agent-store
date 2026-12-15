import { SUPPORT_EMAIL } from '@/lib/support'
import Link from 'next/link'
import { getLocale, getTranslations } from 'next-intl/server'

export interface LegalSection {
  title: string
  body?: string
  bullets?: string[]
}

interface LegalPageProps {
  title: string
  /** ISO date of the last revision. */
  updated: string
  sections: LegalSection[]
  /** The other legal page, linked at the bottom. */
  other: 'privacy' | 'terms'
}

export async function LegalPage({ title, updated, sections, other }: LegalPageProps) {
  const locale = await getLocale()
  const t = await getTranslations('site.legal')
  const tf = await getTranslations('site.footer')
  const date = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(updated))

  return (
    <section className="page-hero">
      <article lang={locale} className="narrow legal">
        <h1 className="h1">{title}</h1>
        <p lang={locale} className="cap">
          <time dateTime={updated}>{t('updated', { date })}</time>
        </p>
        <p role="note" className="notice">{t('pending')}</p>
        {sections.map((s) => (
          <section key={s.title}>
            <h2>{s.title}</h2>
            {s.body && <p>{s.body}</p>}
            {s.bullets && (
              <ul>
                {s.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
        <p><a className="link" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>
        <p lang={locale} className="legal-links">
          <Link href="/" className="link">
            {t('home')}
          </Link>
          <Link href={`/${other}`} className="link">
            {tf(other)}
          </Link>
        </p>
      </article>
    </section>
  )
}
