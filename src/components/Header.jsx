import { FileText } from 'lucide-react';

export default function Header() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-white shadow-sm"
            aria-hidden="true"
          >
            <FileText className="h-5 w-5" strokeWidth={2} />
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-lg font-bold tracking-tight text-navy-900">
              FileSure
            </span>
            <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              Assessment Concept
            </span>
          </div>
        </div>

        <nav aria-label="Primary navigation">
          <span className="inline-flex items-center rounded-md border-b-2 border-navy-900 px-1 py-1 text-sm font-medium text-navy-900">
            Company Search
          </span>
        </nav>
      </div>
    </header>
  );
}
