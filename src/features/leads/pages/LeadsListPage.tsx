import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from '@/components/ui/sheet';
import { Label } from '@/components/ui/label';
import { PageSkeleton } from '@/components/PageSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState } from '@/components/EmptyState';
import { Pagination } from '@/components/Pagination';
import { useToast } from '@/components/ui/use-toast';
import { getSession } from '@/mock/api/auth';
import { listLeads, updateLeadBadge, updateLeadFollowup, deleteLead, exportLeadsToExcel } from '@/mock/api/leads';
import { getExhibitorPlanStatus } from '@/mock/api/packages';
import { Lead, BadgeType, FollowupStatus } from '@/mock/types';
import { PROVINCES } from '@/mock/db';
import { toPersianDigits, formatJalaliDate, formatPhoneNumber } from '@/lib/formatters';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  Filter,
  FileSpreadsheet,
  UserPlus,
  Lock,
  Edit2,
  Trash2,
  Flame,
  CheckCircle,
  Clock,
  Sparkles,
  Eye,
} from 'lucide-react';

export const LeadsListPage: React.FC = () => {
  const session = getSession();
  const { toast } = useToast();

  const exhibitorId = session?.activeRole === 'rep'
    ? session.user.ownerId || 'exh-1'
    : session?.user.id || 'exh-1';

  const planStatus = getExhibitorPlanStatus(exhibitorId);

  const [searchParams, setSearchParams] = useSearchParams();
  const queryBadge = searchParams.get('badge') || 'all';
  const queryStatus = searchParams.get('status') || 'all';
  // فیلتر یک روز مشخص (از نمودار قیف داشبورد)
  const dateFilter = searchParams.get('date') || '';
  const boothParam = searchParams.get('booth') || '';
  const workspaceParam = searchParams.get('workspace') || '';

  const [leads, setLeads] = useState<Lead[]>([]);
  const [search, setSearch] = useState('');
  const [badgeFilter, setBadgeFilter] = useState<string>(queryBadge);
  const [statusFilter, setStatusFilter] = useState<string>(queryStatus);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const qBadge = searchParams.get('badge') || 'all';
    const qStatus = searchParams.get('status') || 'all';
    setBadgeFilter(qBadge);
    setStatusFilter(qStatus);
  }, [searchParams]);

  // View Details Drawer
  const [viewingLead, setViewingLead] = useState<Lead | null>(null);

  // Edit Followup / Badge Modal
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [editBadge, setEditBadge] = useState<BadgeType>('warm');
  const [editStatus, setEditStatus] = useState<FollowupStatus>('none');
  const [editNotes, setEditNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Delete Confirm Modal
  const [deletingLead, setDeletingLead] = useState<Lead | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  const statusLabels: Record<FollowupStatus, { label: string; variant?: string }> = {
    none: { label: 'بدون پیگیری' },
    followed_up: { label: 'پیگیری‌شده' },
    in_dialogue: { label: 'در روند گفتگو' },
    meeting: { label: 'قرار ملاقات' },
    lost: { label: 'از دست رفته' },
    cancelled: { label: 'انصراف از پیگیری' },
  };

  const handleInlineStatusChange = async (lead: Lead, newStatus: FollowupStatus) => {
    if (lead.followupStatus === newStatus) return;

    if (lead.isLocked) {
      toast({
        title: 'لید قفل است',
        description: 'برای تغییر وضعیت لیدهای قفل‌شده ابتدا بسته پرو تهیه کنید.',
        variant: 'destructive',
      });
      return;
    }

    const previousStatus = lead.followupStatus;

    // Optimistic UI update
    setLeads((prevLeads) =>
      prevLeads.map((l) => (l.id === lead.id ? { ...l, followupStatus: newStatus } : l))
    );
    setUpdatingStatusId(lead.id);

    try {
      await updateLeadFollowup(lead.id, newStatus, lead.notes);
      toast({
        title: 'وضعیت پیگیری تغییر کرد',
        description: `وضعیت «${lead.leadName}» به «${statusLabels[newStatus]?.label || newStatus}» به‌روزرسانی شد.`,
        variant: 'success',
      });
    } catch (err: unknown) {
      // Revert on error
      setLeads((prevLeads) =>
        prevLeads.map((l) => (l.id === lead.id ? { ...l, followupStatus: previousStatus } : l))
      );
      toast({
        title: 'خطا در تغییر وضعیت',
        description: err instanceof Error ? err.message : 'خطای سرور',
        variant: 'destructive',
      });
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const fetchLeads = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await listLeads({
        ownerExhibitorId: exhibitorId,
        search: search || undefined,
        badge: badgeFilter !== 'all' ? (badgeFilter as BadgeType) : undefined,
        followupStatus: statusFilter !== 'all' ? (statusFilter as FollowupStatus) : undefined,
        date: dateFilter || undefined,
        boothId: boothParam || undefined,
        workspaceId: workspaceParam || undefined,
      });
      setLeads(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت لیدها');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    setCurrentPage(1);
    fetchLeads();
  }, [badgeFilter, statusFilter, dateFilter, boothParam, workspaceParam]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchLeads();
  };

  const handleOpenEdit = (lead: Lead) => {
    if (lead.isLocked) {
      toast({
        title: 'لید قفل است',
        description: 'جهت ویرایش و مشاهده اطلاعات این لید باید بسته پرو تهیه کنید.',
        variant: 'destructive',
      });
      return;
    }
    setEditingLead(lead);
    setEditBadge(lead.badge);
    setEditStatus(lead.followupStatus);
    setEditNotes(lead.notes || '');
  };

  const handleSaveEdit = async () => {
    if (!editingLead) return;
    setIsSaving(true);
    try {
      if (editBadge !== editingLead.badge) {
        await updateLeadBadge(editingLead.id, editBadge);
      }
      if (editStatus !== editingLead.followupStatus || editNotes !== editingLead.notes) {
        await updateLeadFollowup(editingLead.id, editStatus, editNotes);
      }

      toast({
        title: 'ذخیره شد',
        description: 'تغییرات لید با موفقیت ثبت گردید.',
        variant: 'success',
      });
      setEditingLead(null);
      fetchLeads();
    } catch (err: unknown) {
      toast({
        title: 'خطا در ویرایش',
        description: err instanceof Error ? err.message : 'خطای سرور',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingLead) return;
    setIsDeleting(true);
    try {
      await deleteLead(deletingLead.id, exhibitorId);
      toast({
        title: 'لید حذف شد',
        description: 'لید با موفقیت حذف گردید (توجه: سهمیه مصرف‌شده بازنمی‌گردد).',
        variant: 'success',
      });
      setDeletingLead(null);
      fetchLeads();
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

  const handleExportExcel = async () => {
    try {
      const csv = await exportLeadsToExcel(exhibitorId);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `leads_export_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast({
        title: 'خروجی اکسل آماده شد',
        description: 'فایل اکسل با موفقیت دانلود گردید.',
        variant: 'success',
      });
    } catch (err: unknown) {
      toast({
        title: 'عدم دسترسی',
        description: err instanceof Error ? err.message : 'خطا در تولید فایل اکسل',
        variant: 'destructive',
      });
    }
  };

  const lockedCount = leads.filter((l) => l.isLocked).length;
  const totalPages = Math.ceil(leads.length / pageSize) || 1;
  const paginatedLeads = leads.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="space-y-6">
      <PageHeader
        title="مدیریت و لیست لیدها"
        description="مشاهده، فیلتر و پیگیری تمام شرکت‌کنندگان ثبت‌شده در غرفه."
        breadcrumbs={[
          { label: 'خانه', href: '/' },
          { label: 'لیست لیدها' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Link to="/leads/capture">
              <Button size="sm" className="gap-2 font-medium">
                <UserPlus className="h-4 w-4" />
                <span>ثبت لید جدید</span>
              </Button>
            </Link>
            <Button variant="outline" size="sm" onClick={handleExportExcel} className="gap-2 font-medium">
              <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>خروجی اکسل لیدها</span>
            </Button>
          </div>
        }
      />

      {/* Soft Lock Notice Banner (FR-004, FR-005 in 010) */}
      {lockedCount > 0 && (
        <div
          role="status"
          className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base text-foreground">
                تعداد <span className="text-primary">{toPersianDigits(lockedCount)} لید</span> به دلیل سقف سهمیه ۵۰ تایی رایگان در حالت «قفل نرم» هستند
              </h3>
              <p className="text-muted-foreground text-xs sm:text-sm mt-0.5">
                آمار و گزارشات این لیدها قفل شده است. با خرید بسته پرو، تمامی آمار و اطلاعات ثبت‌شده لیدها از قدیمی‌ترین به‌ترتیب تاریخ ثبت بازگشایی می‌شوند.
              </p>
            </div>
          </div>
          <Link to="/quota/packages" className="shrink-0 w-full sm:w-auto">
            <Button size="sm" variant="secondary" className="w-full sm:w-auto font-semibold rounded-xl gap-1.5">
              <Sparkles className="h-4 w-4" />
              خرید بسته پرو و آنلاک لیدها
            </Button>
          </Link>
        </div>
      )}

      {!planStatus.canAccessReportsAndBadges && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 px-4 py-3 text-xs">
          <div className="flex items-center gap-2.5 text-amber-900 dark:text-amber-200">
            <Lock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              مهلت ۳ روزه آزمایشی شما به پایان رسیده است؛ برچسب‌های داغ/گرم/سرد و وضعیت پیگیری قفل شده‌اند و فقط مشاهده و خروجی ساده ۵۰ لید اول (نام و شماره تماس) در دسترس است.
            </span>
          </div>
          {session?.activeRole !== 'rep' && (
            <Link to="/quota/packages" className="shrink-0">
              <Button size="sm" variant="outline" className="h-8 text-xs border-amber-300 dark:border-amber-700">
                خرید بسته پرو
              </Button>
            </Link>
          )}
        </div>
      )}

      {/* Filters Bar */}
      <Card className="rounded-2xl border-border/80 shadow-card overflow-hidden">
        <div className="border-b border-border/60 p-4 sm:p-5 bg-card">
          <form onSubmit={handleSearch} className="flex flex-col md:flex-row items-center gap-2">
            <div className="relative flex-1 w-full">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجو بر اساس نام یا شماره موبایل..."
                className="ps-9 h-9 text-xs"
              />
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto">
              {planStatus.canAccessReportsAndBadges && (
                <>
                  <Select value={badgeFilter} onValueChange={setBadgeFilter}>
                    <SelectTrigger className="w-full md:w-36 h-9 text-xs">
                      <SelectValue placeholder="اولویت لید" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">همه اولویت‌ها</SelectItem>
                      <SelectItem value="hot">لید داغ</SelectItem>
                      <SelectItem value="warm">لید گرم</SelectItem>
                      <SelectItem value="cold">لید سرد</SelectItem>
                    </SelectContent>
                  </Select>

                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-full md:w-44 h-9 text-xs">
                      <SelectValue placeholder="وضعیت پیگیری" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">همه وضعیت‌ها</SelectItem>
                      <SelectItem value="none">بدون پیگیری</SelectItem>
                      <SelectItem value="followed_up">پیگیری‌شده</SelectItem>
                      <SelectItem value="in_dialogue">در روند گفتگو</SelectItem>
                      <SelectItem value="meeting">قرار ملاقات</SelectItem>
                      <SelectItem value="lost">از دست رفته</SelectItem>
                      <SelectItem value="cancelled">انصراف از پیگیری</SelectItem>
                    </SelectContent>
                  </Select>
                </>
              )}

              <Button type="submit" variant="outline" size="sm" className="h-9 gap-1.5 font-medium">
                <Filter className="h-4 w-4 text-muted-foreground" />
                <span>اعمال فیلتر</span>
              </Button>
            </div>
          </form>
          {dateFilter && (
            <div className="mt-3 flex items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 font-medium text-primary">
                لیدهای ثبت‌شده در تاریخ {formatJalaliDate(new Date(`${dateFilter}T12:00:00`))}
                <button
                  type="button"
                  aria-label="حذف فیلتر تاریخ"
                  className="font-bold hover:opacity-70"
                  onClick={() => {
                    const next = new URLSearchParams(searchParams);
                    next.delete('date');
                    next.delete('booth');
                    next.delete('workspace');
                    setSearchParams(next);
                  }}
                >
                  ✕
                </button>
              </span>
            </div>
          )}
        </div>

        {/* Leads Table */}
        {isLoading ? (
          <PageSkeleton type="table" />
        ) : error ? (
          <ErrorState message={error} onRetry={fetchLeads} />
        ) : leads.length === 0 ? (
          <EmptyState
            className="m-4"
            title="لیدی یافت نشد"
            description="با فیلترهای انتخابی یا این عبارت جستجو لیدی پیدا نشد. فیلتر را پاک کنید یا لید جدید ثبت نمایید."
            actionText="پاک کردن فیلترها"
            onAction={() => {
              setSearch('');
              setBadgeFilter('all');
              setStatusFilter('all');
              setSearchParams(new URLSearchParams());
            }}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[48rem] text-right text-sm">
                <thead>
                  <tr className="bg-muted/40 border-b border-border/70 text-xs font-semibold text-muted-foreground whitespace-nowrap">
                    <th scope="col" className="py-3.5 px-4 text-right">نام شرکت‌کننده</th>
                    <th scope="col" className="py-3.5 px-4 text-right">شماره تماس</th>
                    {planStatus.canAccessReportsAndBadges && (
                      <>
                        <th scope="col" className="py-3.5 px-4 text-right">اولویت</th>
                        <th scope="col" className="py-3.5 px-4 text-right">وضعیت پیگیری</th>
                      </>
                    )}
                    <th scope="col" className="py-3.5 px-4 text-right">ثبت‌کننده</th>
                    <th scope="col" className="py-3.5 px-4 text-right">تاریخ ثبت</th>
                    <th scope="col" className="py-3.5 px-4 text-right">یادداشت</th>
                    <th scope="col" className="py-3.5 px-4 text-center">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {paginatedLeads.map((lead) => (
                    <tr
                      key={lead.id}
                      className={`hover:bg-primary/[0.03] transition-colors ${lead.isLocked ? 'bg-muted/20 opacity-80' : ''
                        }`}
                    >
                      <td className="whitespace-nowrap py-3.5 px-4 font-medium text-right">
                        <div className="flex items-center gap-2 justify-start">
                          {lead.isLocked && <Lock className="h-4 w-4 text-muted-foreground shrink-0" />}
                          <div>
                            <span className={`block font-semibold ${lead.isLocked ? 'text-muted-foreground italic' : 'text-foreground'}`}>
                              {lead.leadName}
                            </span>
                            {lead.isDuplicate && (
                              <Badge variant="warm" className="text-[10px] py-0 px-1.5 mt-0.5">
                                تکراری
                              </Badge>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-tabular whitespace-nowrap text-right">
                        <span className="dir-ltr inline-block">{lead.isLocked ? lead.leadPhone : formatPhoneNumber(lead.leadPhone)}</span>
                      </td>

                      {planStatus.canAccessReportsAndBadges && (
                        <>
                          <td className="py-3.5 px-4 text-right">
                            <Badge variant={lead.badge} className="rounded-full px-2.5 py-0.5 text-xs font-semibold">
                              {lead.badge === 'hot' ? 'داغ' : lead.badge === 'warm' ? 'گرم' : 'سرد'}
                            </Badge>
                          </td>

                          <td className="py-2.5 px-3 text-right">
                            {session?.activeRole === 'rep' ? (
                              <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium bg-muted text-foreground">
                                {statusLabels[lead.followupStatus]?.label || lead.followupStatus}
                              </span>
                            ) : (
                              <Select
                                value={lead.followupStatus}
                                onValueChange={(val) => handleInlineStatusChange(lead, val as FollowupStatus)}
                                disabled={lead.isLocked || updatingStatusId === lead.id}
                              >
                                <SelectTrigger className="h-8 min-w-[130px] max-w-[155px] text-xs font-medium rounded-lg border-border/80 bg-white dark:bg-card hover:bg-muted/40 transition-colors">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="none">
                                    <span className="flex items-center gap-1.5">
                                      <span className="h-2 w-2 rounded-full bg-slate-400 shrink-0" />
                                      <span>بدون پیگیری</span>
                                    </span>
                                  </SelectItem>
                                  <SelectItem value="followed_up">
                                    <span className="flex items-center gap-1.5">
                                      <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                                      <span>پیگیری‌شده</span>
                                    </span>
                                  </SelectItem>
                                  <SelectItem value="in_dialogue">
                                    <span className="flex items-center gap-1.5">
                                      <span className="h-2 w-2 rounded-full bg-blue-500 shrink-0" />
                                      <span>در روند گفتگو</span>
                                    </span>
                                  </SelectItem>
                                  <SelectItem value="meeting">
                                    <span className="flex items-center gap-1.5">
                                      <span className="h-2 w-2 rounded-full bg-purple-500 shrink-0" />
                                      <span>قرار ملاقات</span>
                                    </span>
                                  </SelectItem>
                                  <SelectItem value="lost">
                                    <span className="flex items-center gap-1.5">
                                      <span className="h-2 w-2 rounded-full bg-red-700 shrink-0" />
                                      <span>از دست رفته</span>
                                    </span>
                                  </SelectItem>
                                  <SelectItem value="cancelled">
                                    <span className="flex items-center gap-1.5">
                                      <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
                                      <span>انصراف از پیگیری</span>
                                    </span>
                                  </SelectItem>
                                </SelectContent>
                              </Select>
                            )}
                          </td>
                        </>
                      )}

                      <td className="py-3.5 px-4 text-xs text-muted-foreground truncate max-w-[120px] text-right">
                        {lead.collectedByName}
                      </td>

                      <td className="py-3.5 px-4 text-xs text-muted-foreground whitespace-nowrap text-right">
                        {formatJalaliDate(lead.createdAt)}
                      </td>

                      <td className="py-3.5 px-4 text-xs text-muted-foreground truncate max-w-[160px] text-right text-justify" title={lead.notes}>
                        {lead.notes || '-'}
                      </td>

                      <td className="py-3 px-3.5 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-muted-foreground hover:text-foreground"
                            onClick={() => setViewingLead(lead)}
                            title="مشاهده جزئیات"
                            aria-label={`جزئیات لید ${lead.leadName}`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>

                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={() => handleOpenEdit(lead)}
                            title="ویرایش وضعیت و یادداشت"
                            aria-label={`ویرایش لید ${lead.leadName}`}
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>

                          {session?.activeRole === 'exhibitor' && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-destructive hover:bg-destructive/10"
                              onClick={() => setDeletingLead(lead)}
                              title="حذف لید"
                              aria-label={`حذف لید ${lead.leadName}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={leads.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={setPageSize}
            />
          </>
        )}
      </Card>

      {/* Edit Followup & Badge Modal */}
      {editingLead && (
        <Dialog open={Boolean(editingLead)} onOpenChange={(open) => !open && setEditingLead(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>ویرایش وضعیت و اولویت لید</DialogTitle>
              <DialogDescription>
                تغییر وضعیت پیگیری، اولویت و یادداشت برای {editingLead.leadName}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              {planStatus.canAccessReportsAndBadges && (
                <>
                  <div className="space-y-1.5">
                    <Label>اولویت لید</Label>
                    <div className="grid grid-cols-3 gap-2">
                      {(['hot', 'warm', 'cold'] as BadgeType[]).map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => setEditBadge(b)}
                          className={`p-2 rounded-control border text-xs text-center transition-all ${editBadge === b
                            ? 'border-primary bg-primary text-primary-foreground font-semibold'
                            : 'border-border bg-white dark:bg-card hover:bg-muted text-foreground'
                            }`}
                        >
                          {b === 'hot' ? 'داغ' : b === 'warm' ? 'گرم' : 'سرد'}
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      توجه: تغییر اولویت زمان مهلت پیگیری را از همین لحظه ریست می‌کند.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="edit-status">وضعیت پیگیری</Label>
                    <Select value={editStatus} onValueChange={(v) => setEditStatus(v as FollowupStatus)}>
                      <SelectTrigger id="edit-status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">بدون پیگیری</SelectItem>
                    <SelectItem value="followed_up">پیگیری‌شده</SelectItem>
                    <SelectItem value="in_dialogue">در روند گفتگو</SelectItem>
                    <SelectItem value="meeting">قرار ملاقات</SelectItem>
                    <SelectItem value="lost">از دست رفته</SelectItem>
                    <SelectItem value="cancelled">انصراف از پیگیری</SelectItem>
                  </SelectContent>
                </Select>
              </div>
                </>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="edit-notes">یادداشت آزاد</Label>
                <Textarea
                  id="edit-notes"
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="یادداشت در مورد وضعیت این لید..."
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => setEditingLead(null)}>
                انصراف
              </Button>
              <Button size="sm" isLoading={isSaving} onClick={handleSaveEdit}>
                ذخیره تغییرات
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Delete Confirmation Modal (FR-010 in 004, FR-015 in 010) */}
      {deletingLead && (
        <Dialog open={Boolean(deletingLead)} onOpenChange={(open) => !open && setDeletingLead(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="text-destructive">تأیید حذف لید</DialogTitle>
              <DialogDescription>
                آیا از حذف لید «{deletingLead.leadName}» مطمئن هستید؟
              </DialogDescription>
            </DialogHeader>

            <div className="p-3 bg-destructive/10 text-destructive text-xs rounded-control space-y-1">
              <span className="font-semibold block">هشدار مهم (قاعده کسب‌وکار):</span>
              <p>
                با حذف، این اطلاعات پاک می‌شود. حذف لید سهمیه ۵۰ تایی شما را برنمی‌گرداند و نمی‌توانید به‌جای آن لید جدید رایگان ثبت کنید.
              </p>
            </div>

            <DialogFooter>
              <Button variant="outline" size="sm" onClick={() => setDeletingLead(null)}>
                انصراف
              </Button>
              <Button variant="destructive" size="sm" isLoading={isDeleting} onClick={handleDelete}>
                بله، لید حذف شود
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Lead Details Drawer */}
      <Sheet open={Boolean(viewingLead)} onOpenChange={(open) => !open && setViewingLead(null)}>
        <SheetContent side="left" className="flex flex-col justify-between gap-6">
          {viewingLead && (
            <>
              <div className="space-y-6">
                <SheetHeader className="border-b border-border pb-4 pe-8">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <SheetTitle>{viewingLead.leadName || 'لید بدون نام'}</SheetTitle>
                    <Badge variant={viewingLead.badge}>
                      {viewingLead.badge === 'hot' ? 'داغ' : viewingLead.badge === 'warm' ? 'گرم' : 'سرد'}
                    </Badge>
                  </div>
                  <SheetDescription dir="ltr" className="text-right font-tabular">
                    {viewingLead.isLocked ? viewingLead.leadPhone : formatPhoneNumber(viewingLead.leadPhone)}
                  </SheetDescription>
                </SheetHeader>

                {viewingLead.isLocked && (
                  <div className="rounded-xl border border-primary/25 bg-primary/10 p-3.5 text-xs text-primary leading-relaxed">
                    این لید در حالت «قفل نرم» است. برای مشاهده اطلاعات کامل و ویرایش وضعیت، بسته پرو تهیه کنید.
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-border/70 bg-muted/30 p-3 space-y-1">
                    <span className="text-muted-foreground block">وضعیت پیگیری</span>
                    <span className="font-semibold text-foreground block">
                      {statusLabels[viewingLead.followupStatus]?.label || viewingLead.followupStatus}
                    </span>
                  </div>
                  <div className="rounded-xl border border-border/70 bg-muted/30 p-3 space-y-1">
                    <span className="text-muted-foreground block">ثبت‌کننده</span>
                    <span className="font-semibold text-foreground block">
                      {viewingLead.collectedByName || '-'}
                    </span>
                  </div>
                  <div className="rounded-xl border border-border/70 bg-muted/30 p-3 space-y-1">
                    <span className="text-muted-foreground block">تاریخ ثبت</span>
                    <span className="font-semibold text-foreground tabular-nums block">
                      {formatJalaliDate(viewingLead.createdAt, { includeTime: true })}
                    </span>
                  </div>
                  <div className="rounded-xl border border-border/70 bg-muted/30 p-3 space-y-1">
                    <span className="text-muted-foreground block">استان / شهر</span>
                    <span className="font-semibold text-foreground block">
                      {PROVINCES.find((p) => p.id === viewingLead.provinceId)?.name || viewingLead.city
                        ? [
                            PROVINCES.find((p) => p.id === viewingLead.provinceId)?.name,
                            viewingLead.city,
                          ]
                            .filter(Boolean)
                            .join('، ')
                        : '-'}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <span className="font-semibold text-foreground block">یادداشت</span>
                  <div
                    className={
                      viewingLead.notes
                        ? 'rounded-xl border border-amber-300/80 bg-amber-50/80 dark:border-amber-800/60 dark:bg-amber-950/35 p-3.5 text-amber-950 dark:text-amber-100 font-medium leading-relaxed whitespace-pre-wrap'
                        : 'rounded-xl border border-border/70 bg-muted/20 p-3.5 text-muted-foreground leading-relaxed whitespace-pre-wrap'
                    }
                  >
                    {viewingLead.notes || 'یادداشتی ثبت نشده است.'}
                  </div>
                </div>
              </div>

              <SheetFooter className="border-t border-border pt-4">
                <Button variant="outline" size="sm" onClick={() => setViewingLead(null)}>
                  بستن
                </Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};
