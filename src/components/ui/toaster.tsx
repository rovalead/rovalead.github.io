import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from './toast';
import { useToast } from './use-toast';
import { CheckCircle2, AlertCircle, AlertTriangle, Info } from 'lucide-react';

const variantIcons = {
  success: (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-500/30">
      <CheckCircle2 className="h-5 w-5 stroke-[2.25]" />
    </div>
  ),
  destructive: (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400 border border-rose-200/60 dark:border-rose-500/30">
      <AlertCircle className="h-5 w-5 stroke-[2.25]" />
    </div>
  ),
  warning: (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400 border border-amber-200/60 dark:border-amber-500/30">
      <AlertTriangle className="h-5 w-5 stroke-[2.25]" />
    </div>
  ),
  default: (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-primary dark:bg-primary/20 dark:text-primary border border-blue-200/60 dark:border-primary/30">
      <Info className="h-5 w-5 stroke-[2.25]" />
    </div>
  ),
};

export function Toaster() {
  const { toasts } = useToast();

  return (
    <ToastProvider duration={5000} swipeDirection="left">
      {toasts.map(function ({ id, title, description, action, variant = 'default', ...props }) {
        const icon = variant && variantIcons[variant as keyof typeof variantIcons]
          ? variantIcons[variant as keyof typeof variantIcons]
          : variantIcons.default;

        return (
          <Toast key={id} variant={variant} duration={props.duration || 5000} {...props}>
            <div className="flex items-start gap-3 w-full pe-6">
              {icon}
              <div className="flex-1 min-w-0 pt-0.5">
                {title && <ToastTitle>{title}</ToastTitle>}
                {description && (
                  <ToastDescription className="mt-1">{description}</ToastDescription>
                )}
                {action && <div className="mt-2.5">{action}</div>}
              </div>
            </div>
            <ToastClose />
          </Toast>
        );
      })}
      <ToastViewport />
    </ToastProvider>
  );
}
