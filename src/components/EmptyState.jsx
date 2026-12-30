import { SearchX } from 'lucide-react';

export default function EmptyState({
  query,
  hasActiveFilters,
  totalUnfilteredMatches,
  suggestions,
  onClearSearch,
  onClearFilters,
  onResetAll,
  onSelectSuggestion,
}) {
  const hiddenByFilters = Boolean(query.trim()) && hasActiveFilters && totalUnfilteredMatches > 0;

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-5 py-10 text-center shadow-xs sm:px-8">
      <div
        className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500"
        aria-hidden="true"
      >
        <SearchX className="h-6 w-6" />
      </div>

      <h2 className="mt-4 text-lg font-semibold text-navy-900">
        No matching companies found
      </h2>

      {hiddenByFilters ? (
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
          <span className="font-semibold text-slate-900">
            {totalUnfilteredMatches}{' '}
            {totalUnfilteredMatches === 1 ? 'company matches' : 'companies match'}
          </span>{' '}
          your search in other states or statuses. Remove the active filters to
          view {totalUnfilteredMatches === 1 ? 'it' : 'them'}.
        </p>
      ) : (
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
          We could not find a company matching{' '}
          {query.trim() ? (
            <span className="font-medium break-all text-slate-900">
              “{query.trim().slice(0, 80)}
              {query.trim().length > 80 ? '…' : ''}”
            </span>
          ) : (
            'the selected filters'
          )}
          .
        </p>
      )}

      <ul className="mx-auto mt-5 max-w-sm space-y-1.5 text-left text-xs text-slate-600 sm:text-sm">
        <li>• Check the spelling of the company name.</li>
        <li>• Try a shorter keyword or just the brand name.</li>
        <li>• Search using the 21-character CIN registration number.</li>
        {hasActiveFilters && (
          <li>• Remove the state or status filter to broaden your search.</li>
        )}
      </ul>

      {suggestions.length > 0 && (
        <div className="mt-6 border-t border-slate-100 pt-5">
          <p className="text-xs font-medium text-slate-500">Did you mean:</p>
          <div className="mt-2.5 flex flex-wrap justify-center gap-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => onSelectSuggestion(suggestion)}
                className="inline-flex min-h-9 items-center rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-navy-900 transition-colors hover:border-brand-accent hover:bg-white focus-visible:ring-2 focus-visible:ring-navy-700 focus-visible:outline-none sm:text-sm"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex min-h-10 items-center justify-center rounded-lg bg-navy-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-navy-800 focus-visible:ring-2 focus-visible:ring-navy-700 focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            Reset filters
          </button>
        )}

        {query.trim() && (
          <button
            type="button"
            onClick={hasActiveFilters ? onResetAll : onClearSearch}
            className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-navy-700 focus-visible:outline-none"
          >
            {hasActiveFilters ? 'Clear search & filters' : 'Clear search'}
          </button>
        )}
      </div>
    </div>
  );
}
