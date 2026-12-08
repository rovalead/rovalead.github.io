import React from 'react';
import { Button } from '@/components/ui/button';
import { AlertCircle, RotateCcw, Lock, Home } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
  variant?: 'auto' | 'error' | 'forbidden' | 'neutral';
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title,
  message = 'ارتباط با سرور یا پردازش داده‌ها با مشکل مواجه شد. لطفاً دوباره تلاش کنید.',
  onRetry,
  className,
  variant = 'auto',
}) => {
  const isForbidden =
    variant === 'forbidden' ||
    variant === 'neutral' ||
    (variant === 'auto' &&
      (Boolean(message && (message.includes('دسترسی') || message.includes('اجازه') || message.includes('مجاز نیست'))) ||
        Boolean(title && (title.includes('دسترسی') || title.includes('اجازه')))));

  const displayTitle = title || (isForbidden ? 'دسترسی ندارید به این صفحه' : 'خطایی در دریافت اطلاعات رخ داد');

  if (isForbidden) {
    return (
      <div
        role="region"
        aria-label="عدم دسترسی"
        className={cn(
          'flex flex-col items-center justify-center text-center p-8 sm:p-12 border border-border/80 bg-white dark:bg-card rounded-2xl my-4 shadow-card',
          className
        )}
      >
        <div className="h-14 w-14 rounded-2xl bg-muted/80 border border-border/60 flex items-center justify-center text-muted-foreground mb-4 shadow-xs">
          <Lock className="h-7 w-7" aria-hidden="true" />
        </div>
        <h3 className="text-base font-bold text-foreground">{displayTitle}</h3>
        <p className="text-sm text-muted-foreground max-w-md mt-1.5 leading-relaxed">
          {message}
        </p>
        <div className="mt-5 flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            asChild
            className="rounded-xl border-border hover:bg-muted text-foreground font-medium shadow-xs"
          >
            <a href="/">
              <Home className="h-4 w-4 ms-2 text-muted-foreground" />
              صفحه اصلی
            </a>
          </Button>
          {onRetry && (
            <Button
              variant="outline"
              size="sm"
              onClick={onRetry}
              className="rounded-xl border-border hover:bg-muted text-foreground font-medium shadow-xs"
            >
              <RotateCcw className="h-4 w-4 ms-2 text-muted-foreground" />
              تلاش دوباره
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center text-center p-8 sm:p-12 border border-destructive/20 bg-rose-50/40 dark:bg-rose-950/20 rounded-2xl my-4 shadow-xs',
        className
      )}
    >
      <div className="h-14 w-14 rounded-2xl bg-destructive/10 flex items-center justify-center text-destructive mb-4 shadow-xs">
        <AlertCircle className="h-7 w-7" aria-hidden="true" />
      </div>
      <h3 className="text-base font-bold text-destructive">{displayTitle}</h3>
      <p className="text-sm text-muted-foreground max-w-md mt-1.5 leading-relaxed">
        {message}
      </p>
      {onRetry && (
        <div className="mt-5">
          <Button
            variant="outline"
            size="sm"
            onClick={onRetry}
            className="rounded-xl border-destructive/30 hover:bg-destructive/10 text-destructive font-semibold shadow-xs"
          >
            <RotateCcw className="h-4 w-4 ms-2" />
            تلاش دوباره
          </Button>
        </div>
      )}
    </div>
  );
};
