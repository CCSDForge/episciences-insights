import type { Metadata } from 'next';
import RootRedirect from '@/components/RootRedirect';
import { buildRootRedirectMetadata } from '@/lib/metadata';

export const metadata: Metadata = buildRootRedirectMetadata({
  title: 'Episciences Insights',
  description:
    'Visualizing scientific research impact, funding, and open science indicators for Episciences publications.',
});

export default function RootPage() {
  return <RootRedirect targetPath="" />;
}
