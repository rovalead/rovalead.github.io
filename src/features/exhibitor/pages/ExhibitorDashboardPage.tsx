import React, { useState, useEffect, useMemo } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { StatCard } from '@/components/StatCard';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { PageSkeleton } from '@/components/PageSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState } from '@/components/EmptyState';
import { Pagination } from '@/components/Pagination';
import { Link, useNavigate } from 'react-router-dom';
import { useToast } from '@/components/ui/use-toast';
import { getSession } from '@/mock/api/auth';
import { getExhibitorDashboard, ExhibitorDashboardStats } from '@/mock/api/dashboards';
import { getExhibitorPlanStatus } from '@/mock/api/packages';
import { listUnifiedExhibitorSpaces, UnifiedExhibitorSpace } from '@/mock/api/workspaces';
import { exportLeadsToExcel } from '@/mock/api/leads';
import { getSmsSettings } from '@/mock/api/sms';
import { Lead, BadgeType, FollowupStatus } from '@/mock/types';
import { toPersianDigits, formatJalaliDate, formatPhoneNumber } from '@/lib/formatters';
import {
  Users,
  Award,
  CalendarCheck,
  Flame,
  FileSpreadsheet,
  Filter,
  Store,
  BarChart2,
  Clock,
  ArrowUpDown,
  AlertTriangle,
  Loader2,
  Lock,
  Sparkles,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from 'recharts';

export const ExhibitorDashboardPage: React.FC = () => {
  const session = getSession();
  const { toast } = useToast();
  const navigate = useNavigate();

  const exhibitorId = session?.activeRole === 'rep'
    ? session.user.ownerId || 'exh-1'
    : session?.user.id || 'exh-1';

  const planStatus = getExhibitorPlanStatus(exhibitorId);

  const [stats, setStats] = useState<ExhibitorDashboardStats | null>(null);
  const [spaces, setSpaces] = useState<UnifiedExhibitorSpace[]>([]);
  const [selectedSpaceId, setSelectedSpaceId] = useState<string>('all');
  const [chartMode, setChartMode] = useState<'day' | 'hour' | 'custom'>('hour');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [pendingSortBy, setPendingSortBy] = useState<'deadline' | 'badge' | 'newest'>('deadline');
  const [pendingPage, setPendingPage] = useState<number>(1);
  const [pendingPageSize, setPendingPageSize] = useState<number>(10);

  const [isLoading, setIsLoading] = useState(true);
  const [isChartLoading, setIsChartLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleChartModeChange = (mode: 'day' | 'hour' | 'custom') => {
    if (mode === chartMode) return;
    setIsChartLoading(true);
    setChartMode(mode);
    setTimeout(() => {
      setIsChartLoading(false);
    }, 200);
  };

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const spacesData = await listUnifiedExhibitorSpaces(exhibitorId, session?.user.phone || '');
      setSpaces(spacesData);

      const isBooth = selectedSpaceId.startsWith('booth');
      const isWs = selectedSpaceId.startsWith('ws');

      const data = await getExhibitorDashboard({
        exhibitorId,
        boothId: isBooth ? selectedSpaceId : undefined,
        workspaceId: isWs ? selectedSpaceId : undefined,
        pendingSortBy,
        startDate: customStartDate || undefined,
        endDate: customEndDate || undefined,
      });
      setStats(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در بارگذاری داشبورد');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedSpaceId, pendingSortBy, customStartDate, customEndDate]);

  const handleExportExcel = async () => {
    try {
      const csv = await exportLeadsToExcel(exhibitorId);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `leads_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast({
        title: 'خروجی اکسل آماده شد',
        description: 'فایل با موفقیت دانلود شد (لیدهای قفل‌شده خارج از اکسل هستند).',
        variant: 'success',
      });
    } catch (err: unknown) {
      toast({
        title: 'خطا در خروجی اکسل',
        description: err instanceof Error ? err.message : 'عدم دسترسی',
        variant: 'destructive',
      });
    }
  };

  const allPendingLeads = stats?.pendingFollowupLeads || [];
  const totalPendingPages = Math.ceil(allPendingLeads.length / pendingPageSize) || 1;
  const paginatedPendingLeads = useMemo(() => {
    const startIndex = (pendingPage - 1) * pendingPageSize;
    return allPendingLeads.slice(startIndex, startIndex + pendingPageSize);
  }, [allPendingLeads, pendingPage, pendingPageSize]);

  if (isLoading && !stats) {
    return <PageSkeleton type="dashboard" />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadData} />;
  }

  const pieData = stats
    ? [
      { name: 'داغ', value: stats.hotCount, color: 'hsl(var(--destructive))' },
      { name: 'گرم', value: stats.warmCount, color: 'hsl(var(--chart-4))' },
      { name: 'سرد', value: stats.coldCount, color: 'hsl(var(--chart-2))' },
    ].filter((d) => d.value > 0)
    : [];

  if (!planStatus.canAccessReportsAndBadges) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="داشبورد آماری غرفه‌دار"
          description="وضعیت ثبت، پیگیری و دسته‌بندی لیدهای نمایشگاهی به صورت زنده."
          breadcrumbs={[
            { label: 'خانه', href: '/' },
            { label: 'داشبورد غرفه‌دار' },
          ]}
        />

        <Card className="mx-auto max-w-xl rounded-2xl border-amber-200 dark:border-amber-900/50 shadow-card">
          <CardContent className="flex flex-col items-center text-center p-8 space-y-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <Lock className="h-7 w-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-foreground">
                گزارشات آماری برای اکانت پرو فعال است
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                مهلت ۳ روزه آزمایشی رایگان شما به پایان رسیده است. بدون بسته پرو همچنان می‌توانید لیدهای جدید ثبت کنید و تا ۵۰ لید اول (نام و شماره تماس) را به‌صورت ساده مشاهده و خروجی اکسل بگیرید.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {session?.activeRole !== 'rep' && (
                <Link to="/quota/packages">
                  <Button className="gap-2 font-semibold">
                    <Sparkles className="h-4 w-4" />
                    خرید بسته پرو
                  </Button>
                </Link>
              )}
              <Link to="/leads">
                <Button variant="outline">مشاهده ساده لیدها (۵۰ لید اول)</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="داشبورد آماری غرفه‌دار"
        description="وضعیت ثبت، پیگیری و دسته‌بندی لیدهای نمایشگاهی به صورت زنده."
        breadcrumbs={[
          { label: 'خانه', href: '/' },
          { label: 'داشبورد غرفه‌دار' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleExportExcel} className="gap-2 font-medium">
              <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>خروجی اکسل لیدها</span>
            </Button>
          </div>
        }
      />

      {planStatus.isInTrial && !planStatus.hasProPackage && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/25 px-4 py-3 text-xs">
          <span className="font-medium text-emerald-900 dark:text-emerald-200">
            دوره آزمایشی ۳ روزه فعال است — {toPersianDigits(planStatus.trialDaysRemaining)} روز دسترسی کامل به گزارشات و برچسب‌گذاری باقی مانده است.
          </span>
          {session?.activeRole !== 'rep' && (
            <Link to="/quota/packages" className="shrink-0">
              <Button size="sm" variant="outline" className="h-7 text-xs border-emerald-300 dark:border-emerald-700">
                ارتقا به بسته پرو
              </Button>
            </Link>
          )}
        </div>
      )}

      {/* Filter by Space / Booth (FR-008: NO date filter) */}
      <div className="rounded-xl border border-border/80 bg-card p-3 sm:px-4 shadow-card flex items-center justify-start">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
            <Store className="h-4 w-4" />
          </div>
          <span className="text-xs font-semibold text-foreground shrink-0">لیست غرفه‌ها:</span>
          <Select value={selectedSpaceId} onValueChange={setSelectedSpaceId}>
            <SelectTrigger className="w-64 sm:w-80 h-9 text-xs bg-card">
              <SelectValue placeholder="همه غرفه‌ها (پیش‌فرض)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه غرفه‌ها (پیش‌فرض)</SelectItem>
              {spaces.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* 5 Stat Cards (FR-002 in 013) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatCard
          title="کل لیدهای ثبت‌شده"
          value={stats?.totalLeads || 0}
          icon={<Users className="h-6 w-6" />}
          subtitle={selectedSpaceId === 'all' ? 'مجموع لیدهای همه غرفه‌ها' : 'مجموع لیدهای این غرفه'}
          href="/leads"
        />

        <StatCard
          title="تعداد سهمیه لیدها"
          value={`${toPersianDigits(stats?.freeQuotaUsed || 0)} / ${toPersianDigits(stats?.freeQuotaTotal || 50)}`}
          icon={<Award className="h-6 w-6 text-purple-600 dark:text-purple-400" />}
          subtitle="مشترک برای همه غرفه‌ها"
          href="/quota/packages"
        />

        <StatCard
          title="نرخ پیگیری موفق"
          value={`٪${toPersianDigits(stats?.followedUpPercentage || 0)}`}
          icon={<CalendarCheck className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />}
          subtitle="از کل لیدهای غرفه"
        />

        <StatCard
          title="جلسات ملاقات"
          value={stats?.meetingCount || 0}
          icon={<Clock className="h-6 w-6 text-cyan-600 dark:text-cyan-400" />}
          subtitle="قرارهای هماهنگ‌شده"
          href="/leads?status=meeting"
        />

        <StatCard
          title="لیدهای داغ (اولویت ۱)"
          value={stats?.hotCount || 0}
          icon={<Flame className="h-6 w-6 text-rose-600 dark:text-rose-400" />}
          subtitle="فرصت‌های طلایی فروش"
          href="/leads?badge=hot"
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Leads Chart (Day vs Hour) */}
        <Card className="lg:col-span-2 rounded-2xl border-border/80 shadow-card">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-border/60">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <BarChart2 className="h-5 w-5 text-primary" />
                <span>روند ثبت لیدها</span>
              </CardTitle>
              <CardDescription className="text-xs">توزیع زمانی ثبت مراجعین بر اساس روز، ساعت کاری یا بازه دلخواه</CardDescription>
            </div>
            <div className="flex items-center gap-1 bg-muted/80 p-1 rounded-xl self-start sm:self-auto">
              <button
                type="button"
                onClick={() => handleChartModeChange('day')}
                className={`px-3 py-1.5 text-xs rounded-lg transition-all font-medium ${chartMode === 'day' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                  }`}
              >
                روزانه
              </button>
              <button
                type="button"
                onClick={() => handleChartModeChange('hour')}
                className={`px-3 py-1.5 text-xs rounded-lg transition-all font-medium ${chartMode === 'hour' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                  }`}
              >
                ساعتی
              </button>
              <button
                type="button"
                onClick={() => handleChartModeChange('custom')}
                className={`px-3 py-1.5 text-xs rounded-lg transition-all font-medium ${chartMode === 'custom' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                  }`}
              >
                تاریخ دلخواه
              </button>
            </div>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            {chartMode === 'custom' && (
              <div className="flex flex-wrap items-center gap-2 text-xs bg-muted/30 p-2.5 rounded-xl border border-border/60">
                <span className="text-muted-foreground font-medium">بازه تاریخ:</span>
                <Input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="w-36 h-8 rounded-lg border-border text-xs"
                />
                <span className="text-muted-foreground">تا</span>
                <Input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="w-36 h-8 rounded-lg border-border text-xs"
                />
              </div>
            )}
            <div className="h-72 w-full">
              {isChartLoading || isLoading ? (
                <div className="h-full w-full flex flex-col items-center justify-center gap-2 text-muted-foreground">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  <span className="text-xs">در حال بارگذاری نمودار...</span>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    key={chartMode}
                    data={
                      chartMode === 'day'
                        ? stats?.dailyLeads
                        : chartMode === 'hour'
                          ? stats?.hourlyLeads
                          : stats?.customRangeLeads
                    }
                    margin={{ top: 12, right: 10, left: -10, bottom: 0 }}
                  >
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#8A99AD' }} tickFormatter={(val) => toPersianDigits(val)} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: '#8A99AD' }} tickFormatter={(val) => toPersianDigits(val)} width={32} allowDecimals={false} axisLine={false} tickLine={false} />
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
                    <Bar dataKey="count" fill="#3C50E0" radius={[6, 6, 0, 0]} maxBarSize={32} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Badge Donut */}
        <Card className="rounded-2xl border-border/80 shadow-card">
          <CardHeader className="border-b border-border/60 pb-3">
            <CardTitle className="text-base font-bold">دسته‌بندی اولویت لیدها</CardTitle>
            <CardDescription className="text-xs">توزیع کیفیت و اولویت لیدها</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center pt-6">
            {pieData.length > 0 ? (
              <>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        innerRadius={55}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {pieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <RechartsTooltip
                        formatter={(val) => [toPersianDigits(val as number), 'تعداد']}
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
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex items-center justify-center gap-4 text-xs mt-3 flex-wrap">
                  <div className="flex items-center gap-1.5 rounded-full bg-rose-50 dark:bg-rose-950/30 px-3 py-1 text-rose-600 dark:text-rose-400 font-medium">
                    <span className="h-2 w-2 rounded-full bg-rose-500" />
                    <span>داغ: {toPersianDigits(stats?.hotCount || 0)}</span>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-full bg-amber-50 dark:bg-amber-950/30 px-3 py-1 text-amber-600 dark:text-amber-400 font-medium">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    <span>گرم: {toPersianDigits(stats?.warmCount || 0)}</span>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-full bg-cyan-50 dark:bg-cyan-950/30 px-3 py-1 text-cyan-600 dark:text-cyan-400 font-medium">
                    <span className="h-2 w-2 rounded-full bg-cyan-500" />
                    <span>سرد: {toPersianDigits(stats?.coldCount || 0)}</span>
                  </div>
                </div>
              </>
            ) : (
              <EmptyState description="لیدی ثبت نشده است." />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Conversion Funnel (FR-005 in 013) */}
      <Card className="rounded-2xl border-border/80 shadow-card">
        <CardHeader className="flex flex-row items-center justify-between border-b border-border/60 pb-4">
          <div>
            <CardTitle className="text-base font-bold">قیف تبدیل (Conversion Funnel)</CardTitle>
            <CardDescription className="text-xs mt-0.5">
              روند و تفکیک لیدهای ورودی در سطوح مختلف قیف فروش بر اساس زمان
            </CardDescription>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs sm:text-sm font-semibold text-foreground">
              مجموع: <span className="text-primary font-bold">{toPersianDigits(stats?.totalLeads || 0)}</span> لید
            </span>
          </div>
        </CardHeader>
        <CardContent className="pt-4 space-y-6">
          {/* Legend Row matching template */}
          <div className="flex flex-wrap items-center justify-start gap-4 sm:gap-6 text-xs">
            <div className="flex items-center gap-2 font-medium">
              <span className="h-2.5 w-2.5 rounded-full bg-[#F87171]" />
              <span className="text-muted-foreground">از دست رفته</span>
            </div>
            <div className="flex items-center gap-2 font-medium">
              <span className="h-2.5 w-2.5 rounded-full bg-[#465FFF]" />
              <span className="text-muted-foreground">جلسه و تبدیل نهایی</span>
            </div>
            <div className="flex items-center gap-2 font-medium">
              <span className="h-2.5 w-2.5 rounded-full bg-[#A5B4FC]" />
              <span className="text-muted-foreground">در روند گفتگو و پیگیری</span>
            </div>
            <div className="flex items-center gap-2 font-medium">
              <span className="h-2.5 w-2.5 rounded-full bg-[#38BDF8]" />
              <span className="text-muted-foreground">جذب و ثبت اولیه لید</span>
            </div>
          </div>

          {/* Stacked Pill-Shaped Funnel Chart */}
          <div className="h-64 sm:h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stats?.conversionFunnelDaily || []}
                margin={{ top: 24, right: 10, left: -15, bottom: 0 }}
                style={{ cursor: 'pointer' }}
                onClick={(state) => {
                  const day = state?.activePayload?.[0]?.payload as { dateKey?: string } | undefined;
                  if (!day?.dateKey) return;
                  const scope = selectedSpaceId.startsWith('booth')
                    ? `&booth=${selectedSpaceId}`
                    : selectedSpaceId.startsWith('ws')
                      ? `&workspace=${selectedSpaceId}`
                      : '';
                  navigate(`/leads?date=${day.dateKey}${scope}`);
                }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" opacity={0.6} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#8A99AD' }}
                  tickFormatter={(val) => toPersianDigits(val)}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#8A99AD' }}
                  tickFormatter={(val) => toPersianDigits(val)}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                  width={34}
                  domain={[0, (dataMax: number) => Math.max(5, Math.ceil((dataMax * 1.15) / 5) * 5)]}
                />
                <RechartsTooltip
                  cursor={false}
                  formatter={(val, name) => [toPersianDigits(val as number), name]}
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
                <Bar
                  dataKey="newLeads"
                  name="جذب و ثبت اولیه لید"
                  stackId="conversionFunnel"
                  fill="#38BDF8"
                  radius={[0, 0, 8, 8]}
                  maxBarSize={34}
                />
                <Bar
                  dataKey="inProgress"
                  name="در روند گفتگو و پیگیری"
                  stackId="conversionFunnel"
                  fill="#A5B4FC"
                  maxBarSize={34}
                />
                <Bar
                  dataKey="converted"
                  name="جلسه و تبدیل نهایی"
                  stackId="conversionFunnel"
                  fill="#465FFF"
                  maxBarSize={34}
                />
                <Bar
                  dataKey="lost"
                  name="از دست رفته"
                  stackId="conversionFunnel"
                  fill="#F87171"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={34}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[11px] text-muted-foreground">
            برای دیدن لیدهای هر روز، روی ستون همان روز بزنید.
          </p>
        </CardContent>
      </Card>

      {/* Pending Followup Leads List (FR-006, FR-006b in 013) */}
      <Card className="rounded-2xl border-border/80 shadow-card overflow-hidden">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border/60 pb-4">
          <div>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-500" />
              <span>لیدهای در انتظار پیگیری</span>
            </CardTitle>
            <CardDescription className="text-xs">
              شرکت‌کنندگانی که وضعیت آن‌ها هنوز «بدون پیگیری» است و نیازمند اقدام هستند.
            </CardDescription>
          </div>

          <div className="flex items-center gap-2">
            <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground font-medium">ترتیب:</span>
            <Select
              value={pendingSortBy}
              onValueChange={(v) => setPendingSortBy(v as 'deadline' | 'badge' | 'newest')}
            >
              <SelectTrigger className="w-52 h-9 text-xs bg-card rounded-lg border-border dark:bg-slate-800/80 dark:border-slate-700">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="deadline">نزدیک‌ترین مهلت پیگیری (پیش‌فرض)</SelectItem>
                <SelectItem value="badge">اولویت (داغ، گرم، سرد)</SelectItem>
                <SelectItem value="newest">جدیدترین لید</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {allPendingLeads.length > 0 ? (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-right text-sm">
                  <thead>
                    <tr className="bg-card dark:bg-slate-800/60 border-b border-border/80 text-xs font-semibold text-muted-foreground dark:text-slate-300 whitespace-nowrap">
                      <th scope="col" className="py-3.5 px-4 text-right">نام شرکت‌کننده</th>
                      <th scope="col" className="py-3.5 px-4 text-right">شماره تماس</th>
                      <th scope="col" className="py-3.5 px-4 text-right">اولویت</th>
                      <th scope="col" className="py-3.5 px-4 text-right">ثبت‌کننده غرفه</th>
                      <th scope="col" className="py-3.5 px-4 text-right">تاریخ ثبت</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {paginatedPendingLeads.map((lead) => (
                      <tr
                        key={lead.id}
                        className="hover:bg-primary/[0.04] dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3.5 px-4 font-semibold text-foreground text-right">
                          <span>{lead.leadName}</span>
                        </td>
                        <td className="py-3.5 px-4 font-tabular text-right text-muted-foreground whitespace-nowrap">
                          <span className="dir-ltr inline-block">{lead.isLocked ? lead.leadPhone : formatPhoneNumber(lead.leadPhone)}</span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <Badge variant={lead.badge} className="rounded-full px-2.5 py-0.5 text-xs font-semibold">
                            {lead.badge === 'hot' ? 'داغ' : lead.badge === 'warm' ? 'گرم' : 'سرد'}
                          </Badge>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-muted-foreground text-right">{lead.collectedByName}</td>
                        <td className="py-3.5 px-4 text-xs text-muted-foreground text-right whitespace-nowrap">
                          {formatJalaliDate(lead.createdAt, { includeTime: true })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                currentPage={pendingPage}
                totalPages={totalPendingPages}
                totalItems={allPendingLeads.length}
                pageSize={pendingPageSize}
                onPageChange={setPendingPage}
                onPageSizeChange={setPendingPageSize}
              />
            </>
          ) : (
            <div className="p-6">
              <EmptyState description="هیچ لیدی در انتظار پیگیری وجود ندارد." />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
