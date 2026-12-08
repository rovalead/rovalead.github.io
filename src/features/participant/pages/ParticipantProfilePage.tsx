import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { getSession, saveSession, setAccountPassword } from '@/mock/api/auth';
import { listProvinces } from '@/mock/api/provinces';
import { updateParticipantProfile, registerParticipantWithCard } from '@/mock/api/participants';
import { Province } from '@/mock/types';
import { useToast } from '@/components/ui/use-toast';
import { User, CheckCircle, Shield, CreditCard } from 'lucide-react';

export const ParticipantProfilePage: React.FC = () => {
  const session = getSession();
  const { toast } = useToast();

  const [provinces, setProvinces] = useState<Province[]>([]);
  const [name, setName] = useState(session?.user.name || '');
  const [family, setFamily] = useState(session?.user.family || '');
  const [provinceId, setProvinceId] = useState(session?.user.provinceId || '');
  const [instagram, setInstagram] = useState(session?.user.instagram || '');
  const [telegram, setTelegram] = useState(session?.user.telegram || '');
  const [linkedin, setLinkedin] = useState(session?.user.linkedin || '');
  const [newPassword, setNewPassword] = useState('');

  const [cardQrInput, setCardQrInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isLinkingCard, setIsLinkingCard] = useState(false);

  useEffect(() => {
    listProvinces().then(setProvinces).catch(console.error);
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session?.user.id) return;

    if (!name.trim() || !family.trim() || !provinceId) {
      toast({
        title: 'خطای اعتبارسنجی',
        description: 'نام، نام خانوادگی و استان اجباری هستند.',
        variant: 'destructive',
      });
      return;
    }

    setIsLoading(true);
    try {
      const updatedUser = await updateParticipantProfile(session.user.id, {
        name,
        family,
        provinceId,
        instagram,
        telegram,
        linkedin,
      });

      // Update password if entered
      if (newPassword.trim()) {
        await setAccountPassword(newPassword.trim());
        setNewPassword('');
      }

      session.user = updatedUser;
      saveSession(session);

      toast({
        title: 'موفقیت‌آمیز',
        description: 'اطلاعات پروفایل با موفقیت ذخیره شد.',
        variant: 'success',
      });
    } catch (err: unknown) {
      toast({
        title: 'خطا در ذخیره',
        description: err instanceof Error ? err.message : 'خطای سرور',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const hasQrCode = Boolean(session?.user?.qrCode);

  const handleLinkCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hasQrCode) return;
    if (!cardQrInput.trim() || !session?.user) return;

    setIsLinkingCard(true);
    try {
      const updated = await registerParticipantWithCard(cardQrInput.trim(), {
        phone: session.user.phone,
        name: name || session.user.name,
        family: family || session.user.family || '',
        provinceId: provinceId || session.user.provinceId || '',
      });

      session.user = updated;
      saveSession(session);
      setCardQrInput('');

      toast({
        title: 'کارت فیزیکی متصل شد',
        description: 'کارت فیزیکی با موفقیت به حساب شما متصل گردید.',
        variant: 'success',
      });
    } catch (err: unknown) {
      toast({
        title: 'خطا در ثبت کارت',
        description: err instanceof Error ? err.message : 'کارت نامعتبر است',
        variant: 'destructive',
      });
    } finally {
      setIsLinkingCard(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <PageHeader
        title="ویرایش پروفایل من"
        description="اطلاعات خود را تکمیل کنید تا غرفه‌داران امکان تماس و ارسال کاتالوگ را داشته باشند."
        breadcrumbs={[
          { label: 'خانه', href: '/' },
          { label: 'پروفایل' },
        ]}
      />

      {/* Main Profile Form */}
      <Card className="">
        <CardHeader>
          <CardTitle>اطلاعات هویتی و ارتباطی</CardTitle>
          <CardDescription>
            فیلدهای دارای ستاره قرمز اجباری هستند.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="prof-name" required>نام</Label>
                <Input
                  id="prof-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: علی"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prof-family" required>نام خانوادگی</Label>
                <Input
                  id="prof-family"
                  value={family}
                  onChange={(e) => setFamily(e.target.value)}
                  placeholder="مثال: محمدی"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prof-province" required>استان سکونت / محل کار</Label>
              <Select value={provinceId} onValueChange={setProvinceId}>
                <SelectTrigger id="prof-province">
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="space-y-1.5">
                <Label htmlFor="prof-insta">اینستاگرام (اختیاری)</Label>
                <Input
                  id="prof-insta"
                  dir="ltr"
                  value={instagram}
                  onChange={(e) => setInstagram(e.target.value)}
                  placeholder="@username"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-tele">تلگرام (اختیاری)</Label>
                <Input
                  id="prof-tele"
                  dir="ltr"
                  value={telegram}
                  onChange={(e) => setTelegram(e.target.value)}
                  placeholder="@username"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-link">لینکدین (اختیاری)</Label>
                <Input
                  id="prof-link"
                  dir="ltr"
                  value={linkedin}
                  onChange={(e) => setLinkedin(e.target.value)}
                  placeholder="in/username"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-border space-y-1.5">
              <Label htmlFor="prof-pass">تعیین رمز عبور حساب (اختیاری)</Label>
              <Input
                id="prof-pass"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="در صورت تمایل رمز جدید وارد کنید"
              />
              <p className="text-xs text-muted-foreground">
                با تعیین رمز عبور، می‌توانید علاوه بر کد پیامکی با رمز نیز وارد شوید.
              </p>
            </div>

            <div className="pt-2 flex justify-end">
              <Button type="submit" isLoading={isLoading}>
                ذخیره تغییرات
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Physical Card Link Section */}
      <Card className={hasQrCode ? 'bg-muted/20 border-border/80' : ''}>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <CreditCard className="h-4 w-4" />
              <span>اتصال کارت فیزیکی نمایشگاهی</span>
            </CardTitle>
            {hasQrCode && (
              <Badge variant="outline" className="text-xs text-emerald-600 border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/20">
                کارت QR فعال
              </Badge>
            )}
          </div>
          <CardDescription>
            {hasQrCode
              ? 'کارت QR شما قبلاً فعال شده است و امکان اتصال کارت فیزیکی دیگر وجود ندارد.'
              : 'اگر در نمایشگاه کارت فیزیکی با بارکد QR دریافت کرده‌اید، کد آن را در اینجا وارد کنید.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLinkCard} className="flex gap-2">
            <Input
              value={hasQrCode ? session?.user?.qrCode : cardQrInput}
              onChange={(e) => setCardQrInput(e.target.value)}
              placeholder="کد QR روی کارت (مثال: CARD-QR-0025)"
              className="flex-1 font-mono dir-ltr disabled:bg-muted/50 disabled:cursor-not-allowed"
              disabled={hasQrCode}
            />
            <Button
              type="submit"
              variant="outline"
              isLoading={isLinkingCard}
              disabled={hasQrCode}
            >
              اتصال کارت
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};
