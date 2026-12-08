import { getDb, saveDb } from '../db';
import { User, UserRole } from '../types';
import { mockFetch } from '../handlers';
import { normalizeDigits, toPersianDigits } from '../../lib/formatters';

const SESSION_KEY = 'rowalead_active_session_v1';

export interface AuthSession {
  user: User;
  activeRole: UserRole;
  token: string;
}

const ADMIN_ROLES: UserRole[] = ['superadmin', 'finance'];
const PUBLIC_ROLES: UserRole[] = ['participant', 'exhibitor', 'rep', 'exhibition_user'];

function resolveActiveRole(user: User, requestedRole?: UserRole): UserRole {
  if (requestedRole && ADMIN_ROLES.includes(requestedRole)) {
    const adminRole = user.roles.find((r) => ADMIN_ROLES.includes(r));
    if (!adminRole) {
      throw new Error('شما دسترسی ورود به پنل مدیریت را ندارید.');
    }
    return adminRole;
  }

  if (requestedRole && PUBLIC_ROLES.includes(requestedRole)) {
    const hasPublicRole = user.roles.some((r) => PUBLIC_ROLES.includes(r));
    if (!hasPublicRole) {
      throw new Error('ورود مدیران و کاربران مالی از این بخش مجاز نیست.');
    }
    return user.roles.includes(requestedRole) ? requestedRole : user.roles[0];
  }

  return user.roles[0];
}

export async function sendOtp(phone: string, _isExhibitor?: boolean): Promise<{ success: boolean; message: string; timerSeconds: number }> {
  return mockFetch(() => {
    const cleanPhone = normalizeDigits(phone).replace(/\D/g, '');
    if (!cleanPhone.startsWith('09') || cleanPhone.length !== 11) {
      throw new Error('شماره موبایل نامعتبر است. فرمت صحیح: ۰۹xxxxxxxxx');
    }

    const db = getDb();
    const now = Date.now();
    const attempt = db.loginAttempts[cleanPhone] || {
      phone: cleanPhone,
      otpFailures: 0,
      passwordFailures: 0,
    };

    // Check 10-minute lock
    if (attempt.otpLockedUntil && attempt.otpLockedUntil > now) {
      const waitMinutes = Math.ceil((attempt.otpLockedUntil - now) / 60000);
      throw new Error(`ورود با کد موقتاً مسدود است. لطفاً ${toPersianDigits(waitMinutes)} دقیقه دیگر امتحان کنید.`);
    }

    // Cooldown removed per request: allow immediate OTP resend
    attempt.lastOtpSentAt = now;
    db.loginAttempts[cleanPhone] = attempt;

    // Log SMS
    db.smsLogs.push({
      id: `sms-${Date.now()}`,
      phone: cleanPhone,
      text: 'کد ورود شما به سامانه روالید: 12345',
      sender: 'سیستم روالید',
      date: new Date().toISOString(),
      type: 'otp',
    });

    saveDb(db);

    return {
      success: true,
      message: 'کد تایید ۵ رقمی ارسال شد (کد تست: ۱۲۳۴۵)',
      timerSeconds: 0,
    };
  });
}

