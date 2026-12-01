import type { Metadata } from 'next';
import React from 'react';
import RootHtmlShell from '@/components/RootHtmlShell';
import { baseMetadata } from '@/lib/metadata';

export const metadata: Metadata = baseMetadata;

export default function RedirectRootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <RootHtmlShell lang="en">{children}</RootHtmlShell>;
}
