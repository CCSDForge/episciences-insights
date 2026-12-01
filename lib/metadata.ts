import type { Metadata } from 'next';
import type { Locale } from '@/lib/i18n/types';
import type { CorpusStats } from '@/lib/data';

const DEFAULT_SITE_URL = 'https://insights.episciences.org';

export function getSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, '');
}

const OG_LOCALE_MAP: Record<Locale, string> = {
  en: 'en_US',
  fr: 'fr_FR',
  es: 'es_ES',
};

const OG_IMAGE = {
  url: '/og-image.png',
  width: 1200,
  height: 630,
  alt: 'Episciences Insights — Scientific Impact & Open Science Analytics',
};

export const baseMetadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: 'Episciences Insights',
  description:
    'Scientific impact, funding, open science, topics, and global readership analytics for Episciences Diamond Open Access journals.',
  openGraph: {
    siteName: 'Episciences Insights',
    type: 'website',
    images: [OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    images: [OG_IMAGE.url],
  },
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-32x32.png', type: 'image/png', sizes: '32x32' },
      { url: '/favicon-16x16.png', type: 'image/png', sizes: '16x16' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  manifest: '/site.webmanifest',
};

function buildLanguageAlternates(siteUrl: string, sectionPath: string) {
  const suffix = sectionPath ? `${sectionPath}/` : '';
  return {
    'x-default': `${siteUrl}/en/${suffix}`,
    en: `${siteUrl}/en/${suffix}`,
    fr: `${siteUrl}/fr/${suffix}`,
    es: `${siteUrl}/es/${suffix}`,
  };
}

export function buildSectionMetadata({
  locale,
  section = '',
  title,
  description,
}: {
  locale: Locale;
  section?: string;
  title: string;
  description: string;
}): Metadata {
  const siteUrl = getSiteUrl();
  const suffix = section ? `${section}/` : '';
  const url = `${siteUrl}/${locale}/${suffix}`;
  const alternateLocale = (['en', 'fr', 'es'] as const)
    .filter((l) => l !== locale)
    .map((l) => OG_LOCALE_MAP[l]);

  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: buildLanguageAlternates(siteUrl, section),
    },
    openGraph: {
      title,
      description,
      url,
      siteName: 'Episciences Insights',
      locale: OG_LOCALE_MAP[locale],
      alternateLocale,
      type: 'website',
      images: [OG_IMAGE],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [OG_IMAGE.url],
    },
  };
}

export function buildRootRedirectMetadata({
  section = '',
  title,
  description,
}: {
  section?: string;
  title: string;
  description: string;
}): Metadata {
  const siteUrl = getSiteUrl();
  const suffix = section ? `${section}/` : '';
  const canonical = `${siteUrl}/en/${suffix}`;

  return {
    title,
    description,
    alternates: {
      canonical,
      languages: buildLanguageAlternates(siteUrl, section),
    },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: 'Episciences Insights',
      locale: 'en_US',
      type: 'website',
      images: [OG_IMAGE],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [OG_IMAGE.url],
    },
  };
}

export function buildJsonLd({
  locale,
  corpusStats,
}: {
  locale: Locale;
  corpusStats?: CorpusStats;
}) {
  const siteUrl = getSiteUrl();
  const localizedUrl = `${siteUrl}/${locale}/`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${siteUrl}/#organization`,
        name: 'CCSD - Centre pour la Communication Scientifique Directe',
        alternateName: 'Episciences',
        url: 'https://www.episciences.org/',
        logo: `${siteUrl}/episciences-insights-colors.svg`,
        sameAs: [
          'https://www.ccsd.cnrs.fr/',
          'https://github.com/CCSDForge/episciences-insights',
        ],
      },
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}/#website`,
        url: localizedUrl,
        name: 'Episciences Insights',
        inLanguage: locale,
        publisher: { '@id': `${siteUrl}/#organization` },
      },
      {
        '@type': 'Dataset',
        '@id': `${siteUrl}/#dataset`,
        name: 'Episciences Insights — Open Access Scientific Impact Dataset',
        description:
          'Aggregated bibliometric, funding, open science, disciplinary (OpenAlex, MSC 2020, JEL), and readership indicators for Episciences Diamond Open Access overlay journals.',
        url: localizedUrl,
        license: 'https://creativecommons.org/licenses/by/4.0/',
        isAccessibleForFree: true,
        creator: { '@id': `${siteUrl}/#organization` },
        ...(corpusStats?.collectedAt ? { dateModified: corpusStats.collectedAt } : {}),
        ...(corpusStats?.totalPublications
          ? {
              size: `${corpusStats.totalPublications} publications across ${corpusStats.totalHostedJournals} journals`,
            }
          : {}),
        distribution: [
          {
            '@type': 'DataDownload',
            encodingFormat: 'application/json',
            contentUrl: `${siteUrl}/data/summary.json`,
            name: 'Compact pre-aggregated JSON summary',
          },
          {
            '@type': 'DataDownload',
            encodingFormat: 'application/json',
            contentUrl: `${siteUrl}/data/publications.json`,
            name: 'Full publication-level JSON dataset',
          },
          {
            '@type': 'DataDownload',
            encodingFormat: 'text/plain',
            contentUrl: `${siteUrl}/llms.txt`,
            name: 'LLM-friendly Markdown index',
          },
        ],
      },
    ],
  };
}
