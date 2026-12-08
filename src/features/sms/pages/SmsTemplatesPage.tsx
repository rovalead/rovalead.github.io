import React, { useState, useEffect, useMemo, useRef } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PageSkeleton } from '@/components/PageSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { useToast } from '@/components/ui/use-toast';
import {
  listSmsTemplates,
  createSmsTemplate,
  updateSmsTemplate,
  toggleSmsTemplateStatus,
  checkSmsAlgorithmStatus,
} from '@/mock/api/sms';
import { SmsTemplate } from '@/mock/types';
import { toPersianDigits } from '@/lib/formatters';
import {
  MessageSquare,
  Plus,
  Edit3,
  Save,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Lock,
  Search,
  Sparkles,
  Layers,
  FileText,
  Eye,
} from 'lucide-react';

const VARIABLE_TAGS = [
  { tag: '{booth_name}', label: 'نام کامل غرفه' },
  { tag: '{hall_name}', label: 'نام سالن' },
  { tag: '{booth_code}', label: 'کد غرفه' },
  { tag: '{booth}', label: 'نام خلاصه غرفه' },
  { tag: '{company}', label: 'نام شرکت' },
];

export const SmsTemplatesPage: React.FC = () => {
  const { toast } = useToast();

  const [templates, setTemplates] = useState<SmsTemplate[]>([]);
  const [algorithmStatus, setAlgorithmStatus] = useState<{
    isRunning: boolean;
    activeEvents: string[];
  }>({ isRunning: false, activeEvents: [] });

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('all');

  // Modal State for Create / Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formType, setFormType] = useState<SmsTemplate['type']>('invite');
  const [formText, setFormText] = useState('');
  const [formIsActive, setFormIsActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Textarea ref for inserting variables at cursor
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [templatesData, statusData] = await Promise.all([
        listSmsTemplates(),
        checkSmsAlgorithmStatus(),
      ]);
      setTemplates(templatesData);
      setAlgorithmStatus(statusData);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت قالب‌ها');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filtered Templates
  const filteredTemplates = useMemo(() => {
    return templates.filter((t) => {
      // Search
      const matchesSearch =
        !searchQuery ||
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.text.toLowerCase().includes(searchQuery.toLowerCase());

      // Type
      const matchesType = selectedTypeFilter === 'all' || t.type === selectedTypeFilter;

      // Status
      const matchesStatus =
        selectedStatusFilter === 'all' ||
        (selectedStatusFilter === 'active' && t.isActive !== false) ||
        (selectedStatusFilter === 'inactive' && t.isActive === false);

      return matchesSearch && matchesType && matchesStatus;
    });
  }, [templates, searchQuery, selectedTypeFilter, selectedStatusFilter]);

  // Open Create Modal
  const handleOpenCreateModal = () => {
    setIsEditing(false);
    setEditingTemplateId(null);
    setFormTitle('');
    setFormType('invite');
    setFormText('');
    setFormIsActive(true);
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (tpl: SmsTemplate) => {
    if (algorithmStatus.isRunning) {
      toast({
        title: 'ویرایش قالب مجاز نیست',
        description:
          'الگوریتم ارسال پیامک در حال حاضر در حال اجراست. تا زمان توقف ارسال، امکان ویرایش قالب‌ها وجود ندارد.',
        variant: 'destructive',
      });
      return;
    }
    setIsEditing(true);
    setEditingTemplateId(tpl.id);
    setFormTitle(tpl.title);
    setFormType(tpl.type);
    setFormText(tpl.text);
    setFormIsActive(tpl.isActive !== false);
    setIsModalOpen(true);
  };

  // Toggle active/inactive status
  const handleToggleStatus = async (tpl: SmsTemplate) => {
    if (algorithmStatus.isRunning) {
      toast({
        title: 'تغییر وضعیت مجاز نیست',
        description:
          'الگوریتم ارسال پیامک در حال حاضر در حال اجراست. تا زمان توقف ارسال، امکان غیرفعال‌سازی یا فعال‌سازی قالب‌ها وجود ندارد.',
        variant: 'destructive',
      });
      return;
    }

    const newStatus = !(tpl.isActive !== false);

    // Optimistic update
    setTemplates((prev) =>
      prev.map((t) => (t.id === tpl.id ? { ...t, isActive: newStatus } : t))
    );

    try {
      await toggleSmsTemplateStatus(tpl.id, newStatus);
      toast({
        title: newStatus ? 'قالب پیامک فعال شد' : 'قالب پیامک غیرفعال شد',
        description: `وضعیت قالب «${tpl.title}» با موفقیت به‌روزرسانی شد.`,
        variant: 'success',
      });
    } catch (err: unknown) {
      // Revert optimistic update
      setTemplates((prev) =>
        prev.map((t) => (t.id === tpl.id ? { ...t, isActive: !newStatus } : t))
      );
      toast({
        title: 'خطا در تغییر وضعیت قالب',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    }
  };

  // Insert Variable Tag into textarea
  const handleInsertTag = (tag: string) => {
    const textarea = textareaRef.current;
    if (!textarea) {
      setFormText((prev) => prev + tag);
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = formText;
    const before = text.substring(0, start);
    const after = text.substring(end, text.length);
    setFormText(before + tag + after);

    // Set cursor position after tag insertion
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + tag.length, start + tag.length);
    }, 0);
  };

  // Save Modal Form
  const handleSaveModal = async () => {
    if (!formTitle.trim()) {
      toast({
        title: 'عنوان قالب الزامی است',
        description: 'لطفاً یک عنوان مشخص برای قالب پیامک وارد کنید.',
        variant: 'destructive',
      });
      return;
    }
    if (!formText.trim()) {
      toast({
        title: 'متن پیامک الزامی است',
        description: 'لطفاً متن قالب پیامک را تایپ کنید.',
        variant: 'destructive',
      });
      return;
    }

    setIsSaving(true);
    try {
      if (isEditing && editingTemplateId) {
        const updated = await updateSmsTemplate(editingTemplateId, {
          title: formTitle,
          type: formType,
          text: formText,
          isActive: formIsActive,
        });
        setTemplates((prev) =>
          prev.map((t) => (t.id === editingTemplateId ? updated : t))
        );
        toast({
          title: 'قالب پیامک به‌روز شد',
          description: `تغییرات قالب «${formTitle}» ذخیره گردید.`,
          variant: 'success',
        });
      } else {
        const created = await createSmsTemplate({
          title: formTitle,
          type: formType,
          text: formText,
          isActive: formIsActive,
        });
        setTemplates((prev) => [created, ...prev]);
        toast({
          title: 'قالب پیامک جدید ایجاد شد',
          description: `قالب «${formTitle}» با موفقیت اضافه شد.`,
          variant: 'success',
        });
      }
      setIsModalOpen(false);
    } catch (err: unknown) {
      toast({
        title: 'خطا در ذخیره‌سازی قالب',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Calculate Persian SMS segments
  const calculateSmsParts = (text: string) => {
    const len = text.length;
    if (len === 0) return { parts: 0, chars: 0, nextLimit: 70 };
    if (len <= 70) return { parts: 1, chars: len, nextLimit: 70 };
    const parts = Math.ceil((len - 70) / 67) + 1;
    const nextLimit = 70 + (parts - 1) * 67;
    return { parts, chars: len, nextLimit };
  };

  // Replace dummy sample variables for live bubble preview
  const getPreviewText = (rawText: string) => {
    if (!rawText.trim()) return 'متن پیامک در این بخش شبیه‌سازی می‌شود...';
    return rawText
      .replace(/\{booth_name\}/g, 'رایان تک ۱')
      .replace(/\{hall_name\}/g, 'سالن امیرکبیر')
      .replace(/\{booth_code\}/g, '۱۰۱')
      .replace(/\{booth\}/g, 'رایان تک')
      .replace(/\{company\}/g, 'شرکت رایان تک');
  };

  const getTypeBadge = (type: SmsTemplate['type']) => {
    switch (type) {
      case 'invite':
        return (
          <Badge variant="outline" className="text-xs bg-purple-50 text-purple-700 border-purple-300 dark:bg-purple-950/40 dark:text-purple-300">
            دعوت به بازدید
          </Badge>
        );
      case 'welcome':
        return (
          <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300">
            خوش‌آمدگویی لید
          </Badge>
        );
      case 'reminder':
        return (
          <Badge variant="outline" className="text-xs bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300">
            یادآور غرفه‌دار
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-xs bg-sky-50 text-sky-700 border-sky-300 dark:bg-sky-950/40 dark:text-sky-300">
            سفارشی
          </Badge>
        );
    }
  };

  if (isLoading) {
    return <PageSkeleton type="table" />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadData} />;
  }

  const smsMetrics = calculateSmsParts(formText);

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <PageHeader
          title="مدیریت و لیست قالب‌های پیامک"
          description="تنظیم، ایجاد، ویرایش و کنترل فعال‌بودن قالب‌های متنی پیامک در روالید."
          breadcrumbs={[
            { label: 'خانه', href: '/' },
            { label: 'داشبورد سوپرادمین', href: '/admin/dashboard' },
            { label: 'قالب‌های پیامک' },
          ]}
        />
        <div>
          <Button
            onClick={handleOpenCreateModal}
            className="gap-2 bg-primary text-white hover:bg-primary/90 font-medium rounded-xl shadow-sm whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>ایجاد قالب پیامک جدید</span>
          </Button>
        </div>
      </div>

      {/* Filters Bar */}
      <Card className="rounded-2xl border-border/80 shadow-card">
        <CardContent className="p-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Search */}
            <div className="relative">
              <Search className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="جستجو در عنوان یا متن قالب..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pr-9 h-9 text-xs rounded-xl"
              />
            </div>

            {/* Type Filter */}
            <Select value={selectedTypeFilter} onValueChange={setSelectedTypeFilter}>
              <SelectTrigger className="h-9 text-xs rounded-xl bg-card">
                <SelectValue placeholder="فیلتر بر اساس نوع قالب" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">همه انواع قالب‌ها</SelectItem>
                <SelectItem value="invite">دعوت به بازدید (Invite)</SelectItem>
                <SelectItem value="welcome">خوش‌آمدگویی لید (Welcome)</SelectItem>
                <SelectItem value="reminder">یادآور غرفه‌دار (Reminder)</SelectItem>
                <SelectItem value="custom">سفارشی (Custom)</SelectItem>
              </SelectContent>
            </Select>

            {/* Status Filter */}
            <Select value={selectedStatusFilter} onValueChange={setSelectedStatusFilter}>
              <SelectTrigger className="h-9 text-xs rounded-xl bg-card">
                <SelectValue placeholder="فیلتر بر اساس وضعیت" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">همه وضعیت‌ها</SelectItem>
                <SelectItem value="active">فقط قالب‌های فعال</SelectItem>
                <SelectItem value="inactive">فقط قالب‌های غیرفعال</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Templates Table */}
      <Card className="rounded-2xl border-border/80 shadow-card overflow-hidden">
        <CardHeader className="border-b border-border/60 pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary" />
              <span>لیست قالب‌های پیامک سیستم</span>
            </CardTitle>
            <Badge variant="outline" className="text-xs font-tabular">
              {toPersianDigits(filteredTemplates.length)} قالب
            </Badge>
          </div>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead>
              <tr className="border-b border-border text-muted-foreground whitespace-nowrap bg-muted/20">
                <th scope="col" className="py-3 px-3.5 text-right font-medium">عنوان قالب</th>
                <th scope="col" className="py-3 px-3.5 text-right font-medium">نوع پیامک</th>
                <th scope="col" className="py-3 px-3.5 text-right font-medium">متن پیامک</th>
                <th scope="col" className="py-3 px-3.5 text-center font-medium">وضعیت</th>
                <th scope="col" className="py-3 px-3.5 text-center font-medium">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filteredTemplates.length > 0 ? (
                filteredTemplates.map((tpl) => {
                  const isActive = tpl.isActive !== false;
                  return (
                    <tr key={tpl.id} className="hover:bg-muted/10 transition-colors">
                      <td className="py-3.5 px-3.5">
                        <div className="font-semibold text-foreground flex items-center gap-2">
                          <FileText className="h-4 w-4 text-primary shrink-0" />
                          <span>{tpl.title}</span>
                        </div>
                        <div className="text-[11px] text-muted-foreground font-mono mt-0.5 dir-ltr text-right">
                          {tpl.id}
                        </div>
                      </td>
                      <td className="py-3.5 px-3.5 whitespace-nowrap">
                        {getTypeBadge(tpl.type)}
                      </td>
                      <td className="py-3.5 px-3.5 max-w-md">
                        <p className="text-xs text-foreground/90 line-clamp-2 leading-relaxed dir-rtl">
                          {tpl.text}
                        </p>
                      </td>
                      <td className="py-3.5 px-3.5 text-center whitespace-nowrap">
                        <Badge
                          variant="outline"
                          className={`text-xs ${isActive
                              ? 'border-emerald-300 text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300'
                              : 'border-slate-300 text-slate-500 bg-slate-50 dark:bg-slate-900/40 dark:text-slate-400'
                            }`}
                        >
                          {isActive ? 'فعال' : 'غیرفعال'}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-3.5 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-2">
                          {/* Edit Button */}
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={algorithmStatus.isRunning}
                            onClick={() => handleOpenEditModal(tpl)}
                            className="h-8 px-2.5 text-xs font-medium gap-1 rounded-lg border-border hover:bg-muted disabled:opacity-50"
                            title={
                              algorithmStatus.isRunning
                                ? 'الگوریتم ارسال در حال اجراست؛ ویرایش قالب مجاز نیست'
                                : 'ویرایش قالب'
                            }
                          >
                            {algorithmStatus.isRunning ? (
                              <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                            ) : (
                              <Edit3 className="h-3.5 w-3.5 text-primary" />
                            )}
                            <span>ویرایش</span>
                          </Button>

                          {/* Toggle Active / Inactive Button */}
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={algorithmStatus.isRunning}
                            onClick={() => handleToggleStatus(tpl)}
                            className={`h-8 px-2.5 text-xs font-medium gap-1 rounded-lg disabled:opacity-50 ${isActive
                                ? 'border-rose-300 text-rose-700 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400'
                                : 'border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/60 dark:text-emerald-400'
                              }`}
                            title={
                              algorithmStatus.isRunning
                                ? 'الگوریتم ارسال در حال اجراست؛ تغییر وضعیت قالب مجاز نیست'
                                : isActive
                                  ? 'غیرفعال‌سازی قالب'
                                  : 'فعال‌سازی قالب'
                            }
                          >
                            {isActive ? (
                              <>
                                <XCircle className="h-3.5 w-3.5 text-rose-600" />
                                <span>غیرفعال‌سازی</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                <span>فعال‌سازی</span>
                              </>
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-xs text-muted-foreground">
                    هیچ قالبی با فیلترهای جاری یافت نشد.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal Dialog for Create / Edit */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl" dir="rtl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary" />
              <span>{isEditing ? 'ویرایش قالب پیامک' : 'ایجاد قالب پیامک جدید'}</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              {isEditing
                ? 'مشخصات و متن قالب پیامک را ویرایش کنید. تغییرات پس از ذخیره اعمال می‌شود.'
                : 'قالب پیامک جدید برای استفاده در روالید تعریف کنید.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Title */}
            <div className="space-y-1.5">
              <Label htmlFor="tpl-title" className="text-xs font-semibold">
                عنوان قالب <span className="text-destructive">*</span>
              </Label>
              <Input
                id="tpl-title"
                placeholder="مثال: قالب رسمی دعوت به بازدید با بن تخفیف"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                className="h-9 text-xs rounded-xl"
              />
            </div>

            {/* Type */}
            <div className="space-y-1.5">
              <Label htmlFor="tpl-type" className="text-xs font-semibold">
                نوع قالب <span className="text-destructive">*</span>
              </Label>
              <Select value={formType} onValueChange={(val) => setFormType(val as SmsTemplate['type'])}>
                <SelectTrigger id="tpl-type" className="h-9 text-xs rounded-xl bg-card">
                  <SelectValue placeholder="انتخاب نوع قالب" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="invite">دعوت به بازدید از غرفه (Invite)</SelectItem>
                  <SelectItem value="welcome">خوش‌آمدگویی به لید (Welcome)</SelectItem>
                  <SelectItem value="reminder">یادآور غرفه‌داران بدون لید (Reminder)</SelectItem>
                  <SelectItem value="custom">سفارشی / اطلاع‌رسانی عمومی (Custom)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Helper Variables Pills */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  <span>درج سریع متغیرها در متن:</span>
                </Label>
                <span className="text-[11px] text-muted-foreground">روی هر متغیر کلیک کنید تا در متن درج شود</span>
              </div>
              <div className="flex flex-wrap gap-1.5 p-2 bg-muted/40 rounded-xl border border-border/60">
                {VARIABLE_TAGS.map((item) => (
                  <Button
                    key={item.tag}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleInsertTag(item.tag)}
                    className="h-7 px-2 text-[11px] font-mono gap-1 rounded-lg border-border/80 hover:bg-primary/10 hover:border-primary/40 text-foreground"
                  >
                    <span className="text-primary font-bold">{item.tag}</span>
                    <span className="text-muted-foreground text-[10px]">({item.label})</span>
                  </Button>
                ))}
              </div>
            </div>

            {/* Textarea */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="tpl-text" className="text-xs font-semibold">
                  متن پیامک <span className="text-destructive">*</span>
                </Label>
                <div className="text-[11px] text-muted-foreground font-tabular flex items-center gap-2">
                  <span>
                    تعداد کاراکتر: <strong className="text-foreground">{toPersianDigits(smsMetrics.chars)}</strong>
                  </span>
                  <span>•</span>
                  <span>
                    بخش‌های پیامک: <strong className="text-primary font-bold">{toPersianDigits(smsMetrics.parts)}</strong>
                  </span>
                </div>
              </div>
              <Textarea
                id="tpl-text"
                ref={textareaRef}
                rows={4}
                value={formText}
                onChange={(e) => setFormText(e.target.value)}
                placeholder="متن پیامک مورد نظر خود را بنویسید..."
                className="text-xs rounded-xl leading-relaxed resize-none font-sans"
              />
            </div>

            {/* Live Message Bubble Preview */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5 text-primary" />
                <span>پیش‌نمایش زنده در گوشی دریافت‌کننده (جایگزینی متغیرها):</span>
              </Label>
              <div className="p-3.5 bg-muted/30 border border-border/70 rounded-2xl">
                <div className="max-w-sm mr-auto bg-primary text-white p-3 rounded-2xl rounded-br-xs text-xs leading-relaxed shadow-sm dir-rtl">
                  {getPreviewText(formText)}
                </div>
                <div className="text-[10px] text-muted-foreground text-left mt-1.5 pl-1 dir-ltr">
                  سامانه پیامک روالید
                </div>
              </div>
            </div>

            {/* Status Switch */}
            <div className="flex items-center justify-between p-3 bg-muted/20 border border-border/60 rounded-xl">
              <div>
                <Label htmlFor="modal-status" className="text-xs font-semibold cursor-pointer">
                  فعال‌سازی این قالب
                </Label>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  در صورت غیرفعال بودن، این قالب در منوی انتخاب قالب غرفه‌ها نشان داده نخواهد شد.
                </p>
              </div>
              <Switch
                id="modal-status"
                checked={formIsActive}
                onCheckedChange={setFormIsActive}
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t border-border/60">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsModalOpen(false)}
              className="rounded-xl text-xs"
            >
              انصراف
            </Button>
            <Button
              type="button"
              size="sm"
              isLoading={isSaving}
              onClick={handleSaveModal}
              className="rounded-xl text-xs bg-primary text-white hover:bg-primary/90 gap-1.5"
            >
              <Save className="h-4 w-4" />
              <span>{isEditing ? 'ذخیره تغییرات' : 'ایجاد و ذخیره قالب'}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SmsTemplatesPage;
