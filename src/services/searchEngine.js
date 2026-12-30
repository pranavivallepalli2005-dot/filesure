import Fuse from 'fuse.js';
import {
  GENERIC_NAME_TOKENS,
  MAX_QUERY_LENGTH,
  extractBrandSectorCore,
  extractCoreName,
  getFilterValue,
  isCinLikeQuery,
  normalizeCompanyNumber,
  normalizeName,
  normalizeWhitespace,
  tokenize,
} from '../utils/normalize.js';

/**
 * Explicit ranking score bands (highest wins).
 * Keeping wide gaps between tiers ensures exact matches always outrank partial/fuzzy matches.
 */
export const SCORE_TIERS = {
  CIN_EXACT: 1000,
  CIN_PREFIX: 920,
  CIN_SUBSTRING: 890,
  NAME_EXACT_WS: 850,
  NAME_EXACT_NORM: 840,
  OLD_NAME_EXACT_WS: 800,
  OLD_NAME_EXACT_NORM: 790,
  NAME_CORE_EXACT: 760,
  NAME_BRAND_SECTOR_EXACT: 745,
  OLD_NAME_CORE_EXACT: 730,
  OLD_NAME_BRAND_SECTOR_EXACT: 720,
  NAME_PREFIX: 710,
  OLD_NAME_PREFIX: 680,
  NAME_ALL_TOKENS: 640,
  NAME_WORD_PREFIX_SHORT: 620,
  OLD_NAME_ALL_TOKENS: 610,
  NAME_SUBSTRING: 560,
  OLD_NAME_SUBSTRING: 530,
  FUZZY_MAX: 450,
  FUZZY_MIN: 200,
};

const FUZZY_NAME_OPTIONS = {
  includeScore: true,
  ignoreLocation: true,
  minMatchCharLength: 3,
  // Candidate generation threshold (separate Fuse indexes avoid weighted-key
  // score dilution). Final acceptance is verified with Damerau-Levenshtein so
  // transpositions like "Zephryus" -> "Zephyrus" pass without false positives.
  threshold: 0.45,
  keys: ['brandSectorCore'],
};

const FUZZY_OLD_NAME_OPTIONS = {
  ...FUZZY_NAME_OPTIONS,
  keys: ['oldBrandSectorCore'],
};

const SUGGESTION_FUSE_OPTIONS = {
  includeScore: true,
  ignoreLocation: true,
  minMatchCharLength: 3,
  threshold: 0.45,
};

/**
 * Computes Damerau-Levenshtein distance (treats adjacent transpositions such
 * as "ry" <-> "yr" as 1 edit instead of 2).
 */
function damerauLevenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;

  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1, // deletion
        dp[i][j - 1] + 1, // insertion
        dp[i - 1][j - 1] + cost // substitution
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1); // transposition
      }
      dp[i][j] = val;
    }
  }
  return dp[m][n];
}

/**
 * Returns the maximum allowed edit distance for a token based on its length.
 * Tighter for short words so unrelated names never leak into results.
 */
function maxAllowedEdits(tokenLen) {
  if (tokenLen <= 3) return 0;
  if (tokenLen <= 7) return 1;
  return 2;
}

/**
 * Verifies that every core query token closely matches a distinct word in the
 * candidate core name. Returns average normalized edit distance (0 = exact)
 * if accepted, or null if the candidate is too far away.
 */
function validateFuzzyTokens(qCoreTokens, candidateTokens) {
  if (qCoreTokens.length === 0 || candidateTokens.length === 0) return null;

  const used = new Set();
  let totalNormalizedDist = 0;

  for (const qToken of qCoreTokens) {
    let bestIdx = -1;
    let bestDist = Infinity;
    let bestMaxLen = 1;

    for (let i = 0; i < candidateTokens.length; i += 1) {
      if (used.has(i)) continue;
      const cToken = candidateTokens[i];
      const maxLen = Math.max(qToken.length, cToken.length);
      const allowed = maxAllowedEdits(Math.min(qToken.length, cToken.length));
      if (Math.abs(qToken.length - cToken.length) > allowed) continue;

      const dist = damerauLevenshtein(qToken, cToken);
      if (dist <= allowed && dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
        bestMaxLen = maxLen;
      }
    }

    if (bestIdx === -1) return null;
    used.add(bestIdx);
    totalNormalizedDist += bestDist / bestMaxLen;
  }

  return totalNormalizedDist / qCoreTokens.length;
}

