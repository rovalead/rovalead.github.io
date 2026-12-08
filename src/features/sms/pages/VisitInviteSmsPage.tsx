import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { PageSkeleton } from '@/components/PageSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { Pagination } from '@/components/Pagination';
import { useToast } from '@/components/ui/use-toast';
import { listEvents } from '@/mock/api/events';
import { listHalls } from '@/mock/api/hallsBooths';
import { listSmsTemplates } from '@/mock/api/sms';
import {
  getEventInviteSmsDetails,
  toggleEventInviteSms,
  updateBoothInviteRule,
  resendFailedInviteSms,
  EventInviteSmsDetails,
  BoothInviteRuleItem,
} from '@/mock/api/inviteSms';
import { Event, Hall, SmsLog, SmsTemplate } from '@/mock/types';
import { formatPhoneNumber, formatJalaliDate, toPersianDigits } from '@/lib/formatters';
import {
  MailCheck,
  Send,
  Calendar,
  Store,
  Layers,
  RotateCcw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  AlertCircle,
  Sparkles,
  Eye,
  ExternalLink,
  PauseCircle,
  PlayCircle,
  Pause,
  Play,
  FileText,
} from 'lucide-react';

export const VisitInviteSmsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();

  const [events, setEvents] = useState<Event[]>([]);
  const [halls, setHalls] = useState<Hall[]>([]);
  const [templates, setTemplates] = useState<SmsTemplate[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [details, setDetails] = useState<EventInviteSmsDetails | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Booth IDs that failed template selection validation (FR-019e)
  const [templateErrorBoothIds, setTemplateErrorBoothIds] = useState<string[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Dialog for viewing message log
  const [viewLog, setViewLog] = useState<SmsLog | null>(null);

  // Initialize events
  useEffect(() => {
    const init = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const eventsData = await listEvents();
        setEvents(eventsData);

        const paramId = searchParams.get('eventId');
        if (paramId && eventsData.some((e) => e.id === paramId)) {
          setSelectedEventId(paramId);
        } else {
          const started = eventsData.find((e) => e.status === 'started');
          setSelectedEventId(started ? started.id : eventsData[0]?.id || '');
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'خطا در بارگذاری رویدادها');
      } finally {
        setIsLoading(false);
      }
    };
    init();
  }, []);

  // Load details when selected event changes
  const loadEventDetails = async (eventId: string) => {
    if (!eventId) return;
    try {
      const [detailsData, hallsData, templatesData] = await Promise.all([
        getEventInviteSmsDetails(eventId),
        listHalls(eventId),
        listSmsTemplates(),
      ]);
      setDetails(detailsData);
      setHalls(hallsData);
      setTemplates(templatesData);
    } catch (err: unknown) {
      toast({
        title: 'خطا در دریافت اطلاعات پیامک دعوت',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    }
  };

  useEffect(() => {
    if (selectedEventId) {
      setCurrentPage(1);
      loadEventDetails(selectedEventId);
    }
  }, [selectedEventId]);

  const currentEvent = useMemo(() => {
    return events.find((e) => e.id === selectedEventId);
  }, [events, selectedEventId]);

  // Handle template change for a booth
  const handleTemplateChange = async (boothId: string, templateId: string) => {
    if (!selectedEventId || !details) return;
    const rule = details.boothRules.find((r) => r.boothId === boothId);
    if (!rule) return;

    // Clear validation error if a template was chosen
    if (templateId && templateId.trim() !== '') {
      setTemplateErrorBoothIds((prev) => prev.filter((id) => id !== boothId));
    }

    // Optimistic update
    setDetails((prev) => {
      if (!prev) return null;
      const updatedRules = prev.boothRules.map((r) =>
        r.boothId === boothId ? { ...r, templateId } : r
      );
      return { ...prev, boothRules: updatedRules };
    });

    try {
      await updateBoothInviteRule(selectedEventId, boothId, rule.isBoothEnabled, rule.targetHallId, templateId);
      toast({
        title: 'قالب پیامک غرفه به‌روز شد',
        description: 'قالب انتخابی برای ارسال پیامک این غرفه ذخیره شد.',
      });
    } catch (err: unknown) {
      toast({
        title: 'خطا در تغییر قالب پیامک',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    }
  };

  // Handle global toggle (FR-019, FR-019e)
  const handleGlobalToggle = async (newState: boolean) => {
    if (!selectedEventId || !details) return;

    if (newState) {
      // Starting all: only booths with BOTH quota AND a selected template can be enabled (FR-019e)
      const boothsWithQuota = details.boothRules.filter((r) => r.hasProQuota);
      const readyBooths = boothsWithQuota.filter((r) => r.templateId && r.templateId.trim() !== '');
      const missingTemplateBooths = boothsWithQuota.filter((r) => !r.templateId || r.templateId.trim() === '');

      if (readyBooths.length === 0) {
        if (missingTemplateBooths.length > 0) {
          setTemplateErrorBoothIds((prev) => [
            ...new Set([...prev, ...missingTemplateBooths.map((b) => b.boothId)]),
          ]);
        }
        toast({
          title: 'قالب پیامکی برای غرفه‌ها انتخاب نشده است',
          description: 'برای شروع ارسال سراسری، حداقل یک غرفه باید دارای بسته فعال و قالب پیامک مشخص باشد.',
          variant: 'destructive',
        });
        return;
      }

      // Optimistic update: activate only booths that have both quota and a template
      setDetails((prev) => {
        if (!prev) return null;
        const updatedRules = prev.boothRules.map((r) => ({
          ...r,
          isBoothEnabled: r.hasProQuota && Boolean(r.templateId && r.templateId.trim() !== ''),
        }));
        return {
          ...prev,
          isGlobalActive: true,
          boothRules: updatedRules,
          stats: {
            ...prev.stats,
            activeBoothsCount: updatedRules.filter((r) => r.isBoothEnabled).length,
          },
        };
      });

      if (missingTemplateBooths.length > 0) {
        setTemplateErrorBoothIds((prev) => [
          ...new Set([...prev, ...missingTemplateBooths.map((b) => b.boothId)]),
        ]);
        toast({
          title: `ارسال برای ${toPersianDigits(readyBooths.length)} غرفه فعال شد`,
          description: `تعداد ${toPersianDigits(missingTemplateBooths.length)} غرفه به دلیل عدم انتخاب قالب پیامک فعال نشدند.`,
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'ارسال برای تمام غرفه‌های واجد شرایط آغاز شد',
          description: `ارسال پیامک برای ${toPersianDigits(readyBooths.length)} غرفه فعال گردید.`,
        });
      }
    } else {
      // Stopping all
      setDetails((prev) => {
        if (!prev) return null;
        const updatedRules = prev.boothRules.map((r) => ({
          ...r,
          isBoothEnabled: false,
        }));
        return {
          ...prev,
          isGlobalActive: false,
          boothRules: updatedRules,
          stats: {
            ...prev.stats,
            activeBoothsCount: 0,
          },
        };
      });
      toast({
        title: 'ارسال سراسری متوقف شد',
        description: 'ارسال پیامک برای کلیه غرفه‌های این رویداد متوقف شد.',
      });
    }

    // Backend update silently in background
    try {
      await toggleEventInviteSms(selectedEventId, newState);
    } catch (err: unknown) {
      // Revert if error occurs
      setDetails((prev) => {
        if (!prev) return null;
        const revertedRules = prev.boothRules.map((r) => ({
          ...r,
          isBoothEnabled: !newState ? Boolean(r.hasProQuota && r.templateId) : false,
        }));
        return {
          ...prev,
          isGlobalActive: !newState,
          boothRules: revertedRules,
          stats: {
            ...prev.stats,
            activeBoothsCount: !newState ? revertedRules.filter((r) => r.isBoothEnabled).length : 0,
          },
        };
      });
      toast({
        title: 'خطا در تغییر وضعیت ارسال سراسری',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    }
  };

  // Handle booth rule toggle (FR-019c, FR-019d, FR-019e)
  const handleBoothToggle = async (
    boothId: string,
    enabled: boolean,
    targetHallId?: string,
    templateId?: string
  ) => {
    if (!selectedEventId) return;

    // FR-019e: If enabling sending, template selection is mandatory!
    const activeTemplate = templateId ?? details?.boothRules.find((r) => r.boothId === boothId)?.templateId;
    if (enabled && (!activeTemplate || activeTemplate.trim() === '')) {
      setTemplateErrorBoothIds((prev) => (prev.includes(boothId) ? prev : [...prev, boothId]));
      toast({
        title: 'قالب پیامک انتخاب نشده است',
        description: 'لطفاً ابتدا قالب پیامک مورد نظر برای این غرفه را از دراپ‌دان انتخاب کنید.',
        variant: 'destructive',
      });
      return;
    }

    // Clear error if enabling succeeded or disabling
    setTemplateErrorBoothIds((prev) => prev.filter((id) => id !== boothId));

    // 1. Instant optimistic update: update only target booth rule
    setDetails((prev) => {
      if (!prev) return null;
      const updatedRules = prev.boothRules.map((r) =>
        r.boothId === boothId
          ? {
              ...r,
              isBoothEnabled: enabled,
              targetHallId: targetHallId || r.targetHallId,
              templateId: templateId !== undefined ? templateId : r.templateId,
            }
          : r
      );
      const activeBoothsCount = updatedRules.filter((r) => r.isBoothEnabled && r.hasProQuota && r.templateId).length;
      return {
        ...prev,
        boothRules: updatedRules,
        stats: { ...prev.stats, activeBoothsCount },
      };
    });

    // 2. Perform backend update in background
    try {
      await updateBoothInviteRule(selectedEventId, boothId, enabled, targetHallId, templateId);
      toast({
        title: enabled ? 'ارسال پیامک غرفه فعال شد' : 'ارسال پیامک غرفه متوقف شد',
        description: enabled ? 'غرفه در چرخه ارسال پیامک به بازدیدکنندگان قرار گرفت.' : 'ارسال پیامک برای این غرفه متوقف شد.',
      });
    } catch (err: unknown) {
      // Revert if error occurs
      setDetails((prev) => {
        if (!prev) return null;
        const revertedRules = prev.boothRules.map((r) =>
          r.boothId === boothId ? { ...r, isBoothEnabled: !enabled } : r
        );
        const activeBoothsCount = revertedRules.filter((r) => r.isBoothEnabled && r.hasProQuota && r.templateId).length;
        return {
          ...prev,
          boothRules: revertedRules,
          stats: { ...prev.stats, activeBoothsCount },
        };
      });
      toast({
        title: 'خطا در تغییر وضعیت ارسال غرفه',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    }
  };

  // Handle target hall change for a booth (FR-019c)
  const handleTargetHallChange = async (boothId: string, newTargetHallId: string) => {
    if (!selectedEventId || !details) return;
    const rule = details.boothRules.find((r) => r.boothId === boothId);
    if (!rule) return;
    try {
      await updateBoothInviteRule(selectedEventId, boothId, rule.isBoothEnabled, newTargetHallId);
      const targetHallName = halls.find((h) => h.id === newTargetHallId)?.name || 'سالن مربوطه';
      setDetails((prev) => {
        if (!prev) return null;
        const updatedRules = prev.boothRules.map((r) =>
          r.boothId === boothId ? { ...r, targetHallId: newTargetHallId, targetHallName } : r
        );
        return { ...prev, boothRules: updatedRules };
      });
      toast({
        title: 'سالن هدف ارسال پیامک به‌روز شد',
        description: `پیامک این غرفه برای بازدیدکنندگان حاضر در ${targetHallName} ارسال خواهد شد.`,
      });
    } catch (err: unknown) {
      toast({
        title: 'خطا در تغییر سالن هدف',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    }
  };

  // Handle resend failed invites (FR-020b)
  const handleResendFailed = async () => {
    if (!selectedEventId) return;
    setIsUpdating(true);
    try {
      const res = await resendFailedInviteSms(selectedEventId);
      await loadEventDetails(selectedEventId);
      toast({
        title: 'ارسال مجدد پیامک‌ها انجام شد',
        description: `${res.resentCount} پیامک با موفقیت مجدداً ارسال گردیدند.`,
      });
    } catch (err: unknown) {
      toast({
        title: 'خطا در ارسال مجدد',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const totalPages = Math.ceil((details?.boothRules.length || 0) / pageSize) || 1;
  const paginatedBoothRules = useMemo(() => {
    if (!details?.boothRules) return [];
    const start = (currentPage - 1) * pageSize;
    return details.boothRules.slice(start, start + pageSize);
  }, [details?.boothRules, currentPage, pageSize]);

  if (isLoading) {
    return <PageSkeleton type="dashboard" />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="مدیریت پیامک دعوت به بازدید"
        description="کنترل و پایش سراسری ارسال خودکار پیامک‌های دعوت به بازدید از غرفه‌ها برای بازدیدکنندگان حاضر در سالن‌های ایونت."
        breadcrumbs={[
          { label: 'خانه', href: '/' },
          { label: 'داشبورد سوپرادمین', href: '/admin/dashboard' },
          { label: 'پیامک دعوت به بازدید' },
        ]}
      />

      {/* Event Selector Card */}
      <div className="rounded-xl border border-border/80 bg-card p-3 sm:px-4 shadow-card flex items-center justify-start">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
            <Calendar className="h-4 w-4" />
          </div>
          <span className="text-xs font-semibold text-foreground shrink-0">رویداد نمایشگاهی:</span>
          <Select
            value={selectedEventId}
            onValueChange={(val) => {
              setSelectedEventId(val);
              setSearchParams({ eventId: val });
            }}
          >
            <SelectTrigger className="w-full sm:w-80 md:w-96 h-9 text-xs bg-card">
              <SelectValue placeholder="انتخاب رویداد نمایشگاهی..." />
            </SelectTrigger>
            <SelectContent>
              {events.map((ev) => (
                <SelectItem key={ev.id} value={ev.id}>
                  {ev.title} ({ev.status === 'started' ? 'شروع‌شده / فعال' : ev.status === 'not_started' ? 'شروع‌نشده' : 'پیش‌نویس'})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Quick Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="rounded-2xl border-border/80 shadow-card p-4">
          <span className="text-xs font-medium text-muted-foreground block">کل پیامک‌های ارسالی</span>
          <div className="flex items-center justify-between mt-2">
            <span className="text-2xl font-bold font-tabular text-foreground">
              {details?.stats.totalSent || 0}
            </span>
            <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Send className="h-4 w-4" />
            </div>
          </div>
        </Card>

        <Card className="rounded-2xl border-border/80 shadow-card p-4">
          <span className="text-xs font-medium text-muted-foreground block">تحویل داده شده (موفق)</span>
          <div className="flex items-center justify-between mt-2">
            <span className="text-2xl font-bold font-tabular text-emerald-600">
              {details?.stats.deliveredCount || 0}
            </span>
            <div className="h-9 w-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
        </Card>

        <Card className="rounded-2xl border-border/80 shadow-card p-4">
          <span className="text-xs font-medium text-muted-foreground block">ارسال‌نشده / خطا</span>
          <div className="flex items-center justify-between mt-2">
            <div>
              <span className="text-2xl font-bold font-tabular text-rose-600">
                {details?.stats.failedCount || 0}
              </span>
              {(details?.stats.failedCount || 0) > 0 && (
                <button
                  onClick={handleResendFailed}
                  disabled={isUpdating}
                  className="block text-[11px] text-primary hover:underline font-medium mt-0.5"
                >
                  ارسال مجدد به همه
                </button>
              )}
            </div>
            <div className="h-9 w-9 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center">
              <XCircle className="h-4 w-4" />
            </div>
          </div>
        </Card>

        <Card className="rounded-2xl border-border/80 shadow-card p-4">
          <span className="text-xs font-medium text-muted-foreground block">غرفه‌های فعال متقاضی</span>
          <div className="flex items-center justify-between mt-2">
            <span className="text-2xl font-bold font-tabular text-purple-600">
              {details?.stats.activeBoothsCount || 0}
            </span>
            <div className="h-9 w-9 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center">
              <Store className="h-4 w-4" />
            </div>
          </div>
        </Card>
      </div>

      {/* Booths Configuration Table */}
      <Card className="rounded-2xl border-border/80 shadow-card overflow-hidden">
        <CardHeader className="border-b border-border/60 pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Store className="h-5 w-5 text-primary" />
                <span>تنظیمات و نگاشت غرفه‌ها و سالن‌های هدف</span>
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-1">
                سوپرادمین می‌تواند تعیین کند پیامک کدام غرفه برای بازدیدکنندگان کدام سالن ارسال شود و وضعیت تک‌تک غرفه‌ها را کنترل کند.
              </p>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              {details?.isGlobalActive ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleGlobalToggle(false)}
                  className="h-8.5 gap-1.5 text-xs font-semibold border-rose-300 text-rose-700 hover:bg-rose-50 hover:text-rose-800 dark:border-rose-900/60 dark:text-rose-400 rounded-xl"
                >
                  <PauseCircle className="h-4 w-4 text-rose-600" />
                  <span>توقف همه</span>
                </Button>
              ) : (
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => handleGlobalToggle(true)}
                  className="h-8.5 gap-1.5 text-xs font-semibold rounded-xl bg-primary hover:bg-primary/90 text-white"
                >
                  <PlayCircle className="h-4 w-4" />
                  <span>شروع ارسال همه</span>
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead>
              <tr className="border-b border-border text-muted-foreground whitespace-nowrap bg-muted/20">
                <th scope="col" className="py-3 px-3.5 text-right font-medium">نام و کد غرفه</th>
                <th scope="col" className="py-3 px-3.5 text-right font-medium">صاحب غرفه</th>
                <th scope="col" className="py-3 px-3.5 text-right font-medium">سالن استقرار</th>
                <th scope="col" className="py-3 px-3.5 text-right font-medium">سالن هدف ارسال</th>
                <th scope="col" className="py-3 px-3.5 text-right font-medium">قالب پیامک</th>
                <th scope="col" className="py-3 px-3.5 text-right font-medium">وضعیت بسته و آمار</th>
                <th scope="col" className="py-3 px-3.5 text-center font-medium">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {paginatedBoothRules && paginatedBoothRules.length > 0 ? (
                paginatedBoothRules.map((rule) => (
                  <tr key={rule.boothId} className="hover:bg-muted/10 transition-colors">
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-foreground">{rule.boothName}</div>
                      <div className="text-xs text-muted-foreground">{rule.boothCode}</div>
                    </td>
                    <td className="py-3 px-3.5">
                      <div className="text-xs font-medium text-foreground">{rule.ownerName}</div>
                      <div className="text-xs text-muted-foreground font-tabular dir-ltr text-right">
                        {formatPhoneNumber(rule.ownerPhone)}
                      </div>
                    </td>
                    <td className="py-3 px-3.5 text-xs text-muted-foreground">
                      {rule.hallName}
                    </td>
                    <td className="py-3 px-3.5">
                      {(() => {
                        const selectedHall = halls.find((h) => h.id === rule.targetHallId);
                        return (
                          <Select
                            value={selectedHall ? rule.targetHallId : undefined}
                            onValueChange={(val) => handleTargetHallChange(rule.boothId, val)}
                          >
                            <SelectTrigger className="h-8 text-xs w-40 bg-card rounded-lg">
                              <SelectValue placeholder="انتخاب سالن هدف">
                                {selectedHall ? selectedHall.name : 'انتخاب سالن هدف'}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              {halls.map((h) => (
                                <SelectItem key={h.id} value={h.id}>
                                  {h.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        );
                      })()}
                    </td>
                    <td className="py-3 px-3.5">
                      {(() => {
                        const hasTemplateError =
                          templateErrorBoothIds.includes(rule.boothId) &&
                          (!rule.templateId || rule.templateId.trim() === '');
                        const selectedTemplate = templates.find((t) => t.id === rule.templateId);
                        return (
                          <div className="flex flex-col gap-1 min-w-[176px]">
                            <Select
                              value={selectedTemplate ? rule.templateId : undefined}
                              onValueChange={(val) => handleTemplateChange(rule.boothId, val)}
                            >
                              <SelectTrigger
                                className={`h-8 text-xs w-44 bg-card rounded-lg transition-all ${
                                  hasTemplateError
                                    ? 'border-destructive ring-1 ring-destructive text-destructive'
                                    : ''
                                }`}
                              >
                                <SelectValue placeholder="انتخاب قالب">
                                  {selectedTemplate ? selectedTemplate.title : 'انتخاب قالب'}
                                </SelectValue>
                              </SelectTrigger>
                              <SelectContent>
                                {templates
                                  .filter((tpl) => tpl.isActive !== false || tpl.id === rule.templateId)
                                  .map((tpl) => (
                                    <SelectItem key={tpl.id} value={tpl.id}>
                                      {tpl.title}
                                    </SelectItem>
                                  ))}
                              </SelectContent>
                            </Select>
                            {hasTemplateError && (
                              <span className="text-[11px] text-destructive font-medium flex items-center gap-1 animate-in fade-in duration-200 whitespace-nowrap">
                                <AlertCircle className="h-3 w-3 inline shrink-0" />
                                <span>انتخاب قالب الزامی است</span>
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="py-3 px-3.5">
                      <div className="flex flex-col gap-1">
                        <div>
                          <Badge
                            variant="outline"
                            className={`text-xs ${
                              rule.hasProQuota
                                ? 'border-emerald-300 text-emerald-700 bg-white dark:bg-card'
                                : 'border-rose-300 text-rose-700 bg-white dark:bg-card'
                            }`}
                          >
                            {rule.hasProQuota ? 'دارای شارژ' : 'اتمام بسته'}
                          </Badge>
                        </div>
                        <div className="text-[11px] text-muted-foreground font-tabular flex items-center gap-1.5 whitespace-nowrap">
                          <span>
                            ارسال‌شده: <strong className="font-semibold text-foreground">{toPersianDigits(rule.sentCount)}</strong>
                          </span>
                          <span>•</span>
                          <span>
                            مانده: <strong className="font-semibold text-foreground">{toPersianDigits(rule.remainingQuota)}</strong>
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3.5 text-center">
                      {Boolean(rule.isBoothEnabled && rule.templateId && rule.templateId.trim() !== '') ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleBoothToggle(rule.boothId, false, rule.targetHallId, rule.templateId)}
                          className="h-8 px-3 text-xs font-semibold gap-1.5 text-rose-600 border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-rose-900/60 dark:text-rose-400 rounded-lg"
                        >
                          <Pause className="h-3.5 w-3.5" />
                          <span>توقف</span>
                        </Button>
                      ) : (
                        <Button
                          variant="default"
                          size="sm"
                          disabled={!rule.hasProQuota || !rule.templateId || rule.templateId.trim() === ''}
                          onClick={() => handleBoothToggle(rule.boothId, true, rule.targetHallId, rule.templateId)}
                          className={`h-8 px-3 text-xs font-semibold gap-1.5 rounded-lg transition-all ${
                            !rule.templateId || !rule.hasProQuota
                              ? 'opacity-40 cursor-not-allowed bg-muted text-muted-foreground hover:bg-muted'
                              : 'bg-primary text-white hover:bg-primary/90'
                          }`}
                          title={
                            !rule.hasProQuota
                              ? 'شارژ بسته به اتمام رسیده است'
                              : !rule.templateId
                                ? 'ابتدا قالب پیامک را انتخاب کنید'
                                : undefined
                          }
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>ارسال پیامک</span>
                        </Button>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-muted-foreground">
                    هیچ غرفه‌ای برای این رویداد یافت نشد.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {details?.boothRules && details.boothRules.length > 0 && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={details.boothRules.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize);
              setCurrentPage(1);
            }}
            pageSizeOptions={[5, 10, 20, 50]}
          />
        )}
      </Card>

      {/* Recent Invite SMS Logs for this Event */}
      <Card className="rounded-2xl border-border/80 shadow-card overflow-hidden">
        <CardHeader className="border-b border-border/60 pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <MailCheck className="h-5 w-5 text-primary" />
              <span>تاریخچه پیامک‌های دعوت اخیر در این ایونت</span>
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/admin/sms-logs?type=invite&eventId=${selectedEventId}`)}
              className="text-xs gap-1.5 h-8"
            >
              <span>مشاهده در گزارش کامل پیامک‌ها</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          </div>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead>
              <tr className="border-b border-border text-muted-foreground whitespace-nowrap bg-muted/20">
                <th scope="col" className="py-3 px-3.5 text-right font-medium">شماره گیرنده</th>
                <th scope="col" className="py-3 px-3.5 text-right font-medium">غرفه دعوت‌کننده</th>
                <th scope="col" className="py-3 px-3.5 text-right font-medium">زمان ارسال</th>
                <th scope="col" className="py-3 px-3.5 text-right font-medium">وضعیت</th>
                <th scope="col" className="py-3 px-3.5 text-center font-medium">متن</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {details?.recentLogs && details.recentLogs.length > 0 ? (
                details.recentLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-muted/10 transition-colors">
                    <td className="py-3 px-3.5 font-tabular dir-ltr text-right text-xs font-semibold">
                      {formatPhoneNumber(log.phone)}
                    </td>
                    <td className="py-3 px-3.5 text-xs text-foreground font-medium">
                      {log.exhibitorName || 'نامشخص'}
                    </td>
                    <td className="py-3 px-3.5 text-xs text-muted-foreground font-tabular">
                      {formatJalaliDate(log.date)}
                    </td>
                    <td className="py-3 px-3.5">
                      <Badge
                        variant="outline"
                        className={`text-xs ${log.status === 'failed'
                          ? 'border-rose-300 text-rose-700 bg-white dark:bg-card'
                          : 'border-emerald-300 text-emerald-700 bg-white dark:bg-card'
                          }`}
                      >
                        {log.status === 'failed' ? 'ناموفق / اتمام شارژ' : 'تحویل داده شده'}
                      </Badge>
                    </td>
                    <td className="py-3 px-3.5 text-center">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setViewLog(log)}
                        className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-muted-foreground">
                    هنوز پیامک دعوتی برای این رویداد ارسال نشده است.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Log Detail Dialog */}
      <Dialog open={Boolean(viewLog)} onOpenChange={() => setViewLog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <MailCheck className="h-5 w-5 text-primary" />
              <span>جزئیات پیامک دعوت ارسال‌شده</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              گیرنده: {viewLog ? formatPhoneNumber(viewLog.phone) : ''}
            </DialogDescription>
          </DialogHeader>

          {viewLog && (
            <div className="space-y-4 pt-2">
              <div className="p-3 rounded-xl border border-border/80 bg-muted/20 text-xs font-mono leading-relaxed whitespace-pre-wrap">
                {viewLog.text}
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-lg border border-border/60 bg-card">
                  <span className="text-muted-foreground block">غرفه دعوت‌کننده:</span>
                  <span className="font-semibold text-foreground mt-0.5 block">{viewLog.exhibitorName || 'نامشخص'}</span>
                </div>
                <div className="p-2.5 rounded-lg border border-border/60 bg-card">
                  <span className="text-muted-foreground block">زمان ارسال:</span>
                  <span className="font-semibold text-foreground mt-0.5 block font-tabular">{formatJalaliDate(viewLog.date)}</span>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default VisitInviteSmsPage;
