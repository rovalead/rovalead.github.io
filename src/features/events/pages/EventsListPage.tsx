import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { SearchableSelect } from '@/components/SearchableSelect';
import { PageSkeleton } from '@/components/PageSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState } from '@/components/EmptyState';
import { useToast } from '@/components/ui/use-toast';
import { getSession } from '@/mock/api/auth';
import { listEvents, createEvent, updateEvent, deleteEvent, rescheduleEvent, toggleEventDraft, copyEvent } from '@/mock/api/events';
import { listProvinces } from '@/mock/api/provinces';
import { Event, EventStatus, Province } from '@/mock/types';
import { formatJalaliDate, toPersianDigits } from '@/lib/formatters';
import {
  Calendar,
  Plus,
  Edit2,
  Trash2,
  Copy,
  Clock,
  Layers,
  MapPin,
  CheckCircle,
  FileText,
  AlertTriangle,
  UserCheck,
  Play,
} from 'lucide-react';
import { Link } from 'react-router-dom';

export const EventsListPage: React.FC = () => {
  const session = getSession();
  const { toast } = useToast();

  const [events, setEvents] = useState<Event[]>([]);
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [editionNumber, setEditionNumber] = useState(1);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [provinceId, setProvinceId] = useState('');
  const [manualAddress, setManualAddress] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reschedule Modal
  const [reschedulingEvent, setReschedulingEvent] = useState<Event | null>(null);
  const [newStartDate, setNewStartDate] = useState('');
  const [newEndDate, setNewEndDate] = useState('');
  const [isRescheduling, setIsRescheduling] = useState(false);

  // Copy Modal
  const [copyingEvent, setCopyingEvent] = useState<Event | null>(null);
  const [copyTitle, setCopyTitle] = useState('');
  const [copyStartDate, setCopyStartDate] = useState('');
  const [copyEndDate, setCopyEndDate] = useState('');
  const [copyBoothOwners, setCopyBoothOwners] = useState(true);
  const [isCopying, setIsCopying] = useState(false);

  // Delete Confirm
  const [deletingEvent, setDeletingEvent] = useState<Event | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const canCreate = session?.activeRole === 'superadmin' || session?.user.exhibitionPermissions?.canCreate;
  const canEdit = session?.activeRole === 'superadmin' || session?.user.exhibitionPermissions?.canEdit;
  const canDelete = session?.activeRole === 'superadmin' || session?.user.exhibitionPermissions?.canDelete;
  const canDeactivate = session?.activeRole === 'superadmin' || session?.user.exhibitionPermissions?.canDeactivate;
  const isProvinceLocked = false;

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [eventsData, provsData] = await Promise.all([listEvents(), listProvinces()]);
      setEvents(eventsData);
      setProvinces(provsData);
      if (session?.user.provinceId && session.activeRole === 'exhibition_user') {
        setProvinceId(session.user.provinceId);
      } else if (session?.user.provinceId && !provinceId) {
        setProvinceId(session.user.provinceId);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت لیست ایونت‌ها');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (isProvinceLocked && session?.user.provinceId) {
      setProvinceId(session.user.provinceId);
    }
  }, [isProvinceLocked, session?.user.provinceId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const targetProvinceId =
        isProvinceLocked && session?.user.provinceId ? session.user.provinceId : provinceId;

      await createEvent({
        title,
        editionNumber,
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
        provinceId: targetProvinceId,
        manualAddress,
        description,
      });

      toast({
        title: 'ایونت با موفقیت ایجاد شد',
        description: 'رویداد جدید در سیستم ثبت گردید.',
        variant: 'success',
      });
      setIsCreateOpen(false);
      resetCreateForm();
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا در ایجاد ایونت',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReschedule = async () => {
    if (!reschedulingEvent) return;
    setIsRescheduling(true);
    try {
      await rescheduleEvent(
        reschedulingEvent.id,
        new Date(newStartDate).toISOString(),
        new Date(newEndDate).toISOString()
      );
      toast({
        title: 'تاریخ ایونت جابه‌جا شد',
        description: 'ایونت به وضعیت شروع‌نشده بازگشت و تاریخ غرفه‌ها نیز به‌روزرسانی شد.',
        variant: 'success',
      });
      setReschedulingEvent(null);
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا در جابه‌جایی تاریخ',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    } finally {
      setIsRescheduling(false);
    }
  };

  const handleToggleDraft = async (ev: Event) => {
    try {
      const toDraft = ev.status !== 'draft';
      await toggleEventDraft(ev.id, toDraft);
      toast({
        title: toDraft ? 'ایونت پیش‌نویس شد' : 'ایونت فعال شد',
        description: toDraft ? 'ایونت از دید غرفه‌داران پنهان گردید.' : 'ایونت به لیست رویدادهای فعال بازگشت.',
        variant: 'default',
      });
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    }
  };

  const handleCopy = async () => {
    if (!copyingEvent) return;
    setIsCopying(true);
    try {
      await copyEvent(
        copyingEvent.id,
        copyTitle,
        new Date(copyStartDate).toISOString(),
        new Date(copyEndDate).toISOString(),
        copyBoothOwners
      );
      toast({
        title: 'ایونت با موفقیت کپی شد',
        description: 'سالن‌ها و غرفه‌ها کپی شدند و ایونت جدید آماده برگزاری است.',
        variant: 'success',
      });
      setCopyingEvent(null);
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا در کپی ایونت',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    } finally {
      setIsCopying(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingEvent) return;
    setIsDeleting(true);
    try {
      await deleteEvent(deletingEvent.id);
      toast({
        title: 'ایونت حذف شد',
        description: 'رویداد با موفقیت حذف گردید.',
        variant: 'success',
      });
      setDeletingEvent(null);
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا در حذف',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const resetCreateForm = () => {
    setTitle('');
    setEditionNumber(1);
    setStartDate('');
    setEndDate('');
    setManualAddress('');
    setDescription('');
    if (isProvinceLocked && session?.user.provinceId) {
      setProvinceId(session.user.provinceId);
    } else {
      setProvinceId('');
    }
  };

  const handleOpenCreateModal = () => {
    if (isProvinceLocked && session?.user.provinceId) {
      setProvinceId(session.user.provinceId);
    }
    setIsCreateOpen(true);
  };

  const statusBadges: Record<EventStatus, { label: string; variant: 'default' | 'secondary' | 'outline' }> = {
    started: { label: 'در حال برگزاری', variant: 'default' },
    not_started: { label: 'شروع‌نشده', variant: 'secondary' },
    draft: { label: 'پیش‌نویس', variant: 'outline' },
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="تقویم و تعریف ایونت‌ها"
        description="رویدادهای نمایشگاهی استان، مدیریت تاریخ‌ها، وضعیت و سالن‌ها."
        breadcrumbs={[
          { label: 'خانه', href: '/' },
          { label: 'ایونت‌ها' },
        ]}
        actions={
          canCreate ? (
            <Button size="sm" onClick={handleOpenCreateModal} className="gap-2 font-medium">
              <Plus className="h-4 w-4" />
              <span>تعریف ایونت جدید</span>
            </Button>
          ) : undefined
        }
      />

      {isLoading ? (
        <PageSkeleton type="cards" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : events.length === 0 ? (
        <EmptyState
          title="ایونتی برای استان شما تعریف نشده است"
          description="با تعریف ایونت جدید، می‌توانید سالن‌ها و غرفه‌ها را برای ثبت‌نام غرفه‌داران آماده کنید."
          actionText={canCreate ? 'تعریف اولین ایونت' : undefined}
          onAction={handleOpenCreateModal}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-2 2xl:grid-cols-3 gap-6">
          {events.map((ev) => {
            const isStarted = ev.status === 'started';
            const isDraft = ev.status === 'draft';
            return (
              <Card key={ev.id} className="flex flex-col justify-between">
                <CardHeader className="space-y-2.5 pb-3">
                  {/* Top Bar: Badge & Edition on right, Actions on left */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant={statusBadges[ev.status].variant}>
                        {statusBadges[ev.status].label}
                      </Badge>
                      <span className="text-xs text-muted-foreground font-medium">
                        دوره {toPersianDigits(ev.editionNumber)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {canEdit && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-muted-foreground hover:text-foreground"
                          onClick={() => {
                            setReschedulingEvent(ev);
                            setNewStartDate(ev.startDate.slice(0, 16));
                            setNewEndDate(ev.endDate.slice(0, 16));
                          }}
                          title="جابه‌جایی اضطراری تاریخ"
                        >
                          <Clock className="h-4 w-4" />
                        </Button>
                      )}

                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-muted-foreground hover:text-foreground"
                        onClick={() => {
                          setCopyingEvent(ev);
                          setCopyTitle(`کپی ${ev.title}`);
                          setCopyStartDate(ev.startDate.slice(0, 16));
                          setCopyEndDate(ev.endDate.slice(0, 16));
                        }}
                        title="کپی ایونت"
                      >
                        <Copy className="h-4 w-4" />
                      </Button>

                      {canDelete && !isStarted && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-destructive hover:bg-destructive/10"
                          onClick={() => setDeletingEvent(ev)}
                          title="حذف ایونت"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Title spanning full width up to left edge */}
                  <CardTitle className="text-base font-semibold leading-relaxed text-foreground">
                    {ev.title.replace(/ و /g, ' و\u00A0')}
                  </CardTitle>
                </CardHeader>

                <CardContent className="space-y-3 text-xs text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 shrink-0 text-foreground" />
                    <span>
                      {formatJalaliDate(ev.startDate, { monthName: true })} تا {formatJalaliDate(ev.endDate, { monthName: true })}
                    </span>
                  </div>

                  <div className="flex items-start gap-2">
                    <MapPin className="h-4 w-4 shrink-0 text-foreground mt-0.5" />
                    <span className="line-clamp-2 leading-relaxed">{ev.manualAddress}</span>
                  </div>

                  {ev.description && (
                    <p className="line-clamp-2 leading-relaxed bg-muted/30 p-2 rounded-xs border border-border/50">
                      {ev.description}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-1.5 pt-3 border-t border-border flex-nowrap overflow-x-auto">
                    <div className="flex items-center gap-1.5 flex-nowrap shrink-0">
                      <Link to={`/halls?eventId=${ev.id}`} className="shrink-0">
                        <Button variant="outline" size="sm" className="h-7 px-2 text-[11px] gap-1 font-medium whitespace-nowrap">
                          <Layers className="h-3 w-3 shrink-0" />
                          <span>سالن‌ها و غرفه‌ها</span>
                        </Button>
                      </Link>
                      {session?.activeRole === 'superadmin' && ev.status === 'started' && (
                        <Link to={`/admin/events/${ev.id}/attendees`} className="shrink-0">
                          <Button variant="outline" size="sm" className="h-7 px-2 text-[11px] gap-1 font-medium border-primary/30 text-primary hover:bg-primary/5 whitespace-nowrap">
                            <UserCheck className="h-3 w-3 shrink-0" />
                            <span>لیست حاضران</span>
                          </Button>
                        </Link>
                      )}
                    </div>

                    {canDeactivate && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-[11px] gap-1 text-muted-foreground hover:text-foreground hover:bg-muted/60 shrink-0 font-medium whitespace-nowrap"
                        onClick={() => handleToggleDraft(ev)}
                      >
                        {isDraft ? (
                          <>
                            <Play className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            <span>فعال‌سازی</span>
                          </>
                        ) : (
                          <>
                            <FileText className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" />
                            <span>پیش‌نویس</span>
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Event Modal */}
      {isCreateOpen && (
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>تعریف ایونت نمایشگاهی جدید</DialogTitle>
              <DialogDescription>
                مشخصات و زمان‌بندی رویداد (تاریخ شروع و پایان نباید در گذشته باشند).
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleCreate} className="space-y-4 py-2 text-xs">
              <div className="space-y-1.5">
                <Label htmlFor="ev-title" required>موضوع ایونت (عنوان)</Label>
                <Input
                  id="ev-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: نمایشگاه بین‌المللی صنعت تبریز"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ev-edition" required>شماره دوره</Label>
                  <Input
                    id="ev-edition"
                    type="number"
                    min="1"
                    value={editionNumber}
                    onChange={(e) => setEditionNumber(Number(e.target.value))}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="ev-province" required>استان</Label>
                    {isProvinceLocked && (
                      <span className="text-[11px] text-muted-foreground font-medium">
                        (اختصاصی استان شما)
                      </span>
                    )}
                  </div>
                  <SearchableSelect
                    id="ev-province"
                    value={provinceId}
                    onChange={setProvinceId}
                    options={provinces.map((p) => ({ value: p.id, label: p.name }))}
                    placeholder="انتخاب استان"
                    searchPlaceholder="جستجوی استان..."
                    emptyMessage="استانی یافت نشد."
                    disabled={isProvinceLocked}
                  />
                  {isProvinceLocked && (
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      به عنوان مسئول نمایشگاه، تعریف رویداد فقط برای استان اختصاصی شما مجاز است.
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ev-start" required>تاریخ و ساعت شروع</Label>
                  <Input
                    id="ev-start"
                    type="datetime-local"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ev-end" required>تاریخ و ساعت پایان</Label>
                  <Input
                    id="ev-end"
                    type="datetime-local"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ev-addr" required>آدرس محل برگزاری</Label>
                <Input
                  id="ev-addr"
                  value={manualAddress}
                  onChange={(e) => setManualAddress(e.target.value)}
                  placeholder="شهر، کیلومتر فلان، محل دائمی نمایشگاه‌ها..."
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ev-desc">توضیحات تکمیلی</Label>
                <Textarea
                  id="ev-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="توضیحات تکمیلی در مورد رویداد..."
                />
              </div>

              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsCreateOpen(false)}>
                  انصراف
                </Button>
                <Button type="submit" size="sm" isLoading={isSubmitting}>
                  ثبت ایونت
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* Reschedule Event Modal (FR-008 in 005) */}
      {reschedulingEvent && (
        <Dialog open={Boolean(reschedulingEvent)} onOpenChange={(open) => !open && setReschedulingEvent(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-primary" />
                <span>جابه‌جایی اضطراری تاریخ ایونت</span>
              </DialogTitle>
              <DialogDescription>
                ایونت «{reschedulingEvent.title}» به وضعیت شروع‌نشده بازمی‌گردد و در تاریخ جدید خودکار شروع می‌شود.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2 text-xs">
              <div className="space-y-1.5">
                <Label htmlFor="resched-start" required>تاریخ جدید شروع</Label>
                <Input
                  id="resched-start"
                  type="datetime-local"
                  value={newStartDate}
                  onChange={(e) => setNewStartDate(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="resched-end" required>تاریخ جدید پایان</Label>
                <Input
                  id="resched-end"
                  type="datetime-local"
                  value={newEndDate}
                  onChange={(e) => setNewEndDate(e.target.value)}
                  required
                />
              </div>

              <p className="text-xs text-muted-foreground bg-muted/40 p-2.5 rounded-control">
                نکته: با تغییر تاریخ ایونت، زمان اجاره همه غرفه‌های داخل سالن‌ها نیز خودکار تغییر می‌یابد (قاعده SC-006).
              </p>
            </div>

            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => setReschedulingEvent(null)}>
                انصراف
              </Button>
              <Button size="sm" isLoading={isRescheduling} onClick={handleReschedule}>
                تأیید جابه‌جایی تاریخ
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Copy Event Modal (FR-012, FR-013 in 005) */}
      {copyingEvent && (
        <Dialog open={Boolean(copyingEvent)} onOpenChange={(open) => !open && setCopyingEvent(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Copy className="h-5 w-5 text-primary" />
                <span>کپی ایونت نمایشگاهی</span>
              </DialogTitle>
              <DialogDescription>
                از روی «{copyingEvent.title}» یک ایونت جدید با تمام سالن‌ها و لیست غرفه‌ها ساخته می‌شود.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2 text-xs">
              <div className="space-y-1.5">
                <Label htmlFor="copy-title" required>عنوان ایونت جدید</Label>
                <Input
                  id="copy-title"
                  value={copyTitle}
                  onChange={(e) => setCopyTitle(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="copy-start" required>تاریخ شروع در آینده</Label>
                  <Input
                    id="copy-start"
                    type="datetime-local"
                    value={copyStartDate}
                    onChange={(e) => setCopyStartDate(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="copy-end" required>تاریخ پایان</Label>
                  <Input
                    id="copy-end"
                    type="datetime-local"
                    value={copyEndDate}
                    onChange={(e) => setCopyEndDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              {/* Checkbox for copying booth owners (FR-013 in 005, SC-005) */}
              <div className="p-3.5 bg-white dark:bg-card rounded-xl border border-border/80 shadow-xs flex items-start gap-3">
                <input
                  id="copy-owners-checkbox"
                  type="checkbox"
                  checked={copyBoothOwners}
                  onChange={(e) => setCopyBoothOwners(e.target.checked)}
                  className="mt-0.5 rounded text-primary h-4 w-4 shrink-0 accent-primary cursor-pointer"
                />
                <label htmlFor="copy-owners-checkbox" className="space-y-1 cursor-pointer select-none">
                  <span className="text-xs font-bold text-foreground block">کپی اطلاعات صاحبان غرفه</span>
                  <span className="text-xs text-muted-foreground block leading-relaxed">
                    در صورت تیک زدن، نام و شماره موبایل صاحبان غرفه نیز کپی می‌شوند. در غیر این صورت غرفه‌ها بدون صاحب ساخته می‌شوند.
                  </span>
                </label>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => setCopyingEvent(null)}>
                انصراف
              </Button>
              <Button size="sm" isLoading={isCopying} onClick={handleCopy}>
                ایجاد ایونت کپی
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Delete Event Modal */}
      {deletingEvent && (
        <Dialog open={Boolean(deletingEvent)} onOpenChange={(open) => !open && setDeletingEvent(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="text-destructive">حذف ایونت</DialogTitle>
              <DialogDescription>
                آیا از حذف رویداد «{deletingEvent.title}» مطمئن هستید؟
              </DialogDescription>
            </DialogHeader>

            <div className="p-3 bg-destructive/10 text-destructive text-xs rounded-control">
              ایونت فقط در صورتی که شروع نشده باشد قابل حذف است. پس از شروع، حذف برای همه ممنوع است.
            </div>

            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => setDeletingEvent(null)}>
                انصراف
              </Button>
              <Button variant="destructive" size="sm" isLoading={isDeleting} onClick={handleDelete}>
                حذف ایونت
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
