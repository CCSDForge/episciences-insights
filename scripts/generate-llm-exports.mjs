import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_SITE_URL = 'https://insights.episciences.org';

function cleanDoi(doi) {
  return (doi || '').trim().replace(/^https?:\/\/doi\.org\//i, '').toLowerCase();
}

function escapeMd(text) {
  return String(text ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ')
    .trim();
}

function fmtInt(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function fmtPct(part, total) {
  if (!total) return '0.0%';
  return `${((part / total) * 100).toFixed(1)}%`;
}

function mdTable(headers, rows) {
  const headerLine = `| ${headers.map(escapeMd).join(' | ')} |`;
  const sepLine = `| ${headers.map(() => '---').join(' | ')} |`;
  const bodyLines = rows.map((row) => `| ${row.map(escapeMd).join(' | ')} |`);
  return [headerLine, sepLine, ...bodyLines].join('\n');
}

function topEntries(map, limit = 20) {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))
    .slice(0, limit);
}

function increment(map, key, by = 1) {
  if (!key) return;
  map.set(key, (map.get(key) || 0) + by);
}

function sanitizeSlug(code) {
  return String(code || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
}

function buildLinkedOutputsIndex(linkedOutputs) {
  const index = new Map();
  if (!linkedOutputs || typeof linkedOutputs !== 'object') return index;
  for (const [doi, value] of Object.entries(linkedOutputs)) {
    const clean = cleanDoi(doi);
    if (!clean || !value) continue;
    index.set(clean, {
      datasets: Array.isArray(value.datasets) ? value.datasets : [],
      software: Array.isArray(value.software) ? value.software : [],
    });
  }
  return index;
}

function buildUsageSummary(kpi) {
  if (!kpi || !kpi.journals || typeof kpi.journals !== 'object') {
    return null;
  }

  let totalDownloads = 0;
  let totalViews = 0;
  const byYear = new Map();
  const byJournal = new Map();
  const byCountry = new Map();
  const journalTopPapers = new Map();

  for (const [rvcode, journalKpi] of Object.entries(kpi.journals)) {
    const code = rvcode.toLowerCase();
    let jDownloads = 0;
    let jViews = 0;
    const papers = Array.isArray(journalKpi.papers) ? journalKpi.papers : [];
    const rankedPapers = [];

    for (const paper of papers) {
      const pDownloads = Number(paper?.downloads?.total || 0);
      const pViews = Number(paper?.page_views?.total || 0);
      jDownloads += pDownloads;
      jViews += pViews;
      totalDownloads += pDownloads;
      totalViews += pViews;

      if (paper?.doi && (pDownloads > 0 || pViews > 0)) {
        rankedPapers.push({
          doi: paper.doi,
          downloads: pDownloads,
          views: pViews,
        });
      }

      if (paper?.downloads?.by_year) {
        for (const [yr, count] of Object.entries(paper.downloads.by_year)) {
          const entry = byYear.get(yr) || { downloads: 0, views: 0 };
          entry.downloads += Number(count || 0);
          byYear.set(yr, entry);
        }
      }
      if (paper?.page_views?.by_year) {
        for (const [yr, count] of Object.entries(paper.page_views.by_year)) {
          const entry = byYear.get(yr) || { downloads: 0, views: 0 };
          entry.views += Number(count || 0);
          byYear.set(yr, entry);
        }
      }
      if (paper?.geo && typeof paper.geo === 'object') {
        for (const [country, stats] of Object.entries(paper.geo)) {
          const entry = byCountry.get(country) || { downloads: 0, views: 0 };
          entry.downloads += Number(stats?.downloads || 0);
          entry.views += Number(stats?.page_views || 0);
          byCountry.set(country, entry);
        }
      }
    }

    byJournal.set(code, {
      code,
      name: journalKpi.name || code,
      papersCount: Number(journalKpi.papers_count || papers.length),
      downloads: jDownloads,
      views: jViews,
    });

    rankedPapers.sort((a, b) => b.downloads - a.downloads || b.views - a.views);
    journalTopPapers.set(code, rankedPapers.slice(0, 10));
  }

  return {
    generatedAt: kpi.generated_at || null,
    totalPapers: Number(kpi.total_papers || 0),
    totalJournals: Number(kpi.total_journals || byJournal.size),
    totalDownloads,
    totalViews,
    byYear: [...byYear.entries()]
      .sort((a, b) => String(a[0]).localeCompare(String(b[0])))
      .map(([year, stats]) => ({ year, ...stats })),
    byJournal,
    topCountries: [...byCountry.entries()]
      .sort((a, b) => b[1].downloads - a[1].downloads || b[1].views - a[1].views)
      .slice(0, 30)
      .map(([country, stats]) => ({ country, ...stats })),
    journalTopPapers,
  };
}

/**
 * Pure aggregation & Markdown/JSON generation for LLM consumption.
 */
export function buildLlmExports({
  publications = [],
  funders = {},
  corpusStats = null,
  linkedOutputs = null,
  kpi = null,
  siteUrl = DEFAULT_SITE_URL,
} = {}) {
  const baseUrl = String(siteUrl || DEFAULT_SITE_URL).replace(/\/+$/, '');
  const linkedIndex = buildLinkedOutputsIndex(linkedOutputs);
  const usage = buildUsageSummary(kpi);

  const totalPublications = publications.length;
  const collectedAt = corpusStats?.collectedAt || null;

  // Global counters
  const byYear = new Map();
  const journalsMap = new Map();
  const fundersCount = new Map(); // funderKey -> { id, name, ror, countryCode, countryName, awards, publications: Set }
  const funderCountryPubs = new Map(); // countryName -> Set(doi)
  const sdgCounts = new Map();
  const countryPubs = new Map(); // iso2 -> Set(doi)
  const institutionPubs = new Map(); // key -> { name, ror, country, publications: Set }
  const domainCounts = new Map();
  const fieldCounts = new Map();
  const topicCounts = new Map();
  const mscSectionCounts = new Map();
  const jelCounts = new Map();
  const repoCounts = new Map();
  const overlayRepoCounts = new Map();
  const licenseCounts = new Map();
  const communityCounts = new Map();
  const titleByDoi = new Map();

  let fundedPubs = 0;
  let openAirePubs = 0;
  let greenOaPubs = 0;
  let diamondOaPubs = 0;
  let pubsWithMsc = 0;
  let pubsWithJel = 0;
  let pubsWithOrcid = 0;
  let pubsWithAffiliation = 0;
  let internationalCollabPubs = 0;
  let totalAuthors = 0;
  let authorsWithOrcid = 0;
  let pubsWithDatasets = 0;
  let pubsWithSoftware = 0;
  let totalDatasets = 0;
  let totalSoftware = 0;
  let minYear = Infinity;
  let maxYear = -Infinity;

  for (const pub of publications) {
    const doi = cleanDoi(pub.doi) || `no-doi:${titleByDoi.size}`;
    if (pub.doi) {
      titleByDoi.set(cleanDoi(pub.doi), pub.title || pub.doi);
    }

    const year = Number(pub.year);
    if (Number.isFinite(year) && year > 1900 && year < 2100) {
      increment(byYear, String(year));
      if (year < minYear) minYear = year;
      if (year > maxYear) maxYear = year;
    }

    // Journal bucket
    const rawCode = pub.journal?.code ? sanitizeSlug(pub.journal.code) : '';
    const journalKey = rawCode || `unknown:${pub.journal?.name || 'unknown'}`;
    let j = journalsMap.get(journalKey);
    if (!j) {
      j = {
        code: rawCode || null,
        name: pub.journal?.name || 'Unknown journal',
        issn: pub.journal?.issn || '',
        publications: 0,
        minYear: Infinity,
        maxYear: -Infinity,
        fundedPubs: 0,
        openAirePubs: 0,
        pubsWithOrcid: 0,
        pubsWithMsc: 0,
        pubsWithLinkedDatasets: 0,
        pubsWithLinkedSoftware: 0,
        byYear: new Map(),
        countries: new Map(),
        institutions: new Map(),
        funders: new Map(),
        topics: new Map(),
        mscSections: new Map(),
        licenses: new Map(),
        repositories: new Map(),
        overlayRepos: new Map(),
      };
      journalsMap.set(journalKey, j);
    }
    j.publications += 1;
    if (Number.isFinite(year) && year > 1900 && year < 2100) {
      increment(j.byYear, String(year));
      if (year < j.minYear) j.minYear = year;
      if (year > j.maxYear) j.maxYear = year;
    }

    // Authors, ORCID, Countries, Institutions
    const pubCountries = new Set();
    const pubInstKeys = new Set();
    let pubHasOrcid = false;
    let pubHasAff = false;
    const authors = Array.isArray(pub.authors) ? pub.authors : [];
    for (const author of authors) {
      totalAuthors += 1;
      if (author?.orcid) {
        authorsWithOrcid += 1;
        pubHasOrcid = true;
      }
      const insts = Array.isArray(author?.institutions) ? author.institutions : [];
      for (const inst of insts) {
        if (!inst?.name) continue;
        pubHasAff = true;
        if (inst.country) {
          pubCountries.add(inst.country);
        }
        const instKey = inst.ror || `${inst.name}::${inst.country || ''}`;
        if (!pubInstKeys.has(instKey)) {
          pubInstKeys.add(instKey);
          let entry = institutionPubs.get(instKey);
          if (!entry) {
            entry = {
              name: inst.name,
              ror: inst.ror || null,
              country: inst.country || null,
              count: 0,
            };
            institutionPubs.set(instKey, entry);
          }
          entry.count += 1;
          increment(j.institutions, inst.ror ? `${inst.name} (${inst.country || 'N/A'}, ${inst.ror})` : `${inst.name} (${inst.country || 'N/A'})`);
        }
      }
    }
    if (pubHasOrcid) {
      pubsWithOrcid += 1;
      j.pubsWithOrcid += 1;
    }
    if (pubHasAff) pubsWithAffiliation += 1;
    if (pubCountries.size > 1) internationalCollabPubs += 1;
    for (const country of pubCountries) {
      let set = countryPubs.get(country);
      if (!set) {
        set = new Set();
        countryPubs.set(country, set);
      }
      set.add(doi);
      increment(j.countries, country);
    }

    // Funders & Awards
    const awards = Array.isArray(pub.awards) ? pub.awards : [];
    if (awards.length > 0) {
      fundedPubs += 1;
      j.fundedPubs += 1;
      const seenFundersInPub = new Set();
      for (const award of awards) {
        const fid = award.funder_id || `name:${award.funder || 'Unknown'}`;
        const meta = award.funder_id ? funders[award.funder_id] : null;
        const canonicalName = meta?.name || award.funder || 'Unknown funder';
        const countryCode = meta?.country_code || null;
        const countryName = meta?.country_name || countryCode || null;
        const ror = meta?.ror || null;

        let fEntry = fundersCount.get(fid);
        if (!fEntry) {
          fEntry = {
            id: award.funder_id || null,
            name: canonicalName,
            ror,
            countryCode,
            countryName,
            awards: 0,
            publications: 0,
          };
          fundersCount.set(fid, fEntry);
        }
        fEntry.awards += 1;
        if (!seenFundersInPub.has(fid)) {
          seenFundersInPub.add(fid);
          fEntry.publications += 1;
          increment(j.funders, canonicalName);
          if (countryName) {
            let set = funderCountryPubs.get(countryName);
            if (!set) {
              set = new Set();
              funderCountryPubs.set(countryName, set);
            }
            set.add(doi);
          }
        }
      }
    }

    // SDGs
    const sdgs = Array.isArray(pub.sdgs) ? pub.sdgs : [];
    const seenSdgs = new Set();
    for (const sdg of sdgs) {
      if (sdg?.label && !seenSdgs.has(sdg.label)) {
        seenSdgs.add(sdg.label);
        increment(sdgCounts, sdg.label);
      }
    }

    // Topics
    if (pub.primary_topic) {
      if (pub.primary_topic.domain) increment(domainCounts, pub.primary_topic.domain);
      if (pub.primary_topic.field) increment(fieldCounts, pub.primary_topic.field);
      if (pub.primary_topic.name) {
        increment(topicCounts, pub.primary_topic.name);
        increment(j.topics, pub.primary_topic.name);
      }
    }

    // Episciences metadata (MSC 2020, overlay repository)
    const mscCodes = Array.isArray(pub.episciences?.msc_codes) ? pub.episciences.msc_codes : [];
    if (mscCodes.length > 0) {
      pubsWithMsc += 1;
      j.pubsWithMsc += 1;
      const seenSections = new Set();
      for (const code of mscCodes) {
        const match = String(code).match(/^(\d{2})/);
        if (match && !seenSections.has(match[1])) {
          seenSections.add(match[1]);
          increment(mscSectionCounts, match[1]);
          increment(j.mscSections, match[1]);
        }
      }
    }
    if (pub.episciences?.overlay_repository) {
      increment(overlayRepoCounts, pub.episciences.overlay_repository);
      increment(j.overlayRepos, pub.episciences.overlay_repository);
    }

    // Open Science (OpenAIRE + linked outputs)
    const os = pub.open_science;
    if (os?.found_in_openaire) {
      openAirePubs += 1;
      j.openAirePubs += 1;
    }
    if (os?.is_green) greenOaPubs += 1;
    if (os?.is_in_diamond_journal) diamondOaPubs += 1;
    if (Array.isArray(os?.hosted_repositories)) {
      for (const repo of new Set(os.hosted_repositories)) {
        increment(repoCounts, repo);
        increment(j.repositories, repo);
      }
    }
    if (Array.isArray(os?.licenses)) {
      for (const lic of new Set(os.licenses)) {
        increment(licenseCounts, lic);
        increment(j.licenses, lic);
      }
    }
    if (Array.isArray(os?.research_communities)) {
      for (const comm of new Set(os.research_communities)) {
        increment(communityCounts, comm);
      }
    }
    if (Array.isArray(os?.jel_codes) && os.jel_codes.length > 0) {
      pubsWithJel += 1;
      for (const jel of new Set(os.jel_codes)) {
        increment(jelCounts, jel);
      }
    }

    const linked = os?.linked_outputs || linkedIndex.get(doi);
    if (linked) {
      const dsCount = Array.isArray(linked.datasets) ? linked.datasets.length : 0;
      const swCount = Array.isArray(linked.software) ? linked.software.length : 0;
      if (dsCount > 0) {
        pubsWithDatasets += 1;
        totalDatasets += dsCount;
        j.pubsWithLinkedDatasets += 1;
      }
      if (swCount > 0) {
        pubsWithSoftware += 1;
        totalSoftware += swCount;
        j.pubsWithLinkedSoftware += 1;
      }
    }
  }

  // Sort collections
  const yearlyTrend = [...byYear.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([year, count]) => ({ year, count }));

  const journalsList = [...journalsMap.values()]
    .filter((j) => j.code)
    .sort((a, b) => b.publications - a.publications || a.name.localeCompare(b.name));

  const topFunders = [...fundersCount.values()]
    .sort((a, b) => b.publications - a.publications || b.awards - a.awards || a.name.localeCompare(b.name));

  const topFunderCountries = [...funderCountryPubs.entries()]
    .map(([country, set]) => ({ country, publications: set.size }))
    .sort((a, b) => b.publications - a.publications || a.country.localeCompare(b.country));

  const topCountries = [...countryPubs.entries()]
    .map(([country, set]) => ({ country, publications: set.size }))
    .sort((a, b) => b.publications - a.publications || a.country.localeCompare(b.country));

  const topInstitutions = [...institutionPubs.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const yearRange =
    Number.isFinite(minYear) && Number.isFinite(maxYear) ? `${minYear}–${maxYear}` : 'N/A';

  const totalHostedJournals = corpusStats?.totalHostedJournals || journalsList.length;
  const activeJournals = corpusStats?.activeJournals || journalsList.length;
  const updatedLine = collectedAt
    ? `Data collected at: ${collectedAt}`
    : 'Data collected at: unknown';

  // --- Build Markdown sections ---

  // 1. overview.md
  const overviewMd = [
    '# Episciences Insights — Corpus Overview',
    '',
    `> Summary of the Episciences Diamond Open Access overlay journal corpus.`,
    `> ${updatedLine} | Source: ${baseUrl}`,
    '',
    '## Key Indicators',
    '',
    mdTable(
      ['Indicator', 'Value', 'Share'],
      [
        ['Indexed publications', fmtInt(totalPublications), '100.0%'],
        ['Hosted journals (active)', `${fmtInt(totalHostedJournals)} (${fmtInt(activeJournals)} active)`, '—'],
        ['Publication years covered', yearRange, '—'],
        ['Found in OpenAIRE Graph', fmtInt(openAirePubs), fmtPct(openAirePubs, totalPublications)],
        ['Publications with funding metadata', fmtInt(fundedPubs), fmtPct(fundedPubs, totalPublications)],
        ['Publications with author affiliations', fmtInt(pubsWithAffiliation), fmtPct(pubsWithAffiliation, totalPublications)],
        ['International collaborations (2+ countries)', fmtInt(internationalCollabPubs), fmtPct(internationalCollabPubs, totalPublications)],
        ['Publications with >=1 ORCID', fmtInt(pubsWithOrcid), fmtPct(pubsWithOrcid, totalPublications)],
        ['Author-positions with ORCID', `${fmtInt(authorsWithOrcid)} / ${fmtInt(totalAuthors)}`, fmtPct(authorsWithOrcid, totalAuthors)],
        ['Publications with MSC 2020 codes', fmtInt(pubsWithMsc), fmtPct(pubsWithMsc, totalPublications)],
        ['Publications with JEL codes', fmtInt(pubsWithJel), fmtPct(pubsWithJel, totalPublications)],
        ['Unique author countries', fmtInt(countryPubs.size), '—'],
        ['Unique author institutions', fmtInt(institutionPubs.size), '—'],
        ['Unique funders', fmtInt(fundersCount.size), '—'],
        ...(usage
          ? [
              ['Total full-text downloads (KPI)', fmtInt(usage.totalDownloads), '—'],
              ['Total article page views (KPI)', fmtInt(usage.totalViews), '—'],
            ]
          : []),
      ],
    ),
    '',
    '## Publications by Year',
    '',
    mdTable(
      ['Year', 'Publications'],
      yearlyTrend.map((r) => [r.year, fmtInt(r.count)]),
    ),
    '',
  ].join('\n');

  // 2. journals.md
  const journalsMd = [
    '# Episciences Insights — Journals Directory',
    '',
    `> ${fmtInt(journalsList.length)} journals with indexed publications in the corpus (${fmtInt(totalHostedJournals)} hosted, ${fmtInt(activeJournals)} active).`,
    `> ${updatedLine}`,
    '',
    mdTable(
      ['rvcode', 'Journal', 'Publications', 'Years', 'Funded', 'OpenAIRE', 'Downloads', 'Views', 'Profile'],
      journalsList.map((j) => {
        const jUsage = usage?.byJournal.get(j.code);
        const span = Number.isFinite(j.minYear) ? `${j.minYear}–${j.maxYear}` : 'N/A';
        return [
          j.code,
          j.name,
          fmtInt(j.publications),
          span,
          fmtPct(j.fundedPubs, j.publications),
          fmtPct(j.openAirePubs, j.publications),
          jUsage ? fmtInt(jUsage.downloads) : '—',
          jUsage ? fmtInt(jUsage.views) : '—',
          `[${j.code}.md](${baseUrl}/llm/journals/${j.code}.md)`,
        ];
      }),
    ),
    '',
  ].join('\n');

  // 3. funders.md
  const fundersMd = [
    '# Episciences Insights — Funders & SDGs',
    '',
    `> ${fmtInt(fundedPubs)} publications (${fmtPct(fundedPubs, totalPublications)}) carry funding metadata across ${fmtInt(fundersCount.size)} normalized funders.`,
    `> ${updatedLine}`,
    '',
    '## Top 30 Funders',
    '',
    mdTable(
      ['Rank', 'Funder', 'Country', 'ROR', 'Publications', 'Awards'],
      topFunders.slice(0, 30).map((f, idx) => [
        String(idx + 1),
        f.name,
        f.countryName || 'N/A',
        f.ror || '—',
        fmtInt(f.publications),
        fmtInt(f.awards),
      ]),
    ),
    '',
    '## Top 20 Funder Countries',
    '',
    mdTable(
      ['Country', 'Funded Publications'],
      topFunderCountries.slice(0, 20).map((c) => [c.country, fmtInt(c.publications)]),
    ),
    '',
    '## Sustainable Development Goals (SDGs)',
    '',
    mdTable(
      ['SDG', 'Publications', 'Share of Corpus'],
      topEntries(sdgCounts, 17).map(([label, count]) => [
        label,
        fmtInt(count),
        fmtPct(count, totalPublications),
      ]),
    ),
    '',
  ].join('\n');

  // 4. reach.md
  const reachMd = [
    '# Episciences Insights — Global Reach & Institutions',
    '',
    `> Authors from ${fmtInt(countryPubs.size)} countries and ${fmtInt(institutionPubs.size)} institutions. ${fmtInt(internationalCollabPubs)} publications (${fmtPct(internationalCollabPubs, totalPublications)}) involve international co-authorship (2+ countries).`,
    `> ${updatedLine}`,
    '',
    '## Top 30 Countries (by Author Affiliations)',
    '',
    mdTable(
      ['Rank', 'Country (ISO-2)', 'Publications', 'Share of Corpus'],
      topCountries.slice(0, 30).map((c, idx) => [
        String(idx + 1),
        c.country,
        fmtInt(c.publications),
        fmtPct(c.publications, totalPublications),
      ]),
    ),
    '',
    '## Top 30 Institutions',
    '',
    mdTable(
      ['Rank', 'Institution', 'Country', 'ROR', 'Publications'],
      topInstitutions.slice(0, 30).map((inst, idx) => [
        String(idx + 1),
        inst.name,
        inst.country || 'N/A',
        inst.ror || '—',
        fmtInt(inst.count),
      ]),
    ),
    '',
  ].join('\n');

  // 5. topics.md
  const topicsMd = [
    '# Episciences Insights — Research Topics & Classifications',
    '',
    `> OpenAlex disciplinary hierarchy (Domain > Field > Topic), Mathematics Subject Classification (MSC 2020, ${fmtPct(pubsWithMsc, totalPublications)} coverage), and JEL codes (${fmtPct(pubsWithJel, totalPublications)} coverage).`,
    `> ${updatedLine}`,
    '',
    '## OpenAlex Domains',
    '',
    mdTable(
      ['Domain', 'Publications', 'Share'],
      topEntries(domainCounts, 10).map(([name, count]) => [
        name,
        fmtInt(count),
        fmtPct(count, totalPublications),
      ]),
    ),
    '',
    '## Top 20 OpenAlex Fields',
    '',
    mdTable(
      ['Field', 'Publications', 'Share'],
      topEntries(fieldCounts, 20).map(([name, count]) => [
        name,
        fmtInt(count),
        fmtPct(count, totalPublications),
      ]),
    ),
    '',
    '## Top 30 OpenAlex Primary Topics',
    '',
    mdTable(
      ['Topic', 'Publications'],
      topEntries(topicCounts, 30).map(([name, count]) => [name, fmtInt(count)]),
    ),
    '',
    '## Top 25 MSC 2020 Two-Digit Sections',
    '',
    mdTable(
      ['MSC 2020 Section', 'Publications'],
      topEntries(mscSectionCounts, 25).map(([code, count]) => [code, fmtInt(count)]),
    ),
    ...(jelCounts.size > 0
      ? [
          '',
          '## Top 15 JEL Codes',
          '',
          mdTable(
            ['JEL Code', 'Publications'],
            topEntries(jelCounts, 15).map(([code, count]) => [code, fmtInt(count)]),
          ),
        ]
      : []),
    '',
  ].join('\n');

  // 6. open-science.md
  const journalsWithLinks = journalsList
    .filter((j) => j.pubsWithLinkedDatasets > 0 || j.pubsWithLinkedSoftware > 0)
    .sort(
      (a, b) =>
        b.pubsWithLinkedDatasets +
          b.pubsWithLinkedSoftware -
          (a.pubsWithLinkedDatasets + a.pubsWithLinkedSoftware),
    )
    .slice(0, 15);

  const openScienceMd = [
    '# Episciences Insights — Open Science Indicators',
    '',
    `> OpenAIRE Graph metadata, open repositories, licenses, Diamond OA recognition, and Scholix linked datasets/software.`,
    `> ${updatedLine}`,
    '',
    '## Summary',
    '',
    mdTable(
      ['Indicator', 'Publications', 'Share'],
      [
        ['Indexed in OpenAIRE Graph', fmtInt(openAirePubs), fmtPct(openAirePubs, totalPublications)],
        ['Green Open Access (OpenAIRE)', fmtInt(greenOaPubs), fmtPct(greenOaPubs, totalPublications)],
        ['Recognized in Diamond OA journal (OpenAIRE/DOAJ)', fmtInt(diamondOaPubs), fmtPct(diamondOaPubs, totalPublications)],
        ['Publications linked to datasets (Scholix)', fmtInt(pubsWithDatasets), `${fmtInt(totalDatasets)} dataset links`],
        ['Publications linked to software (Scholix)', fmtInt(pubsWithSoftware), `${fmtInt(totalSoftware)} software links`],
      ],
    ),
    '',
    '## Overlay Preprint Repositories (Episciences Platform)',
    '',
    mdTable(
      ['Repository', 'Publications'],
      topEntries(overlayRepoCounts, 15).map(([repo, count]) => [repo, fmtInt(count)]),
    ),
    '',
    '## Top 20 Hosting Repositories (OpenAIRE)',
    '',
    mdTable(
      ['Repository', 'Publications'],
      topEntries(repoCounts, 20).map(([repo, count]) => [repo, fmtInt(count)]),
    ),
    '',
    '## Top 15 Licenses',
    '',
    mdTable(
      ['License', 'Publications'],
      topEntries(licenseCounts, 15).map(([lic, count]) => [lic, fmtInt(count)]),
    ),
    ...(communityCounts.size > 0
      ? [
          '',
          '## Research Communities (OpenAIRE)',
          '',
          mdTable(
            ['Community', 'Publications'],
            topEntries(communityCounts, 15).map(([comm, count]) => [comm, fmtInt(count)]),
          ),
        ]
      : []),
    ...(journalsWithLinks.length > 0
      ? [
          '',
          '## Top Journals with Linked Datasets & Software',
          '',
          mdTable(
            ['rvcode', 'Journal', 'Pubs w/ Datasets', 'Pubs w/ Software'],
            journalsWithLinks.map((j) => [
              j.code,
              j.name,
              fmtInt(j.pubsWithLinkedDatasets),
              fmtInt(j.pubsWithLinkedSoftware),
            ]),
          ),
        ]
      : []),
    '',
  ].join('\n');

  // 7. usage.md
  const usageMd = usage
    ? [
        '# Episciences Insights — Readership & Usage Analytics',
        '',
        `> Platform download and page-view statistics across ${fmtInt(usage.totalJournals)} journals and ${fmtInt(usage.totalPapers)} articles.`,
        `> KPI generated at: ${usage.generatedAt || 'unknown'}`,
        '',
        '## Global Totals',
        '',
        mdTable(
          ['Metric', 'Total'],
          [
            ['Full-text downloads', fmtInt(usage.totalDownloads)],
            ['Article page views', fmtInt(usage.totalViews)],
            ['Tracked articles', fmtInt(usage.totalPapers)],
            ['Tracked journals', fmtInt(usage.totalJournals)],
          ],
        ),
        '',
        '## Yearly Usage Trend',
        '',
        mdTable(
          ['Year', 'Downloads', 'Page Views'],
          usage.byYear.map((r) => [r.year, fmtInt(r.downloads), fmtInt(r.views)]),
        ),
        '',
        '## Top 20 Journals by Downloads',
        '',
        mdTable(
          ['rvcode', 'Journal', 'Downloads', 'Page Views'],
          [...usage.byJournal.values()]
            .sort((a, b) => b.downloads - a.downloads || b.views - a.views)
            .slice(0, 20)
            .map((j) => [j.code, j.name, fmtInt(j.downloads), fmtInt(j.views)]),
        ),
        '',
        '## Top 25 Reader Countries by Downloads',
        '',
        mdTable(
          ['Country', 'Downloads', 'Page Views'],
          usage.topCountries.slice(0, 25).map((c) => [c.country, fmtInt(c.downloads), fmtInt(c.views)]),
        ),
        '',
      ].join('\n')
    : [
        '# Episciences Insights — Readership & Usage Analytics',
        '',
        'Usage KPI data (`kpi_downloads.json`) was not present when this export was generated.',
        '',
      ].join('\n');

  // 8. methodology.md
  const methodologyMd = [
    '# Episciences Insights — Methodology, Sources & Caveats',
    '',
    `> Reference notes for interpreting Episciences Insights metrics accurately.`,
    `> ${updatedLine} | Site: ${baseUrl}`,
    '',
    '## Data Sources',
    '',
    '- **Episciences Platform API (`api.episciences.org`)**: Canonical DOI list, canonical journal names and `rvcode` identifiers, peer-review dates, overlay preprint repository, ROR-identified author affiliations, and **MSC 2020** classifications (sourced from zbMATH Open).',
    '- **OpenAlex API (`/works`, `/funders`)**: Bibliographic metadata, authors, institutions, countries, OpenAlex disciplinary hierarchy (Domain/Field/Topic), Sustainable Development Goals (SDGs), and funding grants.',
    '- **OpenAIRE Graph API (v3)**: Open Access instances, hosting repositories (HAL, arXiv, Zenodo, etc.), licenses, Diamond OA recognition, OECD Fields of Science, JEL codes, research communities, and Scholix links to datasets and software.',
    '- **ROR API**: Canonical organization names, countries, and geolocation coordinates for funders and author affiliations.',
    '- **Episciences KPI Metrics**: Article full-text downloads, page views, and geographic readership distribution.',
    '',
    '## Canonical Identifiers',
    '',
    '- **Journals**: Identified by `rvcode` (e.g. `dmtcs`, `lmcs`, `epiga`) rather than ISSN or OpenAlex source name, because external aggregators occasionally mis-resolve overlay journal names or ISSNs.',
    '- **Publications**: Identified by DOI (normalized lowercase).',
    '- **Organizations & Funders**: Enriched with ROR IDs when available.',
    '- **Authors**: Enriched with ORCID IDs when available (combining OpenAlex and OpenAIRE).',
    '',
    '## Important Caveats for LLMs',
    '',
    '- **Coverage is partial for optional enrichments**: Funding, ORCID, ROR, MSC 2020, and OpenAIRE indicators depend on upstream metadata completeness; absence of metadata does not imply absence of funding or open access.',
    '- **Discipline-specific classifications**: MSC 2020 applies mainly to mathematics and theoretical computer science journals; JEL codes apply mainly to economics journals (e.g. *The Journal of Philosophical Economics*).',
    '- **Diamond Open Access**: All Episciences journals are Diamond Open Access (free to read and free to publish); the OpenAIRE/DOAJ `is_in_diamond_journal` flag reflects external registry recognition, not platform policy.',
    '- **Full dataset**: The raw publication-level dataset is available at `' + baseUrl + '/data/publications.json` (~20 MB); prefer the pre-aggregated summaries in `/llm/*.md` and `/data/summary.json` for general analysis.',
    '',
  ].join('\n');

  // 9. Per-journal Markdown files: llm/journals/{rvcode}.md
  const journalFiles = {};
  for (const j of journalsList) {
    const jUsage = usage?.byJournal.get(j.code);
    const jTopPapers = usage?.journalTopPapers.get(j.code) || [];
    const span = Number.isFinite(j.minYear) ? `${j.minYear}–${j.maxYear}` : 'N/A';
    const jYears = [...j.byYear.entries()].sort((a, b) => a[0].localeCompare(b[0]));

    const lines = [
      `# ${j.name} (\`${j.code}\`)`,
      '',
      `> Episciences journal profile | ${updatedLine}`,
      '',
      '## Key Indicators',
      '',
      mdTable(
        ['Indicator', 'Value'],
        [
          ['Journal code (`rvcode`)', j.code],
          ['ISSN', j.issn || '—'],
          ['Indexed publications', fmtInt(j.publications)],
          ['Years covered', span],
          ['Funded publications', `${fmtInt(j.fundedPubs)} (${fmtPct(j.fundedPubs, j.publications)})`],
          ['OpenAIRE coverage', `${fmtInt(j.openAirePubs)} (${fmtPct(j.openAirePubs, j.publications)})`],
          ['Publications with >=1 ORCID', `${fmtInt(j.pubsWithOrcid)} (${fmtPct(j.pubsWithOrcid, j.publications)})`],
          ['Publications with MSC 2020', `${fmtInt(j.pubsWithMsc)} (${fmtPct(j.pubsWithMsc, j.publications)})`],
          ['Overlay repositories', topEntries(j.overlayRepos, 5).map(([r, c]) => `${r} (${c})`).join(', ') || '—'],
          ...(jUsage
            ? [
                ['Total downloads (KPI)', fmtInt(jUsage.downloads)],
                ['Total page views (KPI)', fmtInt(jUsage.views)],
              ]
            : []),
        ],
      ),
    ];

    if (jYears.length > 0) {
      lines.push('', '## Publications by Year', '', mdTable(['Year', 'Publications'], jYears.map(([y, c]) => [y, fmtInt(c)])));
    }
    if (j.topics.size > 0) {
      lines.push('', '## Top Research Topics', '', mdTable(['Topic', 'Publications'], topEntries(j.topics, 10).map(([n, c]) => [n, fmtInt(c)])));
    }
    if (j.mscSections.size > 0) {
      lines.push('', '## Top MSC 2020 Sections', '', mdTable(['MSC 2020', 'Publications'], topEntries(j.mscSections, 10).map(([n, c]) => [n, fmtInt(c)])));
    }
    if (j.countries.size > 0) {
      lines.push('', '## Top Author Countries', '', mdTable(['Country (ISO-2)', 'Publications'], topEntries(j.countries, 10).map(([n, c]) => [n, fmtInt(c)])));
    }
    if (j.institutions.size > 0) {
      lines.push('', '## Top Author Institutions', '', mdTable(['Institution', 'Publications'], topEntries(j.institutions, 10).map(([n, c]) => [n, fmtInt(c)])));
    }
    if (j.funders.size > 0) {
      lines.push('', '## Top Funders', '', mdTable(['Funder', 'Publications'], topEntries(j.funders, 10).map(([n, c]) => [n, fmtInt(c)])));
    }
    if (j.licenses.size > 0) {
      lines.push('', '## Licenses', '', mdTable(['License', 'Publications'], topEntries(j.licenses, 10).map(([n, c]) => [n, fmtInt(c)])));
    }
    if (jTopPapers.length > 0) {
      lines.push(
        '',
        '## Most Downloaded Articles',
        '',
        mdTable(
          ['DOI', 'Title', 'Downloads', 'Views'],
          jTopPapers.slice(0, 5).map((p) => [
            p.doi,
            titleByDoi.get(cleanDoi(p.doi)) || p.doi,
            fmtInt(p.downloads),
            fmtInt(p.views),
          ]),
        ),
      );
    }

    lines.push('');
    journalFiles[`llm/journals/${j.code}.md`] = lines.join('\n');
  }

  // 10. llms.txt (index)
  const llmsTxt = [
    '# Episciences Insights',
    '',
    `> Scientific impact, funding, open science, disciplinary, and readership analytics for Episciences Diamond Open Access overlay journals (CCSD / CNRS / Inria / INRAE).`,
    '',
    `- **Corpus**: ${fmtInt(totalPublications)} indexed publications across ${fmtInt(totalHostedJournals)} hosted journals (${fmtInt(activeJournals)} active), covering ${yearRange}.`,
    `- **Last data collection**: ${collectedAt || 'unknown'}.`,
    `- **Interactive web interface**: ${baseUrl}/en/ (also available in French \`/fr/\` and Spanish \`/es/\`).`,
    '',
    '## Core Summaries',
    '',
    `- [Corpus Overview](${baseUrl}/llm/overview.md): Global KPIs, source coverage, and yearly publication trend.`,
    `- [Journals Directory](${baseUrl}/llm/journals.md): Comparative table of all ${fmtInt(journalsList.length)} indexed journals with links to individual journal profiles (\`/llm/journals/{rvcode}.md\`).`,
    `- [Funders & SDGs](${baseUrl}/llm/funders.md): Top 30 normalized funders, funder countries, and Sustainable Development Goals.`,
    `- [Global Reach & Institutions](${baseUrl}/llm/reach.md): Top author countries, top institutions (with ROR IDs), and international collaboration rate.`,
    `- [Research Topics & Classifications](${baseUrl}/llm/topics.md): OpenAlex domains/fields/topics, MSC 2020 sections, and JEL codes.`,
    `- [Open Science Indicators](${baseUrl}/llm/open-science.md): Overlay and hosting repositories, licenses, Diamond OA recognition, and linked datasets/software.`,
    `- [Readership & Usage Analytics](${baseUrl}/llm/usage.md): Full-text downloads, page views, yearly trends, top journals, and reader countries.`,
    `- [Methodology & Caveats](${baseUrl}/llm/methodology.md): Data sources, canonical identifiers, and interpretation caveats.`,
    '',
    '## Consolidated & Machine-Readable Exports',
    '',
    `- [Full Consolidated Markdown](${baseUrl}/llms-full.txt): All core thematic summaries combined in a single Markdown document.`,
    `- [Compact JSON Summary](${baseUrl}/data/summary.json): Pre-aggregated JSON summary (~50 KB) of all key indicators and journals.`,
    '',
    '## Optional Raw Datasets',
    '',
    `- [Normalized Funders JSON](${baseUrl}/data/funders.json): Canonical funder names, ROR IDs, countries, and coordinates.`,
    `- [Corpus Stats JSON](${baseUrl}/data/corpus-stats.json): Lightweight publication and journal counts with collection timestamp.`,
    `- [Full Publications JSON](${baseUrl}/data/publications.json): Complete publication-level dataset (~20 MB; prefer \`/llm/*.md\` or \`/data/summary.json\` unless article-level records are required).`,
    '',
  ].join('\n');

  // 11. llms-full.txt
  const llmsFullTxt = [
    overviewMd,
    '---',
    '',
    journalsMd,
    '---',
    '',
    fundersMd,
    '---',
    '',
    reachMd,
    '---',
    '',
    topicsMd,
    '---',
    '',
    openScienceMd,
    '---',
    '',
    usageMd,
    '---',
    '',
    methodologyMd,
  ].join('\n');

  // 12. data/summary.json
  const summary = {
    meta: {
      siteUrl: baseUrl,
      collectedAt,
      usageGeneratedAt: usage?.generatedAt || null,
      totalPublications,
      totalHostedJournals,
      activeJournals,
      indexedJournals: journalsList.length,
      yearRange,
    },
    coverage: {
      openAire: openAirePubs,
      greenOa: greenOaPubs,
      diamondOa: diamondOaPubs,
      funded: fundedPubs,
      withAffiliation: pubsWithAffiliation,
      internationalCollaboration: internationalCollabPubs,
      withOrcid: pubsWithOrcid,
      withMsc: pubsWithMsc,
      withJel: pubsWithJel,
      withLinkedDatasets: pubsWithDatasets,
      withLinkedSoftware: pubsWithSoftware,
      totalLinkedDatasets: totalDatasets,
      totalLinkedSoftware: totalSoftware,
    },
    yearlyPublications: yearlyTrend,
    journals: journalsList.map((j) => {
      const jUsage = usage?.byJournal.get(j.code);
      return {
        code: j.code,
        name: j.name,
        issn: j.issn || null,
        publications: j.publications,
        minYear: Number.isFinite(j.minYear) ? j.minYear : null,
        maxYear: Number.isFinite(j.maxYear) ? j.maxYear : null,
        fundedPublications: j.fundedPubs,
        openAirePublications: j.openAirePubs,
        downloads: jUsage ? jUsage.downloads : null,
        views: jUsage ? jUsage.views : null,
        profileUrl: `${baseUrl}/llm/journals/${j.code}.md`,
      };
    }),
    topFunders: topFunders.slice(0, 30),
    topFunderCountries: topFunderCountries.slice(0, 20),
    sdgs: topEntries(sdgCounts, 17).map(([label, publicationsCount]) => ({
      label,
      publications: publicationsCount,
    })),
    topCountries: topCountries.slice(0, 30),
    topInstitutions: topInstitutions.slice(0, 30).map((inst) => ({
      name: inst.name,
      country: inst.country,
      ror: inst.ror,
      publications: inst.count,
    })),
    domains: topEntries(domainCounts, 10).map(([name, publicationsCount]) => ({
      name,
      publications: publicationsCount,
    })),
    topFields: topEntries(fieldCounts, 20).map(([name, publicationsCount]) => ({
      name,
      publications: publicationsCount,
    })),
    topTopics: topEntries(topicCounts, 30).map(([name, publicationsCount]) => ({
      name,
      publications: publicationsCount,
    })),
    topMscSections: topEntries(mscSectionCounts, 25).map(([code, publicationsCount]) => ({
      code,
      publications: publicationsCount,
    })),
    openScience: {
      overlayRepositories: topEntries(overlayRepoCounts, 15).map(([name, publicationsCount]) => ({
        name,
        publications: publicationsCount,
      })),
      hostingRepositories: topEntries(repoCounts, 20).map(([name, publicationsCount]) => ({
        name,
        publications: publicationsCount,
      })),
      licenses: topEntries(licenseCounts, 15).map(([name, publicationsCount]) => ({
        name,
        publications: publicationsCount,
      })),
      researchCommunities: topEntries(communityCounts, 15).map(([name, publicationsCount]) => ({
        name,
        publications: publicationsCount,
      })),
    },
    usage: usage
      ? {
          totalDownloads: usage.totalDownloads,
          totalViews: usage.totalViews,
          byYear: usage.byYear,
          topCountries: usage.topCountries.slice(0, 25),
        }
      : null,
  };

  const files = {
    'llms.txt': llmsTxt,
    'llms-full.txt': llmsFullTxt,
    'llm/overview.md': overviewMd,
    'llm/journals.md': journalsMd,
    'llm/funders.md': fundersMd,
    'llm/reach.md': reachMd,
    'llm/topics.md': topicsMd,
    'llm/open-science.md': openScienceMd,
    'llm/usage.md': usageMd,
    'llm/methodology.md': methodologyMd,
    ...journalFiles,
    'data/summary.json': JSON.stringify(summary, null, 2) + '\n',
  };

  return { summary, files };
}

function readJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

export function generateLlmExports({
  rootDir = process.cwd(),
  siteUrl = process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL,
} = {}) {
  const pubPath = path.join(rootDir, 'public', 'data', 'publications.json');
  if (!fs.existsSync(pubPath)) {
    console.warn(`Data file not found at ${pubPath}; skipping LLM export generation.`);
    return null;
  }

  const publications = readJsonIfExists(pubPath) || [];
  const funders = readJsonIfExists(path.join(rootDir, 'public', 'data', 'funders.json')) || {};
  const corpusStats = readJsonIfExists(path.join(rootDir, 'public', 'data', 'corpus-stats.json'));
  const linkedOutputs = readJsonIfExists(path.join(rootDir, 'public', 'data', 'linked-outputs.json'));
  const kpi = readJsonIfExists(path.join(rootDir, 'kpi_downloads.json'));

  const { summary, files } = buildLlmExports({
    publications,
    funders,
    corpusStats,
    linkedOutputs,
    kpi,
    siteUrl,
  });

  const publicDir = path.join(rootDir, 'public');
  const journalsDir = path.join(publicDir, 'llm', 'journals');
  if (fs.existsSync(journalsDir)) {
    fs.rmSync(journalsDir, { recursive: true, force: true });
  }

  for (const [relPath, content] of Object.entries(files)) {
    const absPath = path.join(publicDir, relPath);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, content, 'utf8');
  }

  const fileCount = Object.keys(files).length;
  console.log(
    `Generated ${fileCount} LLM export files in ${publicDir} (${summary.meta.indexedJournals} journal profiles, llms-full.txt: ${(files['llms-full.txt'].length / 1024).toFixed(1)} KB).`,
  );

  return { summary, files };
}

// Run directly if invoked as main module
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve('./scripts/generate-llm-exports.mjs')
) {
  generateLlmExports();
}
