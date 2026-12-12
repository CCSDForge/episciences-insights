'use client';

import React, { useState, useRef, useEffect, useMemo, useId } from 'react';
import { usePathname } from 'next/navigation';
import { ChevronDown, RotateCcw, Filter, Search, Check, X } from 'lucide-react';
import { useDashboard } from '@/components/DashboardContext';
import { useTranslation } from '@/lib/i18n/LanguageContext';

interface FilterSelectProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  selectClassName?: string;
  children: React.ReactNode;
}

function FilterSelect({
  id,
  label,
  value,
  onChange,
  className = '',
  selectClassName = '',
  children,
}: FilterSelectProps) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <label htmlFor={id} className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
        {label}
      </label>
      <div className="relative flex-1">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`w-full appearance-none rounded-xl border border-zinc-300 bg-white pl-3 pr-8 py-1.5 text-xs font-bold text-zinc-900 shadow-xs focus:ring-2 focus:ring-[var(--primary-focus)] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 outline-none transition-colors cursor-pointer ${selectClassName}`}
        >
          {children}
        </select>
        <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500 pointer-events-none" aria-hidden="true" />
      </div>
    </div>
  );
}

function InstitutionCombobox() {
  const { state, actions, data } = useDashboard();
  const { institutionFilter } = state;
  const { setInstitutionFilter } = actions;
  const { institutionsList } = data;
  const { t } = useTranslation();

  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const INITIAL_LIMIT = 100;
  const STEP = 100;
  const [displayLimit, setDisplayLimit] = useState(INITIAL_LIMIT);
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const formatNum = (n: number) => new Intl.NumberFormat(t.localeTag).format(n);

  const selectedInst = useMemo(() => {
    if (institutionFilter === 'all') return null;
    return institutionsList.find((i) => i.id === institutionFilter || i.ror === institutionFilter || i.name === institutionFilter) || null;
  }, [institutionFilter, institutionsList]);

  const allMatchingInstitutions = useMemo(() => {
    if (!searchTerm.trim()) return institutionsList;
    const lower = searchTerm.toLowerCase();
    return institutionsList.filter(
      (i) => i.name.toLowerCase().includes(lower) || (i.country && i.country.toLowerCase().includes(lower))
    );
  }, [institutionsList, searchTerm]);

  const visibleInstitutions = useMemo(() => {
    return allMatchingInstitutions.slice(0, displayLimit);
  }, [allMatchingInstitutions, displayLimit]);

  const hasMore = visibleInstitutions.length < allMatchingInstitutions.length;
  const remainingCount = allMatchingInstitutions.length - visibleInstitutions.length;

  const optionValues = useMemo(
    () => ['all', ...visibleInstitutions.map((inst) => inst.id)],
    [visibleInstitutions]
  );

  useEffect(() => {
    if (!isOpen || activeIndex < 0) return;
    optionRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, activeIndex]);

  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsOpen(false);
        setActiveIndex(-1);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleOpen = () => {
    setIsOpen(true);
    setDisplayLimit(INITIAL_LIMIT);
    setActiveIndex(-1);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleSelect = (id: string) => {
    setInstitutionFilter(id);
    setIsOpen(false);
    setSearchTerm('');
    setDisplayLimit(INITIAL_LIMIT);
    setActiveIndex(-1);
    requestAnimationFrame(() => buttonRef.current?.focus());
  };

  const allLabel = t.filters.allInstitutions;
  const labelText = t.filters.institution;
  const searchPlaceholder = t.filters.searchInstitutionPlaceholder;

  return (
    <div ref={containerRef} className="relative flex items-center gap-2 min-w-[260px] max-w-[420px] flex-1">
      <label htmlFor="filter-institution-button" className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
        {labelText}
      </label>
      <div className="relative flex-1">
        <button
          ref={buttonRef}
          id="filter-institution-button"
          type="button"
          onClick={handleOpen}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-controls={isOpen ? listboxId : undefined}
          aria-label={labelText}
          className="w-full flex items-center justify-between gap-2 rounded-xl border border-zinc-300 bg-white pl-3 pr-8 py-1.5 text-xs font-bold text-zinc-900 shadow-xs focus:ring-2 focus:ring-[var(--primary-focus)] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 outline-none transition-colors text-left truncate cursor-pointer"
        >
          <span className="truncate">
            {selectedInst ? selectedInst.name : allLabel}
          </span>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500 pointer-events-none" aria-hidden="true" />
        </button>

        {isOpen && (
          <div className="absolute left-0 top-full mt-1.5 w-[380px] sm:w-[440px] max-w-[90vw] z-50 rounded-2xl border border-zinc-200 bg-white p-2 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900 animate-in fade-in zoom-in-95 duration-100">
            {/* Search Input */}
            <div className="relative mb-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
              <input
                ref={inputRef}
                id="filter-institution-search-input"
                type="text"
                role="combobox"
                aria-expanded={isOpen}
                aria-controls={listboxId}
                aria-autocomplete="list"
                aria-activedescendant={
                  activeIndex >= 0 && activeIndex < optionValues.length
                    ? `${listboxId}-opt-${activeIndex}`
                    : undefined
                }
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setDisplayLimit(INITIAL_LIMIT);
                  setActiveIndex(-1);
                }}
                onKeyDown={(e) => {
                  if (optionValues.length === 0) return;
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActiveIndex((prev) => (prev < optionValues.length - 1 ? prev + 1 : 0));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActiveIndex((prev) => (prev > 0 ? prev - 1 : optionValues.length - 1));
                  } else if (e.key === 'Home') {
                    e.preventDefault();
                    setActiveIndex(0);
                  } else if (e.key === 'End') {
                    e.preventDefault();
                    setActiveIndex(optionValues.length - 1);
                  } else if (e.key === 'Enter' && activeIndex >= 0 && optionValues[activeIndex] !== undefined) {
                    e.preventDefault();
                    handleSelect(optionValues[activeIndex]);
                  }
                }}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-8 pr-8 py-1.5 text-xs font-medium text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-[var(--primary-focus)] focus:bg-white dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:bg-zinc-800"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setDisplayLimit(INITIAL_LIMIT);
                  }}
                  aria-label={t.filters.clearSearch}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                >
                  <X size={12} aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Live result count for screen readers */}
            <div className="sr-only" role="status" aria-live="polite">
              {searchTerm.trim()
                ? t.filters.resultsCount.replace('{count}', String(allMatchingInstitutions.length))
                : ''}
            </div>

            {/* List */}
            <div id={listboxId} role="listbox" aria-label={labelText} className="max-h-80 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800">
              <button
                ref={(el) => { optionRefs.current[0] = el; }}
                id={`${listboxId}-opt-0`}
                type="button"
                role="option"
                aria-selected={institutionFilter === 'all'}
                onClick={() => handleSelect('all')}
                className={`w-full flex items-center justify-between px-3 py-2 text-xs rounded-lg text-left transition-colors cursor-pointer ${
                  institutionFilter === 'all'
                    ? 'bg-[var(--primary-focus)]/10 text-[var(--primary-text)] font-black'
                    : 'hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                } ${activeIndex === 0 ? 'ring-2 ring-[var(--primary-focus)] ring-inset' : ''}`}
              >
                <span>{allLabel}</span>
                {institutionFilter === 'all' && <Check size={14} aria-hidden="true" />}
              </button>

              {visibleInstitutions.map((inst, idx) => {
                const isSelected = institutionFilter === inst.id;
                const optionIdx = idx + 1;
                const isHighlighted = activeIndex === optionIdx;
                return (
                  <button
                    key={inst.id}
                    ref={(el) => { optionRefs.current[optionIdx] = el; }}
                    id={`${listboxId}-opt-${optionIdx}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(inst.id)}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2 text-xs rounded-lg text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--primary-focus)]/10 text-[var(--primary-text)] font-black'
                        : 'hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                    } ${isHighlighted ? 'ring-2 ring-[var(--primary-focus)] ring-inset' : ''}`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="truncate font-semibold text-zinc-900 dark:text-zinc-100">
                        {inst.name}
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-zinc-500 dark:text-zinc-400">
                        {inst.country && <span>{inst.country}</span>}
                        {inst.ror && <span className="font-mono text-[9px] opacity-75">ROR</span>}
                      </div>
                    </div>
                    <div className="shrink-0 flex items-center gap-2">
                      <div
                        className="flex flex-col items-end text-right"
                        title={t.filters.uniquePubsAffiliations
                          .replace('{count}', formatNum(inst.count))
                          .replace('{affCount}', formatNum(inst.affiliationsCount))}
                      >
                        <span className="rounded-md bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[10px] font-bold text-zinc-700 dark:text-zinc-300">
                          {formatNum(inst.count)} {t.filters.pubsShort}
                        </span>
                        <span className="text-[9px] text-zinc-400 dark:text-zinc-500 mt-0.5 font-medium">
                          {formatNum(inst.affiliationsCount)} {t.filters.affShort}
                        </span>
                      </div>
                      {isSelected && <Check size={14} className="text-[var(--primary-text)]" aria-hidden="true" />}
                    </div>
                  </button>
                );
              })}

              {hasMore && (
                <div className="p-2 text-center">
                  <button
                    type="button"
                    onClick={() => setDisplayLimit((prev) => prev + STEP)}
                    className="w-full py-2 px-3 text-xs font-bold text-[var(--primary-text)] hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer border border-dashed border-zinc-200 dark:border-zinc-700"
                  >
                    {t.filters.showMoreInstitutions.replace('{count}', formatNum(remainingCount))}
                  </button>
                </div>
              )}

              {visibleInstitutions.length === 0 && (
                <div className="py-4 text-center text-xs text-zinc-500">
                  {t.filters.noInstitutionFound}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function GlobalFilterBar() {
  const { t, locale } = useTranslation();
  const formatNum = (n: number) => new Intl.NumberFormat(t.localeTag).format(n);
  const pathname = usePathname();
  const isHome = pathname === `/${locale}` || pathname === `/${locale}/`;
  const isHelp = pathname?.includes(`/${locale}/help`);

  const { state, actions, data } = useDashboard();
  const { yearFilter, journalFilter, institutionFilter } = state;
  const { setYearFilter, setJournalFilter, resetFilters } = actions;
  const { filteredData, years, journals } = data;

  if (isHome || isHelp) return null;

  const isJournalPage = pathname?.includes('/journals') || pathname?.includes('/revues');
  const isInstitutionPage = pathname?.includes('/institutions');
  const isPlatformPage = pathname?.includes('/platform') || pathname?.includes('/plateforme');

  const hasActiveFilters =
    yearFilter !== 'all' ||
    (isJournalPage && journalFilter !== 'all') ||
    (isInstitutionPage && institutionFilter !== 'all') ||
    (!isJournalPage && !isInstitutionPage && !isPlatformPage && (journalFilter !== 'all' || institutionFilter !== 'all'));

  return (
    <section
      aria-label={t.filters.filtersAria}
      className="rounded-2xl bg-white p-4 ring-1 ring-zinc-200 dark:bg-zinc-900/90 dark:ring-zinc-800 transition-colors"
    >
      <div className="flex flex-wrap items-center gap-4">
        {/* Filter icon label */}
        <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          <Filter size={14} className="text-[var(--primary-text)]" aria-hidden="true" />
          <span>{t.filters.filtersLabel}</span>
        </div>

        {/* Publication Year (always shown on filtered views) */}
        <FilterSelect
          id="filter-year-global"
          label={t.common.year}
          value={yearFilter}
          onChange={setYearFilter}
        >
          <option value="all">{t.common.allYears}</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </FilterSelect>

        {/* Journal Filter (shown on journal page or legacy views) */}
        {(isJournalPage || (!isInstitutionPage && !isPlatformPage)) && (
          <FilterSelect
            id="filter-journal-global"
            label={t.common.journal}
            value={journalFilter}
            onChange={setJournalFilter}
            className="min-w-[200px] max-w-[360px] flex-1"
            selectClassName="truncate"
          >
            <option value="all">{t.common.allJournals}</option>
            {journals.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </FilterSelect>
        )}

        {/* Institution Filter (shown on institution page) */}
        {isInstitutionPage && <InstitutionCombobox />}

        {/* Publication Count & Reset */}
        <div className="flex items-center gap-3 ml-auto">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 dark:text-rose-400 dark:hover:bg-rose-950/50 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              title={t.common.resetFilters}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.common.reset}</span>
            </button>
          )}

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-semibold text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
            <strong className="font-black text-zinc-900 dark:text-zinc-100">{formatNum(filteredData.length)}</strong>
            <span>{t.common.publications.toLowerCase()}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
