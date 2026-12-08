import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLogo } from '@/components/AppLogo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { sendOtp, verifyOtp, loginWithPassword, requestPasswordReset, getSession, AuthSession } from '@/mock/api/auth';
import { UserRole } from '@/mock/types';
import { formatRemainingSeconds, toPersianDigits } from '@/lib/formatters';
import { ShieldAlert, Eye, EyeOff, X, ArrowRight } from 'lucide-react';
import GridMotion from '@/components/GridMotion';

type PublicLoginRole = 'participant' | 'exhibitor' | 'exhibition_user';
type LoginStep = 'phone' | 'otp' | 'password' | 'forgot_password';

export interface LoginPageProps {
  isAdminLogin?: boolean;
}

const HOME_PATHS: Record<UserRole, string> = {
  participant: '/participant/card',
  exhibitor: '/exhibitor/dashboard',
  rep: '/leads/capture',
  exhibition_user: '/exhibition/dashboard',
  finance: '/finance/revenue',
  superadmin: '/admin/dashboard',
};

function getPostLoginPath(session: AuthSession): string {
  if (session.activeRole === 'participant' && !session.user.isProfileComplete) {
    return '/participant/profile';
  }
  if (session.activeRole === 'exhibitor' && !session.user.isProfileComplete) {
    return '/exhibitor/profile';
  }
  return HOME_PATHS[session.activeRole] || '/';
}

const ROLE_TITLES: Record<PublicLoginRole, string> = {
  participant: 'ورود بازدیدکننده',
  exhibitor: 'ورود غرفه‌دار',
  exhibition_user: 'ورود مسئول نمایشگاه',
};

const ROLE_BUTTON_LABELS: Record<PublicLoginRole, string> = {
  participant: 'بازدیدکننده',
  exhibitor: 'غرفه‌دار',
  exhibition_user: 'مسئول نمایشگاه',
};

const LOGIN_GRID_ITEMS = [
  { src: `${import.meta.env.BASE_URL}images/login-grid/expo-1.jpg`, alt: 'غرفه نمایشگاهی روالید' },
  { src: `${import.meta.env.BASE_URL}images/login-grid/expo-2.jpg`, alt: 'سالن نمایشگاه' },
  { src: `${import.meta.env.BASE_URL}images/login-grid/expo-3.jpg`, alt: 'فضای نمایشگاه و بازدیدکنندگان' },
  { src: `${import.meta.env.BASE_URL}images/login-grid/expo-4.jpg`, alt: 'غرفه‌های نمایشگاهی' },
  { src: `${import.meta.env.BASE_URL}images/login-grid/expo-5.jpg`, alt: 'نمایشگاه بین‌المللی' },
];

/**
 * Desktop left visual panel using GridMotion with exhibition photos.
 */
const LoginMotionPanel: React.FC = () => (
  <div
    dir="ltr"
    className="relative hidden lg:block h-full min-h-screen overflow-hidden border-s border-border/60 bg-slate-950 select-none"
  >
    <GridMotion
      items={LOGIN_GRID_ITEMS}
      rows={5}
      aspectRatio={1.33}
      gap={14}
      radius={12}
      angle={-12}
      tilt={0}
      speed={24}
      direction="alternate"
      parallax={0.5}
      spotlight={0.6}
      dim={0.35}
      fade={0.5}
      grayscale={false}
      theme="dark"
    />
  </div>
);

