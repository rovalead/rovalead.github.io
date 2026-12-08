import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { getSession, updateExhibitorProfile } from '@/mock/api/auth';
import { formatPhoneNumber } from '@/lib/formatters';
import { Building2, Lock, Save } from 'lucide-react';

export const ExhibitorProfilePage: React.FC = () => {
  const session = getSession();
  const { toast } = useToast();
  const navigate = useNavigate();
  const user = session?.user;

  const [companyName, setCompanyName] = useState(user?.companyName || '');
  const [ceoName, setCeoName] = useState(
    user?.ceoName || [user?.name, user?.family].filter(Boolean).join(' ') || ''
  );
  const [website, setWebsite] = useState(user?.website || '');
  const [email, setEmail] = useState(user?.email || '');
  const [isSaving, setIsSaving] = useState(false);

  // در اولین ثبت‌نام فیلدها باز هستند؛ بعد از ذخیره، در «اطلاعات من» قفل می‌شوند
  const isFirstTime = !user?.isProfileComplete;
  const isCompanyLocked = !isFirstTime && !!user?.companyName;
  const isCeoLocked = !isFirstTime && !!(user?.ceoName || user?.name);
  const lockedClass = 'bg-muted/60 text-muted-foreground cursor-not-allowed pe-9';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !ceoName.trim()) {
      toast({
        title: 'اطلاعات ناقص است',
        description: 'نام شرکت، شماره تماس و نام مدیرعامل الزامی هستند.',
        variant: 'destructive',
      });
      return;
    }

    setIsSaving(true);
    try {
      await updateExhibitorProfile({
        companyName,
        ceoName,
        website,
        email,
      });
      toast({
        title: 'اطلاعات ذخیره شد',
        description: 'مشخصات غرفه و شرکت شما با موفقیت ثبت گردید.',
        variant: 'success',
      });
      if (isFirstTime) navigate('/exhibitor/dashboard');
    } catch (err: unknown) {
      toast({
        title: 'خطا در ذخیره اطلاعات',
        description: err instanceof Error ? err.message : 'خطای سرور',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="اطلاعات من"
        description="تکمیل و ویرایش مشخصات شرکت و مدیرعامل غرفه"
        breadcrumbs={[
          { label: 'خانه', href: '/' },
          { label: 'اطلاعات من' },
        ]}
      />

      <Card className="w-full max-w-4xl mx-auto rounded-2xl border-border/80 shadow-card">
        <CardHeader className="border-b border-border/60 pb-4">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            <span>مشخصات غرفه‌دار و شرکت</span>
          </CardTitle>
          <CardDescription className="text-xs">
            {isFirstTime
              ? 'برای تکمیل ثبت‌نام، نام شرکت و نام مدیرعامل را وارد کنید.'
              : 'نام شرکت، شماره تماس و نام مدیرعامل فقط قابل مشاهده هستند و امکان ویرایش ندارند. می‌توانید آدرس اینترنتی و ایمیل شرکت را ویرایش کنید.'}
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="exh-company" required={!isCompanyLocked}>
                  نام شرکت
                </Label>
                <div className="relative">
                  <Input
                    id="exh-company"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    disabled={isCompanyLocked}
                    required={!isCompanyLocked}
                    className={isCompanyLocked ? lockedClass : undefined}
                  />
                  {isCompanyLocked && (
                    <Lock
                      className="h-4 w-4 text-muted-foreground/70 absolute inset-y-0 my-auto end-3 pointer-events-none"
                      aria-hidden="true"
                    />
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="exh-phone" required>
                  شماره تماس
                </Label>
                <div className="relative">
                  <Input
                    id="exh-phone"
                    type="tel"
                    dir="ltr"
                    value={user?.phone ? formatPhoneNumber(user.phone) : ''}
                    disabled
                    readOnly
                    className="bg-muted/60 text-muted-foreground cursor-not-allowed pe-9 font-tabular"
                    required
                  />
                  <Lock
                    className="h-4 w-4 text-muted-foreground/70 absolute inset-y-0 my-auto end-3 pointer-events-none"
                    aria-hidden="true"
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  شماره موبایل ثبت‌شده قفل است و امکان ویرایش ندارد.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="exh-ceo" required={!isCeoLocked}>
                نام مدیرعامل
              </Label>
              <div className="relative">
                <Input
                  id="exh-ceo"
                  value={ceoName}
                  onChange={(e) => setCeoName(e.target.value)}
                  disabled={isCeoLocked}
                  required={!isCeoLocked}
                  className={isCeoLocked ? lockedClass : undefined}
                />
                {isCeoLocked && (
                  <Lock
                    className="h-4 w-4 text-muted-foreground/70 absolute inset-y-0 my-auto end-3 pointer-events-none"
                    aria-hidden="true"
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="exh-website">آدرس اینترنتی شرکت</Label>
                <Input
                  id="exh-website"
                  type="url"
                  dir="ltr"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://example.ir"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="exh-email">ایمیل شرکت</Label>
                <Input
                  id="exh-email"
                  type="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="info@company.ir"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" isLoading={isSaving} className="gap-2">
                <Save className="h-4 w-4" />
                <span>ذخیره اطلاعات</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};
