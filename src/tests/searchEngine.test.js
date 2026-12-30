import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseCompaniesCsv, sanitizeCompanyRows } from '../services/companyService.js';
import { SCORE_TIERS, buildSearchIndex, searchCompanies } from '../services/searchEngine.js';
import { getHighlightSegments } from '../utils/highlight.js';
import {
  MAX_QUERY_LENGTH,
  UNSPECIFIED_FILTER_VALUE,
  formatCapitalINR,
  formatDate,
  normalizeCompanyNumber,
  normalizeName,
} from '../utils/normalize.js';

const csvPath = resolve(process.cwd(), 'public/data/companies.csv');
const csvContent = readFileSync(csvPath, 'utf-8');
const companies = parseCompaniesCsv(csvContent);
const index = buildSearchIndex(companies);

describe('CSV loading and dataset integrity', () => {
  it('loads all 600 companies and preserves original display fields', () => {
    expect(companies).toHaveLength(600);
    const chandika = companies.find((c) => c.company_number === 'U63241UP2023PTC100000');
    expect(chandika).toEqual({
      company_number: 'U63241UP2023PTC100000',
      name: 'Chandika Textiles Private Limited',
      old_name: '',
      state: 'Uttar Pradesh',
      incorporated: '2023-07-22',
      status: 'Strike Off',
      paid_up_capital_inr: '14200000',
    });
  });

  it('dynamically generates all 10 states and 4 statuses', () => {
    expect(index.states).toHaveLength(10);
    expect(index.states).toContain('Maharashtra');
    expect(index.states).toContain('Telangana');
    expect(index.statuses).toEqual([
      'Active',
      'Amalgamated',
      'Strike Off',
      'Under Liquidation',
    ]);
  });

  it('rejects malformed CSV missing required columns', () => {
    expect(() => parseCompaniesCsv('foo,bar\n1,2')).toThrow(/missing required columns/i);
  });

  it('handles missing optional fields without dropping records', () => {
    const partialRows = sanitizeCompanyRows(
      [
        { company_number: 'U00000MH2020PTC000001', name: 'Test Alpha Private Limited' },
        {
          company_number: 'U00000DL2021PTC000002',
          name: 'Test Beta Private Limited',
          old_name: '',
          state: '',
          status: '',
          incorporated: '',
          paid_up_capital_inr: '',
        },
      ],
      ['company_number', 'name']
    );
    const localIndex = buildSearchIndex(partialRows);

    expect(localIndex.states).toEqual([UNSPECIFIED_FILTER_VALUE]);
    expect(localIndex.statuses).toEqual([UNSPECIFIED_FILTER_VALUE]);

    const browse = searchCompanies(localIndex, { query: '' });
    expect(browse.results).toHaveLength(2);

    const unspecifiedOnly = searchCompanies(localIndex, {
      state: UNSPECIFIED_FILTER_VALUE,
      status: UNSPECIFIED_FILTER_VALUE,
    });
    expect(unspecifiedOnly.results).toHaveLength(2);
  });
});

describe('Normalization and formatting helpers', () => {
  it('normalizes suffixes without collapsing Private Limited into Limited', () => {
    expect(normalizeName('Everline Foods Pvt Ltd')).toBe('everline foods private limited');
    expect(normalizeName('Everline Foods Pvt. Ltd.')).toBe('everline foods private limited');
    expect(normalizeName('Udayan Infra Ltd.')).toBe('udayan infra limited');
    expect(normalizeName('Acme Tech L.L.P.')).toBe('acme tech llp');
    expect(normalizeName('Yashodeep Agro Private Limited')).not.toBe(
      normalizeName('Yashodeep Agro Limited')
    );
  });

  it('normalizes registration numbers with spaces and lowercase', () => {
    expect(normalizeCompanyNumber(' u63241 up 2023 ptc 100000 ')).toBe('U63241UP2023PTC100000');
  });

  it('formats dates and INR capital safely', () => {
    expect(formatDate('2023-07-22')).toBe('22 Jul 2023');
    expect(formatCapitalINR('14200000')).toMatch(/1,42,00,000/);
    expect(formatDate('')).toBe('Not available');
    expect(formatCapitalINR('')).toBe('Not available');
  });
});

