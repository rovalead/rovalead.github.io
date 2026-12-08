import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getSession, logout, switchRole } from '@/mock/api/auth';
import { getDb } from '@/mock/db';
import { UserRole } from '@/mock/types';
import { formatPhoneNumber } from '@/lib/formatters';
import { getInitialTheme, applyTheme } from '@/lib/theme';
import { OfflineBanner } from '@/components/OfflineBanner';
import { DevToolbar } from '@/components/DevToolbar';
import { Button } from '@/components/ui/button';
import { AppLogo } from '@/components/AppLogo';
import { LeadAlertsBell } from '@/components/LeadAlertsBell';
import {
  LayoutDashboard,
  QrCode,
  Users,
  Store,
  Calendar,
  Layers,
  Sparkles,
  Settings,
  MessageSquare,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  Moon,
  Sun,
  User as UserIcon,
  AlertTriangle,
  Plus,
  PlusCircle,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Shield,
  UserCheck,
  MailCheck,
  Wallet,
  Receipt,
  Banknote,
  Building2,
  KeyRound,
  CreditCard,
} from 'lucide-react';

interface NavGroup {
  title: string;
  items: {
    label: string;
    href: string;
    icon: React.ReactNode;
    badge?: string;
  }[];
}

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const session = getSession();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click or Escape key
  useEffect(() => {
    if (!userDropdownOpen) return;

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setUserDropdownOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setUserDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [userDropdownOpen]);

  // Scroll to top and close navigation overlays on route transition
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    setMobileMenuOpen(false);
    setUserDropdownOpen(false);
  }, [location.pathname]);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    return getInitialTheme() === 'dark';
  });

  const toggleDarkMode = () => {
    const next = !isDarkMode;
    setIsDarkMode(next);
    applyTheme(next ? 'dark' : 'light');
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleRoleChange = (newRole: UserRole) => {
    switchRole(newRole);
    setUserDropdownOpen(false);
    setMobileMenuOpen(false);
    navigate('/');
  };

  const activeRole: UserRole = session?.activeRole || 'participant';

  const roleLabels: Record<UserRole, string> = {
    participant: 'شرکت‌کننده',
    exhibitor: 'صاحب غرفه',
    rep: 'ثبت کننده غرفه',
    exhibition_user: 'مسئول نمایشگاه',
    finance: 'مالی',
    superadmin: 'سوپرادمین',
  };

  // Grouped Navigation according to TailAdmin SaaS hierarchy
  let navGroups: NavGroup[] = [];

  if (activeRole === 'participant') {
    navGroups = [
      {
        title: 'بخش اصلی',
        items: [
          { label: 'کارت دیجیتال و QR', href: '/participant/card', icon: <QrCode className="h-5 w-5" /> },
          { label: 'پروفایل و اطلاعات من', href: '/participant/profile', icon: <UserIcon className="h-5 w-5" /> },
        ],
      },
    ];
  } else if (activeRole === 'exhibitor') {
    navGroups = [
      {
        title: 'داشبورد و آمار',
        items: [
          { label: 'داشبورد آماری', href: '/exhibitor/dashboard', icon: <LayoutDashboard className="h-5 w-5" /> },
        ],
      },
      {
        title: 'مدیریت لیدها',
        items: [
          { label: 'اسکن و ثبت لید', href: '/leads/capture', icon: <QrCode className="h-5 w-5" /> },
          { label: 'لیست و مدیریت لیدها', href: '/leads', icon: <Users className="h-5 w-5" /> },
          { label: 'بسته‌های سهمیه (Pro)', href: '/quota/packages', icon: <Sparkles className="h-5 w-5" />, badge: 'ارتقا' },
        ],
      },
      {
        title: 'غرفه و تنظیمات',
        items: [
          { label: 'اطلاعات من', href: '/exhibitor/profile', icon: <UserIcon className="h-5 w-5" /> },
          { label: 'غرفه‌ها و فضاها', href: '/exhibitor/spaces', icon: <Store className="h-5 w-5" /> },
          { label: 'ثبت‌کنندگان غرفه', href: '/exhibitor/representatives', icon: <Users className="h-5 w-5" /> },
          { label: 'تنظیمات و پیامک', href: '/exhibitor/settings', icon: <Settings className="h-5 w-5" /> },
        ],
      },
    ];
  } else if (activeRole === 'rep') {
    navGroups = [
      {
        title: 'لیدها و غرفه',
        items: [
          { label: 'اسکن و ثبت لید', href: '/leads/capture', icon: <QrCode className="h-5 w-5" /> },
          { label: 'لیست لیدها', href: '/leads', icon: <Users className="h-5 w-5" /> },
          { label: 'داشبورد غرفه', href: '/exhibitor/dashboard', icon: <LayoutDashboard className="h-5 w-5" /> },
        ],
      },
    ];
  } else if (activeRole === 'exhibition_user') {
    const isExhibitionManager = !session?.user.ownerId;
    navGroups = [
      {
        title: 'مدیریت نمایشگاه',
        items: [
          { label: 'داشبورد', href: '/exhibition/dashboard', icon: <LayoutDashboard className="h-5 w-5" /> },
          { label: 'ایونت‌ها', href: '/events', icon: <Calendar className="h-5 w-5" /> },
          { label: 'سالن‌های نمایشگاه', href: '/halls', icon: <Layers className="h-5 w-5" /> },
          { label: 'غرفه‌ها و قراردادها', href: '/booths', icon: <Store className="h-5 w-5" /> },
          { label: 'ثبت‌نام', href: '/admin/onsite-scan', icon: <QrCode className="h-5 w-5" /> },
          ...(isExhibitionManager
            ? [{ label: 'کاربران نمایشگاه', href: '/exhibition/users', icon: <Users className="h-5 w-5" /> }]
            : []),
        ],
      },
    ];
  } else if (activeRole === 'finance') {
    navGroups = [
      {
        title: 'مالی',
        items: [
          { label: 'گزارش مالی', href: '/finance/revenue', icon: <CreditCard className="h-5 w-5" /> },
          { label: 'شرکت‌ها و پنل غرفه‌داران', href: '/finance/exhibitors', icon: <Building2 className="h-5 w-5" /> },
          { label: 'بسته‌های لید', href: '/quota/packages', icon: <CreditCard className="h-5 w-5" /> },
          { label: 'رمز عبور حساب', href: '/participant/profile', icon: <KeyRound className="h-5 w-5" /> },
        ],
      },
    ];
  } else if (activeRole === 'superadmin') {
    navGroups = [
      {
        title: 'سیستم و نظارت',
        items: [
          { label: 'داشبورد', href: '/admin/dashboard', icon: <LayoutDashboard className="h-5 w-5" /> },
          { label: 'مدیران نمایشگاه', href: '/admin/exhibition-users', icon: <ShieldCheck className="h-5 w-5" /> },
          { label: 'تعریف کاربران', href: '/admin/finance-users', icon: <Wallet className="h-5 w-5" /> },
          { label: 'فاکتورها', href: '/finance/invoices', icon: <Receipt className="h-5 w-5" /> },
          { label: 'درآمدها', href: '/finance/revenue', icon: <Banknote className="h-5 w-5" /> },
          { label: 'رویدادها و ایونت‌ها', href: '/events', icon: <Calendar className="h-5 w-5" /> },
          { label: 'ثبت‌نام', href: '/admin/onsite-scan', icon: <QrCode className="h-5 w-5" /> },
          { label: 'آمار و لیست حاضران', href: '/admin/attendees', icon: <UserCheck className="h-5 w-5" /> },
        ],
      },
      {
        title: 'پیامک و لاگ‌ها',
        items: [
          { label: 'پیامک دعوت به بازدید', href: '/admin/invite-sms', icon: <MailCheck className="h-5 w-5" /> },
          { label: 'قالب‌های پیامک', href: '/admin/sms-templates', icon: <MessageSquare className="h-5 w-5" /> },
          { label: 'گزارش ارسال پیامک', href: '/admin/sms-logs', icon: <MessageSquare className="h-5 w-5" /> },
        ],
      },
    ];
  }

  // ثبت‌کننده غرفه فقط با تیک «دیدن داشبورد» منوی داشبورد را می‌بیند (اسپک ۱۳، FR-010)
  if (activeRole === 'rep') {
    const canViewDashboard = getDb().representatives.some(
      (r) => r.userId === session?.user.id && r.canViewDashboard
    );
    navGroups = navGroups.map((g) => ({
      ...g,
      items: g.items.filter((i) => i.href !== '/exhibitor/dashboard' || canViewDashboard),
    }));
  }

  const isProfileIncomplete = session?.user && !session.user.isProfileComplete;

  const renderNav = (onItemClick?: () => void) => (
    <div className="space-y-6">
      {navGroups.map((group) => (
        <div key={group.title} className="space-y-1.5">
          <h3 className="px-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {group.title}
          </h3>
          <ul className="space-y-1">
            {group.items.map((item) => {
              const isActive = location.pathname === item.href;
              return (
                <li key={item.href}>
                  <Link
                    to={item.href}
                    onClick={onItemClick}
                    className={`group relative flex items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition-all duration-200 ${isActive
                        ? 'bg-primary text-white shadow-sm shadow-primary/30'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={`shrink-0 transition-transform duration-200 group-hover:scale-110 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-white'}`}>
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </div>
                    {item.badge && (
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background font-sans text-foreground antialiased selection:bg-primary/20">
      <OfflineBanner />

      {/* Desktop TailAdmin Dark Sidebar */}
      <aside
        aria-label="منوی کناری"
        className={`sticky top-0 z-40 hidden h-screen shrink-0 flex-col justify-between border-e border-[#2E3A47] bg-[#1C2434] text-[#DEE4EE] transition-all duration-300 lg:flex overflow-x-hidden ${sidebarCollapsed ? 'w-20' : 'w-72'
          }`}
      >
        {/* Sidebar Header / Logo */}
        <div className={`flex h-20 items-center border-b border-[#2E3A47] transition-all duration-300 ${sidebarCollapsed ? 'justify-center px-2 py-2' : 'justify-between px-5'
          }`}>
          {!sidebarCollapsed ? (
            <div className="flex items-center justify-between w-full">
              <Link to="/" className="flex items-center gap-3 min-w-0">
                <AppLogo />
                <div className="min-w-0 overflow-hidden whitespace-nowrap">
                  <span className="block text-lg font-bold tracking-tight text-white leading-tight">روالید</span>
                  <span className="block text-[11px] text-slate-400">سامانه هوشمند لید</span>
                </div>
              </Link>
            </div>
          ) : (
            <div className="flex items-center justify-center w-full">
              <Link
                to="/"
                className="hover:opacity-90 transition-opacity"
                title="صفحه اصلی"
              >
                <AppLogo />
              </Link>
            </div>
          )}
        </div>

        {/* Navigation items */}
        <div className="flex-1 overflow-y-auto px-4 py-6 scrollbar-thin">
          {!sidebarCollapsed ? (
            renderNav()
          ) : (
            <div className="flex flex-col items-center gap-3">
              {navGroups.flatMap(g => g.items).map((item) => {
                const isActive = location.pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    title={item.label}
                    className={`flex h-11 w-11 items-center justify-center rounded-xl transition-all ${isActive
                        ? 'bg-primary text-white shadow-md shadow-primary/30'
                        : 'text-slate-400 hover:bg-white/10 hover:text-white'
                      }`}
                  >
                    {item.icon}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Sidebar Footer User Card */}
        {!sidebarCollapsed && session && (
          <div className="border-t border-[#2E3A47] p-4">
            <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/20 font-bold text-primary text-sm">
                {(session.user.name || session.user.companyName || 'ک').trim().charAt(0)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">
                  {session.user.name || session.user.companyName || 'کاربر'}
                </p>
                <p className="truncate text-xs text-slate-400">{roleLabels[activeRole]}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="خروج از حساب"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-400 transition-colors"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Sidebar Footer when collapsed: Logout button */}
        {sidebarCollapsed && (
          <div className="border-t border-[#2E3A47] p-3 flex justify-center">
            <button
              type="button"
              onClick={handleLogout}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-500/20 hover:text-rose-400 transition-colors"
              title="خروج از حساب"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        )}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="fixed inset-y-0 start-0 z-50 flex w-72 flex-col justify-between border-e border-[#2E3A47] bg-[#1C2434] p-4 text-[#DEE4EE]"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between border-b border-[#2E3A47] pb-4 mb-4">
                <Link to="/" className="flex items-center gap-3" onClick={() => setMobileMenuOpen(false)}>
                  <AppLogo />
                  <div>
                    <span className="block text-base font-bold text-white">روالید</span>
                    <span className="block text-[11px] text-slate-400">مدیریت هوشمند لید</span>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-2 text-slate-400 hover:bg-white/10"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="max-h-[calc(100vh-180px)] overflow-y-auto">
                {renderNav(() => setMobileMenuOpen(false))}
              </div>
            </div>

            {session && (
              <div className="border-t border-[#2E3A47] pt-4">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-rose-400 hover:bg-rose-500/10"
                >
                  <LogOut className="h-4 w-4" />
                  <span>خروج از حساب کاربری</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* TailAdmin Sleek Top Navbar */}
        <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-border bg-card/95 px-4 sm:px-6 lg:px-8 backdrop-blur shadow-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl border border-border p-2 text-black dark:text-white hover:bg-muted lg:hidden"
              aria-label="منوی موبایل"
            >
              <Menu className="h-5 w-5 stroke-[2.25]" />
            </button>

            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="hidden lg:flex items-center justify-center h-10 w-10 rounded-xl border border-border bg-card text-black dark:text-white hover:bg-muted transition-colors shadow-xs"
              title={sidebarCollapsed ? 'باز کردن منو' : 'جمع کردن منو'}
              aria-label={sidebarCollapsed ? 'باز کردن منو' : 'جمع کردن منو'}
            >
              {sidebarCollapsed ? (
                <ChevronLeft className="h-5 w-5 text-black dark:text-white stroke-[2.25]" />
              ) : (
                <ChevronRight className="h-5 w-5 text-black dark:text-white stroke-[2.25]" />
              )}
            </button>
          </div>

          {/* Top Header Actions */}
          <div className="flex items-center gap-3">
            {activeRole === 'exhibitor' && session && <LeadAlertsBell exhibitorId={session.user.id} />}

            {/* Dark / Light Mode Switch */}
            <button
              type="button"
              onClick={toggleDarkMode}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              title={isDarkMode ? 'حالت روشن' : 'حالت تاریک'}
              aria-label={isDarkMode ? 'حالت روشن' : 'حالت تاریک'}
            >
              {isDarkMode ? <Sun className="h-4 w-4 text-amber-500" /> : <Moon className="h-4 w-4 text-slate-700 dark:text-slate-300" />}
            </button>

            {/* User Dropdown */}
            {session ? (
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-3 rounded-xl p-1.5 pe-2.5 hover:bg-muted/60 transition-colors"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold text-xs">
                    {(session.user.name || session.user.companyName || 'ک').trim().charAt(0)}
                  </div>
                  <div className="hidden text-start md:block">
                    <p className="text-xs font-bold leading-none text-foreground truncate max-w-[120px]">
                      {session.user.name || session.user.companyName || 'کاربر'}
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{roleLabels[activeRole]}</p>
                  </div>
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                </button>

                {/* Dropdown Menu */}
                {userDropdownOpen && (
                  <div
                    className="absolute end-0 mt-2 w-64 rounded-2xl border border-border bg-card p-3 shadow-dropdown z-50 space-y-2.5 animate-in fade-in-0 zoom-in-95 duration-150"
                  >
                    <div className="pb-1">
                      <p className="text-sm font-bold text-foreground">
                        {session.user.name || session.user.companyName}
                      </p>
                      <p className="text-xs text-muted-foreground tabular-nums dir-ltr">{formatPhoneNumber(session.user.phone)}</p>
                    </div>

                    {/* Role switcher inside dropdown */}
                    {session.user.roles.length > 1 && (
                      <div className="space-y-1.5 pt-1">
                        <span className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1">
                          <Shield className="h-3 w-3" />
                          سوییچ نقش کاربری:
                        </span>
                        <div className="grid grid-cols-2 gap-1">
                          {session.user.roles.map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => handleRoleChange(r)}
                              className={`rounded-lg px-2 py-1.5 text-xs text-start transition-colors ${activeRole === r
                                  ? 'bg-primary text-white font-semibold'
                                  : 'bg-muted hover:bg-muted/80 text-foreground'
                                }`}
                            >
                              {roleLabels[r]}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-colors"
                      >
                        <LogOut className="h-4 w-4" />
                        <span>خروج از حساب</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Button size="sm" onClick={() => navigate('/login')}>
                ورود به سامانه
              </Button>
            )}
          </div>
        </header>

        {/* Page Content View */}
        <main id="main" className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <div key={location.pathname} className="page-transition">
              {children}
            </div>
          </div>
        </main>
      </div>

      <DevToolbar />
    </div>
  );
};
