import React, { useState, useEffect, useMemo } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { PageSkeleton } from '@/components/PageSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { listSmsLogs } from '@/mock/api/sms';
import { listEvents } from '@/mock/api/events';
import { SmsLog, Event } from '@/mock/types';
import { formatPhoneNumber, formatJalaliDate, normalizeDigits } from '@/lib/formatters';
import { MessageSquare, Eye, Search, Filter, CheckCircle2, XCircle, Calendar, Phone, Sparkles } from 'lucide-react';

export const SmsLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<SmsLog[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters state
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedEventId, setSelectedEventId] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [searchPhone, setSearchPhone] = useState<string>('');

  // Dialog state for viewing full text
  const [selectedLog, setSelectedLog] = useState<SmsLog | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [logsData, eventsData] = await Promise.all([
        listSmsLogs(),
        listEvents(),
      ]);
      setLogs(logsData);
      setEvents(eventsData);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت لاگ پیامک‌ها');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const typeConfig: Record<SmsLog['type'], { label: string; borderClass: string }> = {
    otp: { label: 'کد تایید OTP', borderClass: 'border-blue-400 text-blue-700 dark:text-blue-300' },
    welcome: { label: 'خوش‌آمدگویی', borderClass: 'border-emerald-400 text-emerald-700 dark:text-emerald-300' },
    reminder: { label: 'یادآور غرفه‌دار', borderClass: 'border-amber-400 text-amber-700 dark:text-amber-300' },
    invite: { label: 'دعوت به بازدید', borderClass: 'border-purple-400 text-purple-700 dark:text-purple-300' },
    manual: { label: 'پیامک اختصاصی', borderClass: 'border-indigo-400 text-indigo-700 dark:text-indigo-300' },
    reset_password: { label: 'بازیابی رمز', borderClass: 'border-rose-400 text-rose-700 dark:text-rose-300' },
  };

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (selectedType !== 'all' && log.type !== selectedType) {
        return false;
      }
      if (selectedEventId !== 'all' && log.eventId !== selectedEventId) {
        return false;
      }
      if (selectedStatus !== 'all') {
        const logStatus = log.status || 'delivered';
        if (logStatus !== selectedStatus) return false;
      }
      if (searchPhone.trim()) {
        const cleanQuery = normalizeDigits(searchPhone).replace(/\D/g, '');
        const cleanPhone = normalizeDigits(log.phone).replace(/\D/g, '');
        if (!cleanPhone.includes(cleanQuery)) {
          return false;
        }
      }
      return true;
    });
  }, [logs, selectedType, selectedEventId, selectedStatus, searchPhone]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="گزارش ارسال پیامک سامانه"
        description="لیست و وضعیت تمام پیامک‌های ارسال‌شده (خوش‌آمدگویی، یادآور، دعوت به بازدید، کد ورود و تغییر رمز). متن پیامک با دکمه مشاهده باز می‌شود."
        breadcrumbs={[
          { label: 'خانه', href: '/' },
          { label: 'داشبورد سوپرادمین', href: '/admin/dashboard' },
          { label: 'گزارش پیامک‌ها' },
        ]}
      />

      {/* Filter Bar */}
      <Card className="rounded-2xl border-border/80 shadow-card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {/* Phone Search */}
          <div className="space-y-1">
            <span className="text-muted-foreground font-medium block">جستجوی شماره گیرنده</span>
            <div className="relative">
              <Search className="h-4 w-4 absolute right-3 top-2.5 text-muted-foreground" />
              <Input
                placeholder="مثلاً ۰۹۱۲..."
                value={searchPhone}
                onChange={(e) => setSearchPhone(e.target.value)}
                className="pr-9 h-9 text-xs font-tabular rounded-xl"
              />
            </div>
          </div>

          {/* Type Filter */}
          <div className="space-y-1">
            <span className="text-muted-foreground font-medium block">نوع پیامک</span>
            <Select value={selectedType} onValueChange={setSelectedType}>
              <SelectTrigger className="h-9 text-xs rounded-xl">
                <SelectValue placeholder="همه انواع" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">همه انواع پیامک</SelectItem>
                <SelectItem value="welcome">خوش‌آمدگویی (Welcome)</SelectItem>
                <SelectItem value="invite">دعوت به بازدید (Invite)</SelectItem>
                <SelectItem value="reminder">یادآور غرفه‌دار (Reminder)</SelectItem>
                <SelectItem value="otp">کد تایید ورود (OTP)</SelectItem>
                <SelectItem value="manual">پیامک اختصاصی غرفه</SelectItem>
                <SelectItem value="reset_password">بازیابی رمز عبور</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Event Filter */}
          <div className="space-y-1">
            <span className="text-muted-foreground font-medium block">رویداد / نمایشگاه</span>
            <Select value={selectedEventId} onValueChange={setSelectedEventId}>
              <SelectTrigger className="h-9 text-xs rounded-xl truncate">
                <SelectValue placeholder="همه رویدادها" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">همه رویدادها</SelectItem>
                {events.map((ev) => (
                  <SelectItem key={ev.id} value={ev.id}>
                    {ev.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Status Filter */}
          <div className="space-y-1">
            <span className="text-muted-foreground font-medium block">وضعیت ارسال</span>
            <Select value={selectedStatus} onValueChange={setSelectedStatus}>
              <SelectTrigger className="h-9 text-xs rounded-xl">
                <SelectValue placeholder="همه وضعیت‌ها" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">همه وضعیت‌ها</SelectItem>
                <SelectItem value="delivered">موفق / ارسال‌شده</SelectItem>
                <SelectItem value="failed">ناموفق / خطا</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {/* Table Content */}
      {isLoading ? (
        <PageSkeleton type="table" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : (
        <Card className="rounded-2xl border-border/80 shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-border text-muted-foreground whitespace-nowrap bg-muted/20">
                  <th scope="col" className="py-3 px-3.5 text-right font-medium">نوع پیامک</th>
                  <th scope="col" className="py-3 px-3.5 text-right font-medium">شماره گیرنده</th>
                  <th scope="col" className="py-3 px-3.5 text-right font-medium">رویداد</th>
                  <th scope="col" className="py-3 px-3.5 text-right font-medium">ارسال‌کننده / غرفه</th>
                  <th scope="col" className="py-3 px-3.5 text-right font-medium">وضعیت</th>
                  <th scope="col" className="py-3 px-3.5 text-right font-medium">تاریخ و زمان</th>
                  <th scope="col" className="py-3 px-3.5 text-center font-medium">متن پیامک</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-12 text-muted-foreground text-xs">
                      هیچ لاگ پیامکی با فیلترهای مشخص‌شده یافت نشد.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => {
                    const isDelivered = (log.status || 'delivered') === 'delivered';
                    const config = typeConfig[log.type] || { label: log.type, borderClass: 'border-slate-300' };

                    return (
                      <tr key={log.id} className="hover:bg-muted/10 transition-colors">
                        <td className="py-3 px-3.5 text-right whitespace-nowrap">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium border bg-white dark:bg-card ${config.borderClass}`}
                          >
                            {config.label}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 font-tabular text-right whitespace-nowrap">
                          <span className="dir-ltr inline-block font-semibold text-slate-800 dark:text-slate-100">
                            {formatPhoneNumber(log.phone)}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-muted-foreground text-right max-w-xs truncate">
                          {log.eventName || '-'}
                        </td>
                        <td className="py-3 px-3.5 text-muted-foreground text-right whitespace-nowrap">
                          {log.exhibitorName || log.sender || 'سیستم'}
                        </td>
                        <td className="py-3 px-3.5 text-right whitespace-nowrap">
                          {isDelivered ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 text-xs font-medium">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              ارسال‌شده
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 text-xs font-medium">
                              <XCircle className="h-3.5 w-3.5" />
                              ناموفق
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3.5 text-muted-foreground text-right whitespace-nowrap text-xs font-tabular">
                          {formatJalaliDate(log.date, { includeTime: true })}
                        </td>
                        <td className="py-3 px-3.5 text-center whitespace-nowrap">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedLog(log)}
                            className="h-7 px-2.5 text-xs gap-1.5 border-border/80 hover:bg-muted/40"
                          >
                            <Eye className="h-3.5 w-3.5 text-muted-foreground" />
                            مشاهده
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* View SMS Text Modal (FR-010 in 012) */}
      {selectedLog && (
        <Dialog open={Boolean(selectedLog)} onOpenChange={(open) => !open && setSelectedLog(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-primary" />
                <span>مشاهده جزئیات پیامک</span>
              </DialogTitle>
              <DialogDescription className="text-xs">
                اطلاعات کامل و متن ارسالی پیامک به گیرنده.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-muted/20 p-3 rounded-xl border border-border/60">
                <div>
                  <span className="text-muted-foreground block text-[11px]">گیرنده:</span>
                  <span className="font-tabular font-bold text-foreground dir-ltr inline-block mt-0.5">
                    {formatPhoneNumber(selectedLog.phone)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">نوع پیامک:</span>
                  <span className="font-semibold text-foreground mt-0.5 block">
                    {typeConfig[selectedLog.type]?.label || selectedLog.type}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">فرستنده:</span>
                  <span className="font-medium text-foreground mt-0.5 block">
                    {selectedLog.sender || 'سیستم'}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">وضعیت تحویل:</span>
                  <span
                    className={`font-semibold mt-0.5 block ${
                      (selectedLog.status || 'delivered') === 'delivered' ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {(selectedLog.status || 'delivered') === 'delivered' ? 'ارسال‌شده (موفق)' : 'ناموفق'}
                  </span>
                </div>
              </div>

              {selectedLog.eventName && (
                <div className="text-xs">
                  <span className="text-muted-foreground block mb-0.5">رویداد مربوطه:</span>
                  <span className="font-medium text-foreground">{selectedLog.eventName}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <span className="font-semibold text-foreground block">متن ارسالی پیامک:</span>
                <div className="p-3.5 rounded-xl border border-border/80 bg-slate-50 dark:bg-slate-900/50 text-slate-800 dark:text-slate-100 text-sm leading-relaxed text-justify whitespace-pre-wrap">
                  {selectedLog.text}
                </div>
              </div>

              <div className="text-[11px] text-muted-foreground flex items-center justify-between pt-2 border-t border-border/60 font-tabular">
                <span>شناسه پیامک: {selectedLog.id}</span>
                <span>{formatJalaliDate(selectedLog.date, { includeTime: true })}</span>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
