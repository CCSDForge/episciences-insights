import type { MetadataRoute } from 'next';
import { getCorpusStats, getLastUpdated } from '@/lib/data';
import { getSiteUrl } from '@/lib/metadata';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const corpusStats = getCorpusStats();
  const collectedDate = corpusStats.collectedAt || getLastUpdated();
  const parsed = collectedDate ? new Date(collectedDate) : null;
  const lastModified = parsed && !Number.isNaN(parsed.getTime()) ? parsed : new Date();

  const locales = ['en', 'fr', 'es'] as const;
  const sections = ['journals', 'institutions', 'platform', 'usage', 'reach', 'topics', 'funders', 'open-science', 'network', 'help'] as const;

  const entries: MetadataRoute.Sitemap = [];

  // Root per-locale entries
  for (const loc of locales) {
    entries.push({
      url: `${siteUrl}/${loc}/`,
      lastModified,
      changeFrequency: 'weekly',
      priority: 1.0,
      alternates: {
        languages: {
          'x-default': `${siteUrl}/en/`,
          en: `${siteUrl}/en/`,
          fr: `${siteUrl}/fr/`,
          es: `${siteUrl}/es/`,
        },
      },
    });
  }

  // Section entries
  for (const sec of sections) {
    for (const loc of locales) {
      entries.push({
        url: `${siteUrl}/${loc}/${sec}/`,
        lastModified,
        changeFrequency: 'weekly',
        priority: 0.9,
        alternates: {
          languages: {
            'x-default': `${siteUrl}/en/${sec}/`,
            en: `${siteUrl}/en/${sec}/`,
            fr: `${siteUrl}/fr/${sec}/`,
            es: `${siteUrl}/es/${sec}/`,
          },
        },
      });
    }
  }

  return entries;
}
