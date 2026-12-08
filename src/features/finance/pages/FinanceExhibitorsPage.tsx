import React, { useMemo, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { getDb, PROVINCES } from '@/mock/db';
import { formatPhoneNumber, formatToman, toPersianDigits } from '@/lib/formatters';
import { Building2, Search } from 'lucide-react';

export const FinanceExhibitorsPage: React.FC = () => {
  const [search, setSearch] = useState('');

  const exhibitors = useMemo(() => {
    const db = getDb();
    return db.users
      .filter((u) => u.roles.includes('exhibitor'))
      .map((u) => {
        const successfulPurchases = db.purchases.filter(
          (p) => p.exhibitorId === u.id && p.status === 'success'
        );
        const totalSpent = successfulPurchases.reduce((sum, p) => sum + p.amount, 0);
        const purchasedLeads = successfulPurchases.reduce((sum, p) => sum + p.leadsCount, 0);
        const provinceName = PROVINCES.find((p) => p.id === u.provinceId)?.name || '-';
        return {
          ...u,
          fullName: [u.name, u.family].filter(Boolean).join(' ') || '-',
          provinceName,
          packsCount: successfulPurchases.length,
          purchasedLeads,
          totalSpent,
        };
      });
  }, []);

  const q = search.trim().toLowerCase();
  const filtered = q
    ? exhibitors.filter(
        (e) =>
          (e.companyName || '').toLowerCase().includes(q) ||
          e.fullName.toLowerCase().includes(q) ||
          e.phone.includes(q)
      )
    : exhibitors;

  return (
    <div className="space-y-6">
      <PageHeader
        title="شرکت‌ها و پنل غرفه‌داران"
        description="فهرست شرکت‌ها، مدیران غرفه و خلاصه‌ی خرید بسته‌های سهمیه"
        breadcrumbs={[{ label: 'خانه', href: '/' }, { label: 'شرکت‌ها و پنل غرفه‌داران' }]}
      />

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 p-4">
          <div className="relative w-full sm:w-80">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو با نام شرکت، مدیر یا شماره تماس..."
              aria-label="جستجو با نام شرکت، مدیر یا شماره تماس"
              className="ps-9 h-9 rounded-xl border-border text-xs"
            />
          </div>
          <span className="text-xs text-muted-foreground font-medium">
            تعداد: {toPersianDigits(filtered.length)} غرفه‌دار
          </span>
        </div>

        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="text-center py-10 text-xs text-muted-foreground flex flex-col items-center gap-2">
              <Building2 className="h-7 w-7 text-muted-foreground/50" />
              <span>غرفه‌داری با این مشخصات یافت نشد.</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground bg-muted/30 whitespace-nowrap">
                    <th scope="col" className="py-2.5 px-3 text-right">نام شرکت</th>
                    <th scope="col" className="py-2.5 px-3 text-right">مدیر غرفه</th>
                    <th scope="col" className="py-2.5 px-3 text-right">شماره تماس</th>
                    <th scope="col" className="py-2.5 px-3 text-right">استان</th>
                    <th scope="col" className="py-2.5 px-3 text-right">بسته‌های فعال</th>
                    <th scope="col" className="py-2.5 px-3 text-right">مجموع پرداختی</th>
                    <th scope="col" className="py-2.5 px-3 text-right">وضعیت</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((ex) => (
                    <tr key={ex.id} className="border-b border-border/60 hover:bg-muted/20">
                      <td className="py-2.5 px-3 font-medium text-right max-w-[260px] truncate" title={ex.companyName}>
                        {ex.companyName || '-'}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-right">{ex.fullName}</td>
                      <td className="py-2.5 px-3 font-tabular whitespace-nowrap text-right">
                        <span className="dir-ltr inline-block">{formatPhoneNumber(ex.phone)}</span>
                      </td>
                      <td className="py-2.5 px-3 text-muted-foreground whitespace-nowrap text-right">
                        {ex.provinceName}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-right tabular-nums">
                        {ex.packsCount > 0
                          ? `${toPersianDigits(ex.packsCount)} بسته (${toPersianDigits(ex.purchasedLeads)} لید)`
                          : 'رایگان'}
                      </td>
                      <td className="py-2.5 px-3 font-tabular whitespace-nowrap text-right font-semibold">
                        {ex.totalSpent > 0 ? formatToman(ex.totalSpent) : '-'}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-right">
                        <Badge variant={ex.status === 'active' ? 'success' : 'secondary'}>
                          {ex.status === 'active' ? 'فعال' : 'غیرفعال'}
                        </Badge>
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
