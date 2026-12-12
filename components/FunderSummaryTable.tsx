'use client';

import React, { useId, useState } from 'react';
import { Search } from 'lucide-react';
import { useTranslation } from '@/lib/i18n/LanguageContext';

export interface FunderSummaryRow {
  name: string;
  value: number;
  awardsCount: number;
}

interface FunderSummaryTableProps {
  title: string;
  funders: FunderSummaryRow[];
  limit?: number;
}

export default function FunderSummaryTable({
  title,
  funders,
  limit = 25,
}: FunderSummaryTableProps) {
  const { t } = useTranslation();
  const headingId = useId();
  const footnoteId = useId();
  const searchId = useId();
  const [visibleLimit, setVisibleLimit] = useState<number | 'all'>(limit);
  const [query, setQuery] = useState('');

  const formatNum = (n: number) => new Intl.NumberFormat(t.localeTag).format(n);

  if (funders.length === 0) return null;

  const trimmed = query.trim().toLowerCase();
  const filtered = trimmed
    ? funders.filter((f) => f.name.toLowerCase().includes(trimmed))
    : funders;
  const rows =
    trimmed || visibleLimit === 'all' ? filtered : filtered.slice(0, visibleLimit);

  const maxArticles = Math.max(1, ...funders.map((r) => r.value));

  const limitOptions: (number | 'all')[] = [];
  if (!trimmed && funders.length > limit) {
    limitOptions.push(limit);
    if (limit < 50 && funders.length > 50) limitOptions.push(50);
    limitOptions.push('all');
  }

  const showSearch = funders.length > 10;
  const showControls = showSearch || limitOptions.length > 0;

  return (
    <div className="space-y-3 pt-4 border-t border-zinc-100 dark:border-zinc-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          id={headingId}
          className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300"
        >
          {title}
        </h3>
        <span
          aria-live="polite"
          className="text-xs font-medium text-zinc-600 dark:text-zinc-400 tabular-nums"
        >
          {t.dashboard.funderTableCount
            .replace('{shown}', formatNum(rows.length))
            .replace('{total}', formatNum(funders.length))}
        </span>
      </div>

      {showControls && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          {showSearch && (
            <div className="relative flex-1 max-w-xs">
              <label htmlFor={searchId} className="sr-only">
                {t.dashboard.funderTableSearchPlaceholder}
              </label>
              <Search
                size={14}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
              />
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.dashboard.funderTableSearchPlaceholder}
                className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 py-1.5 pl-8 pr-3 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--episciences-cyan-01)]"
              />
            </div>
          )}

          {limitOptions.length > 0 && (
            <div className="inline-flex items-center self-start sm:self-auto bg-zinc-100 dark:bg-zinc-800 p-1 rounded-lg">
              {limitOptions.map((opt) => {
                const isActive = visibleLimit === opt;
                const label =
                  opt === 'all'
                    ? `${t.dashboard.funderTableShowAll} (${formatNum(funders.length)})`
                    : `Top ${opt}`;
                return (
                  <button
                    key={String(opt)}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setVisibleLimit(opt)}
                    className={`px-2.5 py-1 text-xs font-bold rounded-md motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--episciences-cyan-01)] ${
                      isActive
                        ? 'bg-white dark:bg-zinc-700 text-[var(--episciences-cyan-03)] dark:text-[var(--episciences-cyan-00)] shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div
        tabIndex={0}
        role="region"
        aria-labelledby={headingId}
        aria-describedby={footnoteId}
        className="max-h-[420px] overflow-auto rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--episciences-cyan-01)] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900"
      >
        <table className="w-full text-left border-separate border-spacing-0 text-xs">
          <caption className="sr-only">{title}</caption>
          <thead className="sticky top-0 z-10 bg-zinc-100 dark:bg-zinc-800">
            <tr className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
              <th
                scope="col"
                className="py-2.5 px-3.5 border-b border-zinc-200 dark:border-zinc-700"
              >
                {t.dashboard.funderTableFunder}
              </th>
              <th
                scope="col"
                className="py-2.5 px-3 text-right whitespace-nowrap border-b border-zinc-200 dark:border-zinc-700"
              >
                {t.dashboard.funderTableArticles}
              </th>
              <th
                scope="col"
                className="py-2.5 px-3.5 text-right whitespace-nowrap border-b border-zinc-200 dark:border-zinc-700"
              >
                {t.dashboard.funderTableGrants}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={3}
                  className="py-6 px-3.5 text-center text-xs text-zinc-600 dark:text-zinc-400"
                >
                  {t.dashboard.funderTableNoMatch}
                </td>
              </tr>
            ) : (
              rows.map((f, idx) => {
                const pct = Math.max(4, Math.round((f.value / maxArticles) * 100));
                const rowBorder =
                  idx < rows.length - 1
                    ? 'border-b border-zinc-200/70 dark:border-zinc-800/80'
                    : '';
                return (
                  <tr
                    key={f.name}
                    className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 motion-safe:transition-colors"
                  >
                    <th
                      scope="row"
                      className={`py-2.5 px-3.5 font-semibold text-zinc-900 dark:text-zinc-100 leading-snug ${rowBorder}`}
                    >
                      <span className="block">{f.name}</span>
                      <span
                        aria-hidden="true"
                        className="mt-1.5 block h-1 w-full rounded-full bg-zinc-200/70 dark:bg-zinc-800 overflow-hidden"
                      >
                        <span
                          className="block h-full rounded-full bg-[var(--episciences-cyan-02)]/80 dark:bg-[var(--episciences-cyan-00)]/80 motion-safe:transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </span>
                    </th>
                    <td
                      className={`py-2.5 px-3 text-right align-top font-bold tabular-nums text-[var(--episciences-cyan-03)] dark:text-[var(--episciences-cyan-00)] whitespace-nowrap ${rowBorder}`}
                    >
                      {formatNum(f.value)}
                    </td>
                    <td
                      className={`py-2.5 px-3.5 text-right align-top font-medium tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap ${rowBorder}`}
                    >
                      {formatNum(f.awardsCount)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <p
        id={footnoteId}
        className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed"
      >
        {t.dashboard.funderTableFootnote}
      </p>
    </div>
  );
}
