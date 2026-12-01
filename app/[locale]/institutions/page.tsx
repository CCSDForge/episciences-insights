import type { Metadata } from 'next';
import InstitutionSection from '@/components/sections/InstitutionSection';
import { Locale } from '@/lib/i18n/translations';
import { buildSectionMetadata } from '@/lib/metadata';

export function generateStaticParams() {
  return [{ locale: 'en' }, { locale: 'fr' }, { locale: 'es' }];
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const loc = (locale === 'fr' || locale === 'es' ? locale : 'en') as Locale;

  const titles: Record<Locale, string> = {
    fr: 'Statistiques à l’usage des institutions - Episciences Insights',
    en: 'Institution Statistics - Episciences Insights',
    es: 'Estadísticas por institución - Episciences Insights',
  };

  const descriptions: Record<Locale, string> = {
    fr: 'Indicateurs à destination des universités et centres de recherche : réseaux de co-autorat, revues hébergeuses et financeurs.',
    en: 'Indicators for universities and research bodies: co-authorship networks, publishing journals, and research grants.',
    es: 'Indicadores para universidades y centros de investigación: redes de coautoría, revistas receptoras y financiación.',
  };

  return buildSectionMetadata({
    locale: loc,
    section: 'institutions',
    title: titles[loc],
    description: descriptions[loc],
  });
}

export default function InstitutionPage() {
  return <InstitutionSection />;
}
