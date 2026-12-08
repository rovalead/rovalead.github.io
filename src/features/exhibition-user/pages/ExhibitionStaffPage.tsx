import React, { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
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
import { getSession } from '@/mock/api/auth';
import {
  listExhibitionStaff,
  createExhibitionStaff,
  updateExhibitionStaff,
  deactivateExhibitionUser,
  reactivateExhibitionUser,
  resendPasswordResetLink,
} from '@/mock/api/exhibitionUsers';
import { User, ExhibitionPermissions } from '@/mock/types';
import { formatPhoneNumber } from '@/lib/formatters';
import {
  UserPlus,
  UserX,
  UserCheck,
  RefreshCw,
  Edit2,
  Users,
  ShieldCheck,
} from 'lucide-react';

export const ExhibitionStaffPage: React.FC = () => {
  const { toast } = useToast();
  const session = getSession();
  const currentUserId = session?.user?.id;
  const currentProvinceId = session?.user?.provinceId;
  const isStaffUser = Boolean(session?.user?.ownerId);

  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add User Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [name, setName] = useState('');
  const [family, setFamily] = useState('');
  const [phone, setPhone] = useState('');
  const [permissions, setPermissions] = useState<ExhibitionPermissions>({
    canCreate: true,
    canView: true,
    canEdit: false,
    canDelete: false,
    canDeactivate: false,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit User Modal
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editName, setEditName] = useState('');
  const [editFamily, setEditFamily] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editPermissions, setEditPermissions] = useState<ExhibitionPermissions>({
    canCreate: false,
    canView: false,
    canEdit: false,
    canDelete: false,
    canDeactivate: false,
  });
  const [isUpdating, setIsUpdating] = useState(false);

  // Reactivation Modal
  const [reactivatingUser, setReactivatingUser] = useState<User | null>(null);
  const [isReactivatingSubmitting, setIsReactivatingSubmitting] = useState(false);
  const [actingUserId, setActingUserId] = useState<string | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await listExhibitionStaff(currentProvinceId, currentUserId);
      setUsers(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت لیست پرسنل نمایشگاه');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!isStaffUser) {
      loadData();
    }
  }, [currentProvinceId, currentUserId, isStaffUser]);

  if (isStaffUser) {
    return <Navigate to="/exhibition/dashboard" replace />;
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await createExhibitionStaff({
        title,
        name,
        family,
        phone,
        provinceId: currentProvinceId || 'azarbaijan-sharghi',
        ownerId: currentUserId,
        permissions,
      });

      toast({
        title: 'کاربر نمایشگاه اضافه شد',
        description: `کاربر «${name} ${family}» با عنوان «${title}» و تیک‌های دسترسی مشخص ثبت شد.`,
        variant: 'success',
      });
      setIsAddOpen(false);
      setTitle('');
      setName('');
      setFamily('');
      setPhone('');
      setPermissions({
        canCreate: true,
        canView: true,
        canEdit: false,
        canDelete: false,
        canDeactivate: false,
      });
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا در ثبت کاربر',
        description: err instanceof Error ? err.message : 'خطا رخ داده است.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditModal = (u: User) => {
    setEditingUser(u);
    setEditTitle(u.title || '');
    setEditName(u.name || '');
    setEditFamily(u.family || '');
    setEditPhone(u.phone || '');
    setEditPermissions(
      u.exhibitionPermissions || {
        canCreate: false,
        canView: false,
        canEdit: false,
        canDelete: false,
        canDeactivate: false,
      }
    );
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setIsUpdating(true);
    try {
      await updateExhibitionStaff(editingUser.id, {
        title: editTitle,
        name: editName,
        family: editFamily,
        phone: editPhone,
        permissions: editPermissions,
      });

      toast({
        title: 'اطلاعات کاربر ویرایش شد',
        description: 'عنوان شغلی، مشخصات و سطح دسترسی با موفقیت به‌روزرسانی شد.',
        variant: 'success',
      });
      setEditingUser(null);
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا در ویرایش',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeactivate = async (u: User) => {
    setActingUserId(u.id);
    try {
      await deactivateExhibitionUser(u.id);
      toast({
        title: 'کاربر غیرفعال شد',
        description: `کاربر «${u.name} ${u.family || ''}» غیرفعال گردید.`,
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

  const handleReactivate = async () => {
    if (!reactivatingUser) return;
    setIsReactivatingSubmitting(true);
    try {
      const res = await reactivateExhibitionUser(reactivatingUser.id);
      toast({
        title: 'فعال‌سازی مجدد کاربر',
        description: res.message,
        variant: 'success',
      });
      setReactivatingUser(null);
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا در فعال‌سازی',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
      setReactivatingUser(null);
    } finally {
      setIsReactivatingSubmitting(false);
    }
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="کاربران و پرسنل نمایشگاه"
        description="تعریف پرسنل نمایشگاه با عنوان شغلی، مشخصات فردی و تعیین تیک‌های دسترسی به رویدادها."
        breadcrumbs={[
          { label: 'خانه', href: '/' },
          { label: 'داشبورد استان', href: '/exhibition/dashboard' },
          { label: 'کاربران نمایشگاه' },
        ]}
        actions={
          <Button size="sm" onClick={() => setIsAddOpen(true)} className="gap-2 font-medium">
            <UserPlus className="h-4 w-4" />
            <span>افزودن کاربر</span>
          </Button>
        }
      />

      {isLoading ? (
        <PageSkeleton type="table" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : users.length === 0 ? (
        <EmptyState
          title="کاربری برای این نمایشگاه ثبت نشده است"
          description="مسئول نمایشگاه می‌تواند پرسنل و اپراتورهای اجرایی را با عنوان و تیک‌های دسترسی تعریف کند."
          actionText="افزودن اولین کاربر"
          onAction={() => setIsAddOpen(true)}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-border text-muted-foreground whitespace-nowrap">
                  <th scope="col" className="py-3 px-3.5 text-right">عنوان</th>
                  <th scope="col" className="py-3 px-3.5 text-right">نام و خانوادگی</th>
                  <th scope="col" className="py-3 px-3.5 text-right">شماره همراه</th>
                  <th scope="col" className="py-3 px-3.5 text-right">۵ تیک دسترسی</th>
                  <th scope="col" className="py-3 px-3.5 text-right">وضعیت</th>
                  <th scope="col" className="py-3 px-3.5 text-center">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const p = u.exhibitionPermissions || {
                    canCreate: false,
                    canView: false,
                    canEdit: false,
                    canDelete: false,
                    canDeactivate: false,
                  };

                  return (
                    <tr
                      key={u.id}
                      className={`border-b border-border/60 hover:bg-muted/20 transition-colors ${
                        u.status === 'inactive' ? 'opacity-70 bg-muted/15' : ''
                      }`}
                    >
                      <td className="py-3 px-3.5 font-medium text-foreground text-right whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-muted text-xs font-semibold text-foreground">
                          {u.title || 'کاربر نمایشگاه'}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 font-semibold text-foreground text-right">
                        {u.name} {u.family}
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap text-right">
                        <span className="dir-ltr inline-block tabular-nums font-mono text-xs">
                          {formatPhoneNumber(u.phone)}
                        </span>
                      </td>

                      <td className="py-3 px-3.5 text-right">
                        <div className="flex flex-wrap gap-1 justify-start">
                          {p.canCreate && <Badge variant="secondary" className="text-[11px] font-normal">ساخت</Badge>}
                          {p.canView && <Badge variant="secondary" className="text-[11px] font-normal">مشاهده</Badge>}
                          {p.canEdit && <Badge variant="secondary" className="text-[11px] font-normal">ویرایش</Badge>}
                          {p.canDelete && <Badge variant="secondary" className="text-[11px] font-normal">حذف</Badge>}
                          {p.canDeactivate && <Badge variant="secondary" className="text-[11px] font-normal">غیرفعال‌سازی</Badge>}
                        </div>
                      </td>

                      <td className="py-3 px-3.5 text-right">
                        <div className="space-y-0.5">
                          <Badge variant={u.status === 'active' ? 'default' : 'destructive'} className="text-xs">
                            {u.status === 'active' ? 'فعال' : 'غیرفعال'}
                          </Badge>
                          {u.requiresPasswordReset && (
                            <span className="block text-[11px] text-warning">نیازمند رمز جدید</span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs gap-1"
                            onClick={() => openEditModal(u)}
                            title="ویرایش مشخصات و دسترسی‌ها"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                            <span>ویرایش</span>
                          </Button>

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
                              onClick={() => setReactivatingUser(u)}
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
                              title="ارسال مجدد لینک پیامکی تغییر رمز"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </Button>
                          )}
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

      {/* Add User Modal */}
      {isAddOpen && (
        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>افزودن کاربر جدید نمایشگاه</DialogTitle>
              <DialogDescription>
                با تعیین عنوان شغلی، مشخصات و تیک‌های دسترسی، دسترسی کاربر به رویدادها را مشخص کنید.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleCreate} className="space-y-4 py-2 text-xs">
              <div className="space-y-1.5">
                <Label htmlFor="staff-title" required>عنوان</Label>
                <Input
                  id="staff-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: مسئول ثبت‌نام، کارشناس سالن، اپراتور ایونت"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="staff-name" required>اسم (نام)</Label>
                  <Input
                    id="staff-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: علی"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="staff-family" required>فامیل (نام خانوادگی)</Label>
                  <Input
                    id="staff-family"
                    value={family}
                    onChange={(e) => setFamily(e.target.value)}
                    placeholder="مثال: رضایی"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="staff-phone" required>شماره همراه</Label>
                <Input
                  id="staff-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09xxxxxxxxx"
                  required
                />
              </div>

              {/* 5 Permission Checkboxes */}
              <div className="space-y-2 pt-3 border-t border-border">
                <Label className="font-semibold">پنج تیک مستقل دسترسی به ایونت‌های استان:</Label>
                <div className="space-y-2 p-3 bg-muted/40 rounded-control border border-border">
                  {(
                    [
                      { key: 'canCreate', label: 'ساخت ایونت' },
                      { key: 'canView', label: 'مشاهده ایونت‌ها' },
                      { key: 'canEdit', label: 'ویرایش ایونت (قبل از شروع)' },
                      { key: 'canDelete', label: 'حذف ایونت (قبل از شروع)' },
                      { key: 'canDeactivate', label: 'غیرفعال‌سازی و پیش‌نویس کردن ایونت' },
                    ] as const
                  ).map((perm) => (
                    <label key={perm.key} className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={permissions[perm.key]}
                        onChange={(e) =>
                          setPermissions({ ...permissions, [perm.key]: e.target.checked })
                        }
                        className="rounded text-primary h-4 w-4"
                      />
                      <span>{perm.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsAddOpen(false)}>
                  انصراف
                </Button>
                <Button type="submit" size="sm" isLoading={isSubmitting}>
                  ثبت کاربر
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <Dialog open={Boolean(editingUser)} onOpenChange={(open) => !open && setEditingUser(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>ویرایش کاربر نمایشگاه</DialogTitle>
              <DialogDescription>
                ویرایش عنوان شغلی، مشخصات و تیک‌های دسترسی «{editingUser.name} {editingUser.family}»
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleUpdate} className="space-y-4 py-2 text-xs">
              <div className="space-y-1.5">
                <Label htmlFor="edit-staff-title" required>عنوان</Label>
                <Input
                  id="edit-staff-title"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="مثال: مسئول ثبت‌نام، کارشناس سالن"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="edit-staff-name" required>نام</Label>
                  <Input
                    id="edit-staff-name"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-staff-family" required>نام خانوادگی</Label>
                  <Input
                    id="edit-staff-family"
                    value={editFamily}
                    onChange={(e) => setEditFamily(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-staff-phone" required>شماره همراه</Label>
                <Input
                  id="edit-staff-phone"
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  required
                />
              </div>

              {/* 5 Permission Checkboxes */}
              <div className="space-y-2 pt-3 border-t border-border">
                <Label className="font-semibold">پنج تیک مستقل دسترسی به ایونت‌های استان:</Label>
                <div className="space-y-2 p-3 bg-muted/40 rounded-control border border-border">
                  {(
                    [
                      { key: 'canCreate', label: 'ساخت ایونت' },
                      { key: 'canView', label: 'مشاهده ایونت‌ها' },
                      { key: 'canEdit', label: 'ویرایش ایونت (قبل از شروع)' },
                      { key: 'canDelete', label: 'حذف ایونت (قبل از شروع)' },
                      { key: 'canDeactivate', label: 'غیرفعال‌سازی و پیش‌نویس کردن ایونت' },
                    ] as const
                  ).map((perm) => (
                    <label key={perm.key} className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={editPermissions[perm.key]}
                        onChange={(e) =>
                          setEditPermissions({ ...editPermissions, [perm.key]: e.target.checked })
                        }
                        className="rounded text-primary h-4 w-4"
                      />
                      <span>{perm.label}</span>
                    </label>
                  ))}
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

      {/* Reactivate Confirmation Modal */}
      {reactivatingUser && (
        <Dialog open={Boolean(reactivatingUser)} onOpenChange={(open) => !open && setReactivatingUser(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>فعال‌سازی مجدد کاربر</DialogTitle>
              <DialogDescription>
                آیا از فعال‌سازی مجدد «{reactivatingUser.name} {reactivatingUser.family}» مطمئن هستید؟
              </DialogDescription>
            </DialogHeader>

            <div className="p-3 bg-muted/60 text-xs rounded-control space-y-1">
              <span className="font-semibold block">قانون امنیتی:</span>
              <p className="text-muted-foreground">
                اگر از زمان غیرفعال‌سازی کمتر از ۲۴ ساعت گذشته باشد، حساب بلافاصله با رمز قبلی فعال می‌شود. در صورت گذشت بیش از ۲۴ ساعت، رمز قبلی باطل شده و لینک پیامکی جهت تعیین رمز جدید برای کاربر ارسال می‌گردد.
              </p>
            </div>

            <DialogFooter className="pt-2">
              <Button variant="outline" size="sm" onClick={() => setReactivatingUser(null)}>
                انصراف
              </Button>
              <Button size="sm" isLoading={isReactivatingSubmitting} onClick={handleReactivate}>
                تأیید فعال‌سازی
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