/**
 * Pre-computes normalized search representations and builds the Fuse.js index once.
 * Original company objects are preserved untouched for display.
 */
export function buildSearchIndex(companies) {
  const entries = companies.map((company) => {
    const cinNorm = normalizeCompanyNumber(company.company_number);
    const nameExactWs = normalizeWhitespace(company.name);
    const nameNorm = normalizeName(company.name);
    const nameCore = extractCoreName(nameNorm);
    const brandSectorCore = extractBrandSectorCore(nameCore);
    const brandSectorTokens = tokenize(brandSectorCore);
    const nameTokens = tokenize(nameNorm);

    const oldNameExactWs = normalizeWhitespace(company.old_name);
    const oldNameNorm = normalizeName(company.old_name);
    const oldNameCore = extractCoreName(oldNameNorm);
    const oldBrandSectorCore = extractBrandSectorCore(oldNameCore);
    const oldBrandSectorTokens = tokenize(oldBrandSectorCore);
    const oldNameTokens = tokenize(oldNameNorm);

    return {
      company,
      cinNorm,
      nameExactWs,
      nameNorm,
      nameCore,
      brandSectorCore,
      brandSectorTokens,
      nameTokens,
      nameTokenSet: new Set(nameTokens),
      oldNameExactWs,
      oldNameNorm,
      oldNameCore,
      oldBrandSectorCore,
      oldBrandSectorTokens,
      oldNameTokens,
      oldNameTokenSet: new Set(oldNameTokens),
      stateFilter: getFilterValue(company.state),
      statusFilter: getFilterValue(company.status),
    };
  });

  // Dynamic sorted filter options; never drops records with missing state/status.
  const states = [...new Set(entries.map((e) => e.stateFilter))].sort((a, b) =>
    a.localeCompare(b)
  );
  const statuses = [...new Set(entries.map((e) => e.statusFilter))].sort((a, b) =>
    a.localeCompare(b)
  );

  // Separate Fuse indexes prevent empty/unmatched old_name values from diluting
  // current-name fuzzy scores.
  const entriesWithOldName = entries.filter((e) => e.oldBrandSectorCore);

  // Build unique-name corpus for strict "Did you mean?" suggestions
  const suggestionSet = new Set();
  for (const e of entries) {
    if (e.company.name) suggestionSet.add(e.company.name);
    if (e.company.old_name) suggestionSet.add(e.company.old_name);
  }
  const suggestionCorpus = [...suggestionSet].map((label) => ({
    label,
    core: extractBrandSectorCore(extractCoreName(normalizeName(label))),
  }));

  return {
    entries,
    states,
    statuses,
    nameFuse: new Fuse(entries, FUZZY_NAME_OPTIONS),
    oldNameFuse: new Fuse(entriesWithOldName, FUZZY_OLD_NAME_OPTIONS),
    suggestionFuse: new Fuse(suggestionCorpus, {
      ...SUGGESTION_FUSE_OPTIONS,
      keys: ['core'],
    }),
  };
}

/**
 * Deterministic tie-breaker:
 * 1. Higher score first
 * 2. Alphabetical company name
 * 3. Active companies ahead of inactive statuses on exact ties
 * 4. Unique CIN ascending (guarantees 100% deterministic ordering)
 */
function compareResults(a, b) {
  if (b.score !== a.score) return b.score - a.score;
  const nameCmp = a.company.name.localeCompare(b.company.name);
  if (nameCmp !== 0) return nameCmp;
  const aActive = a.company.status === 'Active' ? 0 : 1;
  const bActive = b.company.status === 'Active' ? 0 : 1;
  if (aActive !== bActive) return aActive - bActive;
  return a.company.company_number.localeCompare(b.company.company_number);
}

/**
 * Checks whether an entry matches the active State and Status filters.
 */
