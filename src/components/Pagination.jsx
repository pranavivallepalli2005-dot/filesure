import { ChevronDown } from 'lucide-react';

export default function Pagination({
  shownCount,
  totalCount,
  hasMore,
  onLoadMore,
}) {
  if (totalCount === 0) return null;

  const remaining = Math.max(0, totalCount - shownCount);
  const nextBatch = Math.min(12, remaining);

  return (
    <div className="mt-6 flex flex-col items-center gap-3">
      <p className="text-xs text-slate-500">
        Showing <span className="font-medium text-slate-700">{shownCount}</span>{' '}
        of <span className="font-medium text-slate-700">{totalCount}</span>{' '}
        {totalCount === 1 ? 'company' : 'companies'}
      </p>

      {hasMore && (
        <button
          type="button"
          onClick={onLoadMore}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-navy-900 shadow-xs transition-colors hover:border-navy-700/40 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-navy-700 focus-visible:outline-none"
        >
          <span>Load {nextBatch} more</span>
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
