import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PageSkeleton } from '@/components/PageSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { getSuperadminDashboard, SuperadminDashboardStats } from '@/mock/api/dashboards';
import { toPersianDigits, formatToman, formatJalaliDate } from '@/lib/formatters';
import { DollarSign, Sparkles } from 'lucide-react';

/** درآمدها (اسپک ۰۱۷، FR-011): همان بخش مالی داشبورد سوپرادمین با بازه تاریخ */
export const FinanceRevenuePage: React.FC = () => {
  const [financial, setFinancial] = useState<SuperadminDashboardStats['financial'] | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getSuperadminDashboard({
        startDate: startDate ? new Date(startDate).toISOString() : undefined,
        endDate: endDate ? new Date(endDate).toISOString() : undefined,
      });
      setFinancial(data.financial);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت درآمدها');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [startDate, endDate]);

  if (isLoading && !financial) return <PageSkeleton type="dashboard" />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="درآمدها"
        description="جمع کل فروش، تعداد بسته‌های فروخته‌شده و لیست خریدها با فیلتر بازه تاریخ."
        breadcrumbs={[{ label: 'خانه', href: '/' }, { label: 'درآمدها' }]}
      />

      <Card className="rounded-2xl overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 text-xs border-b border-border/60 p-4">
          <span className="text-muted-foreground shrink-0 font-medium">بازه تاریخ:</span>
          <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-36 h-9 rounded-xl border-border text-xs" />
          <span className="text-muted-foreground">تا</span>
          <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-36 h-9 rounded-xl border-border text-xs" />
        </div>

        <CardContent className="space-y-6 pt-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="relative overflow-hidden rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 sm:p-5">
              <div className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-500/15 pointer-events-none select-none" aria-hidden="true">
                <DollarSign className="h-28 w-28 stroke-[1.5]" />
              </div>
              <div className="relative z-10 space-y-1">
                <span className="text-xs font-semibold text-muted-foreground block">جمع کل درآمد در بازه</span>
                <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-tabular block">
                  {formatToman(financial?.totalRevenue || 0)}
                </span>
                <span className="text-[11px] text-muted-foreground block">مجموع پرداخت‌های موفق درگاه</span>
              </div>
            </div>
            <div className="relative overflow-hidden rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 sm:p-5">
              <div className="absolute left-3 top-1/2 -translate-y-1/2 text-amber-500/15 pointer-events-none select-none" aria-hidden="true">
                <Sparkles className="h-28 w-28 stroke-[1.5]" />
              </div>
              <div className="relative z-10 space-y-1">
                <span className="text-xs font-semibold text-muted-foreground block">تعداد بسته‌های فروخته‌شده</span>
                <span className="text-2xl font-black text-amber-600 dark:text-amber-400 font-tabular block">
                  {toPersianDigits(financial?.totalPacksSold || 0)} بسته
                </span>
                <span className="text-[11px] text-muted-foreground block">بسته‌های پرو فعال‌شده در بازه</span>
              </div>
            </div>
          </div>

          {financial && financial.purchases.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground bg-muted/30 whitespace-nowrap">
                    <th scope="col" className="py-2.5 px-3 text-right">حساب خریدار</th>
                    <th scope="col" className="py-2.5 px-3 text-right">تعداد لید بسته</th>
                    <th scope="col" className="py-2.5 px-3 text-right">مبلغ پرداختی</th>
                    <th scope="col" className="py-2.5 px-3 text-right">کد رهگیری درگاه</th>
                    <th scope="col" className="py-2.5 px-3 text-right">تاریخ</th>
                  </tr>
                </thead>
                <tbody>
                  {financial.purchases.map((p) => (
                    <tr key={p.id} className="border-b border-border/60 hover:bg-muted/20">
                      <td className="py-2.5 px-3 font-medium whitespace-nowrap text-right">{p.exhibitorName}</td>
                      <td className="py-2.5 px-3 font-semibold whitespace-nowrap text-right">{toPersianDigits(p.leadsCount)} لید</td>
                      <td className="py-2.5 px-3 font-tabular whitespace-nowrap text-right">{formatToman(p.amount)}</td>
                      <td className="py-2.5 px-3 font-mono text-right whitespace-nowrap">
                        <span className="dir-ltr inline-block">{p.referenceCode || '-'}</span>
                      </td>
                      <td className="py-2.5 px-3 text-muted-foreground whitespace-nowrap text-right">
                        {formatJalaliDate(p.date, { includeTime: true })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-4 text-xs text-muted-foreground">در این بازه تاریخی خریدی انجام نشده است.</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
