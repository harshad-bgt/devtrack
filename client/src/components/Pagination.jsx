import { ChevronLeft, ChevronRight } from "lucide-react";

const buildPageNumbers = (currentPage, totalPages) => {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const pages = new Set([1, totalPages, currentPage, currentPage - 1, currentPage + 1]);
  return [...pages]
    .filter((p) => p >= 1 && p <= totalPages)
    .sort((a, b) => a - b);
};

const Pagination = ({ pagination, onPageChange, loading = false }) => {
  if (!pagination || pagination.total <= 0) {
    return null;
  }

  const { page, limit, total, totalPages, hasNextPage, hasPrevPage } = pagination;
  const startItem = (page - 1) * limit + 1;
  const endItem = Math.min(page * limit, total);
  const pageNumbers = buildPageNumbers(page, totalPages);

  return (
    <nav
      aria-label="Pagination navigation"
      className="flex flex-col items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-xs sm:flex-row"
    >
      <p className="text-slate-600">
        Showing <span className="font-semibold text-slate-900">{startItem}</span>–
        <span className="font-semibold text-slate-900">{endItem}</span> of{" "}
        <span className="font-semibold text-slate-900">{total}</span>
      </p>

      {totalPages > 1 && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!hasPrevPage || loading}
            onClick={() => onPageChange(page - 1)}
            aria-label="Previous page"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Previous</span>
          </button>

          {pageNumbers.map((pageNum, idx) => {
            const prevNum = pageNumbers[idx - 1];
            const showEllipsis = idx > 0 && pageNum - prevNum > 1;
            const isCurrent = pageNum === page;

            return (
              <span key={pageNum} className="inline-flex items-center gap-1.5">
                {showEllipsis && (
                  <span className="px-1 text-xs text-slate-400" aria-hidden="true">
                    ...
                  </span>
                )}
                <button
                  type="button"
                  disabled={loading || isCurrent}
                  onClick={() => onPageChange(pageNum)}
                  aria-label={`Page ${pageNum}`}
                  aria-current={isCurrent ? "page" : undefined}
                  className={`min-w-[2rem] rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    isCurrent
                      ? "bg-indigo-600 text-white"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  }`}
                >
                  {pageNum}
                </button>
              </span>
            );
          })}

          <button
            type="button"
            disabled={!hasNextPage || loading}
            onClick={() => onPageChange(page + 1)}
            aria-label="Next page"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </nav>
  );
};

export default Pagination;
