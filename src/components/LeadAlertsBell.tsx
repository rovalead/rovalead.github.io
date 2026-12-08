import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Clock } from 'lucide-react';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { getDb } from '@/mock/db';
import { toPersianDigits } from '@/lib/formatters';

// داده تستی: مهلت‌های نمونه برای نمایش هشدار
const SAMPLE_DEADLINES = [
  { text: 'مهلت پیگیری تمام شده', urgent: true },
  { text: '۲۵ دقیقه تا پایان مهلت', urgent: true },
  { text: '۱ ساعت تا پایان مهلت', urgent: false },
  { text: '۳ ساعت تا پایان مهلت', urgent: false },
];

const BADGE_LABELS = { hot: 'داغ', warm: 'گرم', cold: 'سرد' };

/** زنگوله هشدار لیدهای در حال از دست رفتن مهلت (فقط غرفه‌دار) */
export const LeadAlertsBell: React.FC<{ exhibitorId: string }> = ({ exhibitorId }) => {
  const [open, setOpen] = useState(false);
  const leads = getDb()
    .leads.filter((l) => l.ownerExhibitorId === exhibitorId && l.followupStatus === 'none' && !l.isLocked)
    .slice(0, SAMPLE_DEADLINES.length);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          title="هشدارها"
          aria-label={`هشدارهای پیگیری لید (${toPersianDigits(leads.length)})`}
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {leads.length > 0 && (
            <span className="absolute -top-1 -start-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">
              {toPersianDigits(leads.length)}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent dir="rtl" align="end" className="w-80 max-w-[calc(100vw-2rem)]">
        <p className="px-2 py-1.5 text-sm font-bold">در حال از دست رفتن مهلت</p>
        {leads.length === 0 ? (
          <p className="px-2 py-4 text-center text-xs text-muted-foreground">لید منتظر پیگیری نداری.</p>
        ) : (
          <ul className="space-y-1">
            {leads.map((lead, i) => (
              <li key={lead.id}>
                <Link
                  to="/leads"
                  onClick={() => setOpen(false)}
                  className="flex items-start gap-2.5 rounded-lg p-2 hover:bg-muted"
                >
                  <Clock
                    className={`mt-0.5 h-4 w-4 shrink-0 ${SAMPLE_DEADLINES[i].urgent ? 'text-rose-600' : 'text-amber-600'}`}
                    aria-hidden="true"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold">
                      {lead.leadName} · {BADGE_LABELS[lead.badge]}
                    </span>
                    <span
                      className={`block text-[11px] ${SAMPLE_DEADLINES[i].urgent ? 'text-rose-600' : 'text-muted-foreground'}`}
                    >
                      {SAMPLE_DEADLINES[i].text}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
};
