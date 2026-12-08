import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { captureLead } from '@/mock/api/leads';
import { enqueueOfflineItem } from '@/mock/api/offline';
import { getMockDevSettings } from '@/mock/handlers';
import { listUnifiedExhibitorSpaces, UnifiedExhibitorSpace } from '@/mock/api/workspaces';
import { getSession } from '@/mock/api/auth';
import { BadgeType } from '@/mock/types';
import { useToast } from '@/components/ui/use-toast';
import { Link } from 'react-router-dom';
import { QrCode, Smartphone, AlertCircle, CheckCircle2, History, Camera, UserPlus, RotateCcw, Lock } from 'lucide-react';
import { getExhibitorPlanStatus } from '@/mock/api/packages';
import { toPersianDigits, formatJalaliDate } from '@/lib/formatters';

export const CaptureLeadPage: React.FC = () => {
  const session = getSession();
  const { toast } = useToast();

  const exhibitorId = session?.activeRole === 'rep'
    ? session.user.ownerId || 'exh-1'
    : session?.user.id || 'exh-1';

  const planStatus = getExhibitorPlanStatus(exhibitorId);

  const [inputMode, setInputMode] = useState<'qr' | 'manual'>('qr');
  const [qrCode, setQrCode] = useState('');
  const [phone, setPhone] = useState('');
  const [leadName, setLeadName] = useState('');
  const [badge, setBadge] = useState<BadgeType | ''>(''); // MANDATORY!
  const [spaceId, setSpaceId] = useState<string>('');
  const [notes, setNotes] = useState('');

  const [spaces, setSpaces] = useState<UnifiedExhibitorSpace[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [duplicateHistory, setDuplicateHistory] = useState<{
    message: string;
    scanHistory: { date: string; eventOrWorkspaceTitle: string; repName: string }[];
  } | null>(null);

  useEffect(() => {
    listUnifiedExhibitorSpaces(exhibitorId, session?.user.phone || '')
      .then((loadedSpaces) => {
        setSpaces(loadedSpaces);
        // Default to the last assigned booth (most recently assigned booth)
        const assignedBooths = loadedSpaces.filter((sp) => sp.type === 'booth');
        if (assignedBooths.length > 0) {
          const lastBooth = assignedBooths[assignedBooths.length - 1];
          setSpaceId((prev) => (prev ? prev : lastBooth.id));
        }
      })
      .catch(console.error);
  }, [exhibitorId, session?.user.phone]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDuplicateHistory(null);

    if (planStatus.canAccessReportsAndBadges && !badge) {
      toast({
        title: 'انتخاب اولویت الزامی است',
        description: 'طبق قاعده سیستم، حتماً باید یکی از گزینه‌های داغ، گرم یا سرد را مشخص کنید.',
        variant: 'destructive',
      });
      return;
    }

    if (inputMode === 'qr' && !qrCode.trim()) {
      toast({
        title: 'کد QR وارد نشده است',
        description: 'لطفاً کد QR شرکت‌کننده را اسکن یا وارد نمایید.',
        variant: 'destructive',
      });
      return;
    }

    if (inputMode === 'manual' && !phone.trim()) {
      toast({
        title: 'شماره موبایل الزامی است',
        description: 'شماره موبایل شرکت‌کننده را وارد کنید.',
        variant: 'destructive',
      });
      return;
    }

    const isOffline = getMockDevSettings().isSimulatedOffline || !navigator.onLine;

    const payload = {
      qrCode: inputMode === 'qr' ? qrCode.trim() : undefined,
      phone: inputMode === 'manual' ? phone.trim() : undefined,
      leadName: leadName.trim() || undefined,
      badge: (badge || 'warm') as BadgeType,
      boothId: spaceId && spaceId !== 'none' && spaceId.startsWith('booth') ? spaceId : undefined,
      workspaceId: spaceId && spaceId !== 'none' && spaceId.startsWith('ws') ? spaceId : undefined,
      notes: notes.trim() || undefined,
    };

    if (isOffline) {
      // Offline queue rule (FR-001, FR-005 in 011)
      enqueueOfflineItem('create_lead', {
        ownerExhibitorId: exhibitorId,
        input: payload,
      });

      toast({
        title: 'ثبت آفلاین شد، دوباره اسکن نکنید',
        description: 'اطلاعات در دستگاه ذخیره شد و پس از اتصال اینترنت خودکار همگام خواهد شد.',
        variant: 'default',
      });

      resetForm();
      return;
    }

    setIsLoading(true);
    try {
      const res = await captureLead(exhibitorId, payload);

      if (res.isDuplicate) {
        setDuplicateHistory({
          message: res.message,
          scanHistory: res.lead.scanHistory,
        });
        toast({
          title: 'شرکت‌کننده تکراری است',
          description: res.message,
          variant: 'default',
        });
      } else {
        toast({
          title: 'لید با موفقیت ثبت شد',
          description: res.message,
          variant: 'success',
        });
        resetForm();
      }
    } catch (err: unknown) {
      toast({
        title: 'خطا در ثبت لید',
        description: err instanceof Error ? err.message : 'خطای سرور',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setQrCode('');
    setPhone('');
    setLeadName('');
    setBadge('');
    setNotes('');
  };

  const badgeOptions: {
    value: BadgeType;
    label: string;
    hint: string;
    active: string;
    radioBorder: string;
    radioDot: string;
  }[] = [
      {
        value: 'hot',
        label: 'داغ (Hot Lead)',
        hint: 'علاقه‌مند به خرید فوری و آماده قرارداد',
        active: 'border-rose-500 bg-rose-50/40 dark:bg-rose-950/20 ring-1 ring-rose-500/20 shadow-xs',
        radioBorder: 'border-rose-500',
        radioDot: 'bg-rose-500',
      },
      {
        value: 'warm',
        label: 'گرم (Warm Lead)',
        hint: 'علاقه‌مند، نیازمند مشاوره و پیگیری بعدی',
        active: 'border-amber-500 bg-amber-50/40 dark:bg-amber-950/20 ring-1 ring-amber-500/20 shadow-xs',
        radioBorder: 'border-amber-500',
        radioDot: 'bg-amber-500',
      },
      {
        value: 'cold',
        label: 'سرد (Cold Lead)',
        hint: 'بازدیدکننده عمومی، بدون نیاز فوری',
        active: 'border-cyan-500 bg-cyan-50/40 dark:bg-cyan-950/20 ring-1 ring-cyan-500/20 shadow-xs',
        radioBorder: 'border-cyan-500',
        radioDot: 'bg-cyan-500',
      },
    ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="اسکن و ثبت لید جدید"
        description="ثبت مشخصات بازدیدکنندگان غرفه از طریق QR کارت، QR سایت یا شماره موبایل."
      />

      {duplicateHistory && (
        <div
          role="region"
          aria-label="تاریخچه اسکن تکراری"
          className="p-4 bg-muted/40 border border-chart-4/40 rounded-card space-y-2 text-xs"
        >
          <div className="flex items-center gap-2 font-semibold text-warning">
            <History className="h-4 w-4" />
            <span>{duplicateHistory.message}</span>
          </div>
          <div className="pt-2 border-t border-border/60">
            <span className="text-muted-foreground block mb-1">سوابق اسکن قبلی این شخص:</span>
            <ul className="space-y-1 list-disc list-inside text-muted-foreground">
              {duplicateHistory.scanHistory.map((h, i) => (
                <li key={i}>
                  در تاریخ {formatJalaliDate(h.date, { includeTime: true })} توسط «{h.repName}» در «{h.eventOrWorkspaceTitle}»
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <form id="lead-form" onSubmit={handleSubmit} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card className="rounded-2xl border-border/80 shadow-card">
          <CardHeader className="flex-row items-center justify-between gap-3 space-y-0 border-b border-border/60 pb-4">
            <CardTitle className="text-base font-bold">اطلاعات بازدیدکننده</CardTitle>
            <div className="flex items-center gap-1 rounded-xl bg-muted/80 p-1" role="group" aria-label="روش ورود اطلاعات">
              <button
                type="button"
                onClick={() => setInputMode('qr')}
                aria-pressed={inputMode === 'qr'}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all ${inputMode === 'qr' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                  }`}
              >
                اسکن QR
              </button>
              <button
                type="button"
                onClick={() => setInputMode('manual')}
                aria-pressed={inputMode === 'manual'}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all ${inputMode === 'manual' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                  }`}
              >
                ورود دستی
              </button>
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            {inputMode === 'qr' ? (
              <div className="space-y-2">
                <Label htmlFor="lead-qr-input" required>کد QR کارت</Label>
                <div className="flex gap-2">
                  <Input
                    id="lead-qr-input"
                    value={qrCode}
                    onChange={(e) => setQrCode(e.target.value)}
                    placeholder="QR-PARTICIPANT-001"
                    className="flex-1"
                    required
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const randomPart = Math.floor(Math.random() * 50) + 1;
                      setQrCode(`QR-PARTICIPANT-${randomPart.toString().padStart(3, '0')}`);
                    }}
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    اسکن
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">کد را وارد کن یا با دوربین کارت بازدیدکننده را اسکن کن.</p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="manual-phone" required>شماره موبایل</Label>
                  <Input
                    id="manual-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="off"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="09xxxxxxxxx"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="manual-name">نام و نام خانوادگی</Label>
                  <Input
                    id="manual-name"
                    value={leadName}
                    onChange={(e) => setLeadName(e.target.value)}
                    placeholder="مثال: رضا شریفی"
                  />
                </div>
              </div>
            )}

            {/* اولویت لید */}
            {planStatus.canAccessReportsAndBadges ? (
              <div className="space-y-2.5 pt-2 border-t border-border/60">
                <div className="flex items-center justify-between">
                  <Label required>اولویت لید</Label>
                  <span className="text-xs text-muted-foreground">انتخاب اولویت لید الزامی است</span>
                </div>
                {/* ۳ باکس اولویت */}
                <div role="radiogroup" aria-label="برچسب لید" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {badgeOptions.map((o) => {
                    const isChecked = badge === o.value;
                    return (
                      <button
                        key={o.value}
                        type="button"
                        role="radio"
                        aria-checked={isChecked}
                        onClick={() => setBadge(o.value)}
                        className={`flex items-center justify-center gap-2.5 rounded-xl border py-3 px-3 text-center transition-all duration-200 cursor-pointer ${isChecked
                            ? o.active
                            : 'border-border/80 bg-white dark:bg-card hover:bg-muted/40 hover:border-border'
                          }`}
                      >
                        <div
                          className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border-2 transition-all ${isChecked
                              ? `${o.radioBorder} bg-white dark:bg-card`
                              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-card'
                            }`}
                          aria-hidden="true"
                        >
                          {isChecked && (
                            <span className={`h-2.5 w-2.5 rounded-full ${o.radioDot}`} />
                          )}
                        </div>
                        <span className="text-sm font-bold text-foreground whitespace-nowrap">{o.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* توضیح در یک خط زیر باکس‌ها */}
                <div className="text-xs text-muted-foreground pt-1">
                  {badge ? (
                    <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-border/70 bg-muted/30">
                      <span className="font-bold text-foreground">
                        {badge === 'hot' ? 'داغ:' : badge === 'warm' ? 'گرم:' : 'سرد:'}
                      </span>
                      <span className="text-foreground/90 font-medium">
                        {badgeOptions.find((o) => o.value === badge)?.hint}
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-border/40 bg-muted/20 text-[11px] leading-normal">
                      <span><strong className="text-foreground font-semibold">داغ:</strong> علاقه‌مند به خرید فوری و آماده قرارداد</span>
                      <span className="hidden sm:inline text-border">•</span>
                      <span><strong className="text-foreground font-semibold">گرم:</strong> نیازمند مشاوره و پیگیری بعدی</span>
                      <span className="hidden sm:inline text-border">•</span>
                      <span><strong className="text-foreground font-semibold">سرد:</strong> بازدیدکننده عمومی بدون نیاز فوری</span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/20 p-3.5 text-xs">
                <div className="flex items-start gap-2.5 text-amber-900 dark:text-amber-200">
                  <Lock className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <div>
                    <p className="font-semibold">برچسب‌گذاری داغ، گرم و سرد قفل است</p>
                    <p className="text-amber-800/85 dark:text-amber-300/85 mt-0.5">
                      مهلت ۳ روزه آزمایشی شما به پایان رسیده است. بدون بسته پرو همچنان می‌توانید لید ثبت کنید.
                    </p>
                  </div>
                </div>
                {session?.activeRole !== 'rep' && (
                  <Link to="/quota/packages" className="shrink-0">
                    <Button type="button" size="sm" variant="outline" className="h-8 text-xs border-amber-300 dark:border-amber-700">
                      خرید بسته پرو
                    </Button>
                  </Link>
                )}
              </div>
            )}

            <div className="space-y-2 pt-2 border-t border-border/60">
              <Label htmlFor="lead-notes">یادداشت</Label>
              <Textarea
                id="lead-notes"
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="خلاصه گفتگو، محصول مورد علاقه، زمان تماس…"
              />
              <p className="text-sm text-muted-foreground">این یادداشت فقط برای خودت و سایر ثبت‌کنندگان غرفه دیده می‌شود.</p>
            </div>

            {/* دو باتن زیر فرم */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-border/60">
              <Button
                type="button"
                variant="outline"
                onClick={resetForm}
                disabled={isLoading}
                className="gap-2 font-medium"
              >
                <RotateCcw className="h-4 w-4 text-muted-foreground" />
                <span>پاک کردن فرم</span>
              </Button>
              <Button
                type="submit"
                isLoading={isLoading}
                className="gap-2 font-bold px-6"
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>ثبت لید</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card className="rounded-2xl border-border/80 shadow-card">
            <CardHeader className="border-b border-border/60 pb-3">
              <CardTitle className="text-base font-bold">غرفه یا فضای کاری</CardTitle>
              <CardDescription className="text-xs">انتساب لید به غرفه مشخص (اختیاری)</CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <Label htmlFor="space-select" className="sr-only">غرفه یا فضای کاری</Label>
              <Select value={spaceId} onValueChange={setSpaceId}>
                <SelectTrigger id="space-select" className="h-10 rounded-xl border-border bg-white dark:bg-card">
                  <SelectValue placeholder="انتخاب غرفه یا فضا" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">بدون تعیین غرفه</SelectItem>
                  {spaces.map((sp) => (
                    <SelectItem key={sp.id} value={sp.id}>
                      {sp.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  );
};
