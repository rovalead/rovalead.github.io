import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { PageSkeleton } from '@/components/PageSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState } from '@/components/EmptyState';
import { useToast } from '@/components/ui/use-toast';
import { listFinanceUsers, createFinanceUser, updateFinanceUser } from '@/mock/api/financeUsers';
import { deactivateExhibitionUser, reactivateExhibitionUser } from '@/mock/api/exhibitionUsers';
import { User } from '@/mock/types';
import { formatPhoneNumber } from '@/lib/formatters';
import { UserPlus, UserX, UserCheck, Edit2 } from 'lucide-react';

export const FinanceUsersAdminPage: React.FC = () => {
  const { toast } = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actingUserId, setActingUserId] = useState<string | null>(null);

  // Create / edit dialog (editingUser === null → create)
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [name, setName] = useState('');
  const [family, setFamily] = useState('');
  const [phone, setPhone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reactivation dialog (مثل مدیران نمایشگاه)
  const [reactivatingUser, setReactivatingUser] = useState<User | null>(null);
  const [isReactivating, setIsReactivating] = useState(false);
  const [reactivationResult, setReactivationResult] = useState<{ isSilent: boolean; message: string } | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      setUsers(await listFinanceUsers());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت لیست کاربران مالی');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreate = () => {
    setEditingUser(null);
    setName('');
    setFamily('');
    setPhone('');
    setIsFormOpen(true);
  };

  const openEdit = (u: User) => {
    setEditingUser(u);
    setName(u.name || '');
    setFamily(u.family || '');
    setPhone(u.phone || '');
    setIsFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (editingUser) {
        await updateFinanceUser(editingUser.id, { name, family, phone });
        toast({ title: 'ویرایش انجام شد', description: `مشخصات «${name.trim()} ${family.trim()}» به‌روزرسانی شد.`, variant: 'success' });
      } else {
        await createFinanceUser({ name, family, phone });
        toast({ title: 'کاربر مالی ثبت شد', description: 'لینک تعیین رمز به موبایل او پیامک شد.', variant: 'success' });
      }
      setIsFormOpen(false);
      loadData();
    } catch (err: unknown) {
      toast({
        title: editingUser ? 'خطا در ویرایش' : 'خطا در ثبت کاربر مالی',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeactivate = async (u: User) => {
    setActingUserId(u.id);
    try {
      await deactivateExhibitionUser(u.id);
      toast({ title: 'کاربر غیرفعال شد', description: `«${u.name} ${u.family || ''}» دیگر نمی‌تواند وارد شود.` });
      loadData();
    } catch (err: unknown) {
      toast({ title: 'خطا', description: err instanceof Error ? err.message : 'خطا', variant: 'destructive' });
    } finally {
      setActingUserId(null);
    }
  };

  const handleConfirmReactivate = async () => {
    if (!reactivatingUser) return;
    setIsReactivating(true);
    try {
      const res = await reactivateExhibitionUser(reactivatingUser.id);
      setReactivationResult(res);
      loadData();
    } catch (err: unknown) {
      toast({ title: 'خطا در فعال‌سازی', description: err instanceof Error ? err.message : 'خطا', variant: 'destructive' });
      setReactivatingUser(null);
    } finally {
      setIsReactivating(false);
    }
  };

  const closeReactivation = () => {
    if (isReactivating) return;
    setReactivatingUser(null);
    setReactivationResult(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="تعریف کاربران"
        description="کاربر مالی اضافه کن یا غیرفعالش کن. کاربر مالی فقط «فاکتورها» و «درآمدها» را می‌بیند."
        breadcrumbs={[
          { label: 'خانه', href: '/' },
          { label: 'داشبورد سوپرادمین', href: '/admin/dashboard' },
          { label: 'تعریف کاربران' },
        ]}
        actions={
          <Button size="sm" onClick={openCreate} className="gap-2 font-medium">
            <UserPlus className="h-4 w-4" />
            <span>تعریف کاربر</span>
          </Button>
        }
      />

      {isLoading ? (
        <PageSkeleton type="table" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : users.length === 0 ? (
        <EmptyState
          title="کاربر مالی تعریف نشده است"
          description="سوپرادمین می‌تواند کاربر مالی تعریف کند."
          actionText="تعریف اولین کاربر"
          onAction={openCreate}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-border text-muted-foreground whitespace-nowrap">
                  <th scope="col" className="py-3 px-3.5 text-right">نام و خانوادگی</th>
                  <th scope="col" className="py-3 px-3.5 text-right">شماره همراه</th>
                  <th scope="col" className="py-3 px-3.5 text-right">وضعیت</th>
                  <th scope="col" className="py-3 px-3.5 text-center">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr
                    key={u.id}
                    className={`border-b border-border/60 hover:bg-muted/20 transition-colors ${u.status === 'inactive' ? 'opacity-70 bg-muted/15' : ''}`}
                  >
                    <td className="py-3 px-3.5 font-semibold text-foreground text-right">
                      {u.name} {u.family}
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap text-right">
                      <span className="font-tabular dir-ltr inline-block text-foreground font-medium">
                        {formatPhoneNumber(u.phone)}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 text-right">
                      <Badge variant={u.status === 'active' ? 'success' : 'destructive'} className="text-xs">
                        {u.status === 'active' ? 'فعال' : 'غیرفعال'}
                      </Badge>
                      {u.requiresPasswordReset && (
                        <span className="block text-xs text-warning">نیازمند رمز جدید</span>
                      )}
                    </td>
                    <td className="py-3 px-3.5 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        {u.status === 'active' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs text-destructive hover:bg-destructive/10"
                            isLoading={actingUserId === u.id}
                            onClick={() => handleDeactivate(u)}
                          >
                            <UserX className="h-3.5 w-3.5" />
                            غیرفعال کردن
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-400 dark:text-emerald-400 dark:border-emerald-800/70 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
                            isLoading={actingUserId === u.id}
                            onClick={() => { setReactivationResult(null); setReactivatingUser(u); }}
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            فعال‌سازی مجدد
                          </Button>
                        )}
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-muted"
                          onClick={() => openEdit(u)}
                          title="ویرایش مشخصات"
                          aria-label={`ویرایش ${u.name} ${u.family || ''}`}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {isFormOpen && (
        <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{editingUser ? 'ویرایش کاربر مالی' : 'تعریف کاربر مالی جدید'}</DialogTitle>
              <DialogDescription>
                {editingUser
                  ? 'نام، نام خانوادگی یا شماره موبایل را ویرایش کنید.'
                  : 'بعد از ثبت، لینک تعیین رمز به موبایل او پیامک می‌شود.'}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="space-y-4 py-2 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="fin-name" required>نام</Label>
                  <Input id="fin-name" value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fin-family" required>نام خانوادگی</Label>
                  <Input id="fin-family" value={family} onChange={(e) => setFamily(e.target.value)} required />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fin-phone" required>شماره همراه</Label>
                <Input
                  id="fin-phone"
                  type="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09xxxxxxxxx"
                  required
                />
              </div>
              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsFormOpen(false)}>
                  انصراف
                </Button>
                <Button type="submit" size="sm" isLoading={isSubmitting}>
                  {editingUser ? 'ذخیره تغییرات' : 'ثبت کاربر مالی'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
      {reactivatingUser && (
        <Dialog open onOpenChange={(open) => !open && closeReactivation()}>
          <DialogContent className="max-w-md">
            {!reactivationResult ? (
              <>
                <DialogHeader>
                  <DialogTitle>فعال‌سازی مجدد حساب کاربری</DialogTitle>
                  <DialogDescription>
                    اگر بیش از ۲۴ ساعت از غیرفعال شدن گذشته باشد، رمز قبلی باطل می‌شود و لینک تعیین رمز جدید پیامک می‌شود. در کمتر از ۲۴ ساعت، با همان رمز قبلی بی‌صدا فعال می‌شود.
                  </DialogDescription>
                </DialogHeader>
                <div className="rounded-xl border border-border/80 bg-muted/30 p-3.5 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">نام کاربر:</span>
                    <span className="font-semibold">{reactivatingUser.name} {reactivatingUser.family || ''}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">شماره همراه:</span>
                    <span className="font-tabular dir-ltr font-semibold">{formatPhoneNumber(reactivatingUser.phone)}</span>
                  </div>
                </div>
                <DialogFooter className="gap-2 sm:gap-0">
                  <Button variant="outline" size="sm" disabled={isReactivating} onClick={closeReactivation}>انصراف</Button>
                  <Button size="sm" isLoading={isReactivating} onClick={handleConfirmReactivate}>تایید فعال‌سازی</Button>
                </DialogFooter>
              </>
            ) : (
              <>
                <DialogHeader>
                  <DialogTitle>فعال‌سازی انجام شد</DialogTitle>
                  <DialogDescription>
                    حساب «{reactivatingUser.name} {reactivatingUser.family || ''}» فعال شد.
                  </DialogDescription>
                </DialogHeader>
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                  {reactivationResult.message}
                </div>
                <DialogFooter>
                  <Button size="sm" onClick={closeReactivation}>تایید</Button>
                </DialogFooter>
              </>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
