import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildLlmExports, generateLlmExports } from '../scripts/generate-llm-exports.mjs';

const SAMPLE_PUBLICATIONS = [
  {
    doi: '10.46298/dmtcs.1001',
    title: 'Graph Algorithms | Part 1\nExtended',
    year: 2024,
    journal: {
      name: 'Discrete Mathematics & Theoretical Computer Science',
      code: 'dmtcs',
      issn: '1365-8050',
      id: 'https://openalex.org/S1',
    },
    authors: [
      {
        name: 'Alice Martin',
        orcid: 'https://orcid.org/0000-0001-0000-0001',
        institutions: [
          { name: 'CNRS', ror: 'https://ror.org/02feahw73', country: 'FR' },
        ],
      },
      {
        name: 'Bob Smith',
        orcid: null,
        institutions: [
          { name: 'MIT', ror: 'https://ror.org/042nb2s44', country: 'US' },
        ],
      },
    ],
    sdgs: [{ id: 'sdg9', label: 'Industry, innovation and infrastructure' }],
    awards: [
      {
        id: 'G1',
        name: 'Grant 1',
        funder: 'ANR raw',
        funder_id: 'F1',
      },
      {
        id: 'G2',
        name: 'Grant 2',
        funder: 'ANR raw',
        funder_id: 'F1',
      },
    ],
    primary_topic: {
      id: 'T1',
      name: 'Graph Theory',
      subfield: 'Discrete Math',
      field: 'Mathematics',
      domain: 'Physical Sciences',
    },
    topics: [],
    episciences: {
      msc_codes: ['05C85', '05C90', '68R10'],
      overlay_repository: 'HAL',
    },
    open_science: {
      found_in_openaire: true,
      hosted_repositories: ['HAL', 'arXiv', 'HAL'],
      licenses: ['CC BY', 'CC BY'],
      is_green: true,
      is_in_diamond_journal: true,
      research_communities: ['EOSC', 'EOSC'],
    },
  },
  {
    doi: '10.46298/jpe.2002',
    title: 'Economic Models of Open Science',
    year: 2025,
    journal: {
      name: 'Journal of Philosophical Economics',
      code: 'jpe',
      issn: '1843-2298',
      id: 'https://openalex.org/S2',
    },
    authors: [
      {
        name: 'Claire Dupont',
        orcid: null,
        institutions: [
          { name: 'CNRS', ror: 'https://ror.org/02feahw73', country: 'FR' },
        ],
      },
    ],
    sdgs: [],
    awards: [],
    primary_topic: {
      id: 'T2',
      name: 'Economics of Science',
      field: 'Economics',
      domain: 'Social Sciences',
    },
    topics: [],
    episciences: {
      overlay_repository: 'HAL',
    },
    open_science: {
      found_in_openaire: true,
      hosted_repositories: ['HAL'],
      licenses: ['CC BY 4.0'],
      is_green: true,
      is_in_diamond_journal: false,
      jel_codes: ['A10', 'O30'],
    },
  },
];

const SAMPLE_FUNDERS = {
  F1: {
    name: 'Agence Nationale de la Recherche',
    ror: '00rbzpz17',
    country_code: 'FR',
    country_name: 'France',
    lat: 48.85,
    lng: 2.35,
  },
};

const SAMPLE_LINKED_OUTPUTS = {
  '10.46298/DMTCS.1001': {
    datasets: [{ pid: '10.5281/zenodo.1' }],
    software: [{ pid: 'swh:1:dir:abc' }],
  },
};

const SAMPLE_KPI = {
  generated_at: '2026-11-26T12:12:28+01:00',
  total_papers: 2,
  total_journals: 2,
  journals: {
    dmtcs: {
      rvid: 1,
      name: 'Discrete Mathematics & Theoretical Computer Science',
      papers_count: 1,
      papers: [
        {
          doi: '10.46298/dmtcs.1001',
          paperid: 1001,
          publication_date: '2024-01-01',
          downloads: { total: 120, by_year: { '2024': 70, '2025': 50 } },
          page_views: { total: 300, by_year: { '2024': 180, '2025': 120 } },
          geo: {
            France: { continent: 'Europe', downloads: 80, page_views: 200 },
            'United States': { continent: 'North America', downloads: 40, page_views: 100 },
          },
        },
      ],
    },
  },
};

