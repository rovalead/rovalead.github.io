import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { PageSkeleton } from '@/components/PageSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { useToast } from '@/components/ui/use-toast';
import { getSession } from '@/mock/api/auth';
import { getFollowupSettings, updateFollowupSettings } from '@/mock/api/followup';
import { getSmsSettings, updateSmsSettings } from '@/mock/api/sms';
import { FollowupTimeUnit } from '@/mock/types';
import { Clock, MessageSquare, Bell, Save, AlertCircle } from 'lucide-react';

export const ExhibitorSettingsPage: React.FC = () => {
  const session = getSession();
  const { toast } = useToast();

  const exhibitorId = session?.user.id || 'exh-1';

  // Followup Deadline States (Feature 009 FR-005, FR-005b, FR-009)
  const [hotValue, setHotValue] = useState<string>('12');
  const [hotUnit, setHotUnit] = useState<FollowupTimeUnit>('hour');
  const [warmValue, setWarmValue] = useState<string>('24');
  const [warmUnit, setWarmUnit] = useState<FollowupTimeUnit>('hour');
  const [coldValue, setColdValue] = useState<string>('48');
  const [coldUnit, setColdUnit] = useState<FollowupTimeUnit>('hour');
  const [isAlertEnabled, setIsAlertEnabled] = useState(true);

  // Empty deadline confirmation modal state (FR-009b)
  const [emptyModalOpen, setEmptyModalOpen] = useState(false);
  const [emptyBadgesList, setEmptyBadgesList] = useState<string[]>([]);

  const [isWelcomeEnabled, setIsWelcomeEnabled] = useState(false);
  const [isVisitInviteEnabled, setIsVisitInviteEnabled] = useState(false);
  const [isPanelConnected, setIsPanelConnected] = useState(false);
  const [panelProvider, setPanelProvider] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [senderLine, setSenderLine] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isSavingFollowup, setIsSavingFollowup] = useState(false);
  const [isSavingSms, setIsSavingSms] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [fData, sData] = await Promise.all([
        getFollowupSettings(exhibitorId),
        getSmsSettings(exhibitorId),
      ]);

      setHotValue(
        fData.hotValue !== undefined
          ? String(fData.hotValue)
          : fData.hotHours !== undefined
          ? String(fData.hotHours)
          : ''
      );
      setHotUnit(fData.hotUnit || 'hour');

      setWarmValue(
        fData.warmValue !== undefined
          ? String(fData.warmValue)
          : fData.warmHours !== undefined
          ? String(fData.warmHours)
          : ''
      );
      setWarmUnit(fData.warmUnit || 'hour');

      setColdValue(
        fData.coldValue !== undefined
          ? String(fData.coldValue)
          : fData.coldHours !== undefined
          ? String(fData.coldHours)
          : ''
      );
      setColdUnit(fData.coldUnit || 'hour');

      setIsAlertEnabled(fData.isAlertEnabled);

      setIsWelcomeEnabled(sData.isWelcomeEnabled);
      setIsVisitInviteEnabled(Boolean(sData.isVisitInviteEnabled));
      setIsPanelConnected(sData.isPanelConnected);
      setPanelProvider(sData.panelProvider || '');
      setApiKey(sData.apiKey || '');
      setSenderLine(sData.senderLine || '');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت تنظیمات');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveFollowup = async (e: React.FormEvent) => {
    e.preventDefault();

    const emptyBadges: string[] = [];
    const hVal = hotValue.trim() !== '' ? Number(hotValue) : undefined;
    const wVal = warmValue.trim() !== '' ? Number(warmValue) : undefined;
    const cVal = coldValue.trim() !== '' ? Number(coldValue) : undefined;

    if (hVal === undefined || isNaN(hVal) || hVal <= 0) emptyBadges.push('داغ (Hot)');
    if (wVal === undefined || isNaN(wVal) || wVal <= 0) emptyBadges.push('گرم (Warm)');
    if (cVal === undefined || isNaN(cVal) || cVal <= 0) emptyBadges.push('سرد (Cold)');

    // FR-009b: If one or more deadlines are empty, open confirmation modal
    if (emptyBadges.length > 0) {
      setEmptyBadgesList(emptyBadges);
      setEmptyModalOpen(true);
      return;
    }

    await executeSaveFollowup(hVal, wVal, cVal);
  };

  const executeSaveFollowup = async (
    hVal: number | undefined,
    wVal: number | undefined,
    cVal: number | undefined
  ) => {
    setIsSavingFollowup(true);
    try {
      await updateFollowupSettings(exhibitorId, {
        hotValue: hVal,
        hotUnit,
        warmValue: wVal,
        warmUnit,
        coldValue: cVal,
        coldUnit,
        isAlertEnabled,
      });
      toast({
        title: 'تنظیمات پیگیری ذخیره شد',
        description: 'مهلت‌های زمان پیگیری با موفقیت اعمال گردید.',
        variant: 'success',
      });
      setEmptyModalOpen(false);
    } catch (err: unknown) {
      toast({
        title: 'خطا در ذخیره',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    } finally {
      setIsSavingFollowup(false);
    }
  };

  const handleSaveSms = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSms(true);
    try {
      await updateSmsSettings(exhibitorId, {
        isWelcomeEnabled,
        isVisitInviteEnabled,
        isPanelConnected,
        panelProvider,
        apiKey,
        senderLine,
      });
      toast({
        title: 'تنظیمات پیامک ذخیره شد',
        description: 'اتصال پنل و تنظیمات پیامک با موفقیت ذخیره گردید.',
        variant: 'success',
      });
    } catch (err: unknown) {
      toast({
        title: 'خطا در ذخیره',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    } finally {
      setIsSavingSms(false);
    }
  };

  if (isLoading) {
    return <PageSkeleton type="form" />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadData} />;
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <PageHeader
        title="تنظیمات زمان پیگیری و پیامک"
        description="پیکربندی مهلت‌های پیگیری و اتصال پنل پیامک غرفه."
        breadcrumbs={[
          { label: 'خانه', href: '/' },
          { label: 'تنظیمات' },
        ]}
      />

      {/* Followup Deadline Settings (Spec 009) */}
      <Card className="rounded-2xl border-border/80 shadow-card">
        <CardHeader className="border-b border-border/60 pb-3">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary" />
            <span>مهلت زمان پیگیری لیدها</span>
          </CardTitle>
          <CardDescription className="text-xs">
            مدت زمانی (به ساعت یا روز) که پس از ثبت لید، فرصت پیگیری وجود دارد. هر سطح اولویت واحد خودش را دارد و خالی گذاشتن آن نیز مجاز است.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-5">
          <form onSubmit={handleSaveFollowup} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Hot Badge */}
              <div className="space-y-1.5 p-4 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-transparent">
                <div className="flex items-center justify-between">
                  <Label htmlFor="hot-value" className="text-rose-600 dark:text-rose-400 font-normal text-xs">
                    داغ (Hot)
                  </Label>
                  <span className="text-[10px] text-muted-foreground font-tabular">
                    پیش‌فرض: ۱۲ ساعت
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <Input
                    id="hot-value"
                    type="number"
                    min="1"
                    placeholder="بدون مهلت"
                    value={hotValue}
                    onChange={(e) => setHotValue(e.target.value)}
                    className="h-10 rounded-xl text-center font-bold font-tabular bg-card flex-1"
                  />
                  <Select value={hotUnit} onValueChange={(val: FollowupTimeUnit) => setHotUnit(val)}>
                    <SelectTrigger className="w-24 h-10 text-xs rounded-xl shrink-0 bg-card border-border/80">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hour">ساعت</SelectItem>
                      <SelectItem value="day">روز</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Warm Badge */}
              <div className="space-y-1.5 p-4 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-transparent">
                <div className="flex items-center justify-between">
                  <Label htmlFor="warm-value" className="text-amber-600 dark:text-amber-400 font-normal text-xs">
                    گرم (Warm)
                  </Label>
                  <span className="text-[10px] text-muted-foreground font-tabular">
                    پیش‌فرض: ۲۴ ساعت
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <Input
                    id="warm-value"
                    type="number"
                    min="1"
                    placeholder="بدون مهلت"
                    value={warmValue}
                    onChange={(e) => setWarmValue(e.target.value)}
                    className="h-10 rounded-xl text-center font-bold font-tabular bg-card flex-1"
                  />
                  <Select value={warmUnit} onValueChange={(val: FollowupTimeUnit) => setWarmUnit(val)}>
                    <SelectTrigger className="w-24 h-10 text-xs rounded-xl shrink-0 bg-card border-border/80">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hour">ساعت</SelectItem>
                      <SelectItem value="day">روز</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Cold Badge */}
              <div className="space-y-1.5 p-4 rounded-xl border border-cyan-200 dark:border-cyan-900/60 bg-transparent">
                <div className="flex items-center justify-between">
                  <Label htmlFor="cold-value" className="text-cyan-600 dark:text-cyan-400 font-normal text-xs">
                    سرد (Cold)
                  </Label>
                  <span className="text-[10px] text-muted-foreground font-tabular">
                    پیش‌فرض: ۴۸ ساعت
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <Input
                    id="cold-value"
                    type="number"
                    min="1"
                    placeholder="بدون مهلت"
                    value={coldValue}
                    onChange={(e) => setColdValue(e.target.value)}
                    className="h-10 rounded-xl text-center font-bold font-tabular bg-card flex-1"
                  />
                  <Select value={coldUnit} onValueChange={(val: FollowupTimeUnit) => setColdUnit(val)}>
                    <SelectTrigger className="w-24 h-10 text-xs rounded-xl shrink-0 bg-card border-border/80">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hour">ساعت</SelectItem>
                      <SelectItem value="day">روز</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* In-app alert toggle */}
            <div className="p-4 bg-muted/40 rounded-xl border border-border/80 flex items-center justify-between">
              <div className="space-y-0.5">
                <span className="text-xs font-bold flex items-center gap-1.5">
                  <Bell className="h-4 w-4 text-primary" />
                  هشدار داخل برنامه (۲ ساعت قبل از اتمام مهلت)
                </span>
                <p className="text-xs text-muted-foreground">
                  در صورت فعال بودن، ۲ ساعت پیش از پایان مهلت پیگیری هر لید در بالای صفحه هشدار دریافت خواهید کرد (چه واحد به روز باشد چه ساعت).
                </p>
              </div>
              <Switch checked={isAlertEnabled} onCheckedChange={setIsAlertEnabled} />
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" size="sm" isLoading={isSavingFollowup} className="font-medium">
                <Save className="h-4 w-4 ms-2" />
                ذخیره مهلت‌های پیگیری
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Confirmation Modal when one or more badge deadlines are empty (FR-009b) */}
      {emptyModalOpen && (
        <Dialog open={emptyModalOpen} onOpenChange={setEmptyModalOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-amber-500" />
                <span>مهلت پیگیری برخی اولویت‌ها خالی است</span>
              </DialogTitle>
              <DialogDescription className="text-xs">
                شما برای {emptyBadgesList.join(' و ')} مهلتی تعیین نکرده‌اید.
              </DialogDescription>
            </DialogHeader>

            <div className="py-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300 bg-amber-50 dark:bg-amber-950/20 p-3.5 rounded-xl border border-amber-200 dark:border-amber-900/50">
              <p className="font-semibold text-amber-800 dark:text-amber-200 mb-1">
                نکته مهم:
              </p>
              <p>
                با خالی ماندن مهلت پیگیری، برای این لیدها هیچ مهلت زمانی و هشدار پیگیری ثبت نخواهد شد و در آمار مربوط به مهلت پیگیری (مانند تعداد لیدهای دارای مهلت و لیدهای عقب‌افتاده) نیز محاسبه نمی‌شوند.
              </p>
              <p className="mt-2 font-medium">
                آیا از ذخیره تنظیمات با این وضعیت اطمینان دارید؟
              </p>
            </div>

            <DialogFooter className="gap-2 sm:gap-0 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEmptyModalOpen(false)}
              >
                انصراف و اصلاح
              </Button>
              <Button
                type="button"
                size="sm"
                isLoading={isSavingFollowup}
                onClick={() => {
                  const hVal = hotValue.trim() !== '' ? Number(hotValue) : undefined;
                  const wVal = warmValue.trim() !== '' ? Number(warmValue) : undefined;
                  const cVal = coldValue.trim() !== '' ? Number(coldValue) : undefined;
                  executeSaveFollowup(hVal, wVal, cVal);
                }}
              >
                تأیید و ذخیره
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* SMS Settings (Spec 012) */}
      <Card className="rounded-2xl border-border/80 shadow-card">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-primary" />
            <span>تنظیمات پیامک و اتصال به اپراتور</span>
          </CardTitle>
          <CardDescription>
            پیامک خوش‌آمدگویی خودکار و اتصال پنل شخصی پیامک غرفه.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveSms} className="space-y-4">
            {/* Automatic Welcome SMS Toggle */}
            <div className="p-3.5 bg-muted/30 rounded-xl border border-border flex items-center justify-between gap-4">
              <div className="space-y-0.5 max-w-md">
                <span className="text-xs font-semibold block">
                  پیامک خوش‌آمدگویی خودکار به لید جدید
                </span>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  هنگام ثبت لید جدید، پیامک تایید و خوش‌آمد با نام غرفه شما از خط عمومی سامانه ارسال می‌شود. (هزینه در بسته پرو لحاظ شده است؛ به لیدهای قفل‌شده پیامک نمی‌رود).
                </p>
              </div>
              <Switch checked={isWelcomeEnabled} onCheckedChange={setIsWelcomeEnabled} />
            </div>

            {/* Visit Invite SMS Toggle (Feature 015) */}
            <div className="p-3.5 bg-muted/30 rounded-xl border border-border flex items-center justify-between gap-4">
              <div className="space-y-0.5 max-w-md">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold block">
                    پیامک خودکار دعوت به بازدید از غرفه
                  </span>
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-purple-300 text-purple-700">
                    بسته پرو
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  هنگامی که بازدیدکننده‌ای وارد سالن غرفه شما می‌شود، پیامک دعوت اختصاصی برای او ارسال می‌گردد (از هر غرفه حداکثر یک پیامک برای هر بازدیدکننده؛ نیازمند بسته پرو فعال).
                </p>
              </div>
              <Switch checked={isVisitInviteEnabled} onCheckedChange={setIsVisitInviteEnabled} />
            </div>

            {/* Personal SMS Panel Connection */}
            <div className="p-3.5 bg-muted/30 rounded-xl border border-border space-y-3.5">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5 max-w-md">
                  <span className="text-xs font-semibold block">اتصال پنل پیامکی اختصاصی غرفه</span>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    جهت ارسال پیامک‌های دلخواه و مستقیم از لیست لیدها با خط اختصاصی خودتان
                  </p>
                </div>
                <Switch checked={isPanelConnected} onCheckedChange={setIsPanelConnected} />
              </div>

              {isPanelConnected && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3.5 border-t border-border/70">
                  <div className="space-y-1">
                    <Label htmlFor="sms-provider">سامانه / اپراتور</Label>
                    <Input
                      id="sms-provider"
                      placeholder="مثال: کاوه‌نگار یا فراز"
                      value={panelProvider}
                      onChange={(e) => setPanelProvider(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="sms-key">کلید وب‌سرویس (API Key)</Label>
                    <Input
                      id="sms-key"
                      type="password"
                      placeholder="API Key"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="sms-line">شماره خط اختصاصی</Label>
                    <Input
                      id="sms-line"
                      placeholder="1000xxxx"
                      value={senderLine}
                      onChange={(e) => setSenderLine(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" size="sm" isLoading={isSavingSms}>
                <Save className="h-4 w-4.5" />
                ذخیره تنظیمات پیامک
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};
