import { useCallback, useEffect, useMemo, useState } from 'react';
import { loadCompanies } from '../services/companyService.js';
import { buildSearchIndex, searchCompanies } from '../services/searchEngine.js';

export const PAGE_SIZE = 12;

export function useCompanySearch() {
  const [index, setIndex] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryToken, setRetryToken] = useState(0);

  const [query, setQuery] = useState('');
  const [selectedState, setSelectedState] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');

    loadCompanies(controller.signal)
      .then((records) => {
        if (controller.signal.aborted) return;
        setIndex(buildSearchIndex(records));
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(
          err?.message || 'Unable to load company records right now. Please try again.'
        );
        setLoading(false);
      });

    return () => controller.abort();
  }, [retryToken]);

  const searchState = useMemo(() => {
    if (!index) {
      return {
        results: [],
        totalUnfilteredMatches: 0,
        isBrowseMode: true,
        wasTruncated: false,
        effectiveQuery: '',
        suggestions: [],
      };
    }

    return searchCompanies(index, {
      query,
      state: selectedState,
      status: selectedStatus,
    });
  }, [index, query, selectedState, selectedStatus]);

  const updateQuery = useCallback((nextQuery) => {
    setQuery(nextQuery);
    setVisibleCount(PAGE_SIZE);
  }, []);

  const updateStateFilter = useCallback((nextState) => {
    setSelectedState(nextState);
    setVisibleCount(PAGE_SIZE);
  }, []);

  const updateStatusFilter = useCallback((nextStatus) => {
    setSelectedStatus(nextStatus);
    setVisibleCount(PAGE_SIZE);
  }, []);

  const clearFilters = useCallback(() => {
    setSelectedState('');
    setSelectedStatus('');
    setVisibleCount(PAGE_SIZE);
  }, []);

  const resetAll = useCallback(() => {
    setQuery('');
    setSelectedState('');
    setSelectedStatus('');
    setVisibleCount(PAGE_SIZE);
  }, []);

  const loadMore = useCallback(() => {
    setVisibleCount((prev) => prev + PAGE_SIZE);
  }, []);

  const retryLoad = useCallback(() => {
    setRetryToken((prev) => prev + 1);
  }, []);

  const visibleResults = useMemo(
    () => searchState.results.slice(0, visibleCount),
    [searchState.results, visibleCount]
  );

  const hasActiveFilters = Boolean(selectedState || selectedStatus);
  const hasMore = visibleCount < searchState.results.length;

  return {
    loading,
    error,
    retryLoad,
    totalCompanies: index ? index.entries.length : 0,
    availableStates: index ? index.states : [],
    availableStatuses: index ? index.statuses : [],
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
    totalMatchingResults: searchState.results.length,
    totalUnfilteredMatches: searchState.totalUnfilteredMatches,
    isBrowseMode: searchState.isBrowseMode,
    wasTruncated: searchState.wasTruncated,
    effectiveQuery: searchState.effectiveQuery,
    suggestions: searchState.suggestions,
    hasMore,
    loadMore,
  };
}
