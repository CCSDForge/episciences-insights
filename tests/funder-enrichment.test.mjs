import { describe, expect, it, vi } from 'vitest';
import { enrichFunders } from '../scripts/funder-enrichment.mjs';

const noop = () => {};

describe('enrichFunders', () => {
  it('resolves OpenAlex funder_ids, geocodes via ROR, fuses matching orphan funders, and registers new synthetic ones', async () => {
    const openAlexFundersClient = {
      fetchById: vi.fn(async (id) => {
        if (id === 'F4320320883') {
          return {
            display_name: 'Agence Nationale de la Recherche',
            ror: 'https://ror.org/00rbzpz17',
            country_code: 'FR',
          };
        }
        return null;
      }),
    };

    const rorClient = {
      fetchById: vi.fn(async (ror) => {
        if (ror === 'https://ror.org/00rbzpz17') {
          return {
            country_code: 'FR',
            country_name: 'France',
            lat: 48.8566,
            lng: 2.3522,
          };
        }
        return undefined;
      }),
      matchAffiliation: vi.fn(async (name) => {
        if (name === 'French National Research Agency (ANR)') {
          return {
            name: 'Agence Nationale de la Recherche',
            ror: 'https://ror.org/00rbzpz17',
            country_code: 'FR',
            country_name: 'France',
            lat: 48.8566,
            lng: 2.3522,
            score: 1,
          };
        }
        if (name === 'Swiss National Science Foundation') {
          return {
            name: 'Swiss National Science Foundation',
            ror: 'https://ror.org/00yjd3n13',
            country_code: 'CH',
            country_name: 'Switzerland',
            lat: 46.948,
            lng: 7.4474,
            score: 0.98,
          };
        }
        return null;
      }),
    };

    const publications = [
      {
        awards: [
          { funder: 'ANR', funder_id: 'F4320320883', source: 'both' },
          { funder: 'French National Research Agency (ANR)', source: 'openaire' },
        ],
      },
      {
        awards: [
          { funder: 'Swiss National Science Foundation', source: 'openaire' },
          { funder: 'Unmatched Local Grant', source: 'openaire' },
        ],
      },
    ];

    const registry = await enrichFunders(publications, {
      openAlexFundersClient,
      rorClient,
      log: noop,
    });

    // Registry contains both the OpenAlex funder and the newly registered ROR funder
    expect(registry['F4320320883']).toEqual({
      name: 'Agence Nationale de la Recherche',
      ror: 'https://ror.org/00rbzpz17',
      country_code: 'FR',
      country_name: 'France',
      lat: 48.8566,
      lng: 2.3522,
    });
    expect(registry['ror:https://ror.org/00yjd3n13']).toEqual({
      name: 'Swiss National Science Foundation',
      ror: 'https://ror.org/00yjd3n13',
      country_code: 'CH',
      country_name: 'Switzerland',
      lat: 46.948,
      lng: 7.4474,
    });

    // Both ANR awards share the same canonical funder_id and canonical name
    expect(publications[0].awards[0]).toMatchObject({
      funder_id: 'F4320320883',
      funder: 'Agence Nationale de la Recherche',
    });
    expect(publications[0].awards[1]).toMatchObject({
      funder_id: 'F4320320883',
      funder: 'Agence Nationale de la Recherche',
    });

    // Orphan SNSF gets synthetic ror: id; unmatched stays untouched
    expect(publications[1].awards[0]).toMatchObject({
      funder_id: 'ror:https://ror.org/00yjd3n13',
      funder: 'Swiss National Science Foundation',
    });
    expect(publications[1].awards[1]).toEqual({
      funder: 'Unmatched Local Grant',
      source: 'openaire',
    });
  });

  it('resolves funder_ror hints directly via ROR without matchAffiliation, strips funder_ror, and collapses redundant codeless Episciences awards', async () => {
    const openAlexFundersClient = {
      fetchById: vi.fn(async (id) => {
        if (id === 'F4320320883') {
          return {
            display_name: 'Agence Nationale de la Recherche',
            ror: 'https://ror.org/00rbzpz17',
            country_code: 'FR',
          };
        }
        return null;
      }),
    };

    const rorClient = {
      fetchById: vi.fn(async (ror) => {
        if (ror === 'https://ror.org/00rbzpz17' || ror === '00rbzpz17') {
          return {
            name: 'Agence Nationale de la Recherche',
            country_code: 'FR',
            country_name: 'France',
            lat: 48.8566,
            lng: 2.3522,
          };
        }
        if (ror === '00snfqn58') {
          return {
            name: 'Fundação para a Ciência e a Tecnologia',
            country_code: 'PT',
            country_name: 'Portugal',
            lat: 38.7223,
            lng: -9.1393,
          };
        }
        return undefined;
      }),
      matchAffiliation: vi.fn(async () => null),
    };

    const publications = [
      {
        awards: [
          {
            name: 'Some OpenAlex Grant',
            id: 'ANR-20-CE91-0006',
            funder: 'Agence Nationale de la Recherche',
            funder_id: 'F4320320883',
            source: 'openalex',
          },
          {
            // Codeless Episciences award pointing to ANR via ROR (different label)
            name: 'French National Research Agency (ANR)',
            funder: 'French National Research Agency (ANR)',
            funder_ror: '00rbzpz17',
            source: 'episciences',
          },
          {
            // Coded Episciences award pointing to an unseen funder via ROR
            name: 'Deep Drug Discovery',
            id: 'PTDC/CCI-BIO/29266/2017',
            code: 'PTDC/CCI-BIO/29266/2017',
            funder: 'Fundação para a Ciência e a Tecnologia, I.P.',
            funder_ror: '00snfqn58',
            source: 'episciences',
          },
        ],
      },
    ];

    const registry = await enrichFunders(publications, {
      openAlexFundersClient,
      rorClient,
      log: noop,
    });

    // matchAffiliation was never called because all awards resolved via funder_id or funder_ror
    expect(rorClient.matchAffiliation).not.toHaveBeenCalled();

    // Unseen ROR funder is registered under synthetic ror:{id} key
    expect(registry['ror:00snfqn58']).toEqual({
      name: 'Fundação para a Ciência e a Tecnologia',
      ror: '00snfqn58',
      country_code: 'PT',
      country_name: 'Portugal',
      lat: 38.7223,
      lng: -9.1393,
    });

    // Codeless Episciences ANR duplicate is collapsed into the OpenAlex award, upgrading its source to 'both'
    expect(publications[0].awards).toHaveLength(2);
    expect(publications[0].awards[0]).toEqual({
      name: 'Some OpenAlex Grant',
      id: 'ANR-20-CE91-0006',
      funder: 'Agence Nationale de la Recherche',
      funder_id: 'F4320320883',
      source: 'both',
    });
    expect(publications[0].awards[1]).toEqual({
      name: 'Deep Drug Discovery',
      id: 'PTDC/CCI-BIO/29266/2017',
      code: 'PTDC/CCI-BIO/29266/2017',
      funder: 'Fundação para a Ciência e a Tecnologia',
      funder_id: 'ror:00snfqn58',
      source: 'episciences',
    });
    expect(publications[0].awards.every((a) => !('funder_ror' in a))).toBe(true);
  });
});
