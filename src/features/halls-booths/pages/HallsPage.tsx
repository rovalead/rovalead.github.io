import React, { useState, useEffect } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { PageSkeleton } from '@/components/PageSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState } from '@/components/EmptyState';
import { useToast } from '@/components/ui/use-toast';
import { listHalls, createHall, toggleHallStatus, deleteHall } from '@/mock/api/hallsBooths';
import { listEvents } from '@/mock/api/events';
import { Hall, Event } from '@/mock/types';
import { Link, useSearchParams } from 'react-router-dom';
import { Layers, Plus, Trash2, Store, Tag } from 'lucide-react';

export const HallsPage: React.FC = () => {
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const initialEventId = searchParams.get('eventId') || '';

  const [halls, setHalls] = useState<Hall[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>(initialEventId);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add Hall Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [hallName, setHallName] = useState('');
  const [activityInput, setActivityInput] = useState('');
  const [activities, setActivities] = useState<string[]>([]);
  const [targetEventId, setTargetEventId] = useState(initialEventId);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [eventsData, hallsData] = await Promise.all([
        listEvents(),
        listHalls(selectedEventId || undefined),
      ]);
      setEvents(eventsData);
      setHalls(hallsData);
      if (!targetEventId && eventsData.length > 0) {
        setTargetEventId(eventsData[0].id);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در بارگذاری سالن‌ها');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedEventId]);

  const handleAddActivity = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && activityInput.trim()) {
      e.preventDefault();
      if (!activities.includes(activityInput.trim())) {
        setActivities([...activities, activityInput.trim()]);
      }
      setActivityInput('');
    }
  };

  const handleCreateHall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hallName.trim() || !targetEventId) {
      toast({
        title: 'خطای اعتبارسنجی',
        description: 'نام سالن و ایونت الزامی هستند.',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await createHall(targetEventId, hallName, activities);
      toast({
        title: 'سالن ایجاد شد',
        description: 'سالن جدید به ایونت اضافه شد.',
        variant: 'success',
      });
      setIsAddOpen(false);
      setHallName('');
      setActivities([]);
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا در ایجاد سالن',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (hall: Hall) => {
    try {
      const newStatus = hall.status === 'active' ? false : true;
      await toggleHallStatus(hall.id, newStatus);
      toast({
        title: newStatus ? 'سالن فعال شد' : 'سالن و غرفه‌های آن غیرفعال شدند',
        description: newStatus
          ? 'سالن آماده واگذاری غرفه است.'
          : 'غیرفعال شدن سالن تمام غرفه‌های داخل آن را نیز غیرفعال کرد.',
        variant: 'default',
      });
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطا در تغییر وضعیت',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteHall = async (hall: Hall) => {
    try {
      await deleteHall(hall.id);
      toast({
        title: 'سالن حذف شد',
        description: 'سالن خالی با موفقیت حذف گردید.',
        variant: 'success',
      });
      loadData();
    } catch (err: unknown) {
      toast({
        title: 'خطای حذف (قاعده سیستم)',
        description: err instanceof Error ? err.message : 'خطا',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="مدیریت سالن‌های نمایشگاه"
        description="لیست سالن‌های ایونت و تعیین زمینه‌های فعالیت هر سالن."
        breadcrumbs={[
          { label: 'خانه', href: '/' },
          { label: 'سالن‌ها' },
        ]}
        actions={
          <Button size="sm" onClick={() => setIsAddOpen(true)} className="gap-2 font-medium">
            <Plus className="h-4 w-4" />
            <span>تعریف سالن جدید</span>
          </Button>
        }
      />

      {/* Filter by Event */}
      <div className="rounded-xl border border-border/80 bg-card p-3 sm:px-4 shadow-card flex items-center justify-start gap-3">
        <span className="text-xs font-semibold text-foreground">انتخاب ایونت:</span>
        <Select value={selectedEventId || 'all'} onValueChange={(v) => setSelectedEventId(v === 'all' ? '' : v)}>
          <SelectTrigger className="w-64 sm:w-80 h-9 text-xs bg-card">
            <SelectValue placeholder="همه ایونت‌ها" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">همه ایونت‌ها</SelectItem>
            {events.map((e) => (
              <SelectItem key={e.id} value={e.id}>{e.title}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <PageSkeleton type="cards" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : halls.length === 0 ? (
        <EmptyState
          title="سالنی یافت نشد"
          description="برای این ایونت سالنی تعریف نشده است. می‌توانید سالن جدید اضافه کنید."
          actionText="تعریف اولین سالن"
          onAction={() => setIsAddOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] gap-4">
          {halls.map((hall) => {
            const ev = events.find((e) => e.id === hall.eventId);
            return (
              <Card
                key={hall.id}
                className="rounded-2xl border border-border/80 bg-card shadow-card hover:shadow-card-hover flex flex-col justify-between transition-all"
              >
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base font-semibold flex items-center gap-1.5">
                        <Layers className="h-4 w-4 text-primary" />
                        <span>{hall.name}</span>
                        {hall.status === 'inactive' && (
                          <Badge variant="destructive" className="text-xs">
                            غیرفعال
                          </Badge>
                        )}
                      </CardTitle>
                      <CardDescription className="text-xs mt-1 truncate max-w-[200px]">
                        {ev ? ev.title : 'ایونت نامشخص'}
                      </CardDescription>
                    </div>

                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-destructive hover:bg-destructive/10"
                      onClick={() => handleDeleteHall(hall)}
                      title="حذف سالن"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3 text-xs">
                  <div>
                    <span className="text-xs text-muted-foreground block mb-1.5 flex items-center gap-1">
                      <Tag className="h-3 w-3" />
                      فعالیت‌های سالن:
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {hall.activities && hall.activities.length > 0 ? (
                        hall.activities.map((act, i) => (
                          <Badge key={i} variant="secondary" className="text-xs">
                            {act}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-muted-foreground text-xs">فعالیت مشخصی وارد نشده</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-border">
                    <Link to={`/booths?hallId=${hall.id}`}>
                      <Button variant="outline" size="sm" className="h-7 text-xs">
                        <Store className="h-3.5 w-3.5" />
                        غرفه‌های این سالن
                      </Button>
                    </Link>

                    <Button
                      size="sm"
                      variant={hall.status === 'active' ? 'outline' : 'secondary'}
                      className="h-7 text-xs"
                      onClick={() => handleToggleStatus(hall)}
                    >
                      {hall.status === 'active' ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add Hall Modal */}
      {isAddOpen && (
        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>تعریف سالن جدید</DialogTitle>
              <DialogDescription>
                نام سالن و فعالیت‌های آن را مشخص کنید (تعداد سالن‌ها نامحدود است).
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleCreateHall} className="space-y-4 py-2 text-xs">
              <div className="space-y-1.5">
                <Label htmlFor="hall-ev" required>ایونت مربوطه</Label>
                <Select value={targetEventId} onValueChange={setTargetEventId}>
                  <SelectTrigger id="hall-ev">
                    <SelectValue placeholder="انتخاب ایونت" />
                  </SelectTrigger>
                  <SelectContent>
                    {events.map((e) => (
                      <SelectItem key={e.id} value={e.id}>{e.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="h-name" required>نام سالن</Label>
                <Input
                  id="h-name"
                  value={hallName}
                  onChange={(e) => setHallName(e.target.value)}
                  placeholder="مثال: سالن امیرکبیر یا سالن شماره ۱"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="h-act">فعالیت‌های سالن (اینتر برای اضافه کردن)</Label>
                <Input
                  id="h-act"
                  value={activityInput}
                  onChange={(e) => setActivityInput(e.target.value)}
                  onKeyDown={handleAddActivity}
                  placeholder="مثال: ماشین‌افزار، سپس کلید Enter را بزنید"
                />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {activities.map((act, i) => (
                    <Badge key={i} variant="secondary" className="gap-1 text-xs">
                      {act}
                      <button
                        type="button"
                        onClick={() => setActivities(activities.filter((_, idx) => idx !== i))}
                        className="opacity-70 hover:opacity-100"
                      >
                        ×
                      </button>
                    </Badge>
                  ))}
                </div>
              </div>

              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsAddOpen(false)}>
                  انصراف
                </Button>
                <Button type="submit" size="sm" isLoading={isSubmitting}>
                  ایجاد سالن
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
