import { useRef } from 'react';
import FilterBar from './components/FilterBar.jsx';
import Footer from './components/Footer.jsx';
import Header from './components/Header.jsx';
import ResultsList from './components/ResultsList.jsx';
import SearchBar from './components/SearchBar.jsx';
import { useCompanySearch } from './hooks/useCompanySearch.js';

export default function App() {
  const searchInputRef = useRef(null);
  const {
    loading,
    error,
    retryLoad,
    totalCompanies,
    availableStates,
    availableStatuses,
    query,
    selectedState,
    selectedStatus,
    hasActiveFilters,
    updateQuery,
    updateStateFilter,
    updateStatusFilter,
    clearFilters,
    resetAll,
    visibleResults,
    totalMatchingResults,
    totalUnfilteredMatches,
    isBrowseMode,
    wasTruncated,
    effectiveQuery,
    suggestions,
    hasMore,
    loadMore,
  } = useCompanySearch();

  const handleSelectSuggestion = (value) => {
    updateQuery(value);
    searchInputRef.current?.focus();
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#f5f7fa]">
      <a
        href="#main-content"
        className="sr-only rounded-md bg-navy-900 px-3 py-2 text-sm font-medium text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Skip to search
      </a>

      <Header />

      <main
        id="main-content"
        className="mx-auto w-full max-w-4xl flex-1 px-4 pb-8 sm:px-6"
      >
        <SearchBar
          value={query}
          onChange={updateQuery}
          wasTruncated={wasTruncated}
          inputRef={searchInputRef}
        />

        <FilterBar
          states={availableStates}
          statuses={availableStatuses}
          selectedState={selectedState}
          selectedStatus={selectedStatus}
          onStateChange={updateStateFilter}
          onStatusChange={updateStatusFilter}
          onClearFilters={clearFilters}
          disabled={loading || Boolean(error)}
        />

        <ResultsList
          loading={loading}
          error={error}
          onRetry={retryLoad}
          totalCompanies={totalCompanies}
          visibleResults={visibleResults}
          totalMatchingResults={totalMatchingResults}
          totalUnfilteredMatches={totalUnfilteredMatches}
          isBrowseMode={isBrowseMode}
          effectiveQuery={effectiveQuery}
          query={query}
          hasActiveFilters={hasActiveFilters}
          suggestions={suggestions}
          hasMore={hasMore}
          onLoadMore={loadMore}
          onClearSearch={() => updateQuery('')}
          onClearFilters={clearFilters}
          onResetAll={resetAll}
          onSelectSuggestion={handleSelectSuggestion}
        />
      </main>

      <Footer />
    </div>
  );
}
