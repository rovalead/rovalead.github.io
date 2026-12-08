import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SearchableOption {
  value: string;
  label: string;
}

export interface SearchableSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SearchableOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  className?: string;
  disabled?: boolean;
}

/**
 * Normalizes Persian/Arabic characters so queries match regardless of keyboard variants:
 * e.g. 'ی' vs 'ي', 'ک' vs 'ك', 'آ' vs 'ا'.
 */
export function normalizePersianText(str: string): string {
  if (!str) return '';
  return str
    .replace(/[\u064A]/g, 'ی') // Arabic Yeh -> Persian Yeh
    .replace(/[\u0643]/g, 'ک') // Arabic Kaf -> Persian Kaf
    .replace(/[\u0622\u0623\u0625]/g, 'ا') // Madda & Hamza on Alef -> plain Alef
    .replace(/[\u0629]/g, 'ه') // Teh Marbuta -> Heh
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  id,
  value,
  onChange,
  options,
  placeholder = 'انتخاب کنید...',
  searchPlaceholder = 'جستجو...',
  emptyMessage = 'موردی یافت نشد.',
  className,
  disabled = false,
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus the search input when opened
  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
      return () => clearTimeout(timer);
    } else {
      setSearch('');
    }
  }, [open]);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    if (!search.trim()) return options;
    const q = normalizePersianText(search);
    return options.filter((opt) =>
      normalizePersianText(opt.label).includes(q)
    );
  }, [options, search]);

  return (
    <Popover open={open && !disabled} onOpenChange={(next) => { if (!disabled) setOpen(next); }}>
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          disabled={disabled}
          dir="rtl"
          className={cn(
            'flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-border bg-white dark:bg-card dark:border-slate-700 dark:text-slate-100 px-3 text-sm shadow-xs transition-colors hover:border-primary/50 focus:outline-none focus:ring-[3px] focus:ring-ring/50 focus:border-ring disabled:cursor-not-allowed disabled:opacity-60 disabled:bg-muted/40 disabled:border-border text-start',
            !selectedOption && 'text-muted-foreground',
            className
          )}
        >
          <span className="truncate font-normal">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          <ChevronDown
            className={cn(
              'h-4 w-4 opacity-50 shrink-0 transition-transform duration-200',
              open && 'rotate-180'
            )}
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        dir="rtl"
        align="start"
        className="w-[var(--radix-popover-trigger-width)] min-w-[240px] p-2 bg-popover dark:bg-[#1E293B] border border-border shadow-dropdown rounded-xl z-[70]"
      >
        <div className="relative mb-2 flex items-center">
          <Search className="absolute start-2.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full h-8 ps-8 pe-7 text-xs bg-white dark:bg-slate-900/60 border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary shadow-2xs"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (filteredOptions.length > 0) {
                  onChange(filteredOptions[0].value);
                  setOpen(false);
                }
              }
            }}
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                inputRef.current?.focus();
              }}
              className="absolute end-2 p-0.5 text-muted-foreground hover:text-foreground rounded"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="max-h-56 overflow-y-auto scrollbar-thin space-y-0.5">
          {filteredOptions.length > 0 ? (
            filteredOptions.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  type="button"
                  key={opt.value}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={cn(
                    'w-full flex items-center justify-between px-2.5 py-2 text-xs rounded-lg text-start transition-colors',
                    isSelected
                      ? 'bg-primary/10 text-primary font-bold'
                      : 'text-foreground hover:bg-muted/70 hover:text-foreground'
                  )}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && (
                    <Check className="h-3.5 w-3.5 text-primary shrink-0 ms-2" />
                  )}
                </button>
              );
            })
          ) : (
            <div className="py-6 text-center text-xs text-muted-foreground">
              {emptyMessage}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
};