export async function verifyOtp(phone: string, code: string, requestedRole?: UserRole): Promise<AuthSession> {
  return mockFetch(() => {
    const cleanPhone = normalizeDigits(phone).replace(/\D/g, '');
    const cleanCode = normalizeDigits(code).trim();
    const db = getDb();
    const now = Date.now();
    const attempt = db.loginAttempts[cleanPhone] || {
      phone: cleanPhone,
      otpFailures: 0,
      passwordFailures: 0,
    };

    // Check lock
    if (attempt.otpLockedUntil && attempt.otpLockedUntil > now) {
      throw new Error('ده دقیقه بعد امتحان کن.');
    }

    // Validate OTP (always 12345 in Mock)
    if (cleanCode !== '12345') {
      attempt.otpFailures = (attempt.otpFailures || 0) + 1;
      if (attempt.otpFailures >= 4) {
        attempt.otpLockedUntil = now + 10 * 60 * 1000;
        db.loginAttempts[cleanPhone] = attempt;
        saveDb(db);
        throw new Error('۴ بار کد اشتباه وارد شد. ده دقیقه بعد امتحان کن.');
      }
      db.loginAttempts[cleanPhone] = attempt;
      saveDb(db);
      throw new Error(`کد وارد شده اشتباه است. (${toPersianDigits(4 - attempt.otpFailures)} تلاش باقی‌مانده)`);
    }

    // Reset OTP failures on success
    attempt.otpFailures = 0;
    delete attempt.otpLockedUntil;
    db.loginAttempts[cleanPhone] = attempt;

    // Find or create user
    let user = db.users.find((u) => u.phone === cleanPhone);

    // If user not registered in exhibition/admin form -> reject (FR-011)
    if (!user && (requestedRole === 'exhibition_user' || requestedRole === 'superadmin' || requestedRole === 'finance')) {
      saveDb(db);
      throw new Error('کاربری با این شماره در سامانه تعریف نشده است.');
    }

    if (!user) {
      // Auto-register as participant or exhibitor based on requested role
      const defaultRole: UserRole = requestedRole === 'exhibitor' ? 'exhibitor' : 'participant';
      user = {
        id: `user-${Date.now()}`,
        phone: cleanPhone,
        name: '',
        roles: [defaultRole],
        qrCode: `QR-${cleanPhone}`,
        isProfileComplete: false,
        status: 'active',
        createdAt: new Date().toISOString(),
      };
      db.users.push(user);
    }

    // Check inactive status (FR-010)
    if (user.status === 'inactive') {
      saveDb(db);
      throw new Error('حساب کاربری شما غیرفعال شده است. با پشتیبانی یا مدیر سیستم تماس بگیرید.');
    }

    // Check password reset requirement (>24h reactivation)
    if (user.requiresPasswordReset) {
      saveDb(db);
      throw new Error('به دلیل گذشت بیش از ۲۴ ساعت از غیرفعال‌سازی، تعیین رمز عبور جدید الزامی است. لینک تغییر رمز پیامک شد.');
    }

    const activeRole = resolveActiveRole(user, requestedRole);
    saveDb(db);
    const session: AuthSession = {
      user,
      activeRole,
      token: `mock-token-${user.id}-${Date.now()}`,
    };

    saveSession(session);
    return session;
  });
}

export async function loginWithPassword(phone: string, password: string, requestedRole?: UserRole): Promise<AuthSession> {
  return mockFetch(() => {
    const cleanPhone = normalizeDigits(phone).replace(/\D/g, '');
    const db = getDb();
    const now = Date.now();
    const attempt = db.loginAttempts[cleanPhone] || {
      phone: cleanPhone,
      otpFailures: 0,
      passwordFailures: 0,
    };

    // Check lock
    if (attempt.passwordLockedUntil && attempt.passwordLockedUntil > now) {
      throw new Error('ورود با رمز موقتاً مسدود است. ده دقیقه بعد امتحان کن.');
    }

    const user = db.users.find((u) => u.phone === cleanPhone);
    if (!user) {
      throw new Error('کاربری با این شماره یافت نشد.');
    }

    if (user.status === 'inactive') {
      throw new Error('حساب کاربری شما غیرفعال شده است.');
    }

    if (!user.password || user.password !== password) {
      attempt.passwordFailures = (attempt.passwordFailures || 0) + 1;
      if (attempt.passwordFailures >= 4) {
        attempt.passwordLockedUntil = now + 10 * 60 * 1000;
        db.loginAttempts[cleanPhone] = attempt;
        saveDb(db);
        throw new Error('۴ بار رمز عبور اشتباه وارد شد. ده دقیقه بعد امتحان کن.');
      }
      db.loginAttempts[cleanPhone] = attempt;
      saveDb(db);
      throw new Error(`رمز عبور نادرست است. (${toPersianDigits(4 - attempt.passwordFailures)} تلاش باقی‌مانده)`);
    }

    if (user.requiresPasswordReset) {
      throw new Error('لطفاً ابتدا رمز عبور جدید خود را از طریق پیامک ارسال‌شده تنظیم نمایید.');
    }

    const activeRole = resolveActiveRole(user, requestedRole);
    attempt.passwordFailures = 0;
    delete attempt.passwordLockedUntil;
    db.loginAttempts[cleanPhone] = attempt;
    saveDb(db);
    const session: AuthSession = {
      user,
      activeRole,
      token: `mock-token-${user.id}-${Date.now()}`,
    };

    saveSession(session);
    return session;
  });
}

