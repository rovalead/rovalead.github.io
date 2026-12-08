import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors bg-card text-foreground',
  {
    variants: {
      variant: {
        default: 'border-primary/40 bg-primary/5 text-primary',
        secondary: 'border-slate-300 dark:border-slate-700',
        destructive: 'border-destructive/40 bg-destructive/5 text-destructive',
        outline: 'border-border',
        hot: 'border-red-700/40 bg-red-100/50 text-red-900 dark:border-red-800/80 dark:bg-red-950/50 dark:text-red-300',
        warm: 'border-amber-300/90 bg-amber-50/60 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-300',
        success: 'border-emerald-300/90 bg-emerald-50/60 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-300',
        cold: 'border-slate-300 bg-slate-100/70 text-slate-700 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
  VariantProps<typeof badgeVariants> {
  dot?: boolean;
  dotColor?: string;
}

function Badge({ className, variant, children, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props}>
      {children}
    </div>
  );
}

export { Badge, badgeVariants };
