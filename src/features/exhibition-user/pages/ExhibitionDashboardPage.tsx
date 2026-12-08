import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { StatCard } from '@/components/StatCard';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PageSkeleton } from '@/components/PageSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { getSession } from '@/mock/api/auth';
import { getExhibitionUserDashboard, ExhibitionUserDashboardStats } from '@/mock/api/dashboards';
import { toPersianDigits } from '@/lib/formatters';
import { Store, Users, BarChart3, Calendar } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip as RechartsTooltip } from 'recharts';

export const ExhibitionDashboardPage: React.FC = () => {
  const session = getSession();
  const userId = session?.user.id || '';

  const [stats, setStats] = useState<ExhibitionUserDashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getExhibitionUserDashboard(userId);
      setStats(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در بارگذاری داشبورد نمایشگاه');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [userId]);

  if (isLoading) {
    return <PageSkeleton type="dashboard" />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadData} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="داشبورد آماری مسئول نمایشگاه"
        description="آمار کلان غرفه‌ها، غرفه‌داران و تعداد کل لیدهای ثبت‌شده در استان (رعایت حریم خصوصی: بدون اطلاعات بازدیدکنندگان)."
        breadcrumbs={[
          { label: 'خانه', href: '/' },
          { label: 'داشبورد نمایشگاه' },
        ]}
      />

      {/* 3 Stat Cards (FR-009 in 014) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <StatCard
          title="تعداد کل غرفه‌های تعریف‌شده"
          value={stats?.boothsCount || 0}
          icon={<Store className="h-6 w-6 text-primary" />}
          subtitle="در همه سالن‌های نمایشگاهی استان"
        />

        <StatCard
          title="غرفه‌داران ثبت‌نام‌شده"
          value={stats?.registeredExhibitorsCount || 0}
          icon={<Users className="h-6 w-6 text-purple-600 dark:text-purple-400" />}
          subtitle="صاحبان غرفه دارای حساب فعال"
        />

        <StatCard
          title="تعداد کل لیدهای ثبت‌شده"
          value={stats?.totalLeadsCount || 0}
          icon={<BarChart3 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />}
          subtitle="مجموع ثبت‌های غرفه‌داران استان"
        />
      </div>

      {/* 2 Daily Charts (FR-012 in 014) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="rounded-2xl border-border/80 shadow-card">
          <CardHeader className="border-b border-border/60 pb-3">
            <CardTitle className="text-base font-bold">ثبت‌نام روزانه غرفه‌داران</CardTitle>
            <CardDescription className="text-xs">روند ورود شرکت‌ها و غرفه‌ها به سامانه نمایشگاه</CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats?.charts.exhibitorRegistrationsDaily} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8A99AD' }} tickFormatter={(val) => toPersianDigits(val)} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#8A99AD' }} tickFormatter={(val) => toPersianDigits(val)} allowDecimals={false} axisLine={false} tickLine={false} />
                  <RechartsTooltip
                    cursor={false}
                    formatter={(val) => [toPersianDigits(val as number), 'غرفه‌دار']}
                    contentStyle={{
                      direction: 'rtl',
                      borderRadius: '10px',
                      fontSize: '12px',
                      backgroundColor: '#ffffff',
                      color: '#1C2434',
                      border: '1px solid #E2E8F0',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
                      padding: '8px 12px',
                    }}
                    itemStyle={{ color: '#1C2434', fontWeight: 600, fontSize: '12px' }}
                    labelStyle={{ color: '#64748B', fontWeight: 500, fontSize: '11px', marginBottom: '4px' }}
                  />
                  <Bar dataKey="count" fill="#3C50E0" radius={[6, 6, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/80 shadow-card">
          <CardHeader className="border-b border-border/60 pb-3">
            <CardTitle className="text-base font-bold">تعداد کل لیدهای روزانه</CardTitle>
            <CardDescription className="text-xs">مجموع تراکنش‌های ثبت لید در کل سالن‌ها</CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats?.charts.leadsDaily} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8A99AD' }} tickFormatter={(val) => toPersianDigits(val)} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#8A99AD' }} tickFormatter={(val) => toPersianDigits(val)} allowDecimals={false} axisLine={false} tickLine={false} />
                  <RechartsTooltip
                    cursor={false}
                    formatter={(val) => [toPersianDigits(val as number), 'لید']}
                    contentStyle={{
                      direction: 'rtl',
                      borderRadius: '10px',
                      fontSize: '12px',
                      backgroundColor: '#ffffff',
                      color: '#1C2434',
                      border: '1px solid #E2E8F0',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
                      padding: '8px 12px',
                    }}
                    itemStyle={{ color: '#1C2434', fontWeight: 600, fontSize: '12px' }}
                    labelStyle={{ color: '#64748B', fontWeight: 500, fontSize: '11px', marginBottom: '4px' }}
                  />
                  <Bar dataKey="count" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
