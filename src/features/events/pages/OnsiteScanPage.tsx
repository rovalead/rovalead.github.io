import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PageSkeleton } from '@/components/PageSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { useToast } from '@/components/ui/use-toast';
import { listEvents } from '@/mock/api/events';
import { listProvinces } from '@/mock/api/provinces';
import {
  registerOnsiteParticipant,
  lookupParticipantByPhone,
} from '@/mock/api/attendees';
import { Event, Province } from '@/mock/types';
import { normalizeDigits } from '@/lib/formatters';
import {
  UserCheck,
  Calendar,
  AlertCircle,
  RotateCcw,
  QrCode,
  Printer,
  ListFilter,
  CreditCard,
  User,
  Sparkles,
} from 'lucide-react';

export const OnsiteScanPage: React.FC = () => {
  const navigate = useNavigate();
  const { eventId: urlEventId } = useParams<{ eventId?: string }>();
  const [searchParams] = useSearchParams();
  const initialEventId = urlEventId || searchParams.get('eventId') || '';

  const { toast } = useToast();

  const [events, setEvents] = useState<Event[]>([]);
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>(initialEventId);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form Fields: Mobile, Name, Family, Province, City, Card QR
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [family, setFamily] = useState('');
  const [provinceId, setProvinceId] = useState('');
  const [city, setCity] = useState('');
  const [qrCode, setQrCode] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAutoFilling, setIsAutoFilling] = useState(false);
  const qrPreviewRef = useRef<HTMLDivElement | null>(null);

  const isSubmittingRef = useRef(false);
  isSubmittingRef.current = isSubmitting;

  // Auto-generate unique QR code from visitor phone above
  useEffect(() => {
    const cleanPhone = normalizeDigits(phone).replace(/\D/g, '');
    if (/^09\d{9}$/.test(cleanPhone)) {
      setQrCode(`CARD-QR-${cleanPhone.slice(-4)}-${cleanPhone.slice(2, 5)}`);
    } else {
      setQrCode('');
    }
  }, [phone]);

  // Real scannable QR payload that updates whenever any form field changes
  const qrPayload = useMemo(() => {
    if (!qrCode.trim()) return '';
    const cleanPhone = normalizeDigits(phone).replace(/\D/g, '');
    const provinceName = provinces.find((p) => p.id === provinceId)?.name || '';
    const eventTitle = events.find((ev) => ev.id === selectedEventId)?.title || '';
    return JSON.stringify({
      code: qrCode.trim(),
      phone: cleanPhone,
      name: `${name.trim()} ${family.trim()}`.trim() || undefined,
      province: provinceName || undefined,
      city: city.trim() || undefined,
      event: eventTitle || undefined,
    });
  }, [qrCode, phone, name, family, provinceId, city, selectedEventId, provinces, events]);

  const handlePrintQr = () => {
    if (!qrCode.trim()) return;
    const svgHtml = qrPreviewRef.current?.querySelector('svg')?.outerHTML || '';
    const fullName = `${name.trim()} ${family.trim()}`.trim() || 'بازدیدکننده نمایشگاه';
    const eventTitle = events.find((ev) => ev.id === selectedEventId)?.title || 'رویداد نمایشگاهی';
    const printWin = window.open('', '_blank', 'width=420,height=520');
    if (!printWin) {
      window.print();
      return;
    }
    printWin.document.write(`
      <!doctype html>
      <html lang="fa" dir="rtl">
        <head>
          <meta charset="utf-8" />
          <title>چاپ کارت ورود - ${qrCode}</title>
          <style>
            body { font-family: Tahoma, Arial, sans-serif; margin: 0; padding: 24px; display: flex; justify-content: center; background: #fff; color: #111; }
            .card { border: 1.5px solid #e5e7eb; border-radius: 16px; padding: 24px; text-align: center; width: 280px; }
            .event { font-size: 12px; color: #6b7280; margin-bottom: 8px; }
            .name { font-size: 16px; font-weight: bold; margin-bottom: 4px; }
            .phone { font-size: 13px; color: #374151; direction: ltr; margin-bottom: 16px; }
            .qr { display: flex; justify-content: center; margin: 12px 0; }
            .code { font-family: monospace; font-size: 12px; color: #374151; margin-top: 8px; }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="event">${eventTitle}</div>
            <div class="name">${fullName}</div>
            ${phone.trim() ? `<div class="phone">${phone.trim()}</div>` : ''}
            <div class="qr">${svgHtml}</div>
            <div class="code">${qrCode}</div>
          </div>
          <script>window.onload = function() { window.print(); window.close(); };</script>
        </body>
      </html>
    `);
    printWin.document.close();
  };

  // Load events and provinces, and sync with query param
  useEffect(() => {
    const init = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const [eventsData, provsData] = await Promise.all([listEvents(), listProvinces()]);
        setEvents(eventsData);
        setProvinces(provsData);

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

  const currentEvent = useMemo(() => {
    return events.find((e) => e.id === selectedEventId);
  }, [events, selectedEventId]);

  const isEventStarted = currentEvent?.status === 'started';

  // Fast auto-fill when phone number reaches 11 digits
  const handlePhoneChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    setPhone(rawVal);
    const clean = normalizeDigits(rawVal).replace(/\D/g, '');
    if (/^09\d{9}$/.test(clean)) {
      setIsAutoFilling(true);
      try {
        const existingUser = await lookupParticipantByPhone(clean);
        if (existingUser) {
          if (existingUser.name && !name) setName(existingUser.name);
          if (existingUser.family && !family) setFamily(existingUser.family);
          if (existingUser.provinceId && !provinceId) setProvinceId(existingUser.provinceId);
          if (existingUser.city && !city) setCity(existingUser.city);
          if (existingUser.qrCode && !qrCode) setQrCode(existingUser.qrCode);
          toast({
            title: 'اطلاعات کاربر موجود بارگذاری شد',
            description: `${existingUser.name} ${existingUser.family || ''}`.trim(),
            variant: 'default',
          });
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsAutoFilling(false);
      }
    }
  };

  const resetForm = () => {
    setPhone('');
    setName('');
    setFamily('');
    setProvinceId('');
    setCity('');
    setQrCode('');
  };

  // Submit Handler: Register user details + bind QR card + enter event
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEventId) {
      toast({
        title: 'رویداد انتخاب نشده است',
        description: 'لطفاً ابتدا رویداد نمایشگاهی مورد نظر را انتخاب کنید.',
        variant: 'destructive',
      });
      return;
    }

    if (!isEventStarted) {
      toast({
        title: 'رویداد در حال برگزاری نیست',
        description: 'ثبت‌نام و اسکن ورودی فقط برای رویدادهای شروع‌شده امکان‌پذیر است.',
        variant: 'destructive',
      });
      return;
    }

    const cleanPhone = normalizeDigits(phone).replace(/\D/g, '');
    if (!/^09\d{9}$/.test(cleanPhone)) {
      toast({
        title: 'شماره موبایل نامعتبر است',
        description: 'شماره موبایل باید ۱۱ رقم بوده و با ۰۹ شروع شود.',
        variant: 'destructive',
      });
      return;
    }

    if (!qrCode.trim()) {
      toast({
        title: 'کد QR کارت وارد نشده است',
        description: 'لطفاً کد QR کارت را وارد یا اسکن کنید تا به این کاربر متصل شود.',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await registerOnsiteParticipant(selectedEventId, {
        phone: cleanPhone,
        name: name.trim(),
        family: family.trim(),
        provinceId: provinceId || undefined,
        city: city.trim() || undefined,
        qrCode: qrCode.trim(),
      });

      if (res.isDuplicate) {
        toast({
          title: 'حضور قبلاً ثبت شده است',
          description: res.message,
          variant: 'default',
        });
      } else {
        toast({
          title: 'ثبت‌نام و ورود موفق',
          description: `${res.attendee.participantName} به لیست حاضران افزوده شد و کارت به وی متصل گردید.`,
          variant: 'success',
        });
        resetForm();
      }
    } catch (err: unknown) {
      toast({
        title: 'خطا در ثبت ورودی',
        description: err instanceof Error ? err.message : 'خطای سرور',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const sampleQrs = ['CARD-QR-0006', 'CARD-QR-0007', 'CARD-QR-0008', 'CARD-QR-0009', 'CARD-QR-0010'];

  if (isLoading) {
    return <PageSkeleton type="form" />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="ثبت‌نام بازدیدکنندگان نمایشگاه"
        description="میز پذیرش ورودی نمایشگاه: ثبت مشخصات بازدیدکننده، استان و شهر و صدور کارت ورود (QR)."
        breadcrumbs={[
          { label: 'خانه', href: '/' },
          { label: 'داشبورد سوپرادمین', href: '/admin/dashboard' },
          { label: 'ثبت‌نام' },
        ]}
        actions={
          <Button
            variant="outline"
            onClick={() => navigate(`/admin/attendees${selectedEventId ? `?eventId=${selectedEventId}` : ''}`)}
            className="gap-2 rounded-xl text-xs font-semibold"
          >
            <ListFilter className="h-4 w-4" />
            <span>مشاهده آمار و لیست حاضران</span>
          </Button>
        }
      />

      {/* Event Selection (Styled exactly like Exhibitor Space filter) */}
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
              navigate(`/admin/onsite-scan?eventId=${val}`, { replace: true });
            }}
          >
            <SelectTrigger className="w-full sm:w-80 md:w-96 h-9 text-xs bg-card">
              <SelectValue placeholder="انتخاب رویداد نمایشگاهی..." />
            </SelectTrigger>
            <SelectContent>
              {events.map((ev) => (
                <SelectItem key={ev.id} value={ev.id}>
                  {ev.title} ({ev.status === 'started' ? 'شروع‌شده / در حال برگزاری' : ev.status === 'not_started' ? 'شروع‌نشده' : 'پیش‌نویس'})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Unified Registration & QR Binding Form (FR-016 & User Request: Fill details first, then scan QR) */}
      <form onSubmit={handleSubmit}>
        <Card className="rounded-2xl border-border/80 shadow-card">
          <CardHeader className="border-b border-border/60 pb-3">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <User className="h-5 w-5 text-primary" />
              <span>ثبت مشخصات بازدیدکننده</span>
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-6 pt-5">
            {!isEventStarted && (
              <div className="p-4 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/60 rounded-xl text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>این ایونت هنوز شروع نشده است. ثبت‌نام و اسکن ورودی فقط در زمان برگزاری رویداد فعال است.</span>
              </div>
            )}

            {/* بخش ۱: اطلاعات هویتی و مکانی بازدیدکننده */}
            <div className="space-y-4">
              <div className="text-xs font-bold text-muted-foreground uppercase tracking-wide">
                ۱. مشخصات بازدیدکننده
              </div>

              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="onsite-phone" required className="text-xs font-semibold">
                    شماره موبایل
                  </Label>
                  <Input
                    id="onsite-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="off"
                    dir="ltr"
                    value={phone}
                    onChange={handlePhoneChange}
                    placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                    className="h-10 text-xs font-tabular rounded-xl"
                    disabled={isSubmitting || !isEventStarted}
                    required
                  />
                  {isAutoFilling && (
                    <span className="text-[11px] text-primary flex items-center gap-1">
                      <Sparkles className="h-3 w-3 animate-spin" /> در حال بازیابی اطلاعات...
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="onsite-name" className="text-xs font-semibold">
                    نام (اختیاری)
                  </Label>
                  <Input
                    id="onsite-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: علی"
                    className="h-10 text-xs rounded-xl"
                    disabled={isSubmitting || !isEventStarted}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="onsite-family" className="text-xs font-semibold">
                    نام خانوادگی (اختیاری)
                  </Label>
                  <Input
                    id="onsite-family"
                    value={family}
                    onChange={(e) => setFamily(e.target.value)}
                    placeholder="مثال: کاظمی"
                    className="h-10 text-xs rounded-xl"
                    disabled={isSubmitting || !isEventStarted}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="onsite-province" className="text-xs font-semibold">
                    استان
                  </Label>
                  <Select
                    value={provinceId}
                    onValueChange={setProvinceId}
                    disabled={isSubmitting || !isEventStarted}
                  >
                    <SelectTrigger id="onsite-province" className="h-10 text-xs rounded-xl bg-card">
                      <SelectValue placeholder="انتخاب استان..." />
                    </SelectTrigger>
                    <SelectContent>
                      {provinces.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="onsite-city" className="text-xs font-semibold">
                    شهر
                  </Label>
                  <Input
                    id="onsite-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="مثال: تبریز"
                    className="h-10 text-xs rounded-xl"
                    disabled={isSubmitting || !isEventStarted}
                  />
                </div>
              </div>
            </div>

            {/* بخش ۲: تولید خودکار و چاپ کارت QR برای این کاربر */}
            <div className="space-y-3 pt-4 border-t border-border/60">
              <div className="text-xs font-bold text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                <QrCode className="h-4 w-4 text-primary" />
                <span>۲. کارت ورودی (QR)</span>
              </div>

              {qrCode.trim() ? (
                <div
                  ref={qrPreviewRef}
                  className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-xl border border-border/80 bg-muted/20 p-4"
                >
                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    <div className="rounded-lg bg-white p-2.5 border border-border/60 shrink-0">
                      <QRCodeSVG value={qrPayload} size={104} />
                    </div>
                    <div className="space-y-1 text-center sm:text-start">
                      <p className="text-xs font-semibold text-foreground">پیش‌نمایش کارت QR آماده چاپ</p>
                      <p className="text-xs font-mono text-muted-foreground dir-ltr">{qrCode.trim()}</p>
                      {(name.trim() || family.trim()) && (
                        <p className="text-xs text-foreground/80">
                          {`${name.trim()} ${family.trim()}`.trim()}
                        </p>
                      )}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 px-5 gap-2 rounded-xl text-xs shrink-0"
                    disabled={isSubmitting || !isEventStarted}
                    onClick={handlePrintQr}
                  >
                    <Printer className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>چاپ</span>
                  </Button>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-border/80 bg-muted/10 px-4 py-5 text-center text-xs text-muted-foreground">
                  با وارد کردن شماره موبایل بازدیدکننده در بخش بالا، کد QR کارت ورودی به‌صورت خودکار تولید می‌شود.
                </div>
              )}
            </div>

            {/* دکمه‌های اقدام زیر فرم */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-border/60">
              <Button
                type="button"
                variant="outline"
                onClick={resetForm}
                disabled={isSubmitting}
                className="gap-2 font-medium h-10 px-4 rounded-xl text-xs"
              >
                <RotateCcw className="h-4 w-4 text-muted-foreground" />
                <span>پاک کردن فرم</span>
              </Button>
              <Button
                type="submit"
                isLoading={isSubmitting}
                disabled={!isEventStarted}
                className="gap-2 font-bold px-6 h-10 rounded-xl text-xs"
              >
                <UserCheck className="h-4 w-4" aria-hidden="true" />
                <span>ثبت‌نام و ورود به نمایشگاه</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
};
