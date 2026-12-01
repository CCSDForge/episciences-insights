import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import { getCorpusStats, getFunders } from '@/lib/data';
import NetworkExplorer from '@/components/NetworkExplorer';
import { Locale } from '@/lib/i18n/translations';
import { getDictionary } from '@/lib/i18n/getDictionary';
import { buildSectionMetadata } from '@/lib/metadata';

export function generateStaticParams() {
  return [{ locale: 'en' }, { locale: 'fr' }, { locale: 'es' }];
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === 'fr' || locale === 'es' ? locale : 'en') as Locale;

  const titles: Record<Locale, string> = {
    en: 'Network Explorer - Episciences Insights',
    fr: 'Explorateur de réseaux - Episciences Insights',
    es: 'Explorador de redes - Episciences Insights',
  };

  const descriptions: Record<Locale, string> = {
    en: 'Interactive network analysis of co-funding, global affiliations, MSC classifications, and research topics across Episciences publications.',
    fr: 'Analyse interactive des réseaux de co-financement, collaborations internationales, classifications MSC et thématiques de recherche pour Episciences.',
    es: 'Análisis interactivo de redes de cofinanciamiento, colaboraciones internacionales, clasificaciones MSC y temas de investigación para Episciences.',
  };

  return buildSectionMetadata({
    locale: loc,
    section: 'network',
    title: titles[loc],
    description: descriptions[loc],
  });
}

export default async function LocaleNetworkPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const validLocale = (locale === 'fr' || locale === 'es' ? locale : 'en') as Locale;
  const [t, corpusStats, funders] = await Promise.all([
    getDictionary(validLocale),
    Promise.resolve(getCorpusStats()),
    getFunders(),
  ]);
  const numLocale = validLocale === 'fr' ? 'fr-FR' : validLocale === 'es' ? 'es-ES' : 'en-US';

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      <header>
        <Link
          href={`/${validLocale}/`}
          className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-zinc-500 hover:text-[var(--primary-text)] dark:text-zinc-400 dark:hover:text-[var(--primary-accent)] transition-colors"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          {t.common.backToDashboard}
        </Link>
        <h1 className="mt-4 font-heading text-3xl font-black tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-4xl">
          {t.header.networkExplorerBtn}
        </h1>
        <p className="mt-2 max-w-2xl text-sm font-medium text-zinc-600 dark:text-zinc-400">
          {t.networkExplorer.subtitle.replace('{count}', corpusStats.totalPublications.toLocaleString(numLocale))}
        </p>
      </header>

      <NetworkExplorer funders={funders} />
    </div>
  );
}
