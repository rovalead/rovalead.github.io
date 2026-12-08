import React from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { ChevronRight, ChevronLeft, MoreHorizontal } from 'lucide-react';
import { toPersianDigits } from '@/lib/formatters';

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  className?: string;
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50],
  className = '',
}) => {
  if (totalItems === 0) return null;

  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  // Generate page numbers with ellipsis
  const getPageNumbers = (): (number | 'ellipsis')[] => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const pages: (number | 'ellipsis')[] = [];

    // Always include page 1
    pages.push(1);

    if (currentPage > 3) {
      pages.push('ellipsis');
    }

    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }

    if (currentPage < totalPages - 2) {
      pages.push('ellipsis');
    }

    // Always include last page
    pages.push(totalPages);

    return pages;
  };

  const pages = getPageNumbers();

  return (
    <div
      className={`flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-border/80 p-4 bg-card text-xs text-muted-foreground ${className}`}
      aria-label="صفحه‌بندی جدول"
    >
      {/* Range summary and page size selector */}
      <div className="flex flex-wrap items-center gap-3">
        <span>
          نمایش{' '}
          <strong className="font-bold text-foreground dark:text-white font-tabular">
            {toPersianDigits(startItem)}
          </strong>{' '}
          تا{' '}
          <strong className="font-bold text-foreground dark:text-white font-tabular">
            {toPersianDigits(endItem)}
          </strong>{' '}
          از{' '}
          <strong className="font-bold text-foreground dark:text-white font-tabular">
            {toPersianDigits(totalItems)}
          </strong>{' '}
          مورد
        </span>

        {onPageSizeChange && (
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-muted-foreground dark:text-slate-400">تعداد در صفحه:</span>
            <Select
              value={String(pageSize)}
              onValueChange={(val) => {
                onPageSizeChange(Number(val));
                onPageChange(1);
              }}
            >
              <SelectTrigger className="h-8 w-18 text-xs bg-card dark:bg-slate-800/80 dark:border-slate-700 dark:text-slate-200">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pageSizeOptions.map((opt) => (
                  <SelectItem key={opt} value={String(opt)}>
                    {toPersianDigits(opt)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* Page navigation controls */}
      <div className="flex items-center gap-1.5">
        {/* Next/Prev buttons in Persian RTL:
            In RTL, Previous is on the right (ChevronRight), Next is on the left (ChevronLeft) */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8.5 px-2.5 text-xs gap-1 font-medium dark:bg-slate-800/70 dark:border-slate-700 dark:text-slate-200"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          title="صفحه قبلی"
          aria-label="صفحه قبلی"
        >
          <ChevronRight className="h-4 w-4" />
          <span className="hidden sm:inline">قبلی</span>
        </Button>

        <div className="flex items-center gap-1">
          {pages.map((p, idx) => {
            if (p === 'ellipsis') {
              return (
                <div
                  key={`ellipsis-${idx}`}
                  className="flex h-8.5 w-8 items-center justify-center text-muted-foreground"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </div>
              );
            }

            const isCurrent = p === currentPage;
            return (
              <Button
                key={p}
                type="button"
                variant={isCurrent ? 'default' : 'outline'}
                size="sm"
                className={`h-8.5 min-w-[2.125rem] px-2 text-xs font-semibold tabular-nums font-tabular ${
                  isCurrent
                    ? 'bg-primary text-white shadow-xs shadow-primary/30 pointer-events-none'
                    : 'hover:border-primary/50 hover:text-primary dark:bg-slate-800/70 dark:border-slate-700 dark:text-slate-200'
                }`}
                onClick={() => onPageChange(p)}
                aria-current={isCurrent ? 'page' : undefined}
                aria-label={`صفحه ${toPersianDigits(p)}`}
              >
                {toPersianDigits(p)}
              </Button>
            );
          })}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8.5 px-2.5 text-xs gap-1 font-medium dark:bg-slate-800/70 dark:border-slate-700 dark:text-slate-200"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          title="صفحه بعدی"
          aria-label="صفحه بعدی"
        >
          <span className="hidden sm:inline">بعدی</span>
          <ChevronLeft className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
};
