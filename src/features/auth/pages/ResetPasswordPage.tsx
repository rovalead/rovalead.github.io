import React, { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getDb, saveDb } from '@/mock/db';
import { useToast } from '@/components/ui/use-toast';
import { KeyRound, CheckCircle2, ShieldCheck } from 'lucide-react';

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { toast } = useToast();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 4) {
      toast({
        title: 'رمز عبور کوتاه است',
        description: 'رمز عبور باید حداقل ۴ نویسه باشد.',
        variant: 'destructive',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({
        title: 'عدم تطابق رمز عبور',
        description: 'تکرار رمز عبور با رمز واردشده یکسان نیست.',
        variant: 'destructive',
      });
      return;
    }

    setIsLoading(true);
    try {
      const db = getDb();
      // Find user by reset token or match first user with reset token
      const user = db.users.find((u) => u.passwordResetToken === token || u.requiresPasswordReset);
      if (!user) {
        throw new Error('لینک تغییر رمز نامعتبر یا منقضی شده است.');
      }

      user.password = newPassword;
      user.requiresPasswordReset = false;
      delete user.passwordResetToken;
      saveDb(db);

      setIsSuccess(true);
      toast({
        title: 'رمز عبور با موفقیت تغییر کرد',
        description: 'اکنون می‌توانید با شماره موبایل و رمز عبور جدید خود وارد شوید.',
        variant: 'success',
      });
    } catch (err: unknown) {
      toast({
        title: 'خطا در ثبت رمز',
        description: err instanceof Error ? err.message : 'خطای سرور',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-sidebar px-4 py-8">
      <div className="w-full max-w-md page-transition">
        <div className="text-center mb-6">
          <div className="inline-flex h-12 w-12 rounded-card bg-primary text-primary-foreground items-center justify-center font-semibold text-xl mb-3 shadow-sm">
            <KeyRound className="h-6 w-6" />
          </div>
          <h1 className="text-[18px] font-bold text-foreground">تعیین رمز عبور جدید</h1>
          <p className="text-sm text-muted-foreground mt-1">سامانه جمع‌آوری لید روالید</p>
        </div>

        <Card className="bg-card">
          <CardHeader>
            <CardTitle>رمز عبور جدید</CardTitle>
            <CardDescription>
              جهت حفظ امنیت حساب کاربری، لطفاً رمز عبور جدید خود را وارد و تأیید نمایید.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {isSuccess ? (
              <div className="text-center py-4 space-y-4">
                <CheckCircle2 className="h-12 w-12 text-muted-foreground mx-auto" />
                <div>
                  <h3 className="font-semibold text-base text-foreground">رمز عبور با موفقیت ثبت شد</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    رمز عبور قبلی باطل شده و حساب شما با رمز جدید فعال است.
                  </p>
                </div>
                <Link to="/login">
                  <Button className="w-full">ورود به سامانه</Button>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="new-pass" required>رمز عبور جدید</Label>
                  <Input
                    id="new-pass"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    placeholder="حداقل ۴ نویسه"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="conf-pass" required>تکرار رمز عبور جدید</Label>
                  <Input
                    id="conf-pass"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    placeholder="تکرار رمز عبور"
                  />
                </div>

                <Button type="submit" className="w-full" isLoading={isLoading}>
                  <ShieldCheck className="h-4 w-4" />
                  ذخیره رمز جدید
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
