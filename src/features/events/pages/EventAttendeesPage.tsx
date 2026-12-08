import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PageSkeleton } from '@/components/PageSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { useToast } from '@/components/ui/use-toast';
import { listEvents } from '@/mock/api/events';
import { listEventAttendees } from '@/mock/api/attendees';
import { Event, EventAttendee } from '@/mock/types';
import { formatPhoneNumber, formatJalaliDate, normalizeDigits, toPersianDigits } from '@/lib/formatters';
import {
  Users,
  UserCheck,
  QrCode,
  Search,
  MapPin,
  Calendar,
  Clock,
  Layers,
} from 'lucide-react';

export const EventAttendeesPage: React.FC = () => {
  const navigate = useNavigate();
  const { eventId: urlEventId } = useParams<{ eventId?: string }>();
  const [searchParams] = useSearchParams();
  const initialEventId = urlEventId || searchParams.get('eventId') || '';

  const { toast } = useToast();

  const [events, setEvents] = useState<Event[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>(initialEventId);
  const [attendees, setAttendees] = useState<EventAttendee[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Search & Hall Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [hallFilter, setHallFilter] = useState('all');

  // Load events and sync with query param
  useEffect(() => {
    const init = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const eventsData = await listEvents();
        setEvents(eventsData);
        const queryId = urlEventId || searchParams.get('eventId');
        if (queryId && eventsData.some((e) => e.id === queryId)) {
          setSelectedEventId(queryId);
        } else if (!selectedEventId) {
          const started = eventsData.find((e) => e.status === 'started');
          if (started) {
            setSelectedEventId(started.id);
          } else if (eventsData.length > 0) {
            setSelectedEventId(eventsData[0].id);
          }
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'خطا در بارگذاری رویدادها');
      } finally {
        setIsLoading(false);
      }
    };
    init();
  }, [urlEventId, searchParams]);

  // Load attendees when selectedEventId changes
  const loadAttendees = async (eventId: string) => {
    if (!eventId) return;
    try {
      const data = await listEventAttendees(eventId);
      setAttendees(data);
    } catch (err: unknown) {
      toast({
        title: 'خطا در بارگذاری لیست حاضران',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    }
  };

  useEffect(() => {
    if (selectedEventId) {
      loadAttendees(selectedEventId);
    }
  }, [selectedEventId]);

  const currentEvent = useMemo(() => {
    return events.find((e) => e.id === selectedEventId);
  }, [events, selectedEventId]);

  const isEventStarted = currentEvent?.status === 'started';

  // Unique halls list for filter
  const availableHalls = useMemo(() => {
    const set = new Set<string>();
    attendees.forEach((a) => {
      if (a.currentHallName) set.add(a.currentHallName);
    });
    return Array.from(set);
  }, [attendees]);

  // Filtered attendees
  const filteredAttendees = useMemo(() => {
    return attendees.filter((a) => {
      if (hallFilter !== 'all') {
        if (hallFilter === 'none' && a.currentHallName) return false;
        if (hallFilter !== 'none' && a.currentHallName !== hallFilter) return false;
      }
      if (searchQuery.trim()) {
        const q = normalizeDigits(searchQuery).toLowerCase().trim();
        const matchName = a.participantName.toLowerCase().includes(q);
        const matchPhone = normalizeDigits(a.participantPhone).includes(q);
        if (!matchName && !matchPhone) return false;
      }
      return true;
    });
  }, [attendees, hallFilter, searchQuery]);

  // Source labels (White background, colored border, NO inner dots)
  const sourceLabels: Record<EventAttendee['source'], { label: string; borderClass: string }> = {
    onsite_scan: { label: 'اسکن در ورودی', borderClass: 'border-blue-300 text-blue-700 dark:border-blue-700 dark:text-blue-300' },
    onsite_register: { label: 'ثبت‌نام در ورودی', borderClass: 'border-emerald-300 text-emerald-700 dark:border-emerald-700 dark:text-emerald-300' },
    exhibitor_scan: { label: 'اسکن توسط غرفه‌دار', borderClass: 'border-purple-300 text-purple-700 dark:border-purple-700 dark:text-purple-300' },
  };

  // Stats calculation
  const totalCount = attendees.length;
  const inHallCount = attendees.filter((a) => a.currentHallName).length;
  const deskCount = attendees.filter((a) => a.source !== 'exhibitor_scan').length;

  if (isLoading) {
    return <PageSkeleton type="dashboard" />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="آمار و لیست حاضران نمایشگاه"
        description="مشاهده آمار ورود، رصد تفکیکی سالن‌ها و لیست کامل بازدیدکنندگان حاضر در رویدادهای نمایشگاهی."
        breadcrumbs={[
          { label: 'خانه', href: '/' },
          { label: 'داشبورد سوپرادمین', href: '/admin/dashboard' },
          { label: 'آمار و لیست حاضران' },
        ]}
        actions={
          <Button
            onClick={() => navigate(`/admin/onsite-scan${selectedEventId ? `?eventId=${selectedEventId}` : ''}`)}
            className="gap-2 rounded-xl text-xs font-semibold shadow-sm"
          >
            <QrCode className="h-4 w-4" />
            <span>ثبت‌نام</span>
          </Button>
        }
      />

      {/* Event Selector (Styled like Exhibitor Space filter) */}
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
              navigate(`/admin/attendees?eventId=${val}`, { replace: true });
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

      {/* Summary Stat Cards (FR-017) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="rounded-2xl border-border/80 shadow-card p-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs text-muted-foreground block font-medium">تعداد کل حاضران ایونت</span>
              <span className="text-2xl font-bold font-tabular text-foreground mt-1 block">
                {totalCount} <span className="text-xs font-normal text-muted-foreground">نفر</span>
              </span>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Users className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="rounded-2xl border-border/80 shadow-card p-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs text-muted-foreground block font-medium">ثبت‌شده در ورودی نمایشگاه</span>
              <span className="text-2xl font-bold font-tabular text-emerald-600 mt-1 block">
                {deskCount} <span className="text-xs font-normal text-muted-foreground">نفر</span>
              </span>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600">
              <UserCheck className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="rounded-2xl border-border/80 shadow-card p-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs text-muted-foreground block font-medium">شناسایی‌شده در سالن‌ها</span>
              <span className="text-2xl font-bold font-tabular text-purple-600 mt-1 block">
                {inHallCount} <span className="text-xs font-normal text-muted-foreground">نفر</span>
              </span>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-purple-500/10 text-purple-600">
              <MapPin className="h-5 w-5" />
            </div>
          </div>
        </Card>
      </div>

      {/* Attendees List & Filters (FR-007, FR-009, FR-013, FR-017) */}
      <Card className="rounded-2xl border-border/80 shadow-card overflow-hidden">
        <CardHeader className="border-b border-border/60 pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                <span>لیست حاضران در نمایشگاه ({currentEvent?.title || 'ایونت'})</span>
              </CardTitle>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs border-primary/30 text-primary bg-white dark:bg-card">
                مجموع: {toPersianDigits(filteredAttendees.length)} حاضر
              </Badge>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row items-center gap-3 pt-3">
            <div className="relative flex-1 w-full">
              <Search className="h-4 w-4 absolute right-3 top-2.5 text-muted-foreground" />
              <Input
                placeholder="جستجو بر اساس نام یا شماره موبایل..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pr-9 h-9 text-xs rounded-xl w-full"
              />
            </div>

            <div className="w-full sm:w-48 shrink-0">
              <Select value={hallFilter} onValueChange={setHallFilter}>
                <SelectTrigger className="h-9 text-xs rounded-xl">
                  <SelectValue placeholder="فیلتر بر اساس سالن" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">همه سالن‌ها</SelectItem>
                  <SelectItem value="none">هنوز در سالنی اسکن نشده</SelectItem>
                  {availableHalls.map((h) => (
                    <SelectItem key={h} value={h}>
                      {h}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead>
              <tr className="border-b border-border text-muted-foreground whitespace-nowrap bg-muted/20">
                <th scope="col" className="py-3 px-3.5 text-right font-medium">نام و نام خانوادگی</th>
                <th scope="col" className="py-3 px-3.5 text-right font-medium">شماره موبایل</th>
                <th scope="col" className="py-3 px-3.5 text-right font-medium">سالن فعلی</th>
                <th scope="col" className="py-3 px-3.5 text-right font-medium">منبع ثبت حضور</th>
                <th scope="col" className="py-3 px-3.5 text-right font-medium">زمان ورود به نمایشگاه</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filteredAttendees.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-muted-foreground text-xs">
                    {searchQuery.trim() || hallFilter !== 'all'
                      ? 'هیچ حاضری با معیارهای جستجو یافت نشد.'
                      : 'هنوز هیچ بازدیدکننده‌ای در این رویداد ثبت حضور نکرده است.'}
                  </td>
                </tr>
              ) : (
                filteredAttendees.map((att) => {
                  const src = sourceLabels[att.source] || { label: att.source, borderClass: 'border-slate-300' };

                  return (
                    <tr key={att.id} className="hover:bg-muted/10 transition-colors">
                      <td className="py-3 px-3.5 font-medium text-foreground whitespace-nowrap">
                        {att.participantName}
                      </td>
                      <td className="py-3 px-3.5 font-tabular text-right whitespace-nowrap">
                        <span className="dir-ltr inline-block font-medium">
                          {formatPhoneNumber(att.participantPhone)}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        {att.currentHallName ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border border-purple-300 bg-white dark:bg-card text-purple-700 dark:text-purple-300">
                            <MapPin className="h-3 w-3" />
                            {att.currentHallName}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground italic">
                            هنوز در سالنی اسکن نشده
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium border bg-white dark:bg-card ${src.borderClass}`}
                        >
                          {src.label}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-muted-foreground text-right whitespace-nowrap text-xs font-tabular">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {formatJalaliDate(att.entryTime, { includeTime: true })}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