export const LoginPage: React.FC<LoginPageProps> = ({ isAdminLogin = false }) => {
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] = useState<PublicLoginRole>('participant');
  const [step, setStep] = useState<LoginStep>('phone');

  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [timerSeconds, setTimerSeconds] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    const session = getSession();
    if (session) {
      navigate(getPostLoginPath(session), { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    if (timerSeconds <= 0) return;
    const interval = setInterval(() => {
      setTimerSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [timerSeconds]);

  useEffect(() => {
    if (!infoMessage) return;
    const timeout = setTimeout(() => {
      setInfoMessage(null);
    }, 5000);
    return () => clearTimeout(timeout);
  }, [infoMessage]);

  const targetRole: UserRole = isAdminLogin ? 'superadmin' : selectedRole;

  const clearFeedback = () => {
    setErrorMessage(null);
    setInfoMessage(null);
  };

  const handleSelectPublicRole = (role: PublicLoginRole) => {
    clearFeedback();
    setSelectedRole(role);
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    clearFeedback();
    setIsLoading(true);

    try {
      const res = await sendOtp(phone, targetRole === 'exhibitor');
      setStep('otp');
      setTimerSeconds(res.timerSeconds);
      setInfoMessage(res.message);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'خطا در ارسال کد تایید');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    setIsLoading(true);

    try {
      const session = await verifyOtp(phone, otpCode, targetRole);
      navigate(getPostLoginPath(session));
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'کد تایید نامعتبر است');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoginWithPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    setIsLoading(true);

    try {
      const session = await loginWithPassword(phone, password, targetRole);
      navigate(getPostLoginPath(session));
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'رمز عبور نامعتبر است');
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    setIsLoading(true);

    try {
      const res = await requestPasswordReset(phone);
      setInfoMessage(res.message);
      setStep('password');
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'خطا در درخواست بازیابی رمز عبور');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] bg-background antialiased">
      {infoMessage && (
        <div className="fixed top-4 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
          <div
            role="status"
            className="pointer-events-auto max-w-md w-full px-4 py-3 bg-emerald-50/95 dark:bg-emerald-950/90 border border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 text-xs rounded-xl shadow-md backdrop-blur flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-200"
          >
            <span className="flex-1 text-center leading-relaxed font-medium">{infoMessage}</span>
            <button
              type="button"
              onClick={() => setInfoMessage(null)}
              aria-label="بستن پیام"
              className="shrink-0 rounded-md p-1 text-emerald-700/70 hover:text-emerald-900 hover:bg-emerald-100 dark:text-emerald-300/70 dark:hover:text-emerald-100 dark:hover:bg-emerald-900/50 transition-colors"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Right Column (First in RTL): Form */}
      <main className="flex flex-col justify-center px-4 py-10 sm:px-8 lg:px-12">
        <div className="w-full max-w-md mx-auto space-y-6 page-transition">
          {/* Header with circular logo */}
          <div className="text-center space-y-3">
            <AppLogo className="h-16 w-16 rounded-full border border-border/80 p-2 mx-auto" />
            <div
              key={step}
              className="animate-in fade-in slide-in-from-bottom-1 duration-300 motion-reduce:animate-none"
            >
              {step === 'phone' && (
                <div className="space-y-1">
                  <h1 className="text-xl font-bold tracking-tight text-foreground" dir="ltr">
                    RovaLead
                  </h1>
                  {isAdminLogin && (
                    <p className="text-sm text-muted-foreground">ورود مدیر سیستم و امور مالی با شماره موبایل</p>
                  )}
                </div>
              )}
              {step === 'otp' && (
                <div className="space-y-1">
                  <h1 className="text-xl font-bold tracking-tight text-foreground">کد تایید را وارد کنید</h1>
                  <p className="text-sm text-muted-foreground">
                    کد تایید برای شماره{' '}
                    <span dir="ltr" className="inline-block font-semibold text-foreground tabular-nums">
                      {toPersianDigits(phone)}
                    </span>{' '}
                    پیامک شد
                  </p>
                </div>
              )}
              {step === 'password' && (
                <div className="space-y-1">
                  <h1 className="text-xl font-bold tracking-tight text-foreground">رمز عبور را وارد کنید</h1>
                  <p className="text-sm text-muted-foreground">
                    ورود برای شماره{' '}
                    <span dir="ltr" className="inline-block font-semibold text-foreground tabular-nums">
                      {toPersianDigits(phone)}
                    </span>
                  </p>
                </div>
              )}
              {step === 'forgot_password' && (
                <div className="space-y-1">
                  <h1 className="text-xl font-bold tracking-tight text-foreground">بازیابی رمز عبور</h1>
                  <p className="text-sm text-muted-foreground">
                    شماره موبایل خود را وارد کنید تا لینک و کد بازیابی پیامک شود.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 shadow-card transition-all duration-300">
            <div
              key={`body-${step}-${selectedRole}`}
              className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none"
            >
              <div className="flex items-center gap-2.5">
                {step !== 'phone' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 shrink-0 rounded-lg"
                    aria-label="بازگشت به مرحله قبل"
                    onClick={() => {
                      clearFeedback();
                      if (step === 'otp') {
                        setOtpCode('');
                        setStep('phone');
                      } else if (step === 'password') {
                        setStep('otp');
                      } else if (step === 'forgot_password') {
                        setStep('password');
                      }
                    }}
                  >
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                )}
                <h2 className="text-lg font-bold text-primary">
                  {isAdminLogin ? 'ورود مدیران و امور مالی' : ROLE_TITLES[selectedRole]}
                </h2>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="p-3.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-rose-600 dark:text-rose-400 text-xs rounded-xl flex items-start gap-2.5 animate-in fade-in duration-200"
                >
                  <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="leading-relaxed font-medium">{errorMessage}</span>
                </div>
              )}

              {/* STEP 1: Phone Input */}
              {step === 'phone' && (
                <div className="space-y-5">
                  <form onSubmit={handleSendOtp} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="login-phone" required>
                        شماره موبایل
                      </Label>
                      <Input
                        id="login-phone"
                        type="tel"
                        inputMode="tel"
                        dir="ltr"
                        placeholder="09xxxxxxxxx"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        required
                        autoComplete="tel"
                        className="h-12 rounded-xl text-center text-base tracking-wider font-tabular"
                      />
                    </div>
                    <Button type="submit" size="lg" className="w-full" isLoading={isLoading}>
                      دریافت کد تایید
                    </Button>
                  </form>

                  {!isAdminLogin && (
                    <>
                      <div className="relative flex items-center py-1">
                        <div className="flex-grow border-t border-border" />
                        <span className="shrink-0 px-3 text-xs text-muted-foreground">یا ورود به عنوان</span>
                        <div className="flex-grow border-t border-border" />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        {(['exhibitor', 'exhibition_user', 'participant'] as PublicLoginRole[])
                          .filter((role) => role !== selectedRole)
                          .map((role) => (
                            <Button
                              key={role}
                              type="button"
                              variant="outline"
                              className="h-11 rounded-xl font-medium"
                              onClick={() => handleSelectPublicRole(role)}
                            >
                              {ROLE_BUTTON_LABELS[role]}
                            </Button>
                          ))}
                      </div>
                    </>
                  )}
                </div>
              )}

            {/* STEP 2: OTP Input */}
            {step === 'otp' && (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="login-otp" required>
                    کد تایید ۵ رقمی
                  </Label>
                  <Input
                    id="login-otp"
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    maxLength={5}
                    placeholder="•••••"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    required
                    autoComplete="one-time-code"
                    autoFocus
                    className="h-14 rounded-xl text-center text-2xl font-bold tracking-[0.5em] font-tabular"
                  />
                </div>

                <div className="flex items-center justify-start">
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setStep('password');
                    }}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    ورود با رمز عبور ›
                  </button>
                </div>

                <div className="text-center text-xs text-muted-foreground py-1">
                  {timerSeconds > 0 ? (
                    <span className="tabular-nums">
                      {formatRemainingSeconds(timerSeconds)} مانده تا دریافت مجدد کد
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSendOtp()}
                      disabled={isLoading}
                      className="text-primary font-semibold hover:underline disabled:opacity-50"
                    >
                      ارسال مجدد کد
                    </button>
                  )}
                </div>

                <Button type="submit" size="lg" className="w-full" isLoading={isLoading}>
                  تایید
                </Button>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setOtpCode('');
                      setStep('phone');
                    }}
                    className="text-xs text-muted-foreground hover:text-foreground hover:underline"
                  >
                    تغییر شماره موبایل
                  </button>
                </div>
              </form>
            )}

            {/* STEP 3: Password Input */}
            {step === 'password' && (
              <form onSubmit={handleLoginWithPassword} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="login-password" required>
                    رمز عبور
                  </Label>
                  <div className="relative">
                    <Input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      autoComplete="current-password"
                      autoFocus
                      className="h-12 rounded-xl pe-11"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'}
                      className="absolute inset-y-0 end-0 flex items-center justify-center w-10 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setStep('otp');
                    }}
                    className="font-semibold text-primary hover:underline"
                  >
                    ورود با پیامک ›
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setStep('forgot_password');
                    }}
                    className="text-muted-foreground hover:text-foreground hover:underline"
                  >
                    فراموشی رمز عبور
                  </button>
                </div>

                <Button type="submit" size="lg" className="w-full" isLoading={isLoading}>
                  تایید
                </Button>
              </form>
            )}

            {/* Forgot Password Flow */}
            {step === 'forgot_password' && (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="forgot-phone" required>
                    شماره موبایل
                  </Label>
                  <Input
                    id="forgot-phone"
                    type="tel"
                    inputMode="tel"
                    dir="ltr"
                    placeholder="09xxxxxxxxx"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                    autoComplete="tel"
                    autoFocus
                    className="h-12 rounded-xl text-center text-base tracking-wider font-tabular"
                  />
                </div>
                <Button type="submit" size="lg" className="w-full" isLoading={isLoading}>
                  ارسال لینک بازیابی
                </Button>
                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setStep('password');
                    }}
                    className="text-xs text-muted-foreground hover:text-foreground hover:underline"
                  >
                    بازگشت به ورود با رمز عبور
                  </button>
                </div>
              </form>
            )}
            </div>
          </div>
        </div>
      </main>

      {/* Left Column (Second in RTL): GridMotion Panel (Desktop only) */}
      <LoginMotionPanel />
    </div>
  );
};
