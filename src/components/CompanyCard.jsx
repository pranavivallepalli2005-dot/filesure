import {
  AlertTriangle,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  History,
  IndianRupee,
  MapPin,
  MinusCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { getHighlightSegments } from '../utils/highlight.js';
import {
  formatCapitalCompact,
  formatCapitalINR,
  formatDate,
  getFilterValue,
} from '../utils/normalize.js';

function getStatusStyles(status) {
  switch (status) {
    case 'Active':
      return {
        className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
        Icon: CheckCircle2,
      };
    case 'Amalgamated':
      return {
        className: 'border-blue-200 bg-blue-50 text-blue-800',
        Icon: Building2,
      };
    case 'Under Liquidation':
      return {
        className: 'border-amber-200 bg-amber-50 text-amber-800',
        Icon: AlertTriangle,
      };
    case 'Strike Off':
    default:
      return {
        className: 'border-slate-200 bg-slate-100 text-slate-700',
        Icon: MinusCircle,
      };
  }
}

function getReasonStyle(matchReason) {
  if (!matchReason) return '';
  if (matchReason === 'Registration number match' || matchReason === 'Exact name match') {
    return 'border-navy-700/20 bg-navy-900/5 text-navy-900';
  }
  if (matchReason === 'Matched former name' || matchReason === 'Similar former name match') {
    return 'border-amber-200 bg-amber-50 text-amber-900';
  }
  return 'border-slate-200 bg-slate-50 text-slate-700';
}

function HighlightedText({ text, query, mode = 'name', enabled = true }) {
  if (!enabled || !query) return text;
  const segments = getHighlightSegments(text, query, { mode });
  return segments.map((seg, idx) =>
    seg.matched ? (
      <mark
        key={`${idx}-${seg.text}`}
        className="rounded-xs bg-amber-100 px-0.5 font-semibold text-navy-950"
      >
        {seg.text}
      </mark>
    ) : (
      <span key={`${idx}-${seg.text}`}>{seg.text}</span>
    )
  );
}

export default function CompanyCard({ result, query }) {
  const { company, matchReason, matchedField } = result;
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const statusLabel = getFilterValue(company.status);
  const stateLabel = getFilterValue(company.state);
  const { className: statusClassName, Icon: StatusIcon } = getStatusStyles(statusLabel);

  const isFuzzyMatch =
    matchReason === 'Similar name match' || matchReason === 'Similar former name match';
  const capitalFormatted = formatCapitalINR(company.paid_up_capital_inr);
  const capitalCompact = formatCapitalCompact(company.paid_up_capital_inr);

  const handleCopyCin = async () => {
    try {
      await navigator.clipboard.writeText(company.company_number);
      setCopied(true);
    } catch {
      // Fallback for restricted clipboard contexts
      const textarea = document.createElement('textarea');
      textarea.value = company.company_number;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
    }
  };

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-colors hover:border-slate-300 sm:p-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold leading-snug break-words text-navy-900 sm:text-lg">
            <HighlightedText
              text={company.name || 'Unnamed company'}
              query={query}
              mode="name"
              enabled={!isFuzzyMatch && matchedField === 'name'}
            />
          </h2>

          {matchReason && (
            <div className="mt-1.5">
              <span
                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${getReasonStyle(
                  matchReason
                )}`}
              >
                {matchReason}
              </span>
            </div>
          )}
        </div>

        <span
          className={`inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${statusClassName}`}
        >
          <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{statusLabel}</span>
        </span>
      </div>

      {/* Registration number (CIN) row */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium tracking-wide text-slate-500 uppercase">
          CIN
        </span>
        <code className="font-mono text-xs font-medium break-all text-slate-800 sm:text-sm">
          <HighlightedText
            text={company.company_number || 'Not available'}
            query={query}
            mode="cin"
            enabled={matchedField === 'company_number'}
          />
        </code>
        {company.company_number && (
          <button
            type="button"
            onClick={handleCopyCin}
            aria-label={
              copied
                ? `Copied CIN ${company.company_number}`
                : `Copy CIN ${company.company_number}`
            }
            className="inline-flex min-h-9 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-navy-700 focus-visible:outline-none sm:min-h-7 sm:px-2 sm:py-0.5"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                <span className="text-emerald-700">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Distinguishing master metadata */}
      <dl className="mt-3.5 flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-600 sm:text-sm">
        <div className="flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <dt className="sr-only">Registered state</dt>
          <dd>{stateLabel}</dd>
        </div>

        <div className="flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <dt className="text-slate-500">Incorporated:</dt>
          <dd className="text-slate-800">{formatDate(company.incorporated)}</dd>
        </div>

        <div className="flex items-center gap-1.5">
          <IndianRupee className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <dt className="text-slate-500">Paid-up capital:</dt>
          <dd className="text-slate-800">
            {capitalFormatted}
            {capitalCompact && (
              <span className="ml-1 text-xs text-slate-500">({capitalCompact})</span>
            )}
          </dd>
        </div>
      </dl>

      {/* Former company name, when available */}
      {company.old_name && (
        <div
          className={`mt-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs sm:text-sm ${
            matchedField === 'old_name'
              ? 'border-amber-200 bg-amber-50/70 text-amber-950'
              : 'border-slate-100 bg-slate-50 text-slate-700'
          }`}
        >
          <History
            className="mt-0.5 h-4 w-4 shrink-0 text-slate-500"
            aria-hidden="true"
          />
          <p className="min-w-0 break-words">
            <span className="font-medium">Formerly known as: </span>
            <HighlightedText
              text={company.old_name}
              query={query}
              mode="name"
              enabled={!isFuzzyMatch && matchedField === 'old_name'}
            />
          </p>
        </div>
      )}
    </article>
  );
}
