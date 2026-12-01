import type { Metadata } from 'next';
import RootRedirect from '@/components/RootRedirect';
import { buildRootRedirectMetadata } from '@/lib/metadata';

export const metadata: Metadata = buildRootRedirectMetadata({
  section: 'network',
  title: 'Network Explorer - Episciences Insights',
  description:
    'Interactive network analysis of co-funding, global affiliations, MSC classifications, and research topics across Episciences publications.',
});

export default function NetworkRootPage() {
  return <RootRedirect targetPath="network" />;
}
