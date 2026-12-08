import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { resetDb } from '@/mock/db';
import { getMockDevSettings, saveMockDevSettings } from '@/mock/handlers';
import { getSession, switchRole, saveSession } from '@/mock/api/auth';
import { getDb } from '@/mock/db';
import { UserRole } from '@/mock/types';
import { Wrench, RotateCcw, Wifi, WifiOff, AlertTriangle, Clock, Users, ChevronUp, ChevronDown } from 'lucide-react';

export const DevToolbar: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [settings, setSettings] = useState(getMockDevSettings());
  const session = getSession();

  const handleToggleOffline = () => {
    const updated = saveMockDevSettings({ isSimulatedOffline: !settings.isSimulatedOffline });
    setSettings(updated);
    window.dispatchEvent(new Event(updated.isSimulatedOffline ? 'offline' : 'online'));
  };

  const handleToggleError = () => {
    const updated = saveMockDevSettings({ forcedError: !settings.forcedError });
    setSettings(updated);
  };

  const handleToggleSlow = () => {
    const updated = saveMockDevSettings({ slowNetwork: !settings.slowNetwork });
    setSettings(updated);
  };

  const handleResetData = () => {
    if (window.confirm('آیا مطمئن هستید که می‌خواهید تمام داده‌های موک را به حالت اولیه بازگردانید؟')) {
      resetDb();
      window.location.reload();
    }
  };

  const handleSwitchRole = (role: UserRole) => {
    const db = getDb();
    const targetUser =
      role === 'exhibitor'
        ? db.users.find((u) => u.id === 'exh-2') || db.users.find((u) => u.roles.includes(role))
        : role === 'rep'
          ? db.users.find((u) => u.id === 'rep-4') || db.users.find((u) => u.roles.includes(role))
          : db.users.find((u) => u.roles.includes(role));

    if (!targetUser) {
      alert(`کاربری با نقش ${role} یافت نشد.`);
      return;
    }

    const homePaths: Record<UserRole, string> = {
      participant: '/participant/card',
      exhibitor: '/exhibitor/dashboard',
      rep: '/leads/capture',
      exhibition_user: '/exhibition/dashboard',
      finance: '/finance/invoices',
      superadmin: '/admin/dashboard',
    };

    const newSession = {
      user: targetUser,
      activeRole: role,
      token: `mock-dev-token-${targetUser.id}`,
    };
    saveSession(newSession);
    const base = import.meta.env.BASE_URL.replace(/\/$/, '');
    window.location.href = `${base}${homePaths[role] || '/'}`;
  };

  const roleLabels: Record<UserRole, string> = {
    participant: 'شرکت‌کننده',
    exhibitor: 'غرفه‌دار',
    rep: 'ثبت کننده غرفه',
    exhibition_user: 'مسئول نمایشگاه',
    finance: 'مالی',
    superadmin: 'سوپرادمین',
  };

  return (
    <aside
      aria-label="نوار ابزار توسعه"
      className="fixed bottom-2 end-2 z-50 text-xs font-sans print:hidden"
    >
      <div className="bg-card/95 backdrop-blur-md border border-border shadow-sm rounded-alert overflow-hidden">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="w-full flex items-center justify-between gap-2 px-3 py-1.5 bg-muted/60 hover:bg-muted text-foreground transition-colors font-medium text-xs cursor-pointer"
        >
          <div className="flex items-center gap-1.5">
            <Wrench className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>نوار ابزار تست و توسعه</span>
            {settings.isSimulatedOffline && (
              <Badge variant="destructive" className="h-4 px-1 text-xs">
                آفلاین
              </Badge>
            )}
            {settings.forcedError && (
              <Badge variant="destructive" className="h-4 px-1 text-xs">
                خطای اجباری
              </Badge>
            )}
            {session && (
              <span className="text-muted-foreground text-xs">
                ({roleLabels[session.activeRole] || session.activeRole})
              </span>
            )}
          </div>
          {isOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
        </button>

        {isOpen && (
          <div className="p-3 space-y-3 max-w-xs sm:max-w-md">
            {/* Simulation controls */}
            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant={settings.isSimulatedOffline ? 'destructive' : 'outline'}
                onClick={handleToggleOffline}
                className="h-7 text-xs"
              >
                {settings.isSimulatedOffline ? <WifiOff className="h-3 w-3" /> : <Wifi className="h-3 w-3" />}
                {settings.isSimulatedOffline ? 'قطع شبیه‌سازی آفلاین' : 'شبیه‌سازی آفلاین'}
              </Button>

              <Button
                size="sm"
                variant={settings.forcedError ? 'destructive' : 'outline'}
                onClick={handleToggleError}
                className="h-7 text-xs"
              >
                <AlertTriangle className="h-3 w-3" />
                {settings.forcedError ? 'خطای اجباری فعال' : 'تست خطای سرور'}
              </Button>

              <Button
                size="sm"
                variant={settings.slowNetwork ? 'secondary' : 'outline'}
                onClick={handleToggleSlow}
                className="h-7 text-xs"
              >
                <Clock className="h-3 w-3" />
                {settings.slowNetwork ? 'شبکه کند (۳ثانیه)' : 'شبکه معمولی'}
              </Button>

              <Button
                size="sm"
                variant="outline"
                onClick={handleResetData}
                className="h-7 text-xs text-destructive hover:bg-destructive/10"
              >
                <RotateCcw className="h-3 w-3" />
                ریست داده‌ها
              </Button>
            </div>

            {/* Quick role switcher */}
            <div className="border-t border-border/70 pt-2">
              <div className="flex items-center gap-1 text-xs text-muted-foreground mb-1.5">
                <Users className="h-3 w-3" />
                <span>سوییچ سریع بین نقش‌ها (جهت تست):</span>
              </div>
              <div className="grid grid-cols-2 gap-1">
                {(['participant', 'exhibitor', 'rep', 'exhibition_user'] as UserRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => handleSwitchRole(r)}
                    className={`text-xs py-1 px-2 rounded-xs border text-start truncate transition-colors ${session?.activeRole === r
                        ? 'bg-primary text-primary-foreground border-primary font-medium'
                        : 'bg-background hover:bg-muted text-foreground border-border'
                      }`}
                  >
                    {roleLabels[r]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