describe('scripts/generate-llm-exports.mjs', () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'llm-exports-test-'));
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('builds complete Markdown and JSON exports with all expected sections and journal profiles', () => {
    const { summary, files } = buildLlmExports({
      publications: SAMPLE_PUBLICATIONS,
      funders: SAMPLE_FUNDERS,
      corpusStats: {
        totalPublications: 2,
        totalHostedJournals: 47,
        activeJournals: 41,
        collectedAt: '2026-11-26T12:10:19.840Z',
      },
      linkedOutputs: SAMPLE_LINKED_OUTPUTS,
      kpi: SAMPLE_KPI,
      siteUrl: 'https://insights.episciences.org/',
    });

    expect(summary.meta.totalPublications).toBe(2);
    expect(summary.meta.indexedJournals).toBe(2);
    expect(summary.meta.yearRange).toBe('2024–2025');
    expect(summary.coverage.internationalCollaboration).toBe(1);
    expect(summary.coverage.withLinkedDatasets).toBe(1);
    expect(summary.coverage.withLinkedSoftware).toBe(1);
    expect(summary.topFunders[0].name).toBe('Agence Nationale de la Recherche');
    expect(summary.topFunders[0].awards).toBe(2);
    expect(summary.topFunders[0].publications).toBe(1);
    expect(summary.usage?.totalDownloads).toBe(120);

    // Core files
    expect(files['llms.txt']).toContain('# Episciences Insights');
    expect(files['llms.txt']).toContain('https://insights.episciences.org/llm/overview.md');
    expect(files['llms-full.txt']).toContain('# Episciences Insights — Corpus Overview');
    expect(files['llms-full.txt']).toContain('# Episciences Insights — Methodology, Sources & Caveats');
    expect(files['llm/funders.md']).toContain('Agence Nationale de la Recherche');
    expect(files['llm/topics.md']).toContain('05');
    expect(files['llm/topics.md']).toContain('A10');
    expect(files['llm/open-science.md']).toContain('EOSC');
    expect(files['llm/usage.md']).toContain('France');

    // Individual journal profiles & pipe/newline escaping in titles
    expect(files['llm/journals/dmtcs.md']).toContain('Graph Algorithms \\| Part 1 Extended');
    expect(files['llm/journals/dmtcs.md']).toContain('120');
    expect(files['llm/journals/jpe.md']).toContain('Journal of Philosophical Economics');

    // Valid compact JSON summary
    const parsedSummary = JSON.parse(files['data/summary.json']);
    expect(parsedSummary.meta.totalPublications).toBe(2);
  });

  it('deduplicates repeated institutions, MSC sections, SDGs, repositories, and funders per publication', () => {
    const pub = {
      doi: '10.46298/epiga.42',
      title: 'Deduplication Test',
      year: 2024,
      journal: { name: 'Epijournal de Géométrie Algébrique', code: 'epiga', issn: '2491-6765', id: 'S3' },
      authors: [
        {
          name: 'Author 1',
          orcid: 'https://orcid.org/0000-0000-0000-0001',
          institutions: [{ name: 'CNRS', ror: 'https://ror.org/02feahw73', country: 'FR' }],
        },
        {
          name: 'Author 2',
          orcid: 'https://orcid.org/0000-0000-0000-0002',
          institutions: [{ name: 'CNRS', ror: 'https://ror.org/02feahw73', country: 'FR' }],
        },
      ],
      sdgs: [
        { id: 'sdg4', label: 'Quality education' },
        { id: 'sdg4', label: 'Quality education' },
      ],
      awards: [
        { id: 'A1', name: 'Grant 1', funder: 'CNRS Raw', funder_id: 'F1' },
        { id: 'A2', name: 'Grant 2', funder: 'CNRS Raw', funder_id: 'F1' },
      ],
      primary_topic: null,
      topics: [],
      episciences: {
        msc_codes: ['14A05', '14B05', '14C15'],
      },
      open_science: {
        found_in_openaire: true,
        hosted_repositories: ['HAL', 'HAL'],
        licenses: ['CC BY 4.0', 'CC BY 4.0'],
        research_communities: ['EOSC', 'EOSC'],
        linked_outputs: {
          datasets: [{ pid: 'ds1' }, { pid: 'ds2' }],
          software: [{ pid: 'sw1' }],
        },
      },
    };

    const { summary } = buildLlmExports({
      publications: [pub],
      funders: SAMPLE_FUNDERS,
    });

    expect(summary.coverage.internationalCollaboration).toBe(0);
    expect(summary.topCountries).toEqual([{ country: 'FR', publications: 1 }]);
    expect(summary.topInstitutions).toEqual([
      { name: 'CNRS', country: 'FR', ror: 'https://ror.org/02feahw73', publications: 1 },
    ]);
    expect(summary.topMscSections).toEqual([{ code: '14', publications: 1 }]);
    expect(summary.sdgs).toEqual([{ label: 'Quality education', publications: 1 }]);
    expect(summary.topFunders[0]).toMatchObject({ publications: 1, awards: 2 });
    expect(summary.openScience.hostingRepositories).toEqual([{ name: 'HAL', publications: 1 }]);
    expect(summary.openScience.licenses).toEqual([{ name: 'CC BY 4.0', publications: 1 }]);
    expect(summary.coverage.withLinkedDatasets).toBe(1);
    expect(summary.coverage.totalLinkedDatasets).toBe(2);
    expect(summary.coverage.withLinkedSoftware).toBe(1);
    expect(summary.coverage.totalLinkedSoftware).toBe(1);
  });

  it('handles edge-case metadata: missing journal code, invalid years, unmapped funders, and institutions without ROR/country', () => {
    const { summary, files } = buildLlmExports({
      publications: [
        {
          doi: '',
          title: 'Orphan Journal Record',
          year: 1850, // out of valid range
          journal: { name: 'No Code Journal', issn: '', id: '' },
          authors: [
            {
              name: 'Anonymous',
              orcid: null,
              institutions: [
                { name: '', ror: null, country: null }, // ignored
                { name: 'Local Lab', ror: null, country: null },
              ],
            },
          ],
          sdgs: [],
          awards: [{ id: 'X1', name: 'Misc', funder: 'Independent Foundation' }],
          primary_topic: null,
          topics: [],
        },
        {
          doi: 'https://doi.org/10.46298/UPPER.1',
          title: 'Upper Code Paper',
          year: 2023,
          journal: { name: 'Upper Journal', code: 'My_Journal-1!', issn: '', id: '' },
          authors: [],
          sdgs: [],
          awards: [],
          primary_topic: null,
          topics: [],
        },
      ],
    });

    // Only the publication with a valid journal code appears in journals list/profiles
    expect(summary.meta.totalPublications).toBe(2);
    expect(summary.meta.indexedJournals).toBe(1);
    expect(summary.meta.yearRange).toBe('2023–2023');
    expect(summary.journals[0].code).toBe('my_journal-1');
    expect(files['llm/journals/my_journal-1.md']).toBeDefined();
    expect(summary.topFunders[0]).toMatchObject({
      id: null,
      name: 'Independent Foundation',
      countryName: null,
      ror: null,
    });
    expect(summary.topInstitutions[0]).toMatchObject({
      name: 'Local Lab',
      country: null,
      ror: null,
      publications: 1,
    });
  });

  it('sorts and limits KPI top papers per journal and falls back to DOI when title is unknown', () => {
    const kpi = {
      generated_at: '2026-11-26T00:00:00Z',
      total_papers: 7,
      total_journals: 1,
      journals: {
        DMTCS: {
          rvid: 1,
          name: 'DMTCS',
          papers_count: 7,
          papers: [
            { doi: '10.46298/dmtcs.zero', downloads: { total: 0 }, page_views: { total: 0 }, geo: {} },
            { doi: '10.46298/dmtcs.1', downloads: { total: 10 }, page_views: { total: 50 }, geo: {} },
            { doi: '10.46298/dmtcs.2', downloads: { total: 50 }, page_views: { total: 10 }, geo: {} },
            { doi: '10.46298/dmtcs.3', downloads: { total: 50 }, page_views: { total: 90 }, geo: {} },
            { doi: '10.46298/dmtcs.4', downloads: { total: 30 }, page_views: { total: 30 }, geo: {} },
            { doi: '10.46298/dmtcs.5', downloads: { total: 20 }, page_views: { total: 20 }, geo: {} },
            { doi: '10.46298/dmtcs.6', downloads: { total: 5 }, page_views: { total: 5 }, geo: {} },
          ],
        },
      },
    };

    const { files } = buildLlmExports({
      publications: [SAMPLE_PUBLICATIONS[0]],
      kpi,
    });

    const profile = files['llm/journals/dmtcs.md'];
    // Top 5 papers only: dmtcs.3 (50/90) comes before dmtcs.2 (50/10); dmtcs.6 and dmtcs.zero are omitted
    expect(profile.indexOf('10.46298/dmtcs.3')).toBeLessThan(profile.indexOf('10.46298/dmtcs.2'));
    expect(profile).not.toContain('10.46298/dmtcs.6');
    expect(profile).not.toContain('10.46298/dmtcs.zero');
  });

  it('keeps llms.txt links consistent with generated files and excludes journal profiles from llms-full.txt', () => {
    const { files } = buildLlmExports({
      publications: SAMPLE_PUBLICATIONS,
      funders: SAMPLE_FUNDERS,
      kpi: SAMPLE_KPI,
      siteUrl: 'https://insights.episciences.org',
    });

    const linkRegex = /\]\(https:\/\/insights\.episciences\.org\/([^)]+)\)/g;
    const linkedPaths = [...files['llms.txt'].matchAll(linkRegex)].map((m) => m[1]);
    const externalStaticData = new Set(['data/funders.json', 'data/corpus-stats.json', 'data/publications.json']);

    expect(linkedPaths.length).toBeGreaterThanOrEqual(10);
    for (const relPath of linkedPaths) {
      expect(files[relPath] !== undefined || externalStaticData.has(relPath)).toBe(true);
    }

    // llms-full.txt has all 8 thematic sections and does not embed per-journal profiles
    expect(files['llms-full.txt']).toContain('# Episciences Insights — Corpus Overview');
    expect(files['llms-full.txt']).toContain('# Episciences Insights — Journals Directory');
    expect(files['llms-full.txt']).toContain('# Episciences Insights — Funders & SDGs');
    expect(files['llms-full.txt']).toContain('# Episciences Insights — Global Reach & Institutions');
    expect(files['llms-full.txt']).toContain('# Episciences Insights — Research Topics & Classifications');
    expect(files['llms-full.txt']).toContain('# Episciences Insights — Open Science Indicators');
    expect(files['llms-full.txt']).toContain('# Episciences Insights — Readership & Usage Analytics');
    expect(files['llms-full.txt']).toContain('# Episciences Insights — Methodology, Sources & Caveats');
    expect(files['llms-full.txt']).not.toContain('Episciences journal profile');
  });

  it('handles missing KPI data and empty publications gracefully', () => {
    const { summary, files } = buildLlmExports({
      publications: [],
      funders: {},
      kpi: null,
    });

    expect(summary.meta.totalPublications).toBe(0);
    expect(summary.meta.yearRange).toBe('N/A');
    expect(summary.usage).toBeNull();
    expect(files['llm/usage.md']).toContain('was not present');
  });

  it('warns and returns null when publications.json does not exist on disk', () => {
    const result = generateLlmExports({ rootDir: tmpDir });
    expect(result).toBeNull();
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('Data file not found'));
  });

  it('writes all generated files to public/ and removes stale journal profiles', () => {
    const dataDir = path.join(tmpDir, 'public', 'data');
    const staleDir = path.join(tmpDir, 'public', 'llm', 'journals');
    fs.mkdirSync(dataDir, { recursive: true });
    fs.mkdirSync(staleDir, { recursive: true });
    fs.writeFileSync(path.join(staleDir, 'obsolete.md'), 'stale', 'utf8');

    fs.writeFileSync(path.join(dataDir, 'publications.json'), JSON.stringify(SAMPLE_PUBLICATIONS));
    fs.writeFileSync(path.join(dataDir, 'funders.json'), JSON.stringify(SAMPLE_FUNDERS));
    fs.writeFileSync(
      path.join(dataDir, 'corpus-stats.json'),
      JSON.stringify({ totalPublications: 2, totalHostedJournals: 2, activeJournals: 2, collectedAt: '2026-11-26T00:00:00Z' }),
    );
    fs.writeFileSync(path.join(dataDir, 'linked-outputs.json'), JSON.stringify(SAMPLE_LINKED_OUTPUTS));
    fs.writeFileSync(path.join(tmpDir, 'kpi_downloads.json'), JSON.stringify(SAMPLE_KPI));

    const result = generateLlmExports({ rootDir: tmpDir, siteUrl: 'https://example.org' });
    expect(result).not.toBeNull();

    expect(fs.existsSync(path.join(tmpDir, 'public', 'llms.txt'))).toBe(true);
    expect(fs.existsSync(path.join(tmpDir, 'public', 'llms-full.txt'))).toBe(true);
    expect(fs.existsSync(path.join(tmpDir, 'public', 'data', 'summary.json'))).toBe(true);
    expect(fs.existsSync(path.join(tmpDir, 'public', 'llm', 'journals', 'dmtcs.md'))).toBe(true);
    expect(fs.existsSync(path.join(staleDir, 'obsolete.md'))).toBe(false);
  });

  it('succeeds when only publications.json exists (all optional files missing)', () => {
    const dataDir = path.join(tmpDir, 'public', 'data');
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(path.join(dataDir, 'publications.json'), JSON.stringify(SAMPLE_PUBLICATIONS));

    const result = generateLlmExports({ rootDir: tmpDir });
    expect(result).not.toBeNull();
    expect(result.summary.meta.totalPublications).toBe(2);
    expect(result.summary.usage).toBeNull();
    expect(fs.existsSync(path.join(tmpDir, 'public', 'llms.txt'))).toBe(true);
  });
});
