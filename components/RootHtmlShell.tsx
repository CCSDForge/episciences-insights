import React from 'react';
import Script from 'next/script';
import { Manrope, Noto_Sans } from 'next/font/google';
import '@/app/globals.css';
import { ThemeProvider } from '@/components/ThemeProvider';
import type { Locale } from '@/lib/i18n/types';

const manrope = Manrope({
  variable: '--font-manrope',
  subsets: ['latin'],
  display: 'swap',
});

const notoSans = Noto_Sans({
  variable: '--font-noto-sans',
  subsets: ['latin'],
  display: 'swap',
});

const THEME_INIT_SCRIPT = `
  (function() {
    try {
      var saved = localStorage.getItem('episciences-theme');
      var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (saved === 'dark' || ((!saved || saved === 'system') && prefersDark)) {
        document.documentElement.classList.add('dark');
        document.documentElement.style.colorScheme = 'dark';
      } else {
        document.documentElement.classList.remove('dark');
        document.documentElement.style.colorScheme = 'light';
      }
    } catch (e) {}
  })();
`;

export default function RootHtmlShell({
  lang,
  jsonLd,
  children,
}: Readonly<{
  lang: Locale;
  jsonLd?: Record<string, unknown>;
  children: React.ReactNode;
}>) {
  return (
    <html lang={lang} className="h-full" suppressHydrationWarning>
      {/* eslint-disable-next-line @next/next/no-head-element */}
      <head>
        <link
          rel="alternate"
          type="text/plain"
          href="/llms.txt"
          title="Episciences Insights for LLMs"
        />
        {jsonLd && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
          />
        )}
      </head>
      <body
        className={`${manrope.variable} ${notoSans.variable} font-sans antialiased h-full bg-zinc-50 dark:bg-black text-zinc-900 dark:text-zinc-100`}
      >
        {/* eslint-disable-next-line @next/next/no-before-interactive-script-outside-document */}
        <Script id="theme-init" strategy="beforeInteractive">
          {THEME_INIT_SCRIPT}
        </Script>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