function matchesFilters(entry, state, status) {
  if (state && entry.stateFilter !== state) return false;
  if (status && entry.statusFilter !== status) return false;
  return true;
}

/**
 * Computes a deterministic match for one indexed company against a parsed text query.
 * Returns null if no exact/prefix/token/substring rule applies.
 */
function scoreTextMatch(entry, q) {
  const { qExactWs, qNorm, qTokens, qCoreTokens, isShortQuery } = q;

  // Tier 3: Exact current name
  if (entry.nameExactWs === qExactWs) {
    return { score: SCORE_TIERS.NAME_EXACT_WS, matchReason: 'Exact name match', matchedField: 'name' };
  }
  if (entry.nameNorm === qNorm) {
    return { score: SCORE_TIERS.NAME_EXACT_NORM, matchReason: 'Exact name match', matchedField: 'name' };
  }

  // Tier 4: Exact former name (always outranks partial/fuzzy current-name matches)
  if (entry.oldNameNorm) {
    if (entry.oldNameExactWs === qExactWs) {
      return {
        score: SCORE_TIERS.OLD_NAME_EXACT_WS,
        matchReason: 'Matched former name',
        matchedField: 'old_name',
      };
    }
    if (entry.oldNameNorm === qNorm) {
      return {
        score: SCORE_TIERS.OLD_NAME_EXACT_NORM,
        matchReason: 'Matched former name',
        matchedField: 'old_name',
      };
    }
  }

  // Tier 5: Exact core name (without legal suffix / optional trailing "India")
  const punctBonus = entry.nameExactWs.startsWith(qExactWs) ? 5 : 0;
  if (entry.nameCore && entry.nameCore === qNorm) {
    return {
      score: SCORE_TIERS.NAME_CORE_EXACT + punctBonus,
      matchReason: 'Exact name match',
      matchedField: 'name',
    };
  }
  if (entry.brandSectorCore && entry.brandSectorCore === qNorm) {
    return {
      score: SCORE_TIERS.NAME_BRAND_SECTOR_EXACT + punctBonus,
      matchReason: 'Exact name match',
      matchedField: 'name',
    };
  }
  if (entry.oldNameCore && entry.oldNameCore === qNorm) {
    return {
      score: SCORE_TIERS.OLD_NAME_CORE_EXACT,
      matchReason: 'Matched former name',
      matchedField: 'old_name',
    };
  }
  if (entry.oldBrandSectorCore && entry.oldBrandSectorCore === qNorm) {
    return {
      score: SCORE_TIERS.OLD_NAME_BRAND_SECTOR_EXACT,
      matchReason: 'Matched former name',
      matchedField: 'old_name',
    };
  }

  // Tier 5b: Strong prefix match (works safely for short 1–2 char queries too)
  if (qNorm.length >= 1 && entry.nameNorm.startsWith(qNorm)) {
    const lengthBonus = Math.min(5, Math.round((qNorm.length / Math.max(entry.nameCore.length, 1)) * 5));
    return {
      score: SCORE_TIERS.NAME_PREFIX + lengthBonus,
      matchReason: 'Starts with query',
      matchedField: 'name',
    };
  }
  if (entry.oldNameNorm && qNorm.length >= 1 && entry.oldNameNorm.startsWith(qNorm)) {
    return {
      score: SCORE_TIERS.OLD_NAME_PREFIX,
      matchReason: 'Matched former name',
      matchedField: 'old_name',
    };
  }

  // Guardrail: short queries (1–2 chars) stop here so they don't flood unrelated rows
  if (isShortQuery) return null;

  // Tier 6a: All query tokens appear as complete tokens (handles word-order differences)
  // If user typed a generic suffix alongside unknown words, require core tokens to match too.
  const allTokensInName = qTokens.every((t) => entry.nameTokenSet.has(t));
  if (allTokensInName && (qCoreTokens.length > 0 || qTokens.length === 1)) {
    return {
      score: SCORE_TIERS.NAME_ALL_TOKENS,
      matchReason: 'Partial name match',
      matchedField: 'name',
    };
  }

  if (entry.oldNameNorm) {
    const allTokensInOldName = qTokens.every((t) => entry.oldNameTokenSet.has(t));
    if (allTokensInOldName && (qCoreTokens.length > 0 || qTokens.length === 1)) {
      return {
        score: SCORE_TIERS.OLD_NAME_ALL_TOKENS,
        matchReason: 'Matched former name',
        matchedField: 'old_name',
      };
    }
  }

  // Tier 6b: Contiguous substring match (len >= 3)
  if (entry.nameNorm.includes(qNorm)) {
    return {
      score: SCORE_TIERS.NAME_SUBSTRING,
      matchReason: 'Partial name match',
      matchedField: 'name',
    };
  }
  if (entry.oldNameNorm && entry.oldNameNorm.includes(qNorm)) {
    return {
      score: SCORE_TIERS.OLD_NAME_SUBSTRING,
      matchReason: 'Matched former name',
      matchedField: 'old_name',
    };
  }

  return null;
}

