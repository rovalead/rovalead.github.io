import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { SearchableSelect } from '@/components/SearchableSelect';
import { PageSkeleton } from '@/components/PageSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState } from '@/components/EmptyState';
import { useToast } from '@/components/ui/use-toast';
import {
  listProvinceManagers,
  createExhibitionManager,
  updateExhibitionUser,
  deactivateExhibitionUser,
  reactivateExhibitionUser,
  resendPasswordResetLink,
} from '@/mock/api/exhibitionUsers';
import { listProvinces } from '@/mock/api/provinces';
import { User, Province } from '@/mock/types';
import { formatPhoneNumber, formatJalaliDate } from '@/lib/formatters';
import { ShieldCheck, UserPlus, UserX, UserCheck, RefreshCw, Edit2, AlertCircle, CheckCircle2, KeyRound } from 'lucide-react';

export const ExhibitionUsersAdminPage: React.FC = () => {
  const { toast } = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [family, setFamily] = useState('');
  const [phone, setPhone] = useState('');
  const [provinceId, setProvinceId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit Phone Modal
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editName, setEditName] = useState('');
  const [editFamily, setEditFamily] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  // Reactivation Modal
  const [reactivatingUser, setReactivatingUser] = useState<User | null>(null);
  const [isReactivatingSubmitting, setIsReactivatingSubmitting] = useState(false);
  const [reactivationSuccessResult, setReactivationSuccessResult] = useState<{
    isSilent: boolean;
    message: string;
  } | null>(null);

  // Action Loading states
  const [actingUserId, setActingUserId] = useState<string | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [uData, pData] = await Promise.all([listProvinceManagers(), listProvinces()]);
      setUsers(uData);
      setProvinces(pData);
      if (!provinceId && pData.length > 0) setProvinceId(pData[0].id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت لیست مدیران نمایشگاه');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await createExhibitionManager({
        name,
        family,
        phone,
        provinceId,
      });

      toast({
        title: 'مدیر نمایشگاه ثبت شد',
        description: 'مدیر جدید برای استان با موفقیت ایجاد گردید.',
        variant: 'success',
      });
      setIsCreateOpen(false);
      setName('');
      setFamily('');
      setPhone('');
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا در ایجاد مدیر نمایشگاه',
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
      toast({
        title: 'کاربر غیرفعال شد',
        description: `کاربر «${u.name} ${u.family || ''}» غیرفعال شد و امکان ورود ندارد. ایونت‌های او حذف نمی‌شوند.`,
        variant: 'default',
      });
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    } finally {
      setActingUserId(null);
    }
  };

  const handleConfirmReactivate = async () => {
    if (!reactivatingUser) return;
    setIsReactivatingSubmitting(true);
    try {
      const res = await reactivateExhibitionUser(reactivatingUser.id);
      setReactivationSuccessResult(res);
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا در فعال‌سازی',
        description: err instanceof Error ? err.message : 'خطا در فعال‌سازی حساب کاربر',
        variant: 'destructive',
      });
      setReactivatingUser(null);
    } finally {
      setIsReactivatingSubmitting(false);
    }
  };

  const handleReactivate = (u: User) => {
    setReactivatingUser(u);
    setReactivationSuccessResult(null);
  };

  const handleResendLink = async (u: User) => {
    setActingUserId(u.id);
    try {
      const res = await resendPasswordResetLink(u.id);
      toast({
        title: 'لینک ارسال شد',
        description: res.message,
        variant: 'success',
      });
    } catch (err: unknown) {
      toast({
        title: 'محدودیت زمان ارسال',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    } finally {
      setActingUserId(null);
    }
  };

  const handleOpenEdit = (u: User) => {
    setEditingUser(u);
    setEditName(u.name || '');
    setEditFamily(u.family || '');
    setEditPhone(u.phone || '');
  };

  const handleUpdateUser = async () => {
    if (!editingUser) return;
    if (!editName.trim() || !editFamily.trim() || !editPhone.trim()) {
      toast({
        title: 'اطلاعات ناقص',
        description: 'نام، نام خانوادگی و شماره همراه الزامی هستند.',
        variant: 'destructive',
      });
      return;
    }
    setIsUpdating(true);
    try {
      await updateExhibitionUser(editingUser.id, {
        name: editName.trim(),
        family: editFamily.trim(),
        phone: editPhone.trim(),
      });
      toast({
        title: 'ویرایش با موفقیت انجام شد',
        description: `مشخصات «${editName.trim()} ${editFamily.trim()}» به‌روزرسانی شد.`,
        variant: 'success',
      });
      setEditingUser(null);
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا در ویرایش',
        description: err instanceof Error ? err.message : 'خطا در به‌روزرسانی مشخصات',
        variant: 'destructive',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="مدیریت مدیران نمایشگاه"
        description="تعریف و تخصیص مدیران نمایشگاه به استان‌ها جهت مدیریت رویدادها و پرسنل نمایشگاهی."
        breadcrumbs={[
          { label: 'خانه', href: '/' },
          { label: 'داشبورد سوپرادمین', href: '/admin/dashboard' },
          { label: 'مدیران نمایشگاه' },
        ]}
        actions={
          <Button size="sm" onClick={() => setIsCreateOpen(true)} className="gap-2 font-medium">
            <UserPlus className="h-4 w-4" />
            <span>تعریف مدیر نمایشگاه</span>
          </Button>
        }
      />

      {isLoading ? (
        <PageSkeleton type="table" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : users.length === 0 ? (
        <EmptyState
          title="مدیر نمایشگاهی تعریف نشده است"
          description="سوپرادمین می‌تواند برای هر استان یک مدیر نمایشگاه تعیین کند."
          actionText="تعریف اولین مدیر نمایشگاه"
          onAction={() => setIsCreateOpen(true)}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-border text-muted-foreground whitespace-nowrap">
                  <th scope="col" className="py-3 px-3.5 text-right">نام و خانوادگی</th>
                  <th scope="col" className="py-3 px-3.5 text-right">شماره همراه</th>
                  <th scope="col" className="py-3 px-3.5 text-right">استان</th>
                  <th scope="col" className="py-3 px-3.5 text-right">وضعیت</th>
                  <th scope="col" className="py-3 px-3.5 text-center">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const prov = provinces.find((p) => p.id === u.provinceId);
                  return (
                    <tr
                      key={u.id}
                      className={`border-b border-border/60 hover:bg-muted/20 transition-colors ${u.status === 'inactive' ? 'opacity-70 bg-muted/15' : ''
                        }`}
                    >
                      <td className="py-3 px-3.5 font-semibold text-foreground text-right">
                        {u.name} {u.family}
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap text-right">
                        <span className="font-tabular dir-ltr inline-block text-foreground font-medium">
                          {formatPhoneNumber(u.phone)}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 font-medium text-right">{prov ? prov.name : u.provinceId}</td>

                      <td className="py-3 px-3.5 text-right">
                        <div className="space-y-0.5">
                          <Badge variant={u.status === 'active' ? 'success' : 'destructive'} className="text-xs">
                            {u.status === 'active' ? 'فعال' : 'غیرفعال'}
                          </Badge>
                          {u.requiresPasswordReset && (
                            <span className="block text-xs text-warning">نیازمند رمز جدید</span>
                          )}
                        </div>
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
                              onClick={() => handleReactivate(u)}
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                              فعال‌سازی مجدد
                            </Button>
                          )}

                          {u.requiresPasswordReset && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-xs"
                              isLoading={actingUserId === u.id}
                              onClick={() => handleResendLink(u)}
                              title="ارسال مجدد لینک پیامکی (محدودیت ۲ دقیقه)"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              ارسال دوباره لینک
                            </Button>
                          )}

                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-muted"
                            onClick={() => handleOpenEdit(u)}
                            title="ویرایش مشخصات مدیر نمایشگاه"
                            aria-label={`ویرایش ${u.name} ${u.family || ''}`}
                          >
                            <Edit2 className="h-3.5 w-3.5" />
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

      {/* Create Modal */}
      {isCreateOpen && (
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>تعریف مدیر نمایشگاه جدید</DialogTitle>
              <DialogDescription>
                شماره همراه و استان الزامی است. مدیر نمایشگاه وظیفه مدیریت رویدادها و پرسنل استان را بر عهده دارد.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleCreate} className="space-y-4 py-2 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="u-name" required>نام</Label>
                  <Input
                    id="u-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: محمد"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="u-family" required>نام خانوادگی</Label>
                  <Input
                    id="u-family"
                    value={family}
                    onChange={(e) => setFamily(e.target.value)}
                    placeholder="مثال: صادقی"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="u-phone" required>شماره همراه</Label>
                <Input
                  id="u-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09xxxxxxxxx"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="u-prov" required>استان (غیرقابل تغییر پس از ساخت)</Label>
                <SearchableSelect
                  id="u-prov"
                  value={provinceId}
                  onChange={setProvinceId}
                  options={provinces.map((p) => ({ value: p.id, label: p.name }))}
                  placeholder="انتخاب استان"
                  searchPlaceholder="جستجوی استان..."
                  emptyMessage="استانی یافت نشد."
                />
              </div>

              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsCreateOpen(false)}>
                  انصراف
                </Button>
                <Button type="submit" size="sm" isLoading={isSubmitting}>
                  ثبت مدیر نمایشگاه
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* Edit Exhibition Manager Modal */}
      {editingUser && (
        <Dialog open={Boolean(editingUser)} onOpenChange={(open) => !open && setEditingUser(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Edit2 className="h-5 w-5 text-primary" />
                <span>ویرایش مشخصات مدیر نمایشگاه</span>
              </DialogTitle>
              <DialogDescription>
                ویرایش مشخصات فردی و شماره تماس مدیر نمایشگاه استان
              </DialogDescription>
            </DialogHeader>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleUpdateUser();
              }}
              className="space-y-4 py-2 text-xs"
            >
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-u-name" required>نام</Label>
                  <Input
                    id="edit-u-name"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-u-family" required>نام خانوادگی</Label>
                  <Input
                    id="edit-u-family"
                    value={editFamily}
                    onChange={(e) => setEditFamily(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-u-phone" required>شماره همراه</Label>
                <Input
                  id="edit-u-phone"
                  type="tel"
                  dir="ltr"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="09xxxxxxxxx"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label>استان تخصیص‌یافته</Label>
                <div className="rounded-control border border-border/80 bg-muted/40 px-3 py-2 text-muted-foreground text-xs font-medium">
                  {provinces.find((p) => p.id === editingUser.provinceId)?.name || editingUser.provinceId} (غیرقابل تغییر)
                </div>
              </div>

              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setEditingUser(null)}>
                  انصراف
                </Button>
                <Button type="submit" size="sm" isLoading={isUpdating}>
                  ذخیره تغییرات
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* Reactivation Modal */}
      {reactivatingUser && (
        <Dialog
          open={!!reactivatingUser}
          onOpenChange={(open) => {
            if (!open && !isReactivatingSubmitting) {
              setReactivatingUser(null);
              setReactivationSuccessResult(null);
            }
          }}
        >
          <DialogContent className="max-w-md">
            {!reactivationSuccessResult ? (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <UserCheck className="h-5 w-5 text-primary" />
                    <span>فعال‌سازی مجدد حساب کاربری</span>
                  </DialogTitle>
                  <DialogDescription>
                    تایید فعال‌سازی و ارسال رمز ورود به کاربر
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-2">
                  <div className="rounded-xl border border-border/80 bg-muted/30 p-3.5 space-y-2 text-sm">
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">نام کاربر:</span>
                      <span className="font-semibold text-foreground">
                        {reactivatingUser.name} {reactivatingUser.family || ''}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">شماره همراه:</span>
                      <span className="font-tabular dir-ltr text-foreground font-semibold">
                        {formatPhoneNumber(reactivatingUser.phone)}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-primary/20 bg-primary/5 p-3.5 flex items-start gap-3 text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                    <KeyRound className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                    <span>
                      با تایید شما، حساب این کاربر مجدداً فعال شده و رمز عبور / لینک ورود از طریق پیامک برای شماره همراه کاربر ارسال خواهد شد.
                    </span>
                  </div>
                </div>

                <DialogFooter className="gap-2 sm:gap-0">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isReactivatingSubmitting}
                    onClick={() => setReactivatingUser(null)}
                  >
                    انصراف
                  </Button>
                  <Button
                    size="sm"
                    isLoading={isReactivatingSubmitting}
                    onClick={handleConfirmReactivate}
                  >
                    تایید فعال‌سازی و ارسال رمز
                  </Button>
                </DialogFooter>
              </>
            ) : (
              <>
                <DialogHeader className="text-center sm:text-center items-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 mb-2">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <DialogTitle className="text-center">فعال‌سازی با موفقیت انجام شد</DialogTitle>
                  <DialogDescription className="text-center">
                    رمز عبور و اطلاعات ورود با پیامک به کاربر ارسال گردید.
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-3 py-2 text-center text-sm">
                  <p className="text-muted-foreground">
                    حساب کاربری «{reactivatingUser.name} {reactivatingUser.family || ''}» فعال شد.
                  </p>
                  <div className="rounded-xl border border-emerald-500/20 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                    {reactivationSuccessResult.message}
                  </div>
                </div>

                <DialogFooter className="sm:justify-center">
                  <Button
                    size="sm"
                    className="w-full sm:w-auto min-w-[120px]"
                    onClick={() => {
                      setReactivatingUser(null);
                      setReactivationSuccessResult(null);
                    }}
                  >
                    تایید
                  </Button>
                </DialogFooter>
              </>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
