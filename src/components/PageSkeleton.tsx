import React from 'react';
import { cn } from '@/lib/utils';

export interface PageSkeletonProps {
  className?: string;
  type?: 'cards' | 'table' | 'form' | 'dashboard';
}

export const PageSkeleton: React.FC<PageSkeletonProps> = ({
  className,
  type = 'cards',
}) => {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="در حال بارگذاری..."
      className={cn('space-y-6 animate-pulse', className)}
    >
      {/* Header skeleton */}
      <div className="space-y-2">
        <div className="h-6 w-48 bg-muted rounded-control" />
        <div className="h-4 w-72 bg-muted/60 rounded-control" />
      </div>

      {type === 'dashboard' && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-28 bg-muted/50 rounded-card p-4 space-y-3">
                <div className="h-4 w-20 bg-muted rounded-xs" />
                <div className="h-8 w-16 bg-muted rounded-xs" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="h-64 bg-muted/40 rounded-card" />
            <div className="h-64 bg-muted/40 rounded-card" />
          </div>
        </>
      )}

      {type === 'cards' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-40 bg-muted/40 rounded-card p-5 space-y-3">
              <div className="h-5 w-32 bg-muted rounded-xs" />
              <div className="h-4 w-full bg-muted/60 rounded-xs" />
              <div className="h-4 w-2/3 bg-muted/50 rounded-xs" />
            </div>
          ))}
        </div>
      )}

      {type === 'table' && (
        <div className="border border-border rounded-card p-4 space-y-3">
          <div className="h-10 bg-muted/70 rounded-xs" />
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-12 bg-muted/30 rounded-xs flex items-center justify-between px-4">
              <div className="h-4 w-28 bg-muted rounded-xs" />
              <div className="h-4 w-24 bg-muted rounded-xs" />
              <div className="h-4 w-16 bg-muted rounded-xs" />
            </div>
          ))}
        </div>
      )}

      {type === 'form' && (
        <div className="border border-border rounded-card p-6 max-w-xl space-y-4">
          <div className="space-y-1.5">
            <div className="h-4 w-20 bg-muted rounded-xs" />
            <div className="h-10 bg-muted/50 rounded-control" />
          </div>
          <div className="space-y-1.5">
            <div className="h-4 w-24 bg-muted rounded-xs" />
            <div className="h-10 bg-muted/50 rounded-control" />
          </div>
          <div className="h-10 w-28 bg-muted rounded-control mt-4" />
        </div>
      )}

      <span className="sr-only">در حال بارگذاری محتوا...</span>
    </div>
  );
};
