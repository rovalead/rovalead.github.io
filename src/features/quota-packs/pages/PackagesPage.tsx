import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { PageSkeleton } from '@/components/PageSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { useToast } from '@/components/ui/use-toast';
import { getSession } from '@/mock/api/auth';
import { listPackages, listPurchases, processPackagePurchase, createPackage } from '@/mock/api/packages';
import { ProPackage, PackagePurchase } from '@/mock/types';
import { toPersianDigits, formatToman, formatJalaliDate, normalizeDigits } from '@/lib/formatters';
import { Sparkles, CheckCircle2, CreditCard, ShieldCheck, History, ArrowLeft, XCircle, Plus } from 'lucide-react';

export const PackagesPage: React.FC = () => {
  const session = getSession();
  const { toast } = useToast();

  const exhibitorId = session?.user.id || 'exh-1';

  const [packages, setPackages] = useState<ProPackage[]>([]);
  const [purchases, setPurchases] = useState<PackagePurchase[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fake Gateway Modal
  const [selectedPack, setSelectedPack] = useState<ProPackage | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Add Package Drawer
  const [isAddDrawerOpen, setIsAddDrawerOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newLeadsCount, setNewLeadsCount] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newHasCustomSms, setNewHasCustomSms] = useState(true);
  const [isCreating, setIsCreating] = useState(false);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [pkgs, purs] = await Promise.all([
        listPackages(),
        listPurchases(exhibitorId),
      ]);
      setPackages(pkgs);
      setPurchases(purs);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت بسته‌ها');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSimulatePayment = async (success: boolean) => {
    if (!selectedPack) return;
    setIsProcessing(true);
    try {
      const res = await processPackagePurchase(exhibitorId, selectedPack.id, success);
      if (success) {
        toast({
          title: 'پرداخت موفقیت‌آمیز بود',
          description: `بسته «${selectedPack.title}» فعال شد و تعداد ${toPersianDigits(res.unlockedCount)} لید قفل‌شده از قدیمی‌ترین باز گردید.`,
          variant: 'success',
        });
      } else {
        toast({
          title: 'پرداخت ناموفق بود',
          description: 'تراکنش توسط درگاه لغو شد. مبلغی کسر نگردید و بسته فعال نشد.',
          variant: 'destructive',
        });
      }
      setSelectedPack(null);
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا در ارتباط با درگاه',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCreatePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    const leadsCountNum = Number(normalizeDigits(newLeadsCount).replace(/\D/g, ''));
    const priceNum = Number(normalizeDigits(newPrice).replace(/\D/g, ''));

    if (!newTitle.trim() || !leadsCountNum || isNaN(priceNum)) {
      toast({
        title: 'اطلاعات ناقص است',
        description: 'عنوان، تعداد لید و مبلغ بسته را به‌درستی وارد کنید.',
        variant: 'destructive',
      });
      return;
    }

    setIsCreating(true);
    try {
      const created = await createPackage({
        title: newTitle.trim(),
        leadsCount: leadsCountNum,
        price: priceNum,
        hasCustomSms: newHasCustomSms,
      });
      toast({
        title: 'بسته جدید اضافه شد',
        description: `بسته «${created.title}» با موفقیت ثبت گردید.`,
        variant: 'success',
      });
      setNewTitle('');
      setNewLeadsCount('');
      setNewPrice('');
      setNewHasCustomSms(true);
      setIsAddDrawerOpen(false);
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا در افزودن بسته',
        description: err instanceof Error ? err.message : 'خطای سرور',
        variant: 'destructive',
      });
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="بسته‌های پرو و افزایش سهمیه لید"
        description="هر حساب غرفه‌دار ۵۰ لید رایگان دارد. با خرید بسته پرو، لیدهای قفل‌شده از قدیمی‌ترین باز می‌شوند."
        breadcrumbs={[
          { label: 'خانه', href: '/' },
          { label: 'بسته‌های پرو' },
        ]}
        actions={
          <Button size="sm" className="gap-1.5" onClick={() => setIsAddDrawerOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>افزودن بسته</span>
          </Button>
        }
      />

      {/* Info Card */}
      <div className="rounded-2xl border border-border/80 bg-card p-5 text-sm sm:p-6 shadow-card">
        <div className="flex items-start gap-3">
          <Sparkles className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <h4 className="font-bold text-foreground text-base">
              مکانیزم سهمیه رایگان و فعال‌سازی بسته‌های پرو
            </h4>
            <p className="text-muted-foreground leading-relaxed text-xs sm:text-sm">
              ثبت لید در غرفه هیچ‌گاه متوقف نمی‌شود (قفل نرم). ۵۰ لید اول کاملاً رایگان است. لیدهای بعدی قفل هستند و با خرید هر بسته پرو، دقیقاً به تعداد بسته از قدیمی‌ترین لیدهای قفل‌شده باز می‌شوند. سهمیه ۵۰ لید رایگان همیشه محفوظ و به بسته اضافه می‌شود.
            </p>
          </div>
        </div>
      </div>

      {/* Packages Grid */}
      {isLoading ? (
        <PageSkeleton type="cards" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {packages.map((pkg, idx) => {
            const isPopular = idx === 1; // Middle package is standard/popular
            return (
              <Card
                key={pkg.id}
                className={`relative flex flex-col justify-between rounded-2xl transition-all duration-300 hover:-translate-y-1 shadow-card hover:shadow-card-hover ${isPopular
                    ? 'border-2 border-primary bg-card ring-4 ring-primary/10'
                    : 'border border-border/80 bg-card'
                  }`}
              >
                {isPopular && (
                  <div className="absolute -top-3.5 start-1/2 -translate-x-1/2 rtl:translate-x-1/2">
                    <span className="rounded-full bg-primary px-3.5 py-1 text-xs font-bold text-white shadow-sm shadow-primary/30">
                      پیشنهاد ویژه
                    </span>
                  </div>
                )}

                <CardHeader className="pt-6">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg font-bold">{pkg.title}</CardTitle>
                    {pkg.isSample && (
                      <Badge variant="outline" className="text-[10px] text-muted-foreground">
                        قیمت آزمایشی
                      </Badge>
                    )}
                  </div>
                  <CardDescription className="text-xs mt-1">
                    امکان مشاهده و خروجی کامل {toPersianDigits(pkg.leadsCount)} لید نمایشگاهی
                  </CardDescription>

                  <div className="pt-5 pb-2">
                    <span className="text-3xl font-extrabold text-foreground font-tabular tracking-tight">
                      {formatToman(pkg.price)}
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3 text-xs sm:text-sm text-muted-foreground pt-2">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>آنلاک فوری {toPersianDigits(pkg.leadsCount)} لید از قدیمی‌ترین</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>خروجی اکسل کامل بدون ماسک شماره</span>
                  </div>
                  {pkg.hasCustomSms !== false && (
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                      <span>ارسال پیامک اختصاصی از پنل غرفه</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                    <span>اعتبار همیشگی (بدون تاریخ انقضا)</span>
                  </div>
                </CardContent>

                <CardFooter className="pt-4 pb-6">
                  <Button
                    className={`w-full rounded-xl py-2.5 font-bold shadow-sm ${isPopular
                        ? 'bg-primary text-white shadow-primary/30 hover:bg-primary/90'
                        : 'bg-primary text-white hover:bg-primary/90'
                      }`}
                    onClick={() => setSelectedPack(pkg)}
                  >
                    <CreditCard className="h-4 w-4 ms-2" />
                    خرید و فعال‌سازی آنلاین
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {/* Transactions History (FR-014 in 010) */}
      <Card className="rounded-2xl border-border/80 shadow-card overflow-hidden">
        <CardHeader className="border-b border-border/60 pb-4">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <History className="h-4 w-4 text-primary" />
            <span>سوابق تراکنش‌ها و پرداخت‌های آنلاین</span>
          </CardTitle>
          <CardDescription className="text-xs">
            رسید پرداخت‌ها و بسته‌های فعال‌شده بر روی حساب کاربری شما
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {purchases.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground whitespace-nowrap">
                    <th scope="col" className="py-2.5 px-3 text-right">شناسه خرید</th>
                    <th scope="col" className="py-2.5 px-3 text-right">بسته</th>
                    <th scope="col" className="py-2.5 px-3 text-right">تعداد لید بازشده</th>
                    <th scope="col" className="py-2.5 px-3 text-right">مبلغ پرداختی</th>
                    <th scope="col" className="py-2.5 px-3 text-right">درگاه</th>
                    <th scope="col" className="py-2.5 px-3 text-right">کد رهگیری</th>
                    <th scope="col" className="py-2.5 px-3 text-right">تاریخ</th>
                    <th scope="col" className="py-2.5 px-3 text-right">وضعیت</th>
                  </tr>
                </thead>
                <tbody>
                  {purchases.map((pur) => (
                    <tr key={pur.id} className="border-b border-border/60 hover:bg-muted/20">
                      <td className="py-3 px-3 font-mono text-right">{pur.id}</td>
                      <td className="py-3 px-3 font-medium text-right">بسته {toPersianDigits(pur.leadsCount)} لید</td>
                      <td className="py-3 px-3 tabular-nums text-right">{toPersianDigits(pur.leadsCount)} لید</td>
                      <td className="py-3 px-3 tabular-nums text-right">{formatToman(pur.amount)}</td>
                      <td className="py-3 px-3 text-muted-foreground text-right">{pur.gateway}</td>
                      <td className="py-3 px-3 font-mono text-xs text-right whitespace-nowrap">
                        <span className="dir-ltr inline-block">{pur.referenceCode || '-'}</span>
                      </td>
                      <td className="py-3 px-3 text-muted-foreground text-right whitespace-nowrap">{formatJalaliDate(pur.date, { includeTime: true })}</td>
                      <td className="py-3 px-3 text-right">
                        <Badge variant={pur.status === 'success' ? 'success' : 'destructive'} className="text-xs">
                          {pur.status === 'success' ? 'موفق' : 'ناموفق'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-6 text-xs text-muted-foreground">
              تاکنون خریدی ثبت نشده است. سهمیه اولیه شما ۵۰ لید رایگان است.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Fake Payment Gateway Simulation Dialog (FR-011 in 010) */}
      {selectedPack && (
        <Dialog open={Boolean(selectedPack)} onOpenChange={(open) => !open && setSelectedPack(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-muted-foreground" />
                <span>درگاه پرداخت شبیه‌سازی‌شده زرین‌پال</span>
              </DialogTitle>
              <DialogDescription>
                محیط تست درگاه: نتیجه تراکنش را برای تست رفتار برنامه انتخاب کنید.
              </DialogDescription>
            </DialogHeader>

            <div className="p-4 bg-muted/30 border border-border rounded-card space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">پذیرنده:</span>
                <span className="font-semibold">سامانه روالید (شرکت نوآوران)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">بسته انتخابی:</span>
                <span className="font-semibold">{selectedPack.title}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">مبلغ قابل پرداخت:</span>
                <span className="font-semibold text-foreground font-tabular">{formatToman(selectedPack.price)}</span>
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedPack(null)}
              >
                انصراف
              </Button>
              <Button
                variant="destructive"
                size="sm"
                isLoading={isProcessing}
                onClick={() => handleSimulatePayment(false)}
              >
                <XCircle className="h-4 w-4" />
                شبیه‌سازی پرداخت ناموفق
              </Button>
              <Button
                variant="default"
                size="sm"
                isLoading={isProcessing}
                onClick={() => handleSimulatePayment(true)}
              >
                <CheckCircle2 className="h-4 w-4" />
                شبیه‌سازی پرداخت موفق
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Add Package Drawer */}
      <Sheet open={isAddDrawerOpen} onOpenChange={setIsAddDrawerOpen}>
        <SheetContent side="left" className="flex flex-col justify-between gap-6">
          <form onSubmit={handleCreatePackage} className="flex flex-col h-full justify-between gap-6">
            <div className="space-y-6">
              <SheetHeader className="border-b border-border pb-4 pe-8">
                <SheetTitle>افزودن بسته جدید</SheetTitle>
                <SheetDescription>
                  مشخصات بسته پرو و سهمیه لید را برای نمایش در لیست بسته‌ها وارد کنید.
                </SheetDescription>
              </SheetHeader>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="pack-title" required>عنوان بسته</Label>
                  <Input
                    id="pack-title"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="مثلاً: بسته ویژه (۱۰۰۰ لید)"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pack-leads" required>تعداد لید</Label>
                  <Input
                    id="pack-leads"
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={newLeadsCount}
                    onChange={(e) => setNewLeadsCount(e.target.value)}
                    placeholder="1000"
                    className="font-tabular"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pack-price" required>مبلغ (تومان)</Label>
                  <Input
                    id="pack-price"
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="3200000"
                    className="font-tabular"
                    required
                  />
                </div>

                <div className="flex items-center gap-2.5 rounded-xl border border-border/70 bg-muted/30 p-3">
                  <Checkbox
                    id="pack-custom-sms"
                    checked={newHasCustomSms}
                    onCheckedChange={(checked) => setNewHasCustomSms(checked === true)}
                  />
                  <Label htmlFor="pack-custom-sms" className="cursor-pointer text-xs font-medium">
                    ارسال پیامک اختصاصی از پنل غرفه
                  </Label>
                </div>
              </div>
            </div>

            <SheetFooter className="border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsAddDrawerOpen(false)}
              >
                انصراف
              </Button>
              <Button type="submit" size="sm" isLoading={isCreating}>
                ذخیره بسته
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
};