describe('Intelligent hybrid search engine', () => {
  // 1. Exact registered company name
  it('1. finds exact registered company name and ranks it first', () => {
    const res = searchCompanies(index, { query: 'Bluepeak Infra India Limited' });
    expect(res.results.length).toBeGreaterThan(0);
    expect(res.results[0].company.company_number).toBe('U26441RJ1988PLC100137');
    expect(res.results[0].score).toBe(SCORE_TIERS.NAME_EXACT_WS);
    expect(res.results[0].matchReason).toBe('Exact name match');
  });

  // 2. Exact registration number
  it('2. matches exact registration number (including spaces and lowercase)', () => {
    const exact = searchCompanies(index, { query: 'U63241UP2023PTC100000' });
    expect(exact.results).toHaveLength(1);
    expect(exact.results[0].company.name).toBe('Chandika Textiles Private Limited');
    expect(exact.results[0].score).toBe(SCORE_TIERS.CIN_EXACT);
    expect(exact.results[0].matchReason).toBe('Registration number match');

    const spaced = searchCompanies(index, { query: '  u63241 up 2023 ptc 100000  ' });
    expect(spaced.results).toHaveLength(1);
    expect(spaced.results[0].company.company_number).toBe('U63241UP2023PTC100000');
  });

  // 3. Former company name
  it('3. finds companies by former company name (old_name)', () => {
    const res = searchCompanies(index, { query: 'Everline Foods Pvt Ltd' });
    const target = res.results.find((r) => r.company.company_number === 'U91543WB1991PTC100411');
    expect(target).toBeDefined();
    expect(res.results[0].company.company_number).toBe('U91543WB1991PTC100411');
    expect(res.results[0].matchReason).toBe('Matched former name');
    expect(res.results[0].matchedField).toBe('old_name');
  });

  // 4. Partial company name
  it('4. supports partial company name searches', () => {
    const res = searchCompanies(index, { query: 'Quillon Agro' });
    expect(res.results.some((r) => r.company.company_number === 'U91543WB1991PTC100411')).toBe(
      true
    );
    expect(res.results.every((r) => /quillon/i.test(`${r.company.name} ${r.company.old_name}`))).toBe(
      true
    );
  });

  // 5. Single-character spelling mistake
  it('5. handles single-character spelling mistakes', () => {
    const res = searchCompanies(index, { query: 'Vashundhra' });
    expect(res.results.length).toBeGreaterThan(0);
    expect(res.results[0].company.name).toMatch(/^Vasundhra/i);
    expect(res.results[0].matchReason).toBe('Similar name match');

    const kaverya = searchCompanies(index, { query: 'Kaveriyaa' });
    expect(kaverya.results.length).toBeGreaterThan(0);
    expect(kaverya.results[0].company.name).toMatch(/^Kaveriya/i);
  });

  // 6. Transposed characters
  it('6. handles transposed letters in company names', () => {
    const zeph = searchCompanies(index, { query: 'Zephryus' });
    expect(zeph.results.length).toBeGreaterThan(0);
    expect(zeph.results.some((r) => r.company.company_number === 'U43191KA2020PTC101644')).toBe(
      true
    );

    const sahya = searchCompanies(index, { query: 'Sahyadirya' });
    expect(sahya.results.length).toBeGreaterThan(0);
    expect(sahya.results[0].company.name).toMatch(/^Sahyadriya/i);
  });

  // 7. Missing characters
  it('7. handles missing characters in company names', () => {
    const res = searchCompanies(index, { query: 'Indrayni' });
    expect(res.results.length).toBeGreaterThan(0);
    expect(res.results[0].company.name).toMatch(/^Indrayani/i);

    const tarngini = searchCompanies(index, { query: 'Tarngini' });
    expect(tarngini.results.length).toBeGreaterThan(0);
    expect(tarngini.results[0].company.name).toMatch(/^Tarangini/i);
  });

  // 8. Case-insensitive search
  it('8. performs case-insensitive search', () => {
    const lower = searchCompanies(index, { query: 'bluepeak infra india limited' });
    const upper = searchCompanies(index, { query: 'BLUEPEAK INFRA INDIA LIMITED' });
    expect(lower.results[0].company.company_number).toBe('U26441RJ1988PLC100137');
    expect(upper.results[0].company.company_number).toBe('U26441RJ1988PLC100137');
    expect(lower.results.map((r) => r.company.company_number)).toEqual(
      upper.results.map((r) => r.company.company_number)
    );
  });

  // 9. Extra whitespace
  it('9. handles leading, trailing, and multiple internal spaces', () => {
    const clean = searchCompanies(index, { query: 'Chandika Textiles Private Limited' });
    const messy = searchCompanies(index, { query: '   Chandika    Textiles   Private   Limited  ' });
    expect(messy.results.map((r) => r.company.company_number)).toEqual(
      clean.results.map((r) => r.company.company_number)
    );
    expect(messy.results[0].score).toBe(SCORE_TIERS.NAME_EXACT_WS);
  });

  // 10. Company suffix variations
  it('10. matches Pvt Ltd / Private Limited suffix variations on former names', () => {
    const expanded = searchCompanies(index, { query: 'Everline Foods Private Limited' });
    expect(expanded.results[0].company.company_number).toBe('U91543WB1991PTC100411');
    expect(expanded.results[0].matchReason).toBe('Matched former name');

    const sharedOld = searchCompanies(index, { query: 'Harbourly Electricals Pvt Ltd' });
    const ids = sharedOld.results.map((r) => r.company.company_number);
    // Current holder ranks first, then both former-name holders (Private Limited & Pvt Ltd)
    expect(ids[0]).toBe('U78609RJ2019PTC145210');
    expect(ids).toContain('U16488TG1997PTC100685');
    expect(ids).toContain('U80635KL2019PTC169733');
  });

  // 11. Similarly named companies & punctuation near-twins
  it('11. preserves distinctions between similarly named companies and (India) variants', () => {
    const paren = searchCompanies(index, { query: 'Indrayani Packaging (India) Private Limited' });
    expect(paren.results[0].company.company_number).toBe('U89691DL2001PTC106302');
    expect(paren.results[1].company.company_number).toBe('U80723TN2002PTC165623');

    const noParen = searchCompanies(index, { query: 'Indrayani Packaging India Private Limited' });
    expect(noParen.results[0].company.company_number).toBe('U80723TN2002PTC165623');
    expect(noParen.results[1].company.company_number).toBe('U89691DL2001PTC106302');

    // Identical name, state, and status twins are both returned with deterministic ordering
    const twins = searchCompanies(index, {
      query: 'Falconry Healthcare India Private Limited',
      state: 'Karnataka',
      status: 'Active',
    });
    expect(twins.results.map((r) => r.company.company_number)).toEqual([
      'U53131KA2023PTC103014',
      'U86183KA1989PTC120002',
    ]);
  });

  // 12. State filtering
  it('12. filters by state when browsing', () => {
    const res = searchCompanies(index, { query: '', state: 'Telangana' });
    expect(res.results).toHaveLength(45);
    expect(res.results.every((r) => r.company.state === 'Telangana')).toBe(true);
  });

  // 13. Status filtering
  it('13. filters by status when browsing', () => {
    const res = searchCompanies(index, { query: '', status: 'Active' });
    expect(res.results).toHaveLength(339);
    expect(res.results.every((r) => r.company.status === 'Active')).toBe(true);
  });

  // 14. Combined filters
  it('14. applies state and status filters together', () => {
    const res = searchCompanies(index, { query: '', state: 'Karnataka', status: 'Active' });
    expect(res.results.length).toBeGreaterThan(0);
    expect(
      res.results.every((r) => r.company.state === 'Karnataka' && r.company.status === 'Active')
    ).toBe(true);
  });

  // 15. Search with filters
  it('15. combines search queries with state and status filters', () => {
    const res = searchCompanies(index, {
      query: 'Kaveriya Trading Private Limited',
      state: 'Karnataka',
      status: 'Active',
    });
    expect(res.results).toHaveLength(1);
    expect(res.results[0].company.company_number).toBe('U80190KA2024PTC165760');
    expect(res.totalUnfilteredMatches).toBeGreaterThan(1);
  });

  // 16. Empty input
  it('16. returns browse mode with all 600 companies for empty input', () => {
    const res = searchCompanies(index, { query: '' });
    expect(res.isBrowseMode).toBe(true);
    expect(res.results).toHaveLength(600);
    expect(res.results[0].matchReason).toBeNull();
  });

  // 17. Whitespace-only input
  it('17. treats whitespace-only input as browse mode', () => {
    const res = searchCompanies(index, { query: '    \t   ' });
    expect(res.isBrowseMode).toBe(true);
    expect(res.results).toHaveLength(600);
  });

  // 18. No matching company
  it('18. returns empty results for non-existent companies and invalid CINs', () => {
    const gibberish = searchCompanies(index, { query: 'Zqxwvk Nonexistent Corp' });
    expect(gibberish.results).toHaveLength(0);

    const invalidCin = searchCompanies(index, { query: 'U99999ZZ2099PTC999999' });
    expect(invalidCin.results).toHaveLength(0);

    const fakeWithSuffix = searchCompanies(index, { query: 'Xyzzzzq Private Limited' });
    expect(fakeWithSuffix.results).toHaveLength(0);
  });

  // 19. Extremely long input
  it('19. caps extremely long queries safely without throwing or stalling', () => {
    const longQuery = 'Bluepeak '.repeat(60);
    expect(longQuery.length).toBeGreaterThan(MAX_QUERY_LENGTH);

    const start = performance.now();
    const res = searchCompanies(index, { query: longQuery });
    const elapsed = performance.now() - start;

    expect(res.wasTruncated).toBe(true);
    expect(res.effectiveQuery.length).toBeLessThanOrEqual(MAX_QUERY_LENGTH);
    expect(elapsed).toBeLessThan(250);
  });

  // 20. Missing optional fields (also tested in dataset integrity above)
  it('20. searches records with blank optional old_name cleanly', () => {
    const res = searchCompanies(index, { query: 'U26441RJ1988PLC100137' });
    expect(res.results).toHaveLength(1);
    expect(res.results[0].company.old_name).toBe('');
  });

  // 21. Special characters
  it('21. handles special characters safely in both search and highlighting', () => {
    const onlySymbols = searchCompanies(index, { query: '!!!@#$%^&*()[]+' });
    expect(onlySymbols.results).toHaveLength(0);
    expect(onlySymbols.isBrowseMode).toBe(false);

    const segments = getHighlightSegments(
      'Indrayani Packaging (India) Private Limited',
      '(India) [test]+'
    );
    expect(segments.map((s) => s.text).join('')).toBe(
      'Indrayani Packaging (India) Private Limited'
    );
  });

  // 22. Exact matches ranked above former-name and fuzzy matches
  it('22. ranks exact current > exact former > partial/fuzzy matches', () => {
    const udayan = searchCompanies(index, { query: 'Udayan Healthcare Limited' });
    const topIds = udayan.results.map((r) => r.company.company_number);
    // Current holders come first (tier 3)
    expect(topIds.slice(0, 2).sort()).toEqual([
      'U36867UP2001PLC136990',
      'U42279DL2015PLC104384',
    ]);
    // Exact former-name holder comes immediately after (tier 4), strictly above any partial/fuzzy
    expect(topIds[2]).toBe('U86586MH2014PLC102740');
    expect(udayan.results[0].score).toBeGreaterThan(udayan.results[2].score);
    expect(udayan.results[2].score).toBeGreaterThan(SCORE_TIERS.FUZZY_MAX);
  });

  // 23. Filter reset behavior
  it('23. restores full matching set when filters are cleared', () => {
    const narrowed = searchCompanies(index, {
      query: 'Yashodeep Agro',
      state: 'Gujarat',
      status: 'Active',
    });
    const resetState = searchCompanies(index, {
      query: 'Yashodeep Agro',
      state: '',
      status: 'Active',
    });
    const resetAll = searchCompanies(index, {
      query: 'Yashodeep Agro',
      state: '',
      status: '',
    });

    expect(narrowed.results.length).toBeLessThanOrEqual(resetState.results.length);
    expect(resetState.results.length).toBeLessThanOrEqual(resetAll.results.length);
    expect(resetAll.results.length).toBe(narrowed.totalUnfilteredMatches);
  });

  // 24. Short queries do not produce excessive irrelevant results
  it('24. restricts short 1-2 character queries to prefix matches only', () => {
    const q = searchCompanies(index, { query: 'q' });
    expect(q.results.length).toBeGreaterThan(0);
    expect(q.results.length).toBeLessThan(40);
    expect(
      q.results.every((r) => /^q/i.test(r.company.name) || /^q/i.test(r.company.old_name))
    ).toBe(true);

    const va = searchCompanies(index, { query: 'va' });
    expect(va.results.length).toBeGreaterThan(0);
    expect(va.results.length).toBeLessThan(45);
    expect(
      va.results.every((r) => /^va/i.test(r.company.name) || /^va/i.test(r.company.old_name))
    ).toBe(true);

    const zz = searchCompanies(index, { query: 'zz' });
    expect(zz.results).toHaveLength(0);
  });
});
