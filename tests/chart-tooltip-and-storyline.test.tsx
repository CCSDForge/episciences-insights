// @vitest-environment happy-dom
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ChartTooltip from '@/components/ChartTooltip';
import FunderStoryline from '@/components/FunderStoryline';
import { LanguageProvider } from '@/lib/i18n/LanguageContext';
import en from '@/lib/i18n/dictionaries/en';
import { Publication } from '@/lib/types';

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

function makePublication(year: number, funderNames: string[], index: number): Publication {
  return {
    doi: `10.46298/test.${year}.${index}`,
    title: `Test Paper ${year}-${index}`,
    year,
    journal: {
      name: 'Test Journal',
      issn: '1234-5678',
      id: 'J1',
      code: 'test',
    },
    authors: [],
    sdgs: [],
    awards: funderNames.map((funder) => ({
      name: `Grant for ${funder}`,
      funder,
    })),
    primary_topic: null,
    topics: [],
  };
}

describe('ChartTooltip', () => {
  it('returns null when inactive or empty', () => {
    const { container: inactiveContainer } = render(
      <ChartTooltip active={false} payload={[{ name: 'ANR', value: 10 }]} label="2022" />
    );
    expect(inactiveContainer.firstChild).toBeNull();

    const { container: emptyContainer } = render(
      <ChartTooltip active={true} payload={[]} label="2022" />
    );
    expect(emptyContainer.firstChild).toBeNull();
  });

  it('sorts descending, hides zero values, caps items with overflow summary, and formats tabular numbers', () => {
    render(
      <ChartTooltip
        active={true}
        label="2023"
        hideZero
        sortDescending
        maxItems={2}
        moreItemsLabel={(count) => `+${count} more funders`}
        payload={[
          { name: 'Funder A', dataKey: 'Funder A', value: 5, color: '#ff0000' },
          { name: 'Funder Zero', dataKey: 'Funder Zero', value: 0, color: '#000000' },
          { name: 'Funder B', dataKey: 'Funder B', value: 30, color: '#00ff00' },
          { name: 'Funder C', dataKey: 'Funder C', value: 15, color: '#0000ff' },
          { name: 'Funder D', dataKey: 'Funder D', value: 2, color: '#ff00ff' },
        ]}
      />
    );

    expect(screen.getByText('2023')).toBeTruthy();
    expect(screen.queryByText('Funder Zero')).toBeNull();
    expect(screen.getByText('Funder B')).toBeTruthy();
    expect(screen.getByText('Funder C')).toBeTruthy();
    expect(screen.queryByText('Funder A')).toBeNull();
    expect(screen.queryByText('Funder D')).toBeNull();
    expect(screen.getByText('+2 more funders')).toBeTruthy();
    expect(screen.getByText('7')).toBeTruthy();

    const valueEl = screen.getByText('30');
    expect(valueEl.className).toContain('tabular-nums');
  });

  it('pins highlightedKey into the top callout without duplicating it in the regular list', () => {
    render(
      <ChartTooltip
        active={true}
        label="2024"
        sortDescending
        highlightedKey="Funder A"
        highlightedBadgeLabel="Focused funder"
        payload={[
          { name: 'Funder A', dataKey: 'Funder A', value: 4, color: '#e11d48' },
          { name: 'Funder B', dataKey: 'Funder B', value: 25, color: '#0aa0be' },
        ]}
      />
    );

    expect(screen.getByText('Focused funder')).toBeTruthy();
    expect(screen.getAllByText('Funder A')).toHaveLength(1);
    expect(screen.getAllByText('Funder B')).toHaveLength(1);
  });
});

describe('FunderStoryline', () => {
  const samplePublications: Publication[] = Array.from({ length: 15 }, (_, idx) =>
    makePublication(2020 + (idx % 3), [`Funder ${idx + 1}`], idx)
  );
  // Give Funder 1 extra publications so it ranks clearly first
  samplePublications.push(
    makePublication(2021, ['Funder 1'], 100),
    makePublication(2022, ['Funder 1'], 101)
  );

  it('defaults to Top 10, switches to Top 25, and toggles pinned funder via click, Escape, and clear button', () => {
    renderWithLang(<FunderStoryline data={samplePublications} />);

    const top10Btn = screen.getByRole('button', { name: 'Top 10' });
    const top25Btn = screen.getByRole('button', { name: 'Top 25' });

    expect(top10Btn.getAttribute('aria-pressed')).toBe('true');
    expect(top25Btn.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText('Top 10 of 15 funders shown')).toBeTruthy();

    // Legend includes Funder 1 and the aggregated "Other" bucket
    const funder1Btn = screen.getByRole('button', { name: /^Funder 1 3$/i });
    expect(funder1Btn.getAttribute('aria-pressed')).toBe('false');

    // Pin Funder 1 via legend click
    fireEvent.click(funder1Btn);
    expect(funder1Btn.getAttribute('aria-pressed')).toBe('true');

    // Clear-focus button appears and clears the pin
    const clearBtn = screen.getByRole('button', { name: en.funderStoryline.clearFocus });
    fireEvent.click(clearBtn);
    expect(funder1Btn.getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryByRole('button', { name: en.funderStoryline.clearFocus })).toBeNull();

    // Re-pin and verify Escape clears it
    fireEvent.click(funder1Btn);
    expect(funder1Btn.getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(funder1Btn.getAttribute('aria-pressed')).toBe('false');

    // Switch to Top 25
    fireEvent.click(top25Btn);
    expect(top25Btn.getAttribute('aria-pressed')).toBe('true');
    expect(top10Btn.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText('Top 15 of 15 funders shown')).toBeTruthy();
  });
});
