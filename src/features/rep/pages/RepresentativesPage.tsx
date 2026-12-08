import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { PageSkeleton } from '@/components/PageSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState } from '@/components/EmptyState';
import { useToast } from '@/components/ui/use-toast';
import { getSession } from '@/mock/api/auth';
import {
  listRepresentatives,
  addRepresentative,
  updateRepresentative,
  toggleRepresentativeStatus,
  deleteRepresentative,
  getRepStats,
  RepStats,
} from '@/mock/api/representatives';
import { listUnifiedExhibitorSpaces, UnifiedExhibitorSpace } from '@/mock/api/workspaces';
import { Representative } from '@/mock/types';
import { toPersianDigits, formatPhoneNumber } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { Users, UserPlus, Trash2, Shield, Eye, AlertCircle } from 'lucide-react';

export const RepresentativesPage: React.FC = () => {
  const session = getSession();
  const { toast } = useToast();

  const exhibitorId = session?.user.id || 'exh-1';

  const [representatives, setRepresentatives] = useState<Representative[]>([]);
  const [repStats, setRepStats] = useState<RepStats[]>([]);
  const [spaces, setSpaces] = useState<UnifiedExhibitorSpace[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add Rep Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [canViewDashboard, setCanViewDashboard] = useState(false);
  const [dashboardScope, setDashboardScope] = useState<'self' | 'all'>('self');
  const [selectedSpaces, setSelectedSpaces] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Delete Confirm Modal
  const [deletingRep, setDeletingRep] = useState<Representative | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Helper to get default selected space (default to the last booth)
  const getDefaultSelectedSpaces = (spaceList: UnifiedExhibitorSpace[]): string[] => {
    const boothSpaces = spaceList.filter((s) => s.type === 'booth' || s.id.startsWith('booth'));
    if (boothSpaces.length > 0) {
      return [boothSpaces[boothSpaces.length - 1].id];
    }
    if (spaceList.length > 0) {
      return [spaceList[spaceList.length - 1].id];
    }
    return [];
  };

  const handleOpenAdd = () => {
    setName('');
    setPhone('');
    setCanViewDashboard(false);
    setDashboardScope('self');
    setSelectedSpaces(getDefaultSelectedSpaces(spaces));
    setIsAddOpen(true);
  };

  const loadData = async (showSkeleton = true) => {
    if (showSkeleton) setIsLoading(true);
    setError(null);
    try {
      const [reps, stats, sp] = await Promise.all([
        listRepresentatives(exhibitorId),
        getRepStats(exhibitorId),
        listUnifiedExhibitorSpaces(exhibitorId, session?.user.phone || ''),
      ]);
      setRepresentatives(reps);
      setRepStats(stats);
      setSpaces(sp);
      setSelectedSpaces((prev) => (prev.length > 0 ? prev : getDefaultSelectedSpaces(sp)));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در بارگذاری');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData(true);
  }, []);

  const handleAddRep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      toast({
        title: 'خطای اعتبارسنجی',
        description: 'نام و شماره موبایل ثبت کننده غرفه الزامی هستند.',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await addRepresentative(exhibitorId, {
        name,
        phone,
        assignedWorkspaceIds: selectedSpaces.filter((s) => s.startsWith('ws')),
        assignedBoothIds: selectedSpaces.filter((s) => s.startsWith('booth')),
        canViewDashboard,
        dashboardScope,
      });

      toast({
        title: 'ثبت کننده غرفه افزوده شد',
        description: 'ثبت کننده جدید با موفقیت به غرفه اضافه شد.',
        variant: 'success',
      });

      setIsAddOpen(false);
      setName('');
      setPhone('');
      setSelectedSpaces(getDefaultSelectedSpaces(spaces));
      setCanViewDashboard(false);
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا در افزودن ثبت کننده غرفه',
        description: err instanceof Error ? err.message : 'خطای سرور',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (rep: Representative) => {
    const isActivating = rep.status === 'inactive';
    const newStatus = isActivating ? 'active' : 'inactive';

    // Optimistic UI update
    setRepresentatives((prev) =>
      prev.map((r) => (r.id === rep.id ? { ...r, status: newStatus } : r))
    );

    try {
      await toggleRepresentativeStatus(rep.id, exhibitorId, isActivating);
      toast({
        title: isActivating ? 'ثبت کننده غرفه فعال شد' : 'ثبت کننده غرفه غیرفعال شد',
        description: `وضعیت ثبت کننده غرفه «${rep.name}» تغییر یافت.`,
        variant: 'default',
      });
    } catch (err: unknown) {
      // Revert optimistic update
      setRepresentatives((prev) =>
        prev.map((r) => (r.id === rep.id ? { ...r, status: rep.status } : r))
      );
      toast({
        title: 'خطا در تغییر وضعیت',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    }
  };

  const handleUpdateDashboardAccess = async (rep: Representative, canView: boolean, scope: 'self' | 'all') => {
    // Optimistic UI update immediately
    setRepresentatives((prev) =>
      prev.map((r) =>
        r.id === rep.id ? { ...r, canViewDashboard: canView, dashboardScope: scope } : r
      )
    );

    try {
      await updateRepresentative(rep.id, exhibitorId, {
        canViewDashboard: canView,
        dashboardScope: scope,
      });
      toast({
        title: 'دسترسی داشبورد به‌روزرسانی شد',
        description: `دسترسی داشبورد برای ${rep.name} تغییر یافت.`,
        variant: 'success',
      });
    } catch (err: unknown) {
      // Revert optimistic update
      setRepresentatives((prev) =>
        prev.map((r) =>
          r.id === rep.id ? { ...r, canViewDashboard: rep.canViewDashboard, dashboardScope: rep.dashboardScope } : r
        )
      );
      toast({
        title: 'خطا در به‌روزرسانی دسترسی',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    }
  };

  const handleDelete = async () => {
    if (!deletingRep) return;
    setIsDeleting(true);
    try {
      await deleteRepresentative(deletingRep.id, exhibitorId);
      toast({
        title: 'ثبت کننده غرفه حذف شد',
        description: 'ثبت کننده غرفه بدون داده با موفقیت حذف گردید.',
        variant: 'success',
      });
      setDeletingRep(null);
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطای حذف (قاعده سیستم)',
        description: err instanceof Error ? err.message : 'ثبت کننده غرفه دارای داده قابل حذف نیست.',
        variant: 'destructive',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="مدیریت ثبت‌کنندگان غرفه"
        description="افزودن و مدیریت نیروهای فعال غرفه جهت جمع‌آوری لید، اسکن و مشاهده آمار."
        breadcrumbs={[
          { label: 'خانه', href: '/' },
          { label: 'ثبت‌کنندگان غرفه' },
        ]}
        actions={
          <Button size="sm" onClick={handleOpenAdd} className="gap-2 font-medium">
            <UserPlus className="h-4 w-4" />
            <span>افزودن ثبت کننده غرفه</span>
          </Button>
        }
      />

      {isLoading ? (
        <PageSkeleton type="cards" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : representatives.length === 0 ? (
        <EmptyState
          title="ثبت‌کننده‌ای تعریف نشده است"
          description="با افزودن ثبت کننده غرفه، همکاران شما در غرفه می‌توانند با شماره موبایل خود وارد برنامه شوند و لید جمع کنند."
          actionText="افزودن اولین ثبت کننده غرفه"
          onAction={handleOpenAdd}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {representatives.map((rep) => {
            const stat = repStats.find((s) => s.repId === rep.id);
            return (
              <Card
                key={rep.id}
                className="rounded-2xl border border-border/80 bg-card shadow-card hover:shadow-card-hover flex flex-col justify-between transition-all duration-300"
              >
                <CardHeader className="pb-3 border-b border-border/60">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary font-bold text-sm">
                        {rep.name.charAt(0)}
                      </div>
                      <div>
                        <CardTitle className="text-base font-bold flex items-center gap-2">
                          <span>{rep.name}</span>
                          {rep.status === 'inactive' && (
                            <Badge variant="destructive" className="text-[10px]">
                              غیرفعال
                            </Badge>
                          )}
                        </CardTitle>
                        <CardDescription className="text-xs font-tabular dir-ltr text-end mt-0.5 text-muted-foreground font-medium whitespace-nowrap">
                          {formatPhoneNumber(rep.phone)}
                        </CardDescription>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 rounded-lg text-destructive hover:bg-destructive/10"
                        onClick={() => setDeletingRep(rep)}
                        title="حذف ثبت کننده غرفه"
                        aria-label={`حذف ثبت کننده غرفه ${rep.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 pt-4">
                  {/* Stats of this Representative (FR-009 in 006) */}
                  <div className="grid grid-cols-4 gap-1.5 p-2.5 bg-muted/40 rounded-xl text-center">
                    <div>
                      <span className="text-[11px] sm:text-xs text-muted-foreground font-medium block">کل ثبت‌ها</span>
                      <span className="text-lg sm:text-xl font-black tabular-nums text-foreground block mt-0.5">{toPersianDigits(stat?.totalLeads || 0)}</span>
                    </div>
                    <div>
                      <span className="text-[11px] sm:text-xs text-red-900/80 dark:text-red-400/90 font-medium block">داغ</span>
                      <span className="text-lg sm:text-xl font-black tabular-nums text-red-800 dark:text-red-400 block mt-0.5">{toPersianDigits(stat?.hotCount || 0)}</span>
                    </div>
                    <div>
                      <span className="text-[11px] sm:text-xs text-amber-800/80 dark:text-amber-400/90 font-medium block">گرم</span>
                      <span className="text-lg sm:text-xl font-black tabular-nums text-amber-700 dark:text-amber-400 block mt-0.5">{toPersianDigits(stat?.warmCount || 0)}</span>
                    </div>
                    <div>
                      <span className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 font-medium block">سرد</span>
                      <span className="text-lg sm:text-xl font-black tabular-nums text-slate-700 dark:text-slate-300 block mt-0.5">{toPersianDigits(stat?.coldCount || 0)}</span>
                    </div>
                  </div>

                  {/* Dashboard Access Control (FR-010, FR-011 in 013) */}
                  <div className="p-3 bg-muted/40 border border-border/70 rounded-xl space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium flex items-center gap-1.5">
                        <Eye className="h-4 w-4 text-primary" />
                        دسترسی مشاهده داشبورد:
                      </span>
                      <Switch
                        checked={rep.canViewDashboard}
                        onCheckedChange={(checked) =>
                          handleUpdateDashboardAccess(rep, checked, rep.dashboardScope)
                        }
                      />
                    </div>

                    <div
                      className={cn(
                        'flex items-center justify-between pt-2 border-t border-border/60 text-xs transition-opacity duration-200',
                        rep.canViewDashboard ? 'opacity-100' : 'opacity-40 pointer-events-none'
                      )}
                    >
                      <span className="text-muted-foreground font-medium">محدوده نمایش آمار:</span>
                      <div className="flex items-center gap-3">
                        <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-foreground select-none">
                          <input
                            type="radio"
                            name={`scope-${rep.id}`}
                            value="all"
                            disabled={!rep.canViewDashboard}
                            checked={rep.dashboardScope === 'all'}
                            onChange={() => handleUpdateDashboardAccess(rep, true, 'all')}
                            className="h-3.5 w-3.5 text-primary border-border focus:ring-primary focus:ring-2 cursor-pointer accent-primary"
                          />
                          <span>کل غرفه</span>
                        </label>

                        <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-foreground select-none">
                          <input
                            type="radio"
                            name={`scope-${rep.id}`}
                            value="self"
                            disabled={!rep.canViewDashboard}
                            checked={rep.dashboardScope === 'self'}
                            onChange={() => handleUpdateDashboardAccess(rep, true, 'self')}
                            className="h-3.5 w-3.5 text-primary border-border focus:ring-primary focus:ring-2 cursor-pointer accent-primary"
                          />
                          <span>فقط خودش</span>
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Active / Inactive Toggle (FR-011 in 006) */}
                  <div className="flex items-center justify-between pt-2 border-t border-border">
                    <span className="text-xs text-muted-foreground">وضعیت حساب:</span>
                    <Button
                      size="sm"
                      variant={rep.status === 'active' ? 'outline' : 'secondary'}
                      className="h-7 text-xs"
                      onClick={() => handleToggleStatus(rep)}
                    >
                      {rep.status === 'active' ? 'غیرفعال کردن' : 'فعال‌سازی مجدد'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add Rep Modal */}
      {isAddOpen && (
        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>افزودن ثبت‌کننده جدید غرفه</DialogTitle>
              <DialogDescription>
                با وارد کردن شماره موبایل و نام، ثبت‌کننده غرفه می‌تواند با OTP وارد سیستم شود.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleAddRep} className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label htmlFor="rep-name" required>نام و نام خانوادگی ثبت‌کننده غرفه</Label>
                <Input
                  id="rep-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: علی کاظمی"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="rep-phone" required>شماره موبایل</Label>
                <Input
                  id="rep-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09xxxxxxxxx"
                  required
                />
              </div>

              {/* Space permissions */}
              <div className="space-y-1.5">
                <Label>دسترسی به غرفه‌ها و فضاهای کاری</Label>
                <div className="max-h-32 overflow-y-auto space-y-1 p-2 border border-border rounded-control bg-white dark:bg-card">
                  {spaces.map((sp) => (
                    <label key={sp.id} className="flex items-center gap-2 text-xs cursor-pointer p-1 rounded hover:bg-muted">
                      <input
                        type="checkbox"
                        checked={selectedSpaces.includes(sp.id)}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedSpaces([...selectedSpaces, sp.id]);
                          else setSelectedSpaces(selectedSpaces.filter((id) => id !== sp.id));
                        }}
                        className="rounded border-border text-primary"
                      />
                      <span>{sp.title}</span>
                    </label>
                  ))}
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" size="sm" onClick={() => setIsAddOpen(false)}>
                  انصراف
                </Button>
                <Button type="submit" size="sm" isLoading={isSubmitting}>
                  ثبت ثبت‌کننده غرفه
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* Delete Representative Confirmation Modal (FR-011 in 006: Rule check) */}
      {deletingRep && (
        <Dialog open={Boolean(deletingRep)} onOpenChange={(open) => !open && setDeletingRep(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="text-destructive">حذف ثبت‌کننده غرفه</DialogTitle>
              <DialogDescription>
                آیا از حذف «{deletingRep.name}» مطمئن هستید؟
              </DialogDescription>
            </DialogHeader>

            <div className="p-3 bg-muted/60 text-xs rounded-control space-y-1">
              <span className="font-semibold block">توجه:</span>
              <p className="text-muted-foreground">
                تا وقتی ثبت‌کننده غرفه داده‌ای ثبت نکرده، حذف ممکن است. در صورتی که ثبت‌کننده حتی یک لید ثبت کرده باشد، حذف انجام نمی‌شود و فقط می‌توانید او را غیرفعال کنید.
              </p>
            </div>

            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => setDeletingRep(null)}>
                انصراف
              </Button>
              <Button variant="destructive" size="sm" isLoading={isDeleting} onClick={handleDelete}>
                تأیید و تلاش برای حذف
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
