// @vitest-environment happy-dom
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import FunderSummaryTable from '@/components/FunderSummaryTable';
import { LanguageProvider } from '@/lib/i18n/LanguageContext';
import en from '@/lib/i18n/dictionaries/en';

afterEach(() => {
  cleanup();
});

function renderWithLang(ui: React.ReactElement) {
  return render(
    <LanguageProvider initialLocale="en" dictionary={en}>
      {ui}
    </LanguageProvider>
  );
}

describe('FunderSummaryTable', () => {
  it('renders an accessible keyboard-scrollable region, sticky thead, semantic headers, footnote, and formatted counts', () => {
    renderWithLang(
      <FunderSummaryTable
        title="Funding bodies"
        funders={[
          { name: 'Agence Nationale de la Recherche', value: 531, awardsCount: 1902 },
          { name: 'National Science Foundation', value: 486, awardsCount: 856 },
        ]}
      />
    );

    const region = screen.getByRole('region', { name: 'Funding bodies' });
    expect(region.getAttribute('tabindex')).toBe('0');
    expect(region.getAttribute('aria-describedby')).toBeTruthy();

    const table = screen.getByRole('table', { name: 'Funding bodies' });
    const thead = table.querySelector('thead');
    expect(thead?.className).toContain('sticky');

    const colHeaders = screen.getAllByRole('columnheader');
    expect(colHeaders.map((h) => h.textContent)).toEqual(['Funder', 'Articles', 'Cited grants']);
    for (const h of colHeaders) {
      expect(h.getAttribute('scope')).toBe('col');
    }

    const rowHeaders = screen.getAllByRole('rowheader');
    expect(rowHeaders.map((h) => h.textContent)).toEqual([
      'Agence Nationale de la Recherche',
      'National Science Foundation',
    ]);
    for (const h of rowHeaders) {
      expect(h.getAttribute('scope')).toBe('row');
    }

    expect(screen.getByText('531')).toBeTruthy();
    expect(screen.getByText('1,902')).toBeTruthy();
    expect(screen.getByText(en.dashboard.funderTableFootnote)).toBeTruthy();
  });

  it('defaults to Top 25, toggles Top 50 and All with aria-pressed, and filters via search input', () => {
    const funders = Array.from({ length: 60 }, (_, idx) => ({
      name: idx === 42 ? 'Special Quantum Funder' : `Funder ${idx + 1}`,
      value: 100 - idx,
      awardsCount: 150 - idx,
    }));

    renderWithLang(<FunderSummaryTable title="Funding bodies" funders={funders} />);

    // Default limit is Top 25
    expect(screen.getAllByRole('rowheader')).toHaveLength(25);
    expect(screen.getByText('25 of 60')).toBeTruthy();

    const top25Btn = screen.getByRole('button', { name: 'Top 25' });
    const top50Btn = screen.getByRole('button', { name: 'Top 50' });
    const allBtn = screen.getByRole('button', { name: 'All (60)' });

    expect(top25Btn.getAttribute('aria-pressed')).toBe('true');
    expect(top50Btn.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(top50Btn);
    expect(screen.getAllByRole('rowheader')).toHaveLength(50);
    expect(screen.getByText('50 of 60')).toBeTruthy();
    expect(top50Btn.getAttribute('aria-pressed')).toBe('true');
    expect(top25Btn.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(allBtn);
    expect(screen.getAllByRole('rowheader')).toHaveLength(60);
    expect(screen.getByText('60 of 60')).toBeTruthy();
    expect(allBtn.getAttribute('aria-pressed')).toBe('true');

    // Search matches across all funders even if previously limited
    fireEvent.click(top25Btn);
    expect(screen.getAllByRole('rowheader')).toHaveLength(25);

    const searchInput = screen.getByRole('searchbox', {
      name: en.dashboard.funderTableSearchPlaceholder,
    });
    fireEvent.change(searchInput, { target: { value: 'Special Quantum' } });
    expect(screen.getAllByRole('rowheader')).toHaveLength(1);
    expect(screen.getByText('Special Quantum Funder')).toBeTruthy();
    expect(screen.getByText('1 of 60')).toBeTruthy();

    fireEvent.change(searchInput, { target: { value: 'zzzzz-no-match' } });
    expect(screen.queryAllByRole('rowheader')).toHaveLength(0);
    expect(screen.getByText(en.dashboard.funderTableNoMatch)).toBeTruthy();
  });

  it('returns nothing when funders is empty', () => {
    renderWithLang(<FunderSummaryTable title="Empty" funders={[]} />);
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('region')).toBeNull();
  });
});
