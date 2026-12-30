import { isCinLikeQuery, normalizeCompanyNumber, normalizeName, tokenize } from './normalize.js';

/**
 * Merges overlapping or adjacent [start, end) ranges.
 */
function mergeRanges(ranges) {
  if (ranges.length <= 1) return ranges;
  const sorted = [...ranges].sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const merged = [sorted[0]];
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr[0] <= prev[1]) {
      prev[1] = Math.max(prev[1], curr[1]);
    } else {
      merged.push(curr);
    }
  }
  return merged;
}

/**
 * Splits text into safe highlighted segments without building dynamic RegExps.
 * Preserves the original casing and punctuation of `text`.
 */
export function getHighlightSegments(text, query, options = {}) {
  if (!text || typeof text !== 'string') return [];
  const rawQuery = typeof query === 'string' ? query.trim() : '';
  if (!rawQuery) return [{ text, matched: false }];

  const { mode = 'name' } = options;
  const ranges = [];

  if (mode === 'cin') {
    if (!isCinLikeQuery(rawQuery)) return [{ text, matched: false }];
    const target = normalizeCompanyNumber(rawQuery);
    const upperText = text.toUpperCase();
    const start = upperText.indexOf(target);
    if (start !== -1 && target.length > 0) {
      ranges.push([start, start + target.length]);
    }
  } else {
    const lowerText = text.toLowerCase();
    const queryNorm = normalizeName(rawQuery);
    if (!queryNorm) return [{ text, matched: false }];

    // First try full exact phrase match
    const exactIdx = lowerText.indexOf(rawQuery.toLowerCase());
    if (exactIdx !== -1) {
      ranges.push([exactIdx, exactIdx + rawQuery.length]);
    } else {
      // Otherwise highlight matching individual normalized tokens (length >= 2)
      // plus original abbreviations like "pvt" / "ltd"
      const tokens = new Set(tokenize(queryNorm).filter((t) => t.length >= 2));
      for (const word of rawQuery.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 2)) {
        tokens.add(word);
      }
      for (const token of tokens) {
        let searchFrom = 0;
        while (searchFrom < lowerText.length) {
          const idx = lowerText.indexOf(token, searchFrom);
          if (idx === -1) break;
          ranges.push([idx, idx + token.length]);
          searchFrom = idx + token.length;
        }
      }
    }
  }

  if (ranges.length === 0) return [{ text, matched: false }];

  const merged = mergeRanges(ranges);
  const segments = [];
  let cursor = 0;

  for (const [start, end] of merged) {
    if (start > cursor) {
      segments.push({ text: text.slice(cursor, start), matched: false });
    }
    segments.push({ text: text.slice(start, end), matched: true });
    cursor = end;
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), matched: false });
  }

  return segments;
}
