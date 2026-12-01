import type { Metadata } from 'next';
import HomePageClient from '@/components/HomePageClient';
import { Locale } from '@/lib/i18n/translations';
import { getDictionary } from '@/lib/i18n/getDictionary';
import { buildSectionMetadata } from '@/lib/metadata';

export function generateStaticParams() {
  return [{ locale: 'en' }, { locale: 'fr' }, { locale: 'es' }];
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const validLocale = (locale === 'fr' || locale === 'es' ? locale : 'en') as Locale;
  const t = await getDictionary(validLocale);

  return buildSectionMetadata({
    locale: validLocale,
    title: t.homePage.metaTitle,
    description: t.homePage.metaDescription,
  });
}

export default async function LocaleHomePage() {
  return <HomePageClient />;
}
