import type { Metadata } from 'next';
import JournalSection from '@/components/sections/JournalSection';
import { Locale } from '@/lib/i18n/translations';
import { buildSectionMetadata } from '@/lib/metadata';

export function generateStaticParams() {
  return [{ locale: 'en' }, { locale: 'fr' }, { locale: 'es' }];
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === 'fr' || locale === 'es' ? locale : 'en') as Locale;

  const titles: Record<Locale, string> = {
    fr: 'Statistiques à l’usage des revues - Episciences Insights',
    en: 'Journal Statistics - Episciences Insights',
    es: 'Estadísticas de revistas - Episciences Insights',
  };

  const descriptions: Record<Locale, string> = {
    fr: 'Tableau de bord dédié aux comités éditoriaux : lectorat, autorat, thématiques et financeurs.',
    en: 'Editorial dashboard for journal teams: readership, authorship, topics, and research funders.',
    es: 'Panel editorial para revistas: lectores, autoría, temas y entidades financiadoras.',
  };

  return buildSectionMetadata({
    locale: loc,
    section: 'journals',
    title: titles[loc],
    description: descriptions[loc],
  });
}

export default function JournalPage() {
  return <JournalSection />;
}
