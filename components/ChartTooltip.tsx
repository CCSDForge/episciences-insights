'use client';

import React from 'react';

export const CHART_BAR_CURSOR = { fill: 'var(--chart-cursor-fill)' } as const;
export const CHART_LINE_CURSOR = {
  stroke: 'var(--chart-cursor-stroke)',
  strokeWidth: 1.5,
  strokeDasharray: '4 4',
} as const;
export const CHART_GRID_STROKE = 'var(--chart-grid-stroke)';

export interface ChartTooltipPayloadItem {
  name?: string | number;
  value?: unknown;
  dataKey?: string | number | ((obj: never) => unknown);
  color?: string;
  stroke?: string;
  fill?: string;
  payload?: Record<string, unknown>;
}

export interface ChartTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<ChartTooltipPayloadItem>;
  label?: string | number;
  titleFormatter?: (
    label: string | number | undefined,
    payload: ReadonlyArray<ChartTooltipPayloadItem>
  ) => React.ReactNode;
  nameFormatter?: (name: string, item: ChartTooltipPayloadItem) => string;
  valueFormatter?: (value: unknown, name: string, item: ChartTooltipPayloadItem) => React.ReactNode;
  filterPayload?: (payload: ReadonlyArray<ChartTooltipPayloadItem>) => ChartTooltipPayloadItem[];
  sortDescending?: boolean;
  maxItems?: number;
  hideZero?: boolean;
  highlightedKey?: string | null;
  highlightedBadgeLabel?: string;
  moreItemsLabel?: (remainingCount: number, remainingSum: number) => React.ReactNode;
  footer?: (items: ReadonlyArray<ChartTooltipPayloadItem>, label?: string | number) => React.ReactNode;
  showSwatch?: boolean;
}

function getItemKey(item: ChartTooltipPayloadItem): string {
  const key = typeof item.dataKey === 'function' ? item.name : (item.dataKey ?? item.name);
  return String(key ?? '');
}

function getItemColor(item: ChartTooltipPayloadItem): string {
  return item.color || item.stroke || item.fill || 'var(--episciences-cyan-01)';
}

/**
 * Theme-adaptive Recharts tooltip component with WCAG AA contrast,
 * color swatches paired with neutral text, optional top-item pinning,
 * and bounding for multi-series charts.
 */
export default function ChartTooltip({
  active,
  payload,
  label,
  titleFormatter,
  nameFormatter,
  valueFormatter,
  filterPayload,
  sortDescending = false,
  maxItems,
  hideZero = false,
  highlightedKey = null,
  highlightedBadgeLabel,
  moreItemsLabel,
  footer,
  showSwatch = true,
}: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  let items: ChartTooltipPayloadItem[] = filterPayload ? filterPayload(payload) : [...payload];

  if (hideZero) {
    items = items.filter((item) => (Number(item.value) || 0) > 0);
  }

  if (items.length === 0) {
    return null;
  }

  if (sortDescending) {
    items = [...items].sort((a, b) => (Number(b.value) || 0) - (Number(a.value) || 0));
  }

  const highlightedItem = highlightedKey
    ? items.find((item) => getItemKey(item) === highlightedKey)
    : undefined;

  const listItems = highlightedItem
    ? items.filter((item) => getItemKey(item) !== highlightedKey)
    : items;

  const visibleItems =
    typeof maxItems === 'number' && maxItems >= 0 ? listItems.slice(0, maxItems) : listItems;
  const remainingItems =
    typeof maxItems === 'number' && maxItems >= 0 ? listItems.slice(maxItems) : [];

  const remainingSum = remainingItems.reduce((sum, item) => sum + (Number(item.value) || 0), 0);

  const title = titleFormatter ? titleFormatter(label, items) : label;

  const renderRow = (item: ChartTooltipPayloadItem, index: number, isHighlighted = false) => {
    const rawName = String(item.name ?? (typeof item.dataKey === 'function' ? '' : item.dataKey) ?? '');
    const displayName = nameFormatter ? nameFormatter(rawName, item) : rawName;
    const displayValue = valueFormatter
      ? valueFormatter(item.value, rawName, item)
      : String(item.value ?? '');
    const color = getItemColor(item);

    return (
      <div
        key={`${getItemKey(item)}-${index}`}
        className="flex items-center justify-between gap-4 min-w-0"
      >
        <span
          className={`flex items-center gap-2 min-w-0 ${
            isHighlighted
              ? 'font-bold text-[var(--tooltip-fg)]'
              : 'font-medium text-[var(--tooltip-muted)]'
          }`}
        >
          {showSwatch && (
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0 ring-1 ring-black/15 dark:ring-white/20"
              style={{ backgroundColor: color }}
              aria-hidden="true"
            />
          )}
          <span className="truncate">{displayName}</span>
        </span>
        <span className="font-bold tabular-nums text-[var(--tooltip-fg)] shrink-0">
          {displayValue}
        </span>
      </div>
    );
  };

  return (
    <div
      className="pointer-events-none rounded-2xl border border-[var(--tooltip-border)] bg-[var(--tooltip-bg)] text-[var(--tooltip-fg)] px-3.5 py-3 text-xs max-w-xs space-y-2"
      style={{ boxShadow: 'var(--tooltip-shadow)' }}
    >
      {title !== undefined && title !== null && title !== '' && (
        <p className="font-extrabold text-[var(--tooltip-fg)] text-sm leading-snug">
          {title}
        </p>
      )}

      {highlightedItem && (
        <div className="rounded-xl border border-[var(--episciences-cyan-01)]/40 bg-[var(--episciences-cyan-00)]/12 px-2.5 py-2 space-y-1">
          {highlightedBadgeLabel && (
            <p className="text-[10px] font-black uppercase tracking-wider text-[var(--episciences-cyan-04)] dark:text-[var(--episciences-cyan-00)]">
              {highlightedBadgeLabel}
            </p>
          )}
          {renderRow(highlightedItem, 0, true)}
        </div>
      )}

      {visibleItems.length > 0 && (
        <div className="space-y-1.5">
          {visibleItems.map((item, idx) => renderRow(item, idx, false))}
        </div>
      )}

      {remainingItems.length > 0 && (
        <div className="flex items-center justify-between gap-4 pt-1 text-[11px] font-medium text-[var(--tooltip-muted)]">
          <span>
            {moreItemsLabel
              ? moreItemsLabel(remainingItems.length, remainingSum)
              : `+${remainingItems.length}`}
          </span>
          <span className="font-bold tabular-nums">
            {remainingSum.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')}
          </span>
        </div>
      )}

      {footer && (
        <div className="border-t border-[var(--tooltip-border)] pt-2 text-[11px]">
          {footer(items, label)}
        </div>
      )}
    </div>
  );
}
