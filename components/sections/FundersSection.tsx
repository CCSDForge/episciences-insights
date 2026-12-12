'use client';

import React, { useState, useMemo, useRef, useEffect, useId } from 'react';
import dynamic from 'next/dynamic';
import {
  FlaskConical,
  BarChart3,
  Share2,
  Grid3x3,
  Orbit,
  Waypoints,
  Route,
  Search,
  ChevronDown,
  RotateCcw,
  Maximize2,
} from 'lucide-react';
import { useTranslation } from '@/lib/i18n/LanguageContext';
import { useDashboard } from '@/components/DashboardContext';
import ChartContainer from '@/components/ChartContainer';
import { CHART_BAR_CURSOR } from '@/components/ChartTooltip';
import { BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import FunderStoryline from '@/components/FunderStoryline';
import FullscreenModal from '@/components/FullscreenModal';
import ChartExportMenu from '@/components/ChartExportMenu';
import GlobalFilterBar from '@/components/GlobalFilterBar';
import ViewSegmentedControl, { ViewOption } from '@/components/ViewSegmentedControl';

const FunderViewSkeleton = () => (
  <div className="h-[420px] rounded-3xl bg-zinc-50/30 dark:bg-zinc-950/20 border border-zinc-100 dark:border-zinc-800 animate-pulse" />
);

const FunderCofundingNetwork = dynamic(() => import('@/components/FunderCofundingNetwork'), { ssr: false, loading: FunderViewSkeleton });
const FunderCofundingMatrix = dynamic(() => import('@/components/FunderCofundingMatrix'), { ssr: false, loading: FunderViewSkeleton });
const FunderCofundingClusterNetwork = dynamic(() => import('@/components/FunderCofundingClusterNetwork'), { ssr: false, loading: FunderViewSkeleton });
const FunderSankey = dynamic(() => import('@/components/FunderSankey'), { ssr: false, loading: FunderViewSkeleton });

const FunderGeographicFlowMap = dynamic(
  () => import('@/components/FunderGeographicFlowMap'),
  {
    ssr: false,
    loading: FunderViewSkeleton,
  }
);

type FunderView = 'overview' | 'network' | 'matrix' | 'cluster' | 'sankey' | 'flows';

export default function FundersSection() {
  const { t } = useTranslation();
  const formatNum = (n: number) => new Intl.NumberFormat(t.localeTag).format(n);
  const { state, actions, data } = useDashboard();
  const { funderFilter, funderLimit } = state;
  const { setFunderFilter, setFunderLimit } = actions;
  const { filteredData, funderData, allFunders, funders } = data;

  const [activeView, setActiveView] = useState<FunderView>('overview');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isFunderOpen, setIsFunderOpen] = useState(false);
  const [funderSearch, setFunderSearch] = useState('');
  const [activeOptionIndex, setActiveOptionIndex] = useState<number>(-1);
  const funderListboxId = useId();
  const funderButtonRef = useRef<HTMLButtonElement>(null);
  const funderInputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const funderVolumeChartRef = useRef<HTMLDivElement>(null);
  const relationalViewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isFunderOpen) return;
    const rafId = requestAnimationFrame(() => funderInputRef.current?.focus());
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsFunderOpen(false);
        setActiveOptionIndex(-1);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsFunderOpen(false);
        setActiveOptionIndex(-1);
        funderButtonRef.current?.focus();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFunderOpen]);

  const groupedFunders = useMemo(() => {
    const query = funderSearch.toLowerCase().trim();
    const filtered = query
      ? allFunders.filter((f) => f.toLowerCase().includes(query))
      : allFunders;
    const groups: Record<string, string[]> = {};
    filtered.forEach((f) => {
      const letter = /^[A-Z]/.test(f[0].toUpperCase()) ? f[0].toUpperCase() : '#';
      if (!groups[letter]) groups[letter] = [];
      groups[letter].push(f);
    });
    return groups;
  }, [allFunders, funderSearch]);

  const { flatOptions, indexByFunder } = useMemo(() => {
    const flat = ['all'];
    const map = new Map<string, number>();
    Object.values(groupedFunders).forEach((list) => {
      list.forEach((f) => {
        map.set(f, flat.length);
        flat.push(f);
      });
    });
    return { flatOptions: flat, indexByFunder: map };
  }, [groupedFunders]);

  const selectFunderOption = (value: string) => {
    setFunderFilter(value);
    setIsFunderOpen(false);
    setFunderSearch('');
    setActiveOptionIndex(-1);
    requestAnimationFrame(() => funderButtonRef.current?.focus());
  };

  useEffect(() => {
    if (!isFunderOpen || activeOptionIndex < 0) return;
    document.getElementById(`${funderListboxId}-opt-${activeOptionIndex}`)?.scrollIntoView({
      block: 'nearest',
    });
  }, [isFunderOpen, activeOptionIndex, funderListboxId]);

  const funderFilteredData = useMemo(() => {
    if (funderFilter === 'all') return filteredData;
    return filteredData.filter((p) => p.awards.some((a) => a.funder === funderFilter));
  }, [filteredData, funderFilter]);

  const FUNDER_VIEWS: ViewOption<FunderView>[] = [
    { id: 'overview', label: t.dashboard.funderOverview, icon: <BarChart3 size={15} /> },
    { id: 'network', label: t.common.network, icon: <Share2 size={15} /> },
    { id: 'matrix', label: t.common.matrix, icon: <Grid3x3 size={15} /> },
    { id: 'cluster', label: t.common.cluster, icon: <Orbit size={15} /> },
    { id: 'sankey', label: 'Sankey', icon: <Waypoints size={15} /> },
    { id: 'flows', label: t.common.flowMap, icon: <Route size={15} /> },
  ];

  return (
    <section id="panel-funder" aria-labelledby="funders-heading" className="space-y-8 animate-in fade-in duration-300">
      {/* Purpose Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[var(--episciences-cyan-00)]/15 via-[var(--episciences-cyan-00)]/5 to-transparent p-6 border border-[var(--episciences-cyan-01)]/30">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center p-1.5 rounded-lg bg-[var(--episciences-cyan-00)]/20 text-[var(--episciences-cyan-03)] dark:text-[var(--episciences-cyan-00)]" aria-hidden="true">
                <FlaskConical size={16} />
              </span>
              <h1 id="funders-heading" className="text-base font-black uppercase tracking-wider text-[var(--episciences-cyan-04)] dark:text-[var(--episciences-cyan-00)]">
                {t.dashboard.funderTitle}
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 max-w-3xl leading-relaxed">
              {t.dashboard.funderDesc}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--episciences-cyan-04)] dark:text-[var(--episciences-cyan-00)] shrink-0 bg-white/95 dark:bg-zinc-900/90 px-3 py-1.5 rounded-xl border border-[var(--episciences-cyan-01)]/40 dark:border-[var(--episciences-cyan-00)]/40">
            <span>{t.dashboard.funderSource}</span>
          </div>
        </div>
      </div>

      {/* Global Filters */}
      <GlobalFilterBar />

      {/* Control Row: Views + Search Specific Funder */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4">
        <ViewSegmentedControl<FunderView>
          views={FUNDER_VIEWS}
          activeView={activeView}
          onChange={setActiveView}
          ariaLabel="Modes de visualisation des financeurs"
          className="border-b-0 pb-0"
        />

        {/* Funder Search Dropdown */}
        <div className="flex items-center gap-3">
          <div className="relative min-w-[240px] max-w-[320px]" ref={dropdownRef}>
            <button
              ref={funderButtonRef}
              id="funder-filter-button-sec"
              type="button"
              aria-label={t.dashboard.filterByFunder}
              aria-haspopup="listbox"
              aria-expanded={isFunderOpen}
              aria-controls={isFunderOpen ? funderListboxId : undefined}
              onClick={() => {
                setIsFunderOpen((prev) => !prev);
                setActiveOptionIndex(-1);
              }}
              className="w-full flex items-center justify-between rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-bold text-zinc-900 shadow-xs focus:ring-2 focus:ring-[var(--primary-focus)] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 transition-all text-left cursor-pointer"
            >
              <span className="truncate">{funderFilter === 'all' ? t.dashboard.allFunders : funderFilter}</span>
              <ChevronDown className={`h-3.5 w-3.5 text-zinc-500 shrink-0 ml-1.5 transition-transform ${isFunderOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>

            {isFunderOpen && (
              <div className="absolute right-0 z-50 mt-1 w-[320px] rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-900 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                <div className="p-2 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/50">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                    <input
                      ref={funderInputRef}
                      id="funder-search-input-sec"
                      role="combobox"
                      aria-expanded={isFunderOpen}
                      aria-controls={funderListboxId}
                      aria-autocomplete="list"
                      aria-activedescendant={
                        activeOptionIndex >= 0 && activeOptionIndex < flatOptions.length
                          ? `${funderListboxId}-opt-${activeOptionIndex}`
                          : undefined
                      }
                      aria-label={t.dashboard.filterByFunder}
                      type="text"
                      placeholder={t.dashboard.funderSearchPlaceholder}
                      value={funderSearch}
                      onChange={(e) => {
                        setFunderSearch(e.target.value);
                        setActiveOptionIndex(-1);
                      }}
                      onKeyDown={(e) => {
                        if (flatOptions.length === 0) return;
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          setActiveOptionIndex((prev) => (prev < flatOptions.length - 1 ? prev + 1 : 0));
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          setActiveOptionIndex((prev) => (prev > 0 ? prev - 1 : flatOptions.length - 1));
                        } else if (e.key === 'Home') {
                          e.preventDefault();
                          setActiveOptionIndex(0);
                        } else if (e.key === 'End') {
                          e.preventDefault();
                          setActiveOptionIndex(flatOptions.length - 1);
                        } else if (e.key === 'Enter' && activeOptionIndex >= 0 && flatOptions[activeOptionIndex] !== undefined) {
                          e.preventDefault();
                          selectFunderOption(flatOptions[activeOptionIndex]);
                        }
                      }}
                      className="w-full rounded-lg border border-zinc-200 bg-white pl-8 pr-3 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 outline-none focus:ring-2 focus:ring-[var(--primary-focus)] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                </div>
                <div className="sr-only" role="status" aria-live="polite">
                  {funderSearch.trim()
                    ? t.filters.resultsCount.replace('{count}', String(Math.max(0, flatOptions.length - 1)))
                    : ''}
                </div>
                <ul id={funderListboxId} role="listbox" aria-label={t.dashboard.filterByFunder} className="max-h-60 overflow-y-auto p-1 text-xs">
                  <li
                    id={`${funderListboxId}-opt-0`}
                    role="option"
                    aria-selected={funderFilter === 'all'}
                    onClick={() => selectFunderOption('all')}
                    className={`px-3 py-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer transition-colors ${
                      funderFilter === 'all'
                        ? 'bg-[var(--episciences-cyan-00)]/15 text-[var(--episciences-cyan-03)] dark:text-[var(--episciences-cyan-00)] font-bold'
                        : 'text-zinc-700 dark:text-zinc-300'
                    } ${activeOptionIndex === 0 ? 'ring-2 ring-[var(--primary-focus)] ring-inset' : ''}`}
                  >
                    {t.dashboard.allFunders}
                  </li>
                  {Object.entries(groupedFunders).map(([country, list]) => (
                    <React.Fragment key={country}>
                      <li role="presentation" className="px-3 pt-2 pb-1 font-bold text-[10px] uppercase text-zinc-500 dark:text-zinc-400 tracking-wider">
                        {country}
                      </li>
                      {list.map((f) => {
                        const currentIdx = indexByFunder.get(f) ?? -1;
                        const isHighlighted = activeOptionIndex === currentIdx;
                        return (
                          <li
                            key={f}
                            id={`${funderListboxId}-opt-${currentIdx}`}
                            role="option"
                            aria-selected={funderFilter === f}
                            onClick={() => selectFunderOption(f)}
                            className={`px-3 py-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer transition-colors ${
                              funderFilter === f
                                ? 'bg-[var(--episciences-cyan-00)]/15 text-[var(--episciences-cyan-03)] dark:text-[var(--episciences-cyan-00)] font-bold'
                                : 'text-zinc-700 dark:text-zinc-300'
                            } ${isHighlighted ? 'ring-2 ring-[var(--primary-focus)] ring-inset' : ''}`}
                          >
                            {f}
                          </li>
                        );
                      })}
                    </React.Fragment>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {funderFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setFunderFilter('all')}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 dark:text-rose-400 dark:hover:bg-rose-950/50 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              title={t.common.resetFilters}
            >
              <RotateCcw className="h-3 w-3" />
              <span>{t.common.reset}</span>
            </button>
          )}
        </div>
      </div>

      {/* Overview View: Storyline & Volume */}
      {activeView === 'overview' && (
        <div className="space-y-10 animate-in fade-in duration-300">
          <FunderStoryline data={funderFilteredData} />

          <div className="rounded-2xl bg-white p-8 ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800">
            <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-zinc-900 dark:text-zinc-50 font-heading">
                  {t.dashboard.funderVolumeTitle}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  {t.dashboard.funderVolumeDesc}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl shadow-inner">
                  {([50, 100, 500] as const).map((limit) => (
                    <button
                      key={limit}
                      type="button"
                      aria-pressed={funderLimit === limit}
                      onClick={() => setFunderLimit(limit)}
                      className={`px-4 py-1.5 text-xs font-black uppercase tracking-widest rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--episciences-cyan-01)] ${
                        funderLimit === limit
                          ? 'bg-white dark:bg-zinc-700 text-[var(--episciences-cyan-03)] dark:text-[var(--episciences-cyan-00)] shadow-xs'
                          : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'
                      }`}
                    >
                      Top {limit}
                    </button>
                  ))}
                </div>
                <ChartExportMenu
                  targetRef={funderVolumeChartRef}
                  data={funderData}
                  filename={`episciences-funders-volume-top-${funderLimit}`}
                  csvColumns={[
                    { key: 'name', header: 'Funder_Name' },
                    { key: 'value', header: 'Publications_Count' },
                    { key: 'awardsCount', header: 'Awards_Count' },
                  ]}
                />
              </div>
            </div>

            <div
              ref={funderVolumeChartRef}
              tabIndex={0}
              role="region"
              aria-label={t.dashboard.funderVolumeTitle}
              className="overflow-y-auto overflow-x-hidden pr-2 border border-zinc-100 rounded-xl dark:border-zinc-800 p-4 bg-zinc-50/30 dark:bg-zinc-950/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--episciences-cyan-01)]"
              style={{ height: '520px' }}
            >
              <div style={{ height: `${Math.max(400, funderData.length * 40)}px`, width: '100%' }}>
                <ChartContainer width="100%" height="100%">
                  <BarChart data={funderData} layout="vertical" margin={{ left: 20, right: 40, top: 20, bottom: 20 }}>
                    <XAxis type="number" hide />
                    <YAxis
                      dataKey="name"
                      type="category"
                      width={260}
                      tick={{ fontSize: 11, fill: 'currentColor', fontWeight: 600, className: 'text-zinc-700 dark:text-zinc-300' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={CHART_BAR_CURSOR}
                      wrapperStyle={{ pointerEvents: 'none', zIndex: 30 }}
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;
                        const entry = payload[0].payload as { name: string; value: number; awardsCount: number };
                        return (
                          <div
                            className="pointer-events-none rounded-2xl border border-[var(--tooltip-border)] bg-[var(--tooltip-bg)] text-[var(--tooltip-fg)] p-4 text-xs space-y-1.5 max-w-xs"
                            style={{ boxShadow: 'var(--tooltip-shadow)' }}
                          >
                            <p className="font-extrabold text-[var(--tooltip-fg)] text-sm">{entry.name}</p>
                            <div className="flex items-center justify-between gap-4">
                              <span className="text-[var(--tooltip-muted)]">{t.dashboard.funderPublicationsLabel}</span>
                              <span className="font-black tabular-nums text-[var(--episciences-cyan-03)] dark:text-[var(--episciences-cyan-00)]">
                                {formatNum(entry.value)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-4">
                              <span className="text-[var(--tooltip-muted)]">{t.dashboard.funderAwardsLabel}</span>
                              <span className="font-bold tabular-nums text-[var(--tooltip-fg)]">
                                {formatNum(entry.awardsCount)}
                              </span>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="value" fill="var(--episciences-cyan-01)" radius={[0, 8, 8, 0]} barSize={24} />
                  </BarChart>
                </ChartContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Relational Views */}
      {activeView !== 'overview' && (
        <div className="space-y-4 animate-in fade-in duration-300">
          <div className="flex items-center justify-end gap-2">
            <ChartExportMenu
              targetRef={relationalViewRef}
              filename={`episciences-funders-${activeView}`}
            />
            <button
              type="button"
              onClick={() => setIsFullscreen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase tracking-wider rounded-xl bg-white/90 dark:bg-zinc-800/90 text-zinc-700 dark:text-zinc-200 hover:bg-white dark:hover:bg-zinc-700 shadow-xs border border-zinc-200/80 dark:border-zinc-700 backdrop-blur-sm transition-all hover:scale-105 cursor-pointer"
              title={t.common.fullscreen}
              aria-label={t.common.fullscreen}
            >
              <Maximize2 size={13} aria-hidden="true" />
              <span className="hidden sm:inline">{t.common.fullscreen}</span>
            </button>
          </div>
          <div ref={relationalViewRef}>
            {activeView === 'network' && <FunderCofundingNetwork data={funderFilteredData} />}
            {activeView === 'matrix' && <FunderCofundingMatrix data={funderFilteredData} />}
            {activeView === 'cluster' && <FunderCofundingClusterNetwork data={funderFilteredData} />}
            {activeView === 'sankey' && <FunderSankey data={funderFilteredData} funders={funders} />}
            {activeView === 'flows' && <FunderGeographicFlowMap data={funderFilteredData} funders={funders} />}
          </div>
        </div>
      )}

      {/* Fullscreen Modal View */}
      {isFullscreen && (
        <FullscreenModal
          isOpen={isFullscreen}
          onClose={() => setIsFullscreen(false)}
          title={`${t.common.funders} - ${FUNDER_VIEWS.find((v) => v.id === activeView)?.label || activeView}`}
          subtitle={`${filteredData.length.toLocaleString(t.localeTag)} ${t.common.publications.toLowerCase()}`}
        >
          {activeView === 'network' && <FunderCofundingNetwork data={funderFilteredData} />}
          {activeView === 'matrix' && <FunderCofundingMatrix data={funderFilteredData} />}
          {activeView === 'cluster' && <FunderCofundingClusterNetwork data={funderFilteredData} />}
          {activeView === 'sankey' && <FunderSankey data={funderFilteredData} funders={funders} />}
          {activeView === 'flows' && <FunderGeographicFlowMap data={funderFilteredData} funders={funders} />}
        </FullscreenModal>
      )}
    </section>
  );
}
