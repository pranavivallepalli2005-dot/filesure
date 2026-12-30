export const MAX_QUERY_LENGTH = 120;
export const UNSPECIFIED_FILTER_VALUE = 'Unspecified';

// Legal entity suffix words (never dropped during exact full-name matching,
// so "Private Limited" and "Limited" stay distinct).
export const LEGAL_SUFFIX_TOKENS = new Set(['private', 'limited', 'llp']);

// Words that are too generic on their own to justify a partial/fuzzy match
// when the distinguishing brand/sector words do not match.
export const GENERIC_NAME_TOKENS = new Set(['private', 'limited', 'llp', 'india']);

/**
 * Collapses repeated whitespace, trims, and lowercases while keeping punctuation.
 * Used for punctuation-sensitive exact tie-breaking (e.g. "(India)" vs "India").
 */
export function normalizeWhitespace(value) {
  if (typeof value !== 'string') return '';
  return value.toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Normalizes a company name or search query for matching without mutating display text.
 * - Replaces punctuation with spaces (so "(India)" matches "India").
 * - Expands common Indian suffix abbreviations while preserving Private vs Public distinction.
 */
export function normalizeName(value) {
  if (typeof value !== 'string') return '';

  return value
    .toLowerCase()
    // Keep alphanumeric characters; turn punctuation/symbols into spaces
    .replace(/[^a-z0-9]+/g, ' ')
    // Normalize dotted/spaced LLP before word replacements
    .replace(/\bl\s+l\s+p\b/g, 'llp')
    // Expand common Indian private/public suffixes while keeping Private != Public
    .replace(/\bpvt\s+ltd\b/g, 'private limited')
    .replace(/\bpvt\s+limited\b/g, 'private limited')
    .replace(/\bprivate\s+ltd\b/g, 'private limited')
    .replace(/\bpvt\b/g, 'private')
    .replace(/\bltd\b/g, 'limited')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Removes trailing legal entity suffixes (private limited / limited / llp)
 * to support secondary core-name and fuzzy matching.
 */
export function extractCoreName(normalizedName) {
  if (!normalizedName) return '';
  return normalizedName
    .replace(/\b(?:private limited|limited|llp)$/, '')
    .trim();
}

/**
 * Removes a trailing "india" modifier from a core name for fuzzy matching only.
 * Full exact matching always preserves "india" so variants stay distinguishable.
 */
export function extractBrandSectorCore(coreName) {
  if (!coreName) return '';
  return coreName.replace(/\bindia$/, '').trim();
}

/**
 * Normalizes a CIN / LLPIN registration number by removing spaces, hyphens,
 * and underscores, and uppercasing.
 */
export function normalizeCompanyNumber(value) {
  if (typeof value !== 'string') return '';
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Returns true when a query appears to target a registration number (CIN/LLPIN):
 * alphanumeric characters (spaces/hyphens allowed), length >= 4, contains digits.
 */
export function isCinLikeQuery(rawQuery) {
  if (typeof rawQuery !== 'string') return false;
  const trimmed = rawQuery.trim();
  if (!trimmed) return false;
  // Reject strings containing punctuation other than spaces, hyphens, underscores
  if (!/^[a-zA-Z0-9\s\-_]+$/.test(trimmed)) return false;
  const compact = normalizeCompanyNumber(trimmed);
  if (compact.length < 4) return false;
  const hasDigit = /\d/.test(compact);
  if (!hasDigit) return false;
  // Avoid treating plain phrases like "Sector 5 Infra" as CIN queries
  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
  if (wordCount > 1 && /[a-zA-Z]{4,}/.test(trimmed)) return false;
  return true;
}

/**
 * Splits a normalized name into tokens.
 */
export function tokenize(normalizedText) {
  if (!normalizedText) return [];
  return normalizedText.split(' ').filter(Boolean);
}

/**
 * Safely returns a filter label for state/status without dropping blank values.
 */
export function getFilterValue(value) {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed || UNSPECIFIED_FILTER_VALUE;
}

/**
 * Formats an ISO YYYY-MM-DD incorporation date into a readable Indian corporate format.
 */
export function formatDate(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return 'Not available';
  const match = isoDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

/**
 * Formats paid-up capital in Indian numbering format (e.g., ₹1,42,00,000).
 */
export function formatCapitalINR(rawValue) {
  if (rawValue === null || rawValue === undefined || String(rawValue).trim() === '') {
    return 'Not available';
  }
  const num = Number(rawValue);
  if (!Number.isFinite(num) || num < 0) return String(rawValue);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

/**
 * Formats paid-up capital concisely in Cr / L for quick scanning.
 */
export function formatCapitalCompact(rawValue) {
  const num = Number(rawValue);
  if (!Number.isFinite(num) || num <= 0) return '';
  if (num >= 10000000) {
    const cr = num / 10000000;
    return `₹${Number.isInteger(cr) ? cr : cr.toFixed(2).replace(/\.?0+$/, '')} Cr`;
  }
  if (num >= 100000) {
    const lakhs = num / 100000;
    return `₹${Number.isInteger(lakhs) ? lakhs : lakhs.toFixed(2).replace(/\.?0+$/, '')} L`;
  }
  return '';
}