/**
 * Generates strict, meaningful "Did you mean?" suggestions only when results are empty.
 */
function buildSuggestions(index, qCoreText) {
  if (!qCoreText || qCoreText.length < 4 || qCoreText.length > 60) return [];
  const raw = index.suggestionFuse.search(qCoreText, { limit: 6 });
  const good = raw.filter((item) => (item.score ?? 1) <= 0.42);
  const seen = new Set();
  const suggestions = [];
  for (const item of good) {
    const label = item.item.label;
    if (!seen.has(label)) {
      seen.add(label);
      suggestions.push(label);
    }
    if (suggestions.length >= 3) break;
  }
  return suggestions;
}

/**
 * Runs deterministic hybrid search + filtering over a prebuilt search index.
 *
 * Returns:
 * - results: filtered & ranked [{ company, score, matchReason, matchedField }]
 * - totalUnfilteredMatches: count matching the query before state/status filters
 * - isBrowseMode: true when query is empty/whitespace-only
 * - wasTruncated: true when raw query exceeded MAX_QUERY_LENGTH
 * - effectiveQuery: the processed query string (capped to MAX_QUERY_LENGTH)
 * - suggestions: strict alternative names when no results are found
 */
export function searchCompanies(index, { query = '', state = '', status = '' } = {}) {
  const safeRaw = typeof query === 'string' ? query : '';
  const trimmedRaw = safeRaw.trim();
  const wasTruncated = trimmedRaw.length > MAX_QUERY_LENGTH;
  const effectiveQuery = wasTruncated ? trimmedRaw.slice(0, MAX_QUERY_LENGTH).trim() : trimmedRaw;

  // Browse mode: empty or whitespace-only query
  if (!effectiveQuery) {
    const allFiltered = index.entries
      .filter((entry) => matchesFilters(entry, state, status))
      .map((entry) => ({
        company: entry.company,
        score: 0,
        matchReason: null,
        matchedField: null,
      }))
      .sort((a, b) => {
        const nameCmp = a.company.name.localeCompare(b.company.name);
        if (nameCmp !== 0) return nameCmp;
        return a.company.company_number.localeCompare(b.company.company_number);
      });

    return {
      results: allFiltered,
      totalUnfilteredMatches: index.entries.length,
      isBrowseMode: true,
      wasTruncated: false,
      effectiveQuery: '',
      suggestions: [],
    };
  }

  // Case A: Registration number (CIN / LLPIN) query
  if (isCinLikeQuery(effectiveQuery)) {
    const qCin = normalizeCompanyNumber(effectiveQuery);
    const cinMatches = [];

    for (const entry of index.entries) {
      if (entry.cinNorm === qCin) {
        cinMatches.push({
          entry,
          company: entry.company,
          score: SCORE_TIERS.CIN_EXACT,
          matchReason: 'Registration number match',
          matchedField: 'company_number',
        });
      } else if (entry.cinNorm.startsWith(qCin)) {
        cinMatches.push({
          entry,
          company: entry.company,
          score: SCORE_TIERS.CIN_PREFIX,
          matchReason: 'Registration number match',
          matchedField: 'company_number',
        });
      } else if (entry.cinNorm.includes(qCin)) {
        cinMatches.push({
          entry,
          company: entry.company,
          score: SCORE_TIERS.CIN_SUBSTRING,
          matchReason: 'Registration number match',
          matchedField: 'company_number',
        });
      }
    }

    cinMatches.sort(compareResults);
    const filtered = cinMatches
      .filter((m) => matchesFilters(m.entry, state, status))
      .map(({ company, score, matchReason, matchedField }) => ({
        company,
        score,
        matchReason,
        matchedField,
      }));

    return {
      results: filtered,
      totalUnfilteredMatches: cinMatches.length,
      isBrowseMode: false,
      wasTruncated,
      effectiveQuery,
      suggestions: [],
    };
  }

  // Case B: Name / former-name text query
  const qExactWs = normalizeWhitespace(effectiveQuery);
  const qNorm = normalizeName(effectiveQuery);

  // Special-character-only query (no searchable alphanumeric text)
  if (!qNorm) {
    return {
      results: [],
      totalUnfilteredMatches: 0,
      isBrowseMode: false,
      wasTruncated,
      effectiveQuery,
      suggestions: [],
    };
  }

  const qTokens = tokenize(qNorm);
  const qCoreTokens = qTokens.filter((t) => !GENERIC_NAME_TOKENS.has(t));
  const qCoreText = qCoreTokens.join(' ');
  const isShortQuery = qNorm.length < 3;

  const queryInfo = { qExactWs, qNorm, qTokens, qCoreTokens, isShortQuery };
  const matchedMap = new Map();

  // Pass 1: Deterministic exact, core, prefix, token, and substring matches
  for (const entry of index.entries) {
    const match = scoreTextMatch(entry, queryInfo);
    if (match) {
      matchedMap.set(entry.company.company_number, {
        entry,
        company: entry.company,
        ...match,
      });
    }
  }

  // Pass 2: Fuse.js candidate generation + Damerau-Levenshtein validation
  // (disabled for very short queries, pure generic suffixes, and overly long
  // strings where Bitap fuzzy scanning adds latency with zero typo value)
  const canRunFuzzy =
    !isShortQuery && qCoreText.length >= 4 && qCoreText.length <= 60 && qCoreTokens.length > 0;
  if (canRunFuzzy) {
    const evaluateFuzzyHits = (hits, isOldName) => {
      for (const item of hits) {
        const entry = item.item;
        const cin = entry.company.company_number;
        if (matchedMap.has(cin)) continue;

        const candidateTokens = isOldName
          ? entry.oldBrandSectorTokens
          : entry.brandSectorTokens;
        const avgNormDist = validateFuzzyTokens(qCoreTokens, candidateTokens);
        if (avgNormDist === null) continue;

        // Map normalized edit distance (0 = close, 0.35 = borderline) into Tier 7
        const quality = Math.max(0, 1 - avgNormDist / 0.4);
        const tierScore = Math.round(
          SCORE_TIERS.FUZZY_MIN +
            quality * (SCORE_TIERS.FUZZY_MAX - SCORE_TIERS.FUZZY_MIN) -
            (isOldName ? 15 : 0)
        );

        matchedMap.set(cin, {
          entry,
          company: entry.company,
          score: tierScore,
          matchReason: isOldName ? 'Similar former name match' : 'Similar name match',
          matchedField: isOldName ? 'old_name' : 'name',
        });
      }
    };

    evaluateFuzzyHits(index.nameFuse.search(qCoreText), false);
    evaluateFuzzyHits(index.oldNameFuse.search(qCoreText), true);
  }

  const allMatches = [...matchedMap.values()].sort(compareResults);
  const filtered = allMatches
    .filter((m) => matchesFilters(m.entry, state, status))
    .map(({ company, score, matchReason, matchedField }) => ({
      company,
      score,
      matchReason,
      matchedField,
    }));

  const suggestions =
    allMatches.length === 0 ? buildSuggestions(index, qCoreText) : [];

  return {
    results: filtered,
    totalUnfilteredMatches: allMatches.length,
    isBrowseMode: false,
    wasTruncated,
    effectiveQuery,
    suggestions,
  };
}
