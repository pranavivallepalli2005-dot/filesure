import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import CompanyCard from './CompanyCard.jsx';
import EmptyState from './EmptyState.jsx';
import Pagination from './Pagination.jsx';

export default function ResultsList({
  loading,
  error,
  onRetry,
  totalCompanies,
  visibleResults,
  totalMatchingResults,
  totalUnfilteredMatches,
  isBrowseMode,
  effectiveQuery,
  query,
  hasActiveFilters,
  suggestions,
  hasMore,
  onLoadMore,
  onClearSearch,
  onClearFilters,
  onResetAll,
  onSelectSuggestion,
}) {
  if (loading) {
    return (
      <section aria-busy="true" className="mt-6">
        <div className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-12 text-sm text-slate-600 shadow-xs">
          <Loader2 className="h-5 w-5 animate-spin text-navy-700" aria-hidden="true" />
          <span>Loading company records…</span>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="mt-6" role="alert">
        <div className="rounded-xl border border-red-200 bg-white px-5 py-8 text-center shadow-xs">
          <AlertCircle className="mx-auto h-8 w-8 text-red-600" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            Could not load company records
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-navy-800 focus-visible:ring-2 focus-visible:ring-navy-700 focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Try again</span>
          </button>
        </div>
      </section>
    );
  }

  const summaryText = (() => {
    if (isBrowseMode) {
      if (hasActiveFilters) {
        return `Showing ${visibleResults.length} of ${totalMatchingResults} filtered ${
          totalMatchingResults === 1 ? 'company' : 'companies'
        } (${totalCompanies} total in dataset)`;
      }
      return `Browse all ${totalCompanies} fictional companies — showing ${visibleResults.length}`;
    }
    return `${totalMatchingResults} ${
      totalMatchingResults === 1 ? 'company' : 'companies'
    } matching "${effectiveQuery.slice(0, 60)}${effectiveQuery.length > 60 ? '…' : ''}"`;
  })();

  return (
    <section className="mt-6" aria-label="Search results">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p
          aria-live="polite"
          aria-atomic="true"
          className="text-sm font-medium text-slate-700"
        >
          {summaryText}
        </p>
        <span className="text-xs text-slate-500">
          {isBrowseMode ? 'Sorted alphabetically by name' : 'Ranked by match relevance'}
        </span>
      </div>

      {totalMatchingResults === 0 ? (
        <EmptyState
          query={query}
          hasActiveFilters={hasActiveFilters}
          totalUnfilteredMatches={totalUnfilteredMatches}
          suggestions={suggestions}
          onClearSearch={onClearSearch}
          onClearFilters={onClearFilters}
          onResetAll={onResetAll}
          onSelectSuggestion={onSelectSuggestion}
        />
      ) : (
        <>
          <div className="space-y-3">
            {visibleResults.map((result) => (
              <CompanyCard
                key={result.company.company_number}
                result={result}
                query={effectiveQuery}
              />
            ))}
          </div>

          <Pagination
            shownCount={visibleResults.length}
            totalCount={totalMatchingResults}
            hasMore={hasMore}
            onLoadMore={onLoadMore}
          />
        </>
      )}
    </section>
  );
}
