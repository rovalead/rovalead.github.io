import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { getSession } from '@/mock/api/auth';
import { PROVINCES } from '@/mock/db';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/PageHeader';
import { Link } from 'react-router-dom';
import { QrCode, User, AlertCircle, Edit3, CreditCard } from 'lucide-react';
import { formatPhoneNumber } from '@/lib/formatters';

export const ParticipantCardPage: React.FC = () => {
  const session = getSession();
  const user = session?.user;

  const isComplete = Boolean(
    user?.isProfileComplete && user?.name?.trim() && user?.family?.trim() && user?.provinceId
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="کارت شناسایی دیجیتال من"
        description="این QR را در غرفه‌ها به متصدیان نشان دهید تا اطلاعات شما ثبت شود."
        breadcrumbs={[
          { label: 'خانه', href: '/' },
          { label: 'کارت دیجیتال' },
        ]}
        actions={
          <Link to="/participant/profile">
            <Button variant="outline" size="sm" className="gap-2 font-medium">
              <Edit3 className="h-4 w-4" />
              <span>ویرایش پروفایل</span>
            </Button>
          </Link>
        }
      />

      {!isComplete && (
        <div
          role="alert"
          className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-red-800 dark:text-red-300"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
            <div className="text-sm">
              <span className="font-semibold block">پروفایل شما ناقص است!</span>
              <span className="text-xs text-red-700/80 dark:text-red-300/80 block mt-0.5">
                نام، نام خانوادگی و استان اجباری است. تا تکمیل نشوند نمی‌توانید از سیستم استفاده کنید.
              </span>
            </div>
          </div>
          <Link to="/participant/profile" className="shrink-0">
            <Button size="sm" variant="destructive">
              تکمیل اطلاعات
            </Button>
          </Link>
        </div>
      )}

      <div className="max-w-md mx-auto">
        <Card className="rounded-3xl border border-border/80 bg-card shadow-card overflow-hidden text-center">
          <div className="bg-gradient-to-br from-primary to-indigo-600 py-6 px-6 text-white text-center">
            <span className="inline-block rounded-full bg-white/20 backdrop-blur px-3 py-0.5 text-xs font-bold text-white mb-3">
              کارت ویزیت دیجیتال روالید
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              {user?.name && user?.family ? `${user.name} ${user.family}` : 'بازدیدکننده گرامی نمایشگاه'}
            </h2>
            <p className="text-xs text-white/80 font-tabular dir-ltr mt-1">
              {user?.phone ? formatPhoneNumber(user.phone) : '-'}
            </p>
          </div>

          <CardContent className="p-8 flex flex-col items-center justify-center space-y-5 bg-card">
            <div className="p-5 bg-white rounded-2xl border-2 border-slate-100 dark:border-slate-700 shadow-md dark:shadow-black/40 inline-block">
              <QRCodeSVG
                value={user?.qrCode || `QR-${user?.phone || 'rowalead'}`}
                size={210}
                level="H"
                includeMargin={false}
              />
            </div>

            <div className="space-y-1">
              <span className="text-xs text-muted-foreground block">کد یکتای شما جهت ثبت در غرفه‌ها:</span>
              <span className="font-mono text-sm font-bold text-primary tracking-wider bg-primary/5 px-3 py-1 rounded-lg border border-primary/20 inline-block">
                {user?.qrCode || `QR-${user?.phone}`}
              </span>
            </div>

            <div className="pt-5 border-t border-border/60 w-full flex items-center justify-around text-xs text-muted-foreground">
              <div>
                <span className="block text-[11px] opacity-70">استان ثبت‌شده</span>
                <span className="font-bold text-foreground text-sm mt-0.5 block">{PROVINCES.find((p) => p.id === user?.provinceId)?.name || 'ثبت‌نشده'}</span>
              </div>
              <div className="h-8 w-px bg-border" />
              <div>
                <span className="block text-[11px] opacity-70">وضعیت کارت</span>
                <span className="font-bold text-emerald-600 text-sm mt-0.5 block">معتبر و فعال</span>
              </div>
            </div>
          </CardContent>
        </Card>

      </div>
    </div>
  );
};
