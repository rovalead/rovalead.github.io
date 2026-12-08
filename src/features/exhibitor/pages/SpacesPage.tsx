import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { SearchableSelect } from '@/components/SearchableSelect';
import { PageSkeleton } from '@/components/PageSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState } from '@/components/EmptyState';
import { useToast } from '@/components/ui/use-toast';
import { getSession } from '@/mock/api/auth';
import { listUnifiedExhibitorSpaces, createWorkspace, deleteWorkspace, UnifiedExhibitorSpace } from '@/mock/api/workspaces';
import { listProvinces } from '@/mock/api/provinces';
import { Province } from '@/mock/types';
import { toPersianDigits } from '@/lib/formatters';
import { Store, Plus, Trash2, Flame, Layers, AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';

export const SpacesPage: React.FC = () => {
  const session = getSession();
  const { toast } = useToast();

  const exhibitorId = session?.user.id || 'exh-1';

  const [spaces, setSpaces] = useState<UnifiedExhibitorSpace[]>([]);
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // New Workspace Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newProvinceId, setNewProvinceId] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Delete Workspace Modal
  const [deletingSpace, setDeletingSpace] = useState<UnifiedExhibitorSpace | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [spacesData, provsData] = await Promise.all([
        listUnifiedExhibitorSpaces(exhibitorId, session?.user.phone || ''),
        listProvinces(),
      ]);
      setSpaces(spacesData);
      setProvinces(provsData);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در بارگذاری');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newProvinceId) {
      toast({
        title: 'خطای اعتبارسنجی',
        description: 'موضوع و استان فضای کاری الزامی هستند.',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await createWorkspace(exhibitorId, newProvinceId, newTitle, newDesc);
      toast({
        title: 'فضای کاری ایجاد شد',
        description: 'فضای کاری جدید به لیست شما افزوده شد.',
        variant: 'success',
      });
      setIsCreateOpen(false);
      setNewTitle('');
      setNewDesc('');
      setNewProvinceId('');
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا در ایجاد',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteWorkspace = async () => {
    if (!deletingSpace) return;
    setIsDeleting(true);
    try {
      await deleteWorkspace(deletingSpace.id, exhibitorId);
      toast({
        title: 'فضای کاری حذف شد',
        description: 'فضای کاری با موفقیت حذف گردید.',
        variant: 'success',
      });
      setDeletingSpace(null);
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا در حذف',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="فضاهای کاری و غرفه‌های من"
        description="لیست واحد غرفه‌های اساین‌شده توسط نمایشگاه و فضاهای کاری خودساخته."
        breadcrumbs={[
          { label: 'خانه', href: '/' },
          { label: 'فضاهای کاری' },
        ]}
        actions={
          <Button size="sm" onClick={() => setIsCreateOpen(true)} className="gap-2 font-medium">
            <Plus className="h-4 w-4" />
            <span>فضای کاری جدید</span>
          </Button>
        }
      />

      {isLoading ? (
        <PageSkeleton type="cards" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : spaces.length === 0 ? (
        <EmptyState
          title="غرفه یا فضای کاری وجود ندارد"
          description="شما می‌توانید برای پیگیری لیدها یا انبارهای مختلف خود یک فضای کاری مستقل ایجاد کنید."
          actionText="ایجاد اولین فضای کاری"
          onAction={() => setIsCreateOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {spaces.map((s) => (
            <Card key={s.id} className="rounded-2xl border border-border/80 shadow-card hover:shadow-card-hover flex flex-col justify-between transition-all duration-300">
              <CardHeader className="pb-3 border-b border-border/60">
                <div className="space-y-2">
                  <Badge variant={s.type === 'booth' ? 'default' : 'secondary'} className="text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                    {s.type === 'booth' ? 'غرفه رسمی نمایشگاه' : 'فضای کاری مستقل'}
                  </Badge>
                  <div className="min-w-0">
                    <CardTitle className="text-base font-bold text-foreground">{s.title}</CardTitle>
                    <CardDescription className="mt-1 text-xs leading-relaxed text-muted-foreground">{s.subtitle}</CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4 pt-4">
                {/* 4 Stat Badges (FR-009 in 004) */}
                <div className="grid grid-cols-4 gap-1.5 p-2.5 bg-muted/40 rounded-xl text-center">
                  <div>
                    <span className="text-[11px] sm:text-xs text-muted-foreground font-medium block">کل لیدها</span>
                    <span className="text-lg sm:text-xl font-black tabular-nums text-foreground block mt-0.5">{toPersianDigits(s.stats.totalLeads)}</span>
                  </div>
                  <div>
                    <span className="text-[11px] sm:text-xs text-red-900/80 dark:text-red-400/90 font-medium block">داغ</span>
                    <span className="text-lg sm:text-xl font-black tabular-nums text-red-800 dark:text-red-400 block mt-0.5">{toPersianDigits(s.stats.hotLeads)}</span>
                  </div>
                  <div>
                    <span className="text-[11px] sm:text-xs text-amber-800/80 dark:text-amber-400/90 font-medium block">گرم</span>
                    <span className="text-lg sm:text-xl font-black tabular-nums text-amber-700 dark:text-amber-400 block mt-0.5">{toPersianDigits(s.stats.warmLeads)}</span>
                  </div>
                  <div>
                    <span className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 font-medium block">سرد</span>
                    <span className="text-lg sm:text-xl font-black tabular-nums text-slate-700 dark:text-slate-300 block mt-0.5">{toPersianDigits(s.stats.coldLeads)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-border/60">
                  <Link to={`/leads?spaceId=${s.id}`}>
                    <Button variant="outline" size="sm" className="font-medium hover:border-primary hover:text-primary">
                      مشاهده لیدها
                    </Button>
                  </Link>

                  {s.type === 'workspace' && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:bg-destructive/10 rounded-lg"
                      onClick={() => setDeletingSpace(s)}
                      title="حذف فضای کاری"
                      aria-label={`حذف فضای کاری ${s.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Workspace Modal */}
      {isCreateOpen && (
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>ایجاد فضای کاری جدید</DialogTitle>
              <DialogDescription>
                فیلدهای فضای کاری: استان، موضوع (متن آزاد) و توضیحات.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleCreateWorkspace} className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label htmlFor="ws-title" required>موضوع فضای کاری</Label>
                <Input
                  id="ws-title"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="مثال: انبار شیراز یا دفتر تبریز"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ws-prov" required>استان</Label>
                <SearchableSelect
                  id="ws-prov"
                  value={newProvinceId}
                  onChange={setNewProvinceId}
                  options={provinces.map((p) => ({ value: p.id, label: p.name }))}
                  placeholder="انتخاب استان..."
                  searchPlaceholder="جستجوی استان..."
                  emptyMessage="استانی یافت نشد."
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ws-desc">توضیحات</Label>
                <Textarea
                  id="ws-desc"
                  rows={3}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="توضیحات تکمیلی اختیاری در مورد این فضا..."
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" size="sm" onClick={() => setIsCreateOpen(false)}>
                  انصراف
                </Button>
                <Button type="submit" size="sm" isLoading={isSubmitting}>
                  ایجاد فضای کاری
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* Delete Workspace Confirmation Modal (FR-010: با حذف، این اطلاعات پاک می‌شود، موافقی؟) */}
      {deletingSpace && (
        <Dialog open={Boolean(deletingSpace)} onOpenChange={(open) => !open && setDeletingSpace(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="text-destructive">هشدار حذف فضای کاری</DialogTitle>
              <DialogDescription>
                آیا از حذف فضای کاری «{deletingSpace.title}» مطمئن هستید؟
              </DialogDescription>
            </DialogHeader>

            <div className="p-3 bg-destructive/10 text-destructive text-xs rounded-control flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>با حذف، این اطلاعات پاک می‌شود، موافقی؟</span>
            </div>

            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => setDeletingSpace(null)}>
                انصراف
              </Button>
              <Button variant="destructive" size="sm" isLoading={isDeleting} onClick={handleDeleteWorkspace}>
                بله، حذف شود
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
