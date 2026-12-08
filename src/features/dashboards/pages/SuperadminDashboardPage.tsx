import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { StatCard } from '@/components/StatCard';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { PageSkeleton } from '@/components/PageSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { useToast } from '@/components/ui/use-toast';
import { getSuperadminDashboard, SuperadminDashboardStats } from '@/mock/api/dashboards';
import { sendSuperadminReminder } from '@/mock/api/sms';
import { toPersianDigits, formatToman, formatJalaliDate, formatPhoneNumber } from '@/lib/formatters';
import {
  Users,
  Store,
  BarChart2,
  Calendar,
  Sparkles,
  DollarSign,
  Send,
  Zap,
  TrendingUp,
  MapPin,
  ChevronLeft,
} from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid,
} from 'recharts';

export const SuperadminDashboardPage: React.FC = () => {
  const { toast } = useToast();

  const [stats, setStats] = useState<SuperadminDashboardStats | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sendingReminderId, setSendingReminderId] = useState<string | null>(null);
  const [isProvincesDrawerOpen, setIsProvincesDrawerOpen] = useState(false);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getSuperadminDashboard({
        startDate: startDate ? new Date(startDate).toISOString() : undefined,
        endDate: endDate ? new Date(endDate).toISOString() : undefined,
      });
      setStats(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت داشبورد ادمین');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [startDate, endDate]);

  const handleSendReminder = async (exh: { id: string; companyName: string; phone: string }) => {
    setSendingReminderId(exh.id);
    try {
      await sendSuperadminReminder(exh.phone, exh.companyName);
      toast({
        title: 'پیامک یادآور ارسال شد',
        description: `پیامک یادآور با قالب مصوب به مدیر شرکت «${exh.companyName}» ارسال گردید.`,
        variant: 'success',
      });
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا در ارسال پیامک',
        description: err instanceof Error ? err.message : 'خطای سیستم',
        variant: 'destructive',
      });
    } finally {
      setSendingReminderId(null);
    }
  };

  if (isLoading && !stats) {
    return <PageSkeleton type="dashboard" />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadData} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="داشبورد کلان و مالی سوپرادمین"
        description="نظارت سیستمی بر عملکرد کلیه غرفه‌داران، نرخ تبدیل مالی، فروش بسته‌های پرو و شاخص‌های رشد."
        breadcrumbs={[
          { label: 'خانه', href: '/' },
          { label: 'داشبورد سوپرادمین' },
        ]}
      />


      {/* Main KPI Numbers (FR-001 & FR-001b) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatCard
          title="غرفه‌داران ثبت‌نامی"
          value={stats?.registeredExhibitorsCount || 0}
          icon={<Store className="h-6 w-6 text-primary" />}
          subtitle="شرکت‌های حاضر در پلتفرم"
          href="/booths"
        />

        <StatCard
          title="شرکت‌کنندگان پلتفرم"
          value={stats?.participantsCount || 0}
          icon={<Users className="h-6 w-6 text-purple-600 dark:text-purple-400" />}
          subtitle="دارندگان کارت دیجیتال"
          href="#daily-charts"
        />

        <StatCard
          title="مجموع لیدهای سیستم"
          value={stats?.totalLeadsCount || 0}
          icon={<BarChart2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />}
          subtitle="کل ارتباطات ثبت‌شده"
          href="#leads-chart"
        />

        <StatCard
          title="ایونت‌های جاری"
          value={stats?.eventsCount.current || 0}
          icon={<Calendar className="h-6 w-6 text-cyan-600 dark:text-cyan-400" />}
          subtitle={`${toPersianDigits(stats?.eventsCount.future || 0)} ایونت در انتظار شروع`}
          href="/events"
        />

        <StatCard
          title="نرخ تبدیل رایگان به پرو"
          value={`٪${toPersianDigits(stats?.conversionRatePercentage || 0)}`}
          icon={<TrendingUp className="h-6 w-6 text-amber-600 dark:text-amber-400" />}
          subtitle="غرفه‌داران خریدار بسته پرو"
          href="#financial-report"
        />
      </div>

      {/* Financial Section (FR-003 in 014) */}
      <Card id="financial-report" className="rounded-2xl border-border/80 shadow-card overflow-hidden scroll-mt-24">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border/60 pb-4">
          <div>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-emerald-500" />
              <span>گزارش عملکرد مالی و فروش بسته‌های پرو</span>
            </CardTitle>
            <CardDescription className="text-xs">
              مجموع فروش و لیست بسته‌های خریداری‌شده با قابلیت فیلتر بر اساس بازه تاریخ
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground shrink-0 font-medium">بازه تاریخ:</span>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-36 h-9 rounded-xl border-border text-xs"
            />
            <span className="text-muted-foreground">تا</span>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-36 h-9 rounded-xl border-border text-xs"
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-6 pt-5">
          {/* Revenue & Packs Sold 2-Column KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="relative overflow-hidden rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 sm:p-5 shadow-xs">
              {/* Background watermark icon behind text */}
              <div
                className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-500/15 dark:text-emerald-400/15 pointer-events-none select-none"
                aria-hidden="true"
              >
                <DollarSign className="h-28 w-28 stroke-[1.5]" />
              </div>
              <div className="relative z-10 space-y-1">
                <span className="text-xs font-semibold text-muted-foreground block">جمع کل درآمد در بازه</span>
                <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-tabular block">
                  {formatToman(stats?.financial.totalRevenue || 0)}
                </span>
                <span className="text-[11px] text-muted-foreground block">مجموع پرداخت‌های موفق درگاه</span>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 sm:p-5 shadow-xs">
              {/* Background watermark icon behind text */}
              <div
                className="absolute left-3 top-1/2 -translate-y-1/2 text-amber-500/15 dark:text-amber-400/15 pointer-events-none select-none"
                aria-hidden="true"
              >
                <Sparkles className="h-28 w-28 stroke-[1.5]" />
              </div>
              <div className="relative z-10 space-y-1">
                <span className="text-xs font-semibold text-muted-foreground block">تعداد بسته‌های فروخته‌شده</span>
                <span className="text-2xl font-black text-amber-600 dark:text-amber-400 font-tabular block">
                  {toPersianDigits(stats?.financial.totalPacksSold || 0)} بسته
                </span>
                <span className="text-[11px] text-muted-foreground block">بسته‌های پرو فعال‌شده در بازه</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3 Daily Charts (FR-004 in 014) */}
      <div id="daily-charts" className="grid grid-cols-1 md:grid-cols-3 gap-6 scroll-mt-24">
        <Card className="rounded-2xl border-border/80 shadow-card">
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-border/60">
            <div>
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Store className="h-4 w-4 text-primary" />
                <span>ورود روزانه غرفه‌داران</span>
              </CardTitle>
              <CardDescription className="text-xs">تعداد ثبت‌نام غرفه‌دار در ۷ روز اخیر</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats?.charts.exhibitorRegistrationsDaily} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.4} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8A99AD' }} tickFormatter={(val) => toPersianDigits(val)} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#8A99AD' }} tickFormatter={(val) => toPersianDigits(val)} allowDecimals={false} axisLine={false} tickLine={false} width={28} />
                  <RechartsTooltip
                    cursor={false}
                    formatter={(val) => [toPersianDigits(val as number), 'تعداد غرفه‌دار']}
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
                  <Bar dataKey="count" fill="hsl(var(--chart-5))" radius={[8, 8, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card id="leads-chart" className="rounded-2xl border-border/80 shadow-card scroll-mt-24">
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-border/60">
            <div>
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <BarChart2 className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
                <span>تعداد کل لیدهای روزانه</span>
              </CardTitle>
              <CardDescription className="text-xs">ثبت لید در سطح پلتفرم در ۷ روز اخیر</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats?.charts.leadsDaily} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.4} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8A99AD' }} tickFormatter={(val) => toPersianDigits(val)} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#8A99AD' }} tickFormatter={(val) => toPersianDigits(val)} allowDecimals={false} axisLine={false} tickLine={false} width={28} />
                  <RechartsTooltip
                    cursor={false}
                    formatter={(val) => [toPersianDigits(val as number), 'تعداد لید']}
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
                  <Bar dataKey="count" fill="hsl(var(--chart-2))" radius={[8, 8, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/80 shadow-card">
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-border/60">
            <div>
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-amber-500" />
                <span>فروش روزانه بسته‌های پرو</span>
              </CardTitle>
              <CardDescription className="text-xs">درآمد حاصل از فروش بسته در ۷ روز اخیر</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats?.charts.proSalesDaily} margin={{ top: 12, right: 12, left: 16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.4} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8A99AD' }} tickFormatter={(val) => toPersianDigits(val)} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#8A99AD' }}
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    width={48}
                    tickFormatter={(val) => toPersianDigits(val >= 1000000 ? `${val / 1000000}M` : `${val / 1000}K`)}
                  />
                  <RechartsTooltip
                    cursor={false}
                    formatter={(val) => [formatToman(val as number), 'مبلغ فروش']}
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
                  <Bar dataKey="amount" fill="hsl(var(--chart-4))" radius={[8, 8, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Top Provinces by Registrations Bar Chart */}
      <Card className="rounded-2xl border-border/80 shadow-card">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border/60">
          <div>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <MapPin className="h-5 w-5 text-primary" />
              <span>استان‌های با بیشترین ثبت‌نام</span>
            </CardTitle>
            <CardDescription className="text-xs">
              رتبه‌بندی استان‌ها بر اساس بیشترین مجموع ثبت‌نام (غرفه‌داران و شرکت‌کنندگان)
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs gap-1 self-start sm:self-auto"
            onClick={() => setIsProvincesDrawerOpen(true)}
          >
            <span>بیشتر</span>
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
        </CardHeader>
        <CardContent className="pt-4">
          {stats?.charts.provinceRegistrations && stats.charts.provinceRegistrations.length > 0 ? (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stats.charts.provinceRegistrations.slice(0, 5)}
                  margin={{ top: 12, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.4} />
                  <XAxis
                    dataKey="provinceName"
                    tick={{ fontSize: 11, fill: '#8A99AD' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#8A99AD' }}
                    tickFormatter={(val) => toPersianDigits(val)}
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    width={32}
                  />
                  <RechartsTooltip
                    cursor={false}
                    formatter={(val) => [toPersianDigits(val as number), 'مجموع ثبت‌نام']}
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
                  <Bar dataKey="totalRegistrations" fill="hsl(var(--chart-5))" radius={[8, 8, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="text-center py-6 text-xs text-muted-foreground">
              داده‌ای برای نمایش ثبت‌نام استان‌ها یافت نشد.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Speed to 50 Leads & Unused Exhibitors (stacked vertically) */}
      <div className="space-y-6">
        {/* Speed to 50 Leads (FR-014 in 014) */}
        <Card className="rounded-2xl border-border/80 shadow-card overflow-hidden">
          <CardHeader className="border-b border-border/60 pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Zap className="h-5 w-5 text-amber-500" />
                  <span>سرعت رسیدن به ۵۰ لید</span>
                </CardTitle>
                <CardDescription className="text-xs">
                  مدت زمان از اولین لید تا لید پنجاهم در همان ایونت (شناسایی مشتریان وفادار)
                </CardDescription>
              </div>
              {stats?.speedTo50.averageHours ? (
                <Badge variant="outline" className="text-xs font-semibold">
                  میانگین: {toPersianDigits(stats.speedTo50.averageHours)} ساعت
                </Badge>
              ) : null}
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            {stats?.speedTo50.items && stats.speedTo50.items.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-sm">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground bg-muted/30 whitespace-nowrap">
                      <th scope="col" className="py-2.5 px-3 text-right">شرکت غرفه‌دار</th>
                      <th scope="col" className="py-2.5 px-3 text-right">شماره تماس</th>
                      <th scope="col" className="py-2.5 px-3 text-right">رویداد</th>
                      <th scope="col" className="py-2.5 px-3 text-right">مدت زمان</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.speedTo50.items.map((item, idx) => (
                      <tr key={item.exhibitorId} className="border-b border-border/50 hover:bg-muted/20">
                        <td className="py-2.5 px-3 font-semibold text-foreground whitespace-nowrap text-right">
                          {idx + 1}. {item.companyName}
                        </td>
                        <td className="py-2.5 px-3 font-tabular text-right whitespace-nowrap">
                          <span className="dir-ltr inline-block">{formatPhoneNumber(item.phone)}</span>
                        </td>
                        <td className="py-2.5 px-3 text-muted-foreground whitespace-nowrap text-right">{item.eventName}</td>
                        <td className="py-2.5 px-3 font-semibold text-cold tabular-nums whitespace-nowrap text-right">
                          {toPersianDigits(item.hoursToReach50)} ساعت
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-6 text-xs text-muted-foreground">
                غرفه‌داری که در یک ایونت واحد به ۵۰ لید رسیده باشد یافت نشد.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Unused Exhibitors List (FR-005 in 014: with manual reminder SMS) */}
        <Card className="rounded-2xl border-border/80 shadow-card overflow-hidden">
          <CardHeader className="border-b border-border/60 pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-5 w-5 text-destructive" />
              <span>غرفه‌داران بدون استفاده (۰ لید ثبت‌شده)</span>
            </CardTitle>
            <CardDescription className="text-xs">
              شرکت‌هایی که ثبت‌نام کرده‌اند اما هنوز لیدی ثبت نکرده‌اند؛ امکان ارسال پیامک یادآور
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            {stats?.unusedExhibitors && stats.unusedExhibitors.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-sm">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground bg-muted/30 whitespace-nowrap">
                      <th scope="col" className="py-2.5 px-3 text-right">نام شرکت</th>
                      <th scope="col" className="py-2.5 px-3 text-right">شماره همراه</th>
                      <th scope="col" className="py-2.5 px-3 text-center">اقدام</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.unusedExhibitors.map((exh) => (
                      <tr key={exh.id} className="border-b border-border/50 hover:bg-muted/20">
                        <td className="py-2.5 px-3 font-medium text-foreground whitespace-nowrap text-right">{exh.companyName}</td>
                        <td className="py-2.5 px-3 font-tabular text-right whitespace-nowrap">
                          <span className="dir-ltr inline-block">{formatPhoneNumber(exh.phone)}</span>
                        </td>
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs gap-1.5"
                            isLoading={sendingReminderId === exh.id}
                            onClick={() => handleSendReminder(exh)}
                          >
                            <Send className="h-3 w-3 text-primary" />
                            ارسال پیامک یادآور
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-6 text-xs text-muted-foreground">
                همه غرفه‌داران ثبت‌نام‌شده حداقل یک لید ثبت کرده‌اند.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* All Provinces Registrations Drawer */}
      <Sheet open={isProvincesDrawerOpen} onOpenChange={setIsProvincesDrawerOpen}>
        <SheetContent side="left" className="w-full sm:max-w-xl space-y-6">
          <SheetHeader className="border-b border-border/60 pb-4">
            <SheetTitle className="flex items-center gap-2 text-base">
              <MapPin className="h-5 w-5 text-primary" />
              <span>آمار ثبت‌نام همه استان‌ها</span>
            </SheetTitle>
            <SheetDescription className="text-xs">
              نمایش کامل همه استان‌ها به ترتیب بیشترین مجموع ثبت‌نام (غرفه‌داران و شرکت‌کنندگان)
            </SheetDescription>
          </SheetHeader>

          {stats?.charts.provinceRegistrations && stats.charts.provinceRegistrations.length > 0 ? (
            <div className="space-y-6">
              {/* Full BarChart for all provinces */}
              <div dir="ltr" className="h-72 w-full rounded-xl border border-border/70 p-3 bg-muted/10">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={stats.charts.provinceRegistrations}
                    layout="vertical"
                    margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" opacity={0.4} />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: '#8A99AD' }}
                      tickFormatter={(val) => toPersianDigits(val)}
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="provinceName"
                      tick={{ fontSize: 11, fill: '#8A99AD' }}
                      width={115}
                      axisLine={false}
                      tickLine={false}
                    />
                    <RechartsTooltip
                      cursor={false}
                      formatter={(val) => [toPersianDigits(val as number), 'مجموع ثبت‌نام']}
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
                    <Bar dataKey="totalRegistrations" fill="hsl(var(--chart-5))" radius={[0, 8, 8, 0]} maxBarSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Ranked Table */}
              <div className="overflow-x-auto rounded-xl border border-border/70">
                <table className="w-full text-right text-sm">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground bg-muted/30 whitespace-nowrap text-xs">
                      <th scope="col" className="py-2.5 px-3 text-right">رتبه</th>
                      <th scope="col" className="py-2.5 px-3 text-right">استان</th>
                      <th scope="col" className="py-2.5 px-3 text-right">غرفه‌دار</th>
                      <th scope="col" className="py-2.5 px-3 text-right">شرکت‌کننده</th>
                      <th scope="col" className="py-2.5 px-3 text-right">مجموع</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.charts.provinceRegistrations.map((prov, idx) => (
                      <tr key={prov.provinceId} className="border-b border-border/50 last:border-b-0 hover:bg-muted/20">
                        <td className="py-2.5 px-3 font-tabular text-muted-foreground whitespace-nowrap">
                          {toPersianDigits(idx + 1)}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-foreground whitespace-nowrap">
                          {prov.provinceName}
                        </td>
                        <td className="py-2.5 px-3 font-tabular whitespace-nowrap">
                          {toPersianDigits(prov.exhibitorsCount)}
                        </td>
                        <td className="py-2.5 px-3 font-tabular whitespace-nowrap">
                          {toPersianDigits(prov.participantsCount)}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-primary font-tabular whitespace-nowrap">
                          {toPersianDigits(prov.totalRegistrations)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-xs text-muted-foreground">
              داده‌ای برای نمایش وجود ندارد.
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};