export async function setAccountPassword(password: string): Promise<User> {
  return mockFetch(() => {
    const session = getSession();
    if (!session) throw new Error('لطفاً ابتدا وارد شوید.');
    const db = getDb();
    const user = db.users.find((u) => u.id === session.user.id);
    if (!user) throw new Error('کاربر یافت نشد.');

    user.password = password;
    user.requiresPasswordReset = false;
    delete user.passwordResetToken;
    saveDb(db);

    session.user = user;
    saveSession(session);
    return user;
  });
}

export interface ExhibitorProfileInput {
  companyName: string;
  ceoName: string;
  website?: string;
  email?: string;
}

export async function updateExhibitorProfile(input: ExhibitorProfileInput): Promise<User> {
  return mockFetch(() => {
    const session = getSession();
    if (!session) throw new Error('لطفاً ابتدا وارد شوید.');

    const companyName = input.companyName.trim();
    const ceoName = input.ceoName.trim();
    if (!companyName) {
      throw new Error('نام شرکت الزامی است.');
    }
    if (!ceoName) {
      throw new Error('نام مدیرعامل الزامی است.');
    }

    const db = getDb();
    const user = db.users.find((u) => u.id === session.user.id);
    if (!user) throw new Error('کاربر یافت نشد.');

    user.companyName = companyName;
    user.ceoName = ceoName;
    if (!user.name) {
      user.name = ceoName;
    }
    user.website = input.website?.trim() || undefined;
    user.email = input.email?.trim() || undefined;
    user.isProfileComplete = true;

    saveDb(db);
    session.user = user;
    saveSession(session);
    return user;
  });
}

export async function requestPasswordReset(phone: string): Promise<{ success: boolean; message: string }> {
  return mockFetch(() => {
    const cleanPhone = normalizeDigits(phone).replace(/\D/g, '');
    const db = getDb();
    const user = db.users.find((u) => u.phone === cleanPhone);
    if (!user) {
      throw new Error('کاربری با این شماره پیدا نشد.');
    }

    user.passwordResetToken = 'RESET-12345';
    user.passwordResetSentAt = new Date().toISOString();

    db.smsLogs.push({
      id: `sms-${Date.now()}`,
      phone: cleanPhone,
      text: 'لینک تغییر رمز عبور حساب روالید شما: https://rowalead.ir/reset-password?token=RESET-12345 (کد تست: 12345)',
      sender: 'سیستم روالید',
      date: new Date().toISOString(),
      type: 'reset_password',
    });

    saveDb(db);
    return {
      success: true,
      message: 'لینک و کد تغییر رمز به شماره شما پیامک شد.',
    };
  });
}

export function getSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return null;
}

export function saveSession(session: AuthSession | null): void {
  try {
    if (session) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore
  }
}

export function switchRole(role: UserRole): AuthSession {
  const session = getSession();
  if (!session) throw new Error('جلسه کاربری یافت نشد.');
  session.activeRole = role;
  saveSession(session);
  return session;
}

export async function logout(): Promise<void> {
  return mockFetch(() => {
    saveSession(null);
  });
}
