import React from 'react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { toPersianDigits } from '@/lib/formatters';
import { TrendingUp, TrendingDown, ChevronLeft } from 'lucide-react';

export interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  trend?: {
    value: string;
    isPositive?: boolean;
  };
  className?: string;
  href?: string;
  actionText?: string;
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  trend,
  className,
  href,
  actionText = 'مشاهده',
  onClick,
}) => {
  return (
    <Card
      className={cn(
        'group relative overflow-hidden rounded-2xl border border-border/80 bg-card shadow-card hover:shadow-card-hover transition-all duration-300 hover:-translate-y-0.5 flex flex-col justify-between',
        className
      )}
    >
      {/* Top Header Row with Title and Subtle Icon */}
      <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-border/60 bg-muted/10">
        <span className="text-xs sm:text-sm font-semibold text-foreground tracking-tight truncate">
          {title}
        </span>
        {icon && (
          <div
            className="text-muted-foreground/60 dark:text-muted-foreground/70 shrink-0 [&>svg]:h-5 [&>svg]:w-5 [&>svg]:stroke-[1.75] [&>svg]:text-muted-foreground/60 dark:[&>svg]:text-muted-foreground/70"
            aria-hidden="true"
          >
            {icon}
          </div>
        )}
      </div>

      {/* Main Body with Large Value & Trend / Subtitle / Action */}
      <div className="p-5 flex-1 flex flex-col justify-between">
        <h4 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground tabular-nums font-tabular">
          {toPersianDigits(value)}
        </h4>

        {(trend || subtitle || href) && (
          <div className="mt-3 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              {trend && (
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold border tabular-nums shrink-0',
                    trend.isPositive
                      ? 'border-emerald-300/70 bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/60'
                      : 'border-rose-300/70 bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800/60'
                  )}
                >
                  {trend.isPositive ? (
                    <TrendingUp className="h-3 w-3 stroke-[2.5]" />
                  ) : (
                    <TrendingDown className="h-3 w-3 stroke-[2.5]" />
                  )}
                  <span>{toPersianDigits(trend.value)}</span>
                </span>
              )}
              {subtitle && (
                <span className="text-xs text-muted-foreground font-normal truncate">
                  {subtitle}
                </span>
              )}
            </div>

            {(href || onClick) && (
              href && !onClick ? (
                <Link
                  to={href}
                  onClick={(e) => {
                    if (href.startsWith('#')) {
                      e.preventDefault();
                      const target = document.querySelector(href);
                      target?.scrollIntoView({ behavior: 'smooth' });
                    }
                  }}
                  className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary hover:text-primary/80 transition-colors shrink-0 hover:underline"
                >
                  <span>{actionText}</span>
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={onClick}
                  className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary hover:text-primary/80 transition-colors shrink-0 hover:underline cursor-pointer"
                >
                  <span>{actionText}</span>
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
              )
            )}
          </div>
        )}
      </div>
    </Card>
  );
};
