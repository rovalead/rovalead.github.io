import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from '@/components/ui/sheet';
import { PageSkeleton } from '@/components/PageSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState } from '@/components/EmptyState';
import { useToast } from '@/components/ui/use-toast';
import {
  listBooths,
  createBooth,
  toggleBoothStatus,
  deleteBooth,
  importBoothsFromExcel,
  ExcelImportResult,
  getBoothLeaseHistory,
} from '@/mock/api/hallsBooths';
import { listHalls } from '@/mock/api/hallsBooths';
import { listEvents } from '@/mock/api/events';
import { Booth, Hall, Event, BoothLeaseRecord } from '@/mock/types';
import { toPersianDigits, formatPhoneNumber, formatJalaliDate } from '@/lib/formatters';
import {
  Store,
  Plus,
  FileSpreadsheet,
  Trash2,
  Upload,
  AlertCircle,
  CheckCircle2,
  History,
  Calendar,
  Building2,
  User,
  Phone,
  Eye,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';

export const BoothsPage: React.FC = () => {
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const initialHallId = searchParams.get('hallId') || '';

  const [booths, setBooths] = useState<Booth[]>([]);
  const [halls, setHalls] = useState<Hall[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedHallId, setSelectedHallId] = useState<string>(initialHallId);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Manual Create Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [area, setArea] = useState(24);
  const [hallId, setHallId] = useState(initialHallId);
  const [ownerCompany, setOwnerCompany] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [ownerCeoName, setOwnerCeoName] = useState('');
  const [leaseStartDate, setLeaseStartDate] = useState('');
  const [leaseEndDate, setLeaseEndDate] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [viewingBooth, setViewingBooth] = useState<Booth | null>(null);

  const hasOwnerInfo = Boolean(
    ownerCompany.trim() || ownerPhone.trim() || brandName.trim() || ownerCeoName.trim()
  );

  // Excel Upload Modal (FR-014 in 007)
  const [isExcelOpen, setIsExcelOpen] = useState(false);
  const [excelTargetEventId, setExcelTargetEventId] = useState('');
  const [excelResult, setExcelResult] = useState<ExcelImportResult | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Delete Modal
  const [deletingBooth, setDeletingBooth] = useState<Booth | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Lease History Modal
  const [selectedHistoryBooth, setSelectedHistoryBooth] = useState<Booth | null>(null);
  const [leaseHistory, setLeaseHistory] = useState<BoothLeaseRecord[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  const handleOpenHistory = async (booth: Booth) => {
    setSelectedHistoryBooth(booth);
    setIsLoadingHistory(true);
    try {
      const history = await getBoothLeaseHistory(booth.id);
      setLeaseHistory(history);
    } catch {
      setLeaseHistory(booth.leaseHistory || []);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [bData, hData, eData] = await Promise.all([
        listBooths({ hallId: selectedHallId || undefined }),
        listHalls(),
        listEvents(),
      ]);
      setBooths(bData);
      setHalls(hData);
      setEvents(eData);
      if (!hallId && hData.length > 0) setHallId(hData[0].id);
      if (!excelTargetEventId && eData.length > 0) setExcelTargetEventId(eData[0].id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت اطلاعات');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedHallId]);

  const handleCreateBooth = async (e: React.FormEvent) => {
    e.preventDefault();
    const currentHall = halls.find((h) => h.id === hallId);
    if (!currentHall) {
      toast({ title: 'خطا', description: 'سالن معتبری انتخاب نشده است.', variant: 'destructive' });
      return;
    }

    setIsSubmitting(true);
    try {
      await createBooth({
        name,
        brandName,
        area,
        hallId,
        eventId: currentHall.eventId,
        ownerCompany,
        ownerPhone,
        ownerCeoName,
        leaseStartDate: leaseStartDate || undefined,
        leaseEndDate: leaseEndDate || undefined,
      });

      toast({
        title: 'غرفه ایجاد شد',
        description: hasOwnerInfo
          ? 'غرفه جدید ثبت و به صاحب آن اساین شد.'
          : 'غرفه خالی با موفقیت در سالن ثبت شد.',
        variant: 'success',
      });
      setIsCreateOpen(false);
      setName('');
      setBrandName('');
      setOwnerCompany('');
      setOwnerPhone('');
      setOwnerCeoName('');
      setLeaseStartDate('');
      setLeaseEndDate('');
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا در ثبت غرفه',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSimulateExcelUpload = async () => {
    if (!excelTargetEventId) return;
    setIsUploading(true);
    setExcelResult(null);

    try {
      // Realistic simulated Excel rows (some valid, some faulty to test FR-014 rejection report)
      const mockRows = [
        {
          boothName: 'غرفه اکسل ۱۰۱',
          brandName: 'فولاد سبلان',
          area: 36,
          hallName: halls[0]?.name || 'سالن ۱',
          ownerCompany: 'مجتمع فولاد سبلان سهند',
          ownerPhone: '09142000001',
          ownerCeoName: 'منصور حبیبی',
        },
        {
          boothName: 'غرفه اکسل ۱۰۲',
          brandName: 'صنایع الکترونیک رسا',
          area: 24,
          hallName: halls[0]?.name || 'سالن ۱',
          ownerCompany: 'پیشگامان رسا الکتریک',
          ownerPhone: '09122000002',
          ownerCeoName: 'جواد علوی',
        },
        {
          // FAULTY ROW: Invalid phone format!
          boothName: 'غرفه اکسل ۱۰۳',
          brandName: 'شرکت معیوب ۱',
          area: 18,
          hallName: halls[0]?.name || 'سالن ۱',
          ownerCompany: 'شرکت تست نامعتبر',
          ownerPhone: '0912123', // Faulty!
        },
        {
          // FAULTY ROW: Missing company name!
          boothName: 'غرفه اکسل ۱۰۴',
          brandName: 'بدون شرکت',
          area: 24,
          hallName: halls[0]?.name || 'سالن ۱',
          ownerCompany: '', // Faulty!
          ownerPhone: '09129990000',
        },
        {
          boothName: 'غرفه اکسل ۱۰۵',
          brandName: 'کاشی زرین',
          area: 48,
          hallName: halls[0]?.name || 'سالن ۱',
          ownerCompany: 'تولیدی کاشی و سرامیک زرین تبریز',
          ownerPhone: '09142000005',
          ownerCeoName: 'سهراب زارع',
        },
      ];

      const res = await importBoothsFromExcel(excelTargetEventId, mockRows);
      setExcelResult(res);
      toast({
        title: 'پردازش فایل اکسل به پایان رسید',
        description: `${toPersianDigits(res.importedCount)} ردیف ثبت شد و ${toPersianDigits(res.rejectedRows.length)} ردیف رد گردید.`,
        variant: res.rejectedRows.length > 0 ? 'default' : 'success',
      });
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا در بارگذاری فایل اکسل',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleToggleStatus = async (booth: Booth) => {
    try {
      const newStatus = booth.status === 'active' ? false : true;
      await toggleBoothStatus(booth.id, newStatus);
      toast({
        title: newStatus ? 'غرفه فعال شد' : 'غرفه غیرفعال شد',
        description: `وضعیت غرفه «${booth.name}» تغییر یافت.`,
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

  const handleDelete = async () => {
    if (!deletingBooth) return;
    setIsDeleting(true);
    try {
      await deleteBooth(deletingBooth.id);
      toast({
        title: 'غرفه حذف شد',
        description: 'غرفه با موفقیت حذف گردید.',
        variant: 'success',
      });
      setDeletingBooth(null);
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطای حذف (قاعده سیستم)',
        description: err instanceof Error ? err.message : 'غرفه دارای لید یا ایونت شروع‌شده قابل حذف نیست.',
        variant: 'destructive',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="تعریف و مدیریت غرفه‌ها"
        description="اساین غرفه‌ها به سالن‌ها و ثبت صاحبان غرفه به صورت دستی یا آپلود فایل Excel."
        breadcrumbs={[
          { label: 'خانه', href: '/' },
          { label: 'غرفه‌ها' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => setIsCreateOpen(true)} className="gap-2 font-medium">
              <Plus className="h-4 w-4" />
              <span>تعریف غرفه تکی</span>
            </Button>
            <Button variant="outline" size="sm" onClick={() => setIsExcelOpen(true)} className="gap-2 font-medium">
              <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>ثبت گروهی با اکسل</span>
            </Button>
          </div>
        }
      />

      {/* Filter by Hall */}
      <div className="rounded-xl border border-border/80 bg-card p-3 sm:px-4 shadow-card flex items-center justify-start gap-3">
        <span className="text-xs font-semibold text-foreground">انتخاب سالن:</span>
        <Select value={selectedHallId || 'all'} onValueChange={(v) => setSelectedHallId(v === 'all' ? '' : v)}>
          <SelectTrigger className="w-64 sm:w-80 h-9 text-xs bg-card">
            <SelectValue placeholder="همه سالن‌ها" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه سالن‌ها</SelectItem>
            {halls.map((h) => (
              <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <PageSkeleton type="table" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : booths.length === 0 ? (
        <EmptyState
          title="غرفه‌ای یافت نشد"
          description="در این سالن غرفه‌ای تعریف نشده است. می‌توانید غرفه جدید ایجاد کنید یا فایل اکسل آپلود نمایید."
          actionText="تعریف اولین غرفه"
          onAction={() => setIsCreateOpen(true)}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-border text-muted-foreground whitespace-nowrap">
                  <th scope="col" className="py-3 px-3.5 text-right">نام غرفه</th>
                  <th scope="col" className="py-3 px-3.5 text-right">نام برند</th>
                  <th scope="col" className="py-3 px-3.5 text-right">متراژ</th>
                  <th scope="col" className="py-3 px-3.5 text-right">شرکت صاحب غرفه</th>
                  <th scope="col" className="py-3 px-3.5 text-right">موبایل صاحب</th>
                  <th scope="col" className="py-3 px-3.5 text-right">سالن</th>
                  <th scope="col" className="py-3 px-3.5 text-right">وضعیت</th>
                  <th scope="col" className="py-3 px-3.5 text-center min-w-[170px]">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {booths.map((b) => {
                  const hall = halls.find((h) => h.id === b.hallId);
                  return (
                    <tr
                      key={b.id}
                      className={`border-b border-border/60 hover:bg-muted/30 transition-colors ${b.status === 'inactive' ? 'opacity-70 bg-muted/15' : ''
                        }`}
                    >
                      <td className="py-3 px-3.5 font-semibold text-foreground whitespace-nowrap text-right">{b.name}</td>
                      <td className="py-3 px-3.5 font-medium whitespace-nowrap text-right">{b.brandName || '-'}</td>
                      <td className="py-3 px-3.5 font-tabular whitespace-nowrap text-right">{toPersianDigits(b.area)} متر</td>
                      <td className="py-3 px-3.5 text-foreground text-right">
                        {b.ownerCompany || <span className="text-muted-foreground">غرفه خالی</span>}
                      </td>
                      <td className="py-3 px-3.5 font-tabular text-right whitespace-nowrap">
                        <span className="dir-ltr inline-block">{b.ownerPhone ? formatPhoneNumber(b.ownerPhone) : '-'}</span>
                      </td>
                      <td className="py-3 px-3.5 text-muted-foreground whitespace-nowrap text-right">{hall ? hall.name : '-'}</td>
                      <td className="py-3 px-3.5 whitespace-nowrap text-right">
                        <Badge variant={b.status === 'active' ? 'success' : 'destructive'} className="text-xs">
                          {b.status === 'active' ? 'فعال' : 'غیرفعال'}
                        </Badge>
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs gap-1 text-primary hover:text-primary hover:bg-primary/10 border-primary/20 dark:border-primary/40"
                            onClick={() => handleOpenHistory(b)}
                            title="تاریخچه واگذاری و اجاره"
                          >
                            <History className="h-3.5 w-3.5" />
                            <span>تاریخچه</span>
                          </Button>

                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-xs"
                            onClick={() => handleToggleStatus(b)}
                          >
                            {b.status === 'active' ? 'غیرفعال' : 'فعال'}
                          </Button>

                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-destructive hover:bg-destructive/10"
                            onClick={() => setDeletingBooth(b)}
                            title="حذف غرفه"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>

                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-muted-foreground hover:text-primary hover:bg-primary/10"
                            onClick={() => setViewingBooth(b)}
                            title="مشاهده جزئیات غرفه"
                            aria-label={`مشاهده غرفه ${b.name}`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Manual Create Booth Drawer */}
      <Sheet open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <SheetContent side="left" className="flex flex-col justify-between gap-6">
          <form onSubmit={handleCreateBooth} className="flex flex-col h-full justify-between gap-6">
            <div className="space-y-5 overflow-y-auto pe-1">
              <SheetHeader className="border-b border-border pb-4 pe-8">
                <SheetTitle>تعریف غرفه تکی</SheetTitle>
                <SheetDescription className="text-xs leading-relaxed">
                  می‌توانید غرفه را بدون صاحب (خالی) ثبت کنید؛ در صورت تعریف صاحب غرفه، نام شرکت، شماره موبایل و تاریخ شروع و پایان اجاره اجباری می‌شوند.
                </SheetDescription>
              </SheetHeader>

              <div className="space-y-4 text-xs">
                <div className="space-y-1.5">
                  <Label htmlFor="b-name" required>نام غرفه</Label>
                  <Input
                    id="b-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: غرفه ۱۰۱"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="b-hall" required>سالن</Label>
                    <Select value={hallId} onValueChange={setHallId}>
                      <SelectTrigger id="b-hall">
                        <SelectValue placeholder="انتخاب سالن" />
                      </SelectTrigger>
                      <SelectContent>
                        {halls.map((h) => (
                          <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="b-area" required>متراژ غرفه (مترمربع)</Label>
                    <Input
                      id="b-area"
                      type="number"
                      min="6"
                      value={area}
                      onChange={(e) => setArea(Number(e.target.value))}
                      required
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-border space-y-4">
                  <p className="text-[11px] font-semibold text-muted-foreground">
                    مشخصات صاحب غرفه و اجاره (اختیاری برای غرفه خالی)
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="b-comp" required={hasOwnerInfo}>نام شرکت صاحب غرفه</Label>
                      <Input
                        id="b-comp"
                        value={ownerCompany}
                        onChange={(e) => setOwnerCompany(e.target.value)}
                        placeholder="مثال: شرکت نوآوران ارتباطات رایان"
                        required={hasOwnerInfo}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="b-brand">نام برند تجاری</Label>
                      <Input
                        id="b-brand"
                        value={brandName}
                        onChange={(e) => setBrandName(e.target.value)}
                        placeholder="مثال: رایان تک"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="b-phone" required={hasOwnerInfo}>شماره موبایل صاحب غرفه</Label>
                      <Input
                        id="b-phone"
                        type="tel"
                        dir="ltr"
                        value={ownerPhone}
                        onChange={(e) => setOwnerPhone(e.target.value)}
                        placeholder="09xxxxxxxxx"
                        required={hasOwnerInfo}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="b-ceo">نام مدیرعامل (اختیاری)</Label>
                      <Input
                        id="b-ceo"
                        value={ownerCeoName}
                        onChange={(e) => setOwnerCeoName(e.target.value)}
                        placeholder="مثال: فرهاد نادری"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="b-lease-start" required={hasOwnerInfo}>تاریخ شروع اجاره</Label>
                      <Input
                        id="b-lease-start"
                        type="date"
                        value={leaseStartDate}
                        onChange={(e) => setLeaseStartDate(e.target.value)}
                        required={hasOwnerInfo}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="b-lease-end" required={hasOwnerInfo}>تاریخ پایان اجاره</Label>
                      <Input
                        id="b-lease-end"
                        type="date"
                        value={leaseEndDate}
                        onChange={(e) => setLeaseEndDate(e.target.value)}
                        required={hasOwnerInfo}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <SheetFooter className="border-t border-border pt-4">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsCreateOpen(false)}>
                انصراف
              </Button>
              <Button type="submit" size="sm" isLoading={isSubmitting}>
                ثبت غرفه
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      {/* Excel Upload Dialog (FR-014 in 007) */}
      {isExcelOpen && (
        <Dialog open={isExcelOpen} onOpenChange={setIsExcelOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-muted-foreground" />
                <span>ثبت گروهی صاحبان غرفه با اکسل</span>
              </DialogTitle>
              <DialogDescription>
                آپلود فایل Excel صاحبان غرفه با گزارش تفکیکی ردیف‌های معیوب.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2 text-xs">
              <div className="space-y-1">
                <Label htmlFor="excel-event">انتخاب ایونت مقصد</Label>
                <Select value={excelTargetEventId} onValueChange={setExcelTargetEventId}>
                  <SelectTrigger id="excel-event">
                    <SelectValue placeholder="انتخاب ایونت" />
                  </SelectTrigger>
                  <SelectContent>
                    {events.map((e) => (
                      <SelectItem key={e.id} value={e.id}>{e.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="p-4 border-2 border-dashed border-border rounded-card text-center space-y-2 bg-white dark:bg-card">
                <Upload className="h-8 w-8 text-muted-foreground mx-auto" />
                <div>
                  <span className="font-semibold block">شبیه‌سازی آپلود فایل اکسل غرفه‌ها</span>
                  <span className="text-xs text-muted-foreground block">
                    (شامل ۵ ردیف نمونه: ۳ ردیف سالم و ۲ ردیف معیوب جهت تست گزارش خطا)
                  </span>
                </div>
                <Button size="sm" variant="outline" onClick={handleSimulateExcelUpload} isLoading={isUploading} className="gap-2 font-medium">
                  پردازش و واردسازی نمونه فایل اکسل
                </Button>
              </div>

              {/* Error and Success Report (SC-003) */}
              {excelResult && (
                <div className="space-y-3 pt-2 border-t border-border">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-cold flex items-center gap-1">
                      <CheckCircle2 className="h-4 w-4" />
                      تعداد {toPersianDigits(excelResult.importedCount)} ردیف سالم با موفقیت ثبت شد.
                    </span>
                    {excelResult.rejectedRows.length > 0 && (
                      <span className="text-destructive flex items-center gap-1">
                        <AlertCircle className="h-4 w-4" />
                        تعداد {toPersianDigits(excelResult.rejectedRows.length)} ردیف رد شد.
                      </span>
                    )}
                  </div>

                  {excelResult.rejectedRows.length > 0 && (
                    <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-control space-y-2">
                      <span className="font-semibold text-destructive block">گزارش ردیف‌های نامعتبر:</span>
                      <ul className="space-y-1 list-disc list-inside text-xs text-destructive">
                        {excelResult.rejectedRows.map((r, i) => (
                          <li key={i}>
                            ردیف {toPersianDigits(r.rowNumber)}: {r.reason} {r.ownerPhone ? `(${r.ownerPhone})` : ''}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => setIsExcelOpen(false)}>
                بستن
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Delete Booth Modal */}
      {deletingBooth && (
        <Dialog open={Boolean(deletingBooth)} onOpenChange={(open) => !open && setDeletingBooth(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="text-destructive">حذف غرفه</DialogTitle>
              <DialogDescription>
                آیا از حذف غرفه «{deletingBooth.name}» مطمئن هستید؟
              </DialogDescription>
            </DialogHeader>

            <div className="p-3 bg-destructive/10 text-destructive text-xs rounded-control">
              توجه: حذف سالن و غرفه فقط قبل از شروع ایونت و فقط در صورتی که داده‌ای ثبت نشده باشد ممکن است.
            </div>

            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => setDeletingBooth(null)}>
                انصراف
              </Button>
              <Button variant="destructive" size="sm" isLoading={isDeleting} onClick={handleDelete}>
                تأیید حذف
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Booth Lease History Modal */}
      {selectedHistoryBooth && (
        <Dialog open={Boolean(selectedHistoryBooth)} onOpenChange={(open) => !open && setSelectedHistoryBooth(null)}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center gap-2.5 flex-wrap">
                <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
                  <History className="h-5 w-5 text-primary shrink-0" />
                  <span>تاریخچه واگذاری و اجاره‌های {selectedHistoryBooth.name}</span>
                </DialogTitle>
                <Badge variant={selectedHistoryBooth.status === 'active' ? 'success' : 'secondary'} className="text-xs">
                  {selectedHistoryBooth.status === 'active' ? 'غرفه فعال' : 'غرفه غیرفعال'}
                </Badge>
              </div>
              <DialogDescription className="text-xs text-muted-foreground">
                سوابق دوره‌ها، شرکت‌های مستقر، نام مدیران، شماره‌های تماس و بازه‌های زمانی اجاره غرفه.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-5 py-2">
              {/* Quick Info Banner */}
              <div className="p-4 rounded-xl border border-border/80 bg-muted/30 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-muted-foreground block mb-0.5">سالن استقرار:</span>
                  <span className="font-semibold text-foreground">
                    {halls.find((h) => h.id === selectedHistoryBooth.hallId)?.name || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block mb-0.5">متراژ غرفه:</span>
                  <span className="font-semibold text-foreground font-tabular">
                    {toPersianDigits(selectedHistoryBooth.area)} متر مربع
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block mb-0.5">شرکت مستقر فعلی:</span>
                  <span className="font-semibold text-foreground">
                    {selectedHistoryBooth.ownerCompany}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block mb-0.5">مدیر و شماره تماس فعلی:</span>
                  <span className="font-semibold text-foreground">
                    {selectedHistoryBooth.ownerCeoName || 'مدیرعامل'} (
                    <span className="dir-ltr inline-block font-tabular">
                      {formatPhoneNumber(selectedHistoryBooth.ownerPhone)}
                    </span>
                    )
                  </span>
                </div>
              </div>

              {/* Action Bar inside modal */}
              <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-foreground">سوابق دوره‌ها و قراردادها</span>
                  <span className="text-[11px] text-muted-foreground font-tabular">
                    ({toPersianDigits(leaseHistory.length)} دوره ثبت‌شده)
                  </span>
                </div>
              </div>

              {/* Lease History List */}
              {isLoadingHistory ? (
                <PageSkeleton type="table" />
              ) : leaseHistory.length === 0 ? (
                <EmptyState
                  title="سابقه‌ای یافت نشد"
                  description="هنوز واگذاری ثبت‌شده‌ای برای این غرفه وجود ندارد."
                />
              ) : (
                <div className="space-y-3">
                  {leaseHistory.map((item, idx) => {
                    const isActive = item.status === 'active';
                    return (
                      <div
                        key={item.id || idx}
                        className={`p-4 rounded-xl border transition-all ${
                          isActive
                            ? 'border-primary/40 bg-primary/[0.02] shadow-xs'
                            : 'border-border/70 bg-card hover:bg-muted/20'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-border/50 pb-2.5 mb-3">
                          <div className="flex items-center gap-2">
                            <Badge
                              variant={isActive ? 'success' : 'secondary'}
                              className="text-[11px] font-semibold"
                            >
                              {isActive ? 'واگذاری جاری (فعال)' : 'پایان‌یافته / دوره گذشته'}
                            </Badge>
                            {item.contractNumber && (
                              <span className="text-[11px] font-tabular text-muted-foreground dir-ltr">
                                {item.contractNumber}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
                            <Calendar className="h-3.5 w-3.5 text-primary shrink-0" />
                            <span className="text-foreground font-bold">بازه زمانی اجاره:</span>
                            <span>از {formatJalaliDate(item.startDate)}</span>
                            <span>تا {formatJalaliDate(item.endDate)}</span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                          <div className="flex items-start gap-2">
                            <Building2 className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                            <div>
                              <span className="text-muted-foreground block text-[11px]">شرکت مستقر:</span>
                              <span className="font-bold text-foreground block">{item.companyName}</span>
                              {item.brandName && (
                                <span className="text-[11px] text-muted-foreground">برند: {item.brandName}</span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-start gap-2">
                            <User className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                            <div>
                              <span className="text-muted-foreground block text-[11px]">نام مدیر:</span>
                              <span className="font-semibold text-foreground">{item.ceoName || '-'}</span>
                            </div>
                          </div>

                          <div className="flex items-start gap-2">
                            <Phone className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                            <div>
                              <span className="text-muted-foreground block text-[11px]">شماره تلفن:</span>
                              <span className="font-semibold text-foreground font-tabular dir-ltr inline-block">
                                {formatPhoneNumber(item.managerPhone)}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-start gap-2">
                            <Store className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                            <div>
                              <span className="text-muted-foreground block text-[11px]">رویداد / نمایشگاه:</span>
                              <span className="font-medium text-foreground text-[11px] line-clamp-1">
                                {item.eventName || 'نمایشگاه بین‌المللی'}
                                {item.editionNumber ? ` (دوره ${toPersianDigits(item.editionNumber)})` : ''}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <DialogFooter className="pt-2">
              <Button variant="outline" size="sm" onClick={() => setSelectedHistoryBooth(null)}>
                بستن
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Booth Details Drawer */}
      <Sheet open={Boolean(viewingBooth)} onOpenChange={(open) => !open && setViewingBooth(null)}>
        <SheetContent side="left" className="flex flex-col justify-between gap-6">
          {viewingBooth && (() => {
            const hall = halls.find((h) => h.id === viewingBooth.hallId);
            return (
              <>
                <div className="space-y-5 overflow-y-auto pe-1">
                  <SheetHeader className="border-b border-border pb-4 pe-8">
                    <SheetTitle className="flex items-center gap-2">
                      <Store className="h-5 w-5 text-primary" />
                      <span>جزئیات غرفه {viewingBooth.name}</span>
                    </SheetTitle>
                    <SheetDescription>
                      اطلاعات کامل غرفه، سالن محل استقرار و مشخصات صاحب غرفه
                    </SheetDescription>
                  </SheetHeader>

                  <div className="space-y-3 text-sm">
                    <div className="flex items-center justify-between py-2 border-b border-border/60">
                      <span className="text-muted-foreground text-xs">نام غرفه</span>
                      <span className="font-semibold text-foreground">{viewingBooth.name}</span>
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-border/60">
                      <span className="text-muted-foreground text-xs">نام برند</span>
                      <span className="font-medium text-foreground">{viewingBooth.brandName || '-'}</span>
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-border/60">
                      <span className="text-muted-foreground text-xs">متراژ</span>
                      <span className="font-tabular font-medium">{toPersianDigits(viewingBooth.area)} متر مربع</span>
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-border/60">
                      <span className="text-muted-foreground text-xs">سالن</span>
                      <span className="font-medium text-foreground">{hall?.name || 'نامشخص'}</span>
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-border/60">
                      <span className="text-muted-foreground text-xs">وضعیت</span>
                      <Badge
                        variant={viewingBooth.status === 'active' ? 'outline' : 'destructive'}
                        className={viewingBooth.status === 'active' ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : ''}
                      >
                        {viewingBooth.status === 'active' ? 'فعال' : 'غیرفعال'}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-border/60">
                      <span className="text-muted-foreground text-xs">شرکت صاحب غرفه</span>
                      <span className="font-medium text-foreground">{viewingBooth.ownerCompany || 'بدون غرفه‌دار (خالی)'}</span>
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-border/60">
                      <span className="text-muted-foreground text-xs">نام مدیرعامل</span>
                      <span className="font-medium text-foreground">{viewingBooth.ownerCeoName || '-'}</span>
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-border/60">
                      <span className="text-muted-foreground text-xs">موبایل صاحب غرفه</span>
                      <span className="font-tabular dir-ltr inline-block font-medium">
                        {viewingBooth.ownerPhone ? formatPhoneNumber(viewingBooth.ownerPhone) : '-'}
                      </span>
                    </div>
                    {(viewingBooth.rentalStartDate || viewingBooth.rentalEndDate) && (
                      <div className="flex items-center justify-between py-2 border-b border-border/60">
                        <span className="text-muted-foreground text-xs">بازه اجاره</span>
                        <span className="font-tabular text-xs font-medium">
                          {viewingBooth.rentalStartDate ? formatJalaliDate(viewingBooth.rentalStartDate) : '-'} تا{' '}
                          {viewingBooth.rentalEndDate ? formatJalaliDate(viewingBooth.rentalEndDate) : '-'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <SheetFooter className="border-t border-border pt-4">
                  <Button variant="outline" onClick={() => setViewingBooth(null)}>
                    بستن
                  </Button>
                </SheetFooter>
              </>
            );
          })()}
        </SheetContent>
      </Sheet>
    </div>
  );
};
