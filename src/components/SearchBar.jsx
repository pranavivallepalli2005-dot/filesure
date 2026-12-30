import { Search, X, AlertCircle } from 'lucide-react';
import { useId } from 'react';
import { MAX_QUERY_LENGTH } from '../utils/normalize.js';

const EXAMPLE_SEARCHES = [
  { label: 'U63241UP2023PTC100000', hint: 'CIN' },
  { label: 'Everline Foods Pvt Ltd', hint: 'Former name' },
  { label: 'Udayan Healthcare Limited', hint: 'Current + former' },
  { label: 'Indrayani Packaging (India)', hint: 'Punctuation' },
  { label: 'Sahyadirya', hint: 'Typo' },
];

export default function SearchBar({
  value,
  onChange,
  wasTruncated,
  inputRef,
}) {
  const inputId = useId();
  const hintId = useId();

  const handleClear = () => {
    onChange('');
    inputRef?.current?.focus();
  };

  return (
    <section className="pt-8 pb-5 sm:pt-10 sm:pb-6" aria-labelledby="search-heading">
      <div className="mb-5">
        <h1
          id="search-heading"
          className="text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl"
        >
          Find the right company.
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
          Search fictional assessment records by registered company name, former
          name, or 21-character CIN. Incomplete names, spacing differences, and
          common typos are supported.
        </p>
      </div>

      <form role="search" onSubmit={(e) => e.preventDefault()} className="relative">
        <label htmlFor={inputId} className="sr-only">
          Search by company name, former name, or CIN
        </label>
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-4 h-5 w-5 text-slate-400"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            id={inputId}
            type="search"
            inputMode="search"
            autoComplete="off"
            spellCheck="false"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Try a company name, former name, or CIN (e.g. Everline Foods Pvt Ltd)"
            aria-describedby={hintId}
            className="w-full rounded-xl border border-slate-300 bg-white py-3.5 pr-12 pl-12 text-base text-slate-900 shadow-xs transition-colors placeholder:text-slate-400 hover:border-slate-400 focus:border-navy-700 focus:ring-3 focus:ring-navy-700/15 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {value && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear search query"
              className="absolute right-2.5 flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:ring-2 focus-visible:ring-navy-700 focus-visible:outline-none"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {wasTruncated && (
          <p
            role="status"
            className="mt-2 flex items-start gap-1.5 text-xs text-amber-800"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Your search is very long, so only the first {MAX_QUERY_LENGTH}{' '}
              characters are used for faster results.
            </span>
          </p>
        )}

        <div
          id={hintId}
          className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600"
        >
          <span className="font-medium text-slate-500">Examples:</span>
          {EXAMPLE_SEARCHES.map((example) => (
            <button
              key={example.label}
              type="button"
              onClick={() => onChange(example.label)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-left text-xs font-medium text-navy-800 transition-colors hover:border-brand-accent/50 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-navy-700 focus-visible:outline-none sm:min-h-8"
            >
              <span className="break-all">{example.label}</span>
              <span className="hidden text-[11px] font-normal text-slate-400 sm:inline">
                ({example.hint})
              </span>
            </button>
          ))}
        </div>
      </form>
    </section>
  );
}
