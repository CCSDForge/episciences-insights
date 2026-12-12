'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
} from 'recharts';
import ChartContainer from '@/components/ChartContainer';
import ChartTooltip, {
  CHART_GRID_STROKE,
  CHART_LINE_CURSOR,
} from '@/components/ChartTooltip';
import { Handshake, X } from 'lucide-react';
import { Publication } from '@/lib/types';
import { useTranslation } from '@/lib/i18n/LanguageContext';

interface FunderStorylineProps {
  data: Publication[];
}

// Default to Top 10 so series colors and stacked bands remain visually distinguishable
const DEFAULT_TOP_N = 10;
const OTHER_COLOR = '#94a3b8';

// Deterministic golden-angle palette generating distinct harmonic colors
function getFunderColors(count: number): string[] {
  const colors: string[] = [];
  for (let i = 0; i < count; i++) {
    const hue = Math.round((i * 137.508) % 360);
    const saturation = 70 + (i % 3) * 8;
    const lightness = 42 + (i % 4) * 4;
    colors.push(`hsl(${hue}, ${saturation}%, ${lightness}%)`);
  }
  return colors;
}

const formatNum = (n: number) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');

export default function FunderStoryline({ data }: FunderStorylineProps) {
  const { t } = useTranslation();
  const [topLimit, setTopLimit] = useState<number>(DEFAULT_TOP_N);
  const [hoveredSeries, setHoveredSeries] = useState<string | null>(null);
  const [pinnedSeries, setPinnedSeries] = useState<string | null>(null);

  const { chartData, series, colorByName, totalFunders, seriesTotals } = useMemo(() => {
    const totalsByFunder: Record<string, number> = {};
    data.forEach((p) => {
      const seen = new Set(p.awards.map((a) => a.funder).filter(Boolean));
      seen.forEach((funder) => {
        totalsByFunder[funder] = (totalsByFunder[funder] || 0) + 1;
      });
    });

    const topFunders = Object.entries(totalsByFunder)
      .sort((a, b) => b[1] - a[1])
      .slice(0, topLimit)
      .map(([name]) => name);
    const topSet = new Set(topFunders);
    const hasOther = Object.keys(totalsByFunder).length > topLimit;
    const series = hasOther ? [...topFunders, t.funderStoryline.other] : topFunders;
    const palette = getFunderColors(topFunders.length);
    const colorByName = new Map(
      series.map((name, i) => [name, name === t.funderStoryline.other ? OTHER_COLOR : palette[i]])
    );

    const byYear: Record<string, Record<string, number>> = {};
    const seriesTotals = new Map<string, number>();

    data.forEach((p) => {
      const fundersInPub = new Set(p.awards.map((a) => a.funder).filter(Boolean));
      if (fundersInPub.size === 0) return;
      const year = p.year.toString();
      if (!byYear[year]) byYear[year] = {};
      fundersInPub.forEach((f) => {
        const key = topSet.has(f) ? f : t.funderStoryline.other;
        byYear[year][key] = (byYear[year][key] || 0) + 1;
        seriesTotals.set(key, (seriesTotals.get(key) || 0) + 1);
      });
    });

    const chartData = Object.keys(byYear)
      .sort()
      .map((year) => ({ year, ...byYear[year] }));

    return {
      chartData,
      series,
      colorByName,
      totalFunders: Object.keys(totalsByFunder).length,
      seriesTotals,
    };
  }, [data, topLimit, t.funderStoryline.other]);

  const effectivePinned = pinnedSeries && series.includes(pinnedSeries) ? pinnedSeries : null;
  const effectiveHovered = hoveredSeries && series.includes(hoveredSeries) ? hoveredSeries : null;
  const activeSeries = effectiveHovered ?? effectivePinned;

  useEffect(() => {
    if (!effectivePinned) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPinnedSeries(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [effectivePinned]);

  if (chartData.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-8 text-center rounded-3xl border-2 border-dashed bg-teal-50/30 dark:bg-teal-900/10 border-teal-100 dark:border-teal-900/30">
        <Handshake size={48} className="mb-4 text-teal-200 dark:text-teal-800" aria-hidden="true" />
        <h4 className="text-lg font-bold mb-2 text-teal-900 dark:text-teal-100">{t.funderStoryline.noDataTitle}</h4>
        <p className="text-sm italic max-w-md text-teal-600/70 dark:text-teal-400/60">{t.funderStoryline.noDataDesc}</p>
      </div>
    );
  }

  return (
    <div className="w-full bg-white dark:bg-zinc-900 rounded-3xl ring-1 ring-zinc-200 dark:ring-zinc-800 p-8">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-100 pb-6 dark:border-zinc-800">
        <div className="flex items-center gap-3">
          <div className="p-2.5 text-white rounded-2xl shadow-lg bg-teal-600 shadow-teal-600/20" aria-hidden="true">
            <Handshake size={24} />
          </div>
          <div>
            <h3 className="text-2xl font-black tracking-tight text-zinc-900 dark:text-zinc-50 font-heading">{t.funderStoryline.title}</h3>
            <p className="text-[10px] font-black text-zinc-600 dark:text-zinc-400 uppercase tracking-widest mt-1">{t.funderStoryline.subtitle}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div
            role="group"
            aria-label={t.funderStoryline.topLimitAria}
            className="flex items-center gap-1 rounded-xl bg-zinc-100 dark:bg-zinc-800 p-1"
          >
            {[10, 25, 50].map((num) => (
              <button
                key={num}
                type="button"
                aria-pressed={topLimit === num}
                onClick={() => setTopLimit(num)}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                  topLimit === num
                    ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                Top {num}
              </button>
            ))}
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {t.funderStoryline.topShown
              .replace('{shown}', String(series.includes(t.funderStoryline.other) ? topLimit : series.length))
              .replace('{total}', formatNum(totalFunders))}
          </p>
        </div>
      </div>

      <div className="h-[400px] w-full">
        <ChartContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={CHART_GRID_STROKE} />
            <XAxis
              dataKey="year"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 12, fontWeight: 600, fill: 'currentColor' }}
              className="text-zinc-600 dark:text-zinc-400"
            />
            <YAxis hide />
            <Tooltip
              cursor={CHART_LINE_CURSOR}
              wrapperStyle={{ pointerEvents: 'none', zIndex: 30 }}
              content={({ active, payload, label }) => {
                const items = payload || [];
                const yearTotal = items.reduce((sum, item) => sum + (Number(item.value) || 0), 0);
                return (
                  <ChartTooltip
                    active={active}
                    payload={items}
                    label={label}
                    hideZero
                    sortDescending
                    maxItems={8}
                    highlightedKey={activeSeries}
                    highlightedBadgeLabel={t.funderStoryline.focusedFunder}
                    valueFormatter={(val) => {
                      const n = Number(val) || 0;
                      const pct = yearTotal > 0 ? Math.round((n / yearTotal) * 100) : 0;
                      return `${formatNum(n)} (${pct}%)`;
                    }}
                    moreItemsLabel={(remCount) =>
                      t.funderStoryline.moreFunders.replace('{count}', String(remCount))
                    }
                    footer={() => {
                      const unit =
                        yearTotal === 1
                          ? t.funderStoryline.publicationSingular
                          : t.funderStoryline.publicationPlural;
                      return (
                        <div className="flex items-center justify-between gap-4 font-bold">
                          <span className="text-[var(--tooltip-muted)]">{t.funderStoryline.yearTotal}</span>
                          <span className="tabular-nums text-[var(--tooltip-fg)]">
                            {formatNum(yearTotal)} {unit}
                          </span>
                        </div>
                      );
                    }}
                  />
                );
              }}
            />
            {series.map((name) => {
              const color = colorByName.get(name) || OTHER_COLOR;
              const isActive = activeSeries === name;
              const isDimmed = activeSeries !== null && !isActive;

              return (
                <Area
                  key={name}
                  type="monotone"
                  dataKey={name}
                  stackId="1"
                  stroke={color}
                  fill={color}
                  fillOpacity={isActive ? 0.92 : isDimmed ? 0.12 : 0.78}
                  strokeOpacity={isDimmed ? 0.25 : 1}
                  strokeWidth={isActive ? 2.5 : 1.5}
                  activeDot={
                    isActive
                      ? { r: 5, strokeWidth: 2, stroke: 'var(--tooltip-bg)', fill: color }
                      : false
                  }
                  onMouseEnter={() => setHoveredSeries(name)}
                  onMouseLeave={() => setHoveredSeries((prev) => (prev === name ? null : prev))}
                  onClick={() => setPinnedSeries((prev) => (prev === name ? null : name))}
                  style={{ cursor: 'pointer' }}
                />
              );
            })}
          </AreaChart>
        </ChartContainer>
      </div>

      {/* Interactive Legend with cross-highlighting */}
      <div className="mt-6 rounded-2xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-100 dark:border-zinc-800 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            {t.funderStoryline.legendHint}
          </p>
          {effectivePinned && (
            <button
              type="button"
              onClick={() => setPinnedSeries(null)}
              className="inline-flex items-center gap-1 rounded-lg bg-zinc-200/80 dark:bg-zinc-700 px-2 py-0.5 text-[11px] font-bold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-300 dark:hover:bg-zinc-600 transition-colors cursor-pointer"
            >
              <X size={12} aria-hidden="true" />
              <span>{t.funderStoryline.clearFocus}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 max-h-48 overflow-y-auto">
          {series.map((name) => {
            const isPinned = effectivePinned === name;
            const isActive = activeSeries === name;
            const isDimmed = activeSeries !== null && !isActive;
            const total = seriesTotals.get(name) || 0;

            return (
              <button
                key={name}
                type="button"
                aria-pressed={isPinned}
                onMouseEnter={() => setHoveredSeries(name)}
                onMouseLeave={() => setHoveredSeries((prev) => (prev === name ? null : prev))}
                onFocus={() => setHoveredSeries(name)}
                onBlur={() => setHoveredSeries((prev) => (prev === name ? null : prev))}
                onClick={() => setPinnedSeries((prev) => (prev === name ? null : name))}
                title={`${name} (${formatNum(total)})`}
                className={`inline-flex items-center gap-2 min-w-0 rounded-xl px-2.5 py-1.5 text-left transition-all cursor-pointer border ${
                  isActive
                    ? 'bg-white dark:bg-zinc-800 border-[var(--episciences-cyan-01)] ring-2 ring-[var(--episciences-cyan-01)]/30 shadow-xs'
                    : 'bg-transparent border-transparent hover:bg-white/70 dark:hover:bg-zinc-800/70'
                } ${isDimmed ? 'opacity-45' : 'opacity-100'}`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0 ring-1 ring-black/15 dark:ring-white/20"
                  style={{ backgroundColor: colorByName.get(name) }}
                  aria-hidden="true"
                />
                <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200 truncate max-w-[220px]">
                  {name}
                </span>
                <span className="text-[11px] font-bold tabular-nums text-zinc-500 dark:text-zinc-400 shrink-0">
                  {formatNum(total)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
