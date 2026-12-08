import React, { useState, useEffect } from 'react';
import { WifiOff, RefreshCw, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getOfflineQueue, syncOfflineQueue } from '@/mock/api/offline';
import { getMockDevSettings } from '@/mock/handlers';
import { toPersianDigits } from '@/lib/formatters';

export const OfflineBanner: React.FC = () => {
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncSuccessMsg, setSyncSuccessMsg] = useState<string | null>(null);

  const checkStatus = () => {
    const dev = getMockDevSettings();
    const realOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    const effectiveOnline = realOnline && !dev.isSimulatedOffline;
    setIsOnline(effectiveOnline);

    const queue = getOfflineQueue();
    setPendingCount(queue.length);
  };

  useEffect(() => {
    checkStatus();

    const handleOnline = () => {
      checkStatus();
      // Auto sync on online (FR-003 in 011)
      handleSync();
    };
    const handleOffline = () => checkStatus();

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    const interval = setInterval(checkStatus, 3000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, []);

  const handleSync = async () => {
    setIsSyncing(true);
    setSyncSuccessMsg(null);
    try {
      const res = await syncOfflineQueue();
      setPendingCount(getOfflineQueue().length);
      if (res.syncedCount > 0) {
        setSyncSuccessMsg(`${toPersianDigits(res.syncedCount)} مورد با موفقیت همگام‌سازی شد.`);
        setTimeout(() => setSyncSuccessMsg(null), 4000);
      }
    } catch {
      // offline or error
    } finally {
      setIsSyncing(false);
    }
  };

  if (isOnline && pendingCount === 0 && !syncSuccessMsg) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-50 w-full px-4 py-2.5 bg-gradient-to-r from-amber-600 to-rose-600 text-white text-xs sm:text-sm font-semibold shadow-md transition-all"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          {!isOnline ? (
            <>
              <WifiOff className="h-4 w-4 shrink-0 animate-pulse" aria-hidden="true" />
              <span>
                اینترنت قطع است و داده‌ها آفلاین ثبت می‌شوند.
                {pendingCount > 0 && ` (${toPersianDigits(pendingCount)} مورد در صف همگام‌سازی)`}
              </span>
            </>
          ) : syncSuccessMsg ? (
            <>
              <CheckCircle2 className="h-4 w-4 shrink-0 text-chart-2" aria-hidden="true" />
              <span>{syncSuccessMsg}</span>
            </>
          ) : (
            <>
              <span>
                ارتباط برقرار است. {toPersianDigits(pendingCount)} مورد ثبت آفلاین آماده ارسال به سرور.
              </span>
            </>
          )}
        </div>

        {isOnline && pendingCount > 0 && (
          <Button
            size="sm"
            variant="secondary"
            onClick={handleSync}
            isLoading={isSyncing}
            className="h-7 text-xs bg-white text-black hover:bg-white/90"
          >
            <RefreshCw className="h-3 w-3" />
            بروزرسانی و همگام‌سازی
          </Button>
        )}
      </div>
    </div>
  );
};
