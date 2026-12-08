import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PageSkeleton } from '@/components/PageSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { getSuperadminDashboard, SuperadminDashboardStats } from '@/mock/api/dashboards';
import { toPersianDigits, formatToman, formatJalaliDate } from '@/lib/formatters';

/** فاکتورها (اسپک ۰۱۷، FR-010): فعلاً لیست خریدهای موفق بسته */
export const FinanceInvoicesPage: React.FC = () => {
  const [purchases, setPurchases] = useState<SuperadminDashboardStats['financial']['purchases']>([]);
  const [search, setSearch] = useState('');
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
      setPurchases(data.financial.purchases);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت فاکتورها');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [startDate, endDate]);

  if (isLoading && purchases.length === 0 && !startDate && !endDate) return <PageSkeleton type="table" />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  const q = search.trim().toLowerCase();
  const filtered = q
    ? purchases.filter(
        (p) =>
          p.exhibitorName.toLowerCase().includes(q) ||
          (p.referenceCode || '').toLowerCase().includes(q)
      )
    : purchases;

  return (
    <div className="space-y-6">
      <PageHeader
        title="فاکتورها"
        description="لیست خریدهای بسته توسط غرفه‌داران (پرداخت‌های موفق)."
        breadcrumbs={[{ label: 'خانه', href: '/' }, { label: 'فاکتورها' }]}
      />
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 text-xs border-b border-border/60 p-4">
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجو با نام خریدار یا کد رهگیری..."
            aria-label="جستجو با نام خریدار یا کد رهگیری"
            className="w-64 h-9 rounded-xl border-border text-xs"
          />
          <span className="text-muted-foreground shrink-0 font-medium ms-2">بازه تاریخ:</span>
          <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-36 h-9 rounded-xl border-border text-xs" />
          <span className="text-muted-foreground">تا</span>
          <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-36 h-9 rounded-xl border-border text-xs" />
        </div>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="text-center py-8 text-xs text-muted-foreground">خریدی با این جستجو یا بازه تاریخ پیدا نشد.</div>
          ) : (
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
                  {filtered.map((p) => (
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
          )}
        </CardContent>
      </Card>
    </div>
  );
};
