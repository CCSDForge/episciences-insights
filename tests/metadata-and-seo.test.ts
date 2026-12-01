import { afterEach, describe, expect, it } from 'vitest';
import {
  buildJsonLd,
  buildRootRedirectMetadata,
  buildSectionMetadata,
  getSiteUrl,
} from '@/lib/metadata';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';

const ORIGINAL_SITE_URL = process.env.NEXT_PUBLIC_SITE_URL;

afterEach(() => {
  if (ORIGINAL_SITE_URL === undefined) {
    delete process.env.NEXT_PUBLIC_SITE_URL;
  } else {
    process.env.NEXT_PUBLIC_SITE_URL = ORIGINAL_SITE_URL;
  }
});

describe('lib/metadata SEO helpers', () => {
  it('normalizes NEXT_PUBLIC_SITE_URL and falls back to production domain', () => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    expect(getSiteUrl()).toBe('https://insights.episciences.org');

    process.env.NEXT_PUBLIC_SITE_URL = 'https://preprod.insights.episciences.org///';
    expect(getSiteUrl()).toBe('https://preprod.insights.episciences.org');
  });

  it('builds complete section metadata with canonical, hreflang, OpenGraph, and Twitter cards', () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://insights.episciences.org';

    const meta = buildSectionMetadata({
      locale: 'fr',
      section: 'journals',
      title: 'Statistiques revues',
      description: 'Description FR',
    });

    expect(meta.title).toBe('Statistiques revues');
    expect(meta.alternates?.canonical).toBe('https://insights.episciences.org/fr/journals/');
    expect(meta.alternates?.languages).toEqual({
      'x-default': 'https://insights.episciences.org/en/journals/',
      en: 'https://insights.episciences.org/en/journals/',
      fr: 'https://insights.episciences.org/fr/journals/',
      es: 'https://insights.episciences.org/es/journals/',
    });
    expect(meta.openGraph).toMatchObject({
      title: 'Statistiques revues',
      description: 'Description FR',
      url: 'https://insights.episciences.org/fr/journals/',
      siteName: 'Episciences Insights',
      locale: 'fr_FR',
      alternateLocale: ['en_US', 'es_ES'],
      type: 'website',
    });
    expect(meta.twitter).toMatchObject({
      card: 'summary_large_image',
      title: 'Statistiques revues',
      images: ['/og-image.png'],
    });
  });

  it('builds localized home metadata without trailing double slashes', () => {
    const meta = buildSectionMetadata({
      locale: 'es',
      title: 'Inicio',
      description: 'Desc ES',
    });

    expect(meta.alternates?.canonical).toBe('https://insights.episciences.org/es/');
    expect(meta.openGraph).toMatchObject({
      locale: 'es_ES',
      alternateLocale: ['en_US', 'fr_FR'],
    });
  });

  it('builds root redirect metadata pointing canonical to /en/', () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://example.org';

    const rootMeta = buildRootRedirectMetadata({
      title: 'Episciences Insights',
      description: 'Root desc',
    });
    expect(rootMeta.alternates?.canonical).toBe('https://example.org/en/');

    const networkMeta = buildRootRedirectMetadata({
      section: 'network',
      title: 'Network Explorer',
      description: 'Network desc',
    });
    expect(networkMeta.alternates?.canonical).toBe('https://example.org/en/network/');
  });

  it('builds JSON-LD @graph with Organization, WebSite, and Dataset', () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://insights.episciences.org';

    const ld = buildJsonLd({
      locale: 'fr',
      corpusStats: {
        totalPublications: 8255,
        totalHostedJournals: 47,
        activeJournals: 41,
        collectedAt: '2026-11-26T12:10:19.840Z',
      },
    });

    expect(ld['@context']).toBe('https://schema.org');
    expect(ld['@graph']).toHaveLength(3);
    const dataset = ld['@graph'][2] as Record<string, unknown>;
    expect(dataset['@type']).toBe('Dataset');
    expect(dataset.dateModified).toBe('2026-11-26T12:10:19.840Z');
    expect(dataset.size).toContain('8255');
    expect(dataset.license).toBe('https://creativecommons.org/licenses/by/4.0/');
  });

  it('omits optional dataset fields when corpusStats is not provided', () => {
    const ld = buildJsonLd({ locale: 'en' });
    const dataset = ld['@graph'][2] as Record<string, unknown>;
    expect(dataset.dateModified).toBeUndefined();
    expect(dataset.size).toBeUndefined();
  });
});

describe('app/robots and app/sitemap', () => {
  it('generates robots.txt pointing to sitemap with configured siteUrl', () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://custom.episciences.org/';
    const res = robots();
    expect(res.sitemap).toBe('https://custom.episciences.org/sitemap.xml');
  });

  it('generates sitemap entries with hreflang alternates and valid lastModified date', () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://insights.episciences.org';
    const entries = sitemap();
    // 3 locale roots + 10 sections * 3 locales = 33 entries
    expect(entries).toHaveLength(33);
    expect(entries[0].url).toBe('https://insights.episciences.org/en/');
    expect(entries[0].lastModified).toBeInstanceOf(Date);
    expect(entries[0].alternates?.languages?.fr).toBe('https://insights.episciences.org/fr/');
  });
});
