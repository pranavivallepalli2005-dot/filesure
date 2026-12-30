import { RotateCcw, X } from 'lucide-react';
import { useId } from 'react';

export default function FilterBar({
  states,
  statuses,
  selectedState,
  selectedStatus,
  onStateChange,
  onStatusChange,
  onClearFilters,
  disabled = false,
}) {
  const stateId = useId();
  const statusId = useId();
  const hasFilters = Boolean(selectedState || selectedStatus);

  return (
    <section
      aria-label="Filter companies"
      className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label
            htmlFor={stateId}
            className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-600 uppercase"
          >
            State
          </label>
          <select
            id={stateId}
            value={selectedState}
            onChange={(e) => onStateChange(e.target.value)}
            disabled={disabled}
            className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 transition-colors hover:border-slate-400 focus:border-navy-700 focus:ring-3 focus:ring-navy-700/15 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
          >
            <option value="">All states</option>
            {states.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={statusId}
            className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-600 uppercase"
          >
            Company status
          </label>
          <select
            id={statusId}
            value={selectedStatus}
            onChange={(e) => onStatusChange(e.target.value)}
            disabled={disabled}
            className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 transition-colors hover:border-slate-400 focus:border-navy-700 focus:ring-3 focus:ring-navy-700/15 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
          >
            <option value="">All statuses</option>
            {statuses.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onClearFilters}
          disabled={!hasFilters || disabled}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-navy-700 focus-visible:outline-none disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Clear filters</span>
        </button>
      </div>

      {hasFilters && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <span className="text-xs text-slate-500">Active:</span>
          {selectedState && (
            <button
              type="button"
              onClick={() => onStateChange('')}
              aria-label={`Remove state filter ${selectedState}`}
              className="inline-flex min-h-7 items-center gap-1 rounded-full border border-navy-700/20 bg-navy-900/5 px-2.5 py-0.5 text-xs font-medium text-navy-900 transition-colors hover:bg-navy-900/10 focus-visible:ring-2 focus-visible:ring-navy-700 focus-visible:outline-none"
            >
              <span>State: {selectedState}</span>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          {selectedStatus && (
            <button
              type="button"
              onClick={() => onStatusChange('')}
              aria-label={`Remove status filter ${selectedStatus}`}
              className="inline-flex min-h-7 items-center gap-1 rounded-full border border-navy-700/20 bg-navy-900/5 px-2.5 py-0.5 text-xs font-medium text-navy-900 transition-colors hover:bg-navy-900/10 focus-visible:ring-2 focus-visible:ring-navy-700 focus-visible:outline-none"
            >
              <span>Status: {selectedStatus}</span>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </section>
  );
}
