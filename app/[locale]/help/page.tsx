import type { Metadata } from 'next';
import HelpSection from '@/components/sections/HelpSection';
import { Locale } from '@/lib/i18n/translations';
import { getCorpusStats } from '@/lib/data';
import { getHelpPageData } from '@/lib/help';
import { buildSectionMetadata } from '@/lib/metadata';

export function generateStaticParams() {
  return [{ locale: 'en' }, { locale: 'fr' }, { locale: 'es' }];
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === 'fr' || locale === 'es' ? locale : 'en') as Locale;
  const helpData = getHelpPageData(loc);

  return buildSectionMetadata({
    locale: loc,
    section: 'help',
    title: `${helpData.frontmatter.title} - Episciences Insights`,
    description: helpData.frontmatter.subtitle,
  });
}

export default async function HelpPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const loc = (locale === 'fr' || locale === 'es' ? locale : 'en') as Locale;
  const corpusStats = getCorpusStats();
  const helpData = getHelpPageData(loc, corpusStats);

  return <HelpSection locale={loc} data={helpData} />;
}
