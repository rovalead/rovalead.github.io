import { getDb, saveDb } from '../db';
import { User } from '../types';
import { mockFetch } from '../handlers';
import { normalizeDigits } from '../../lib/formatters';

export interface FinanceUserInput {
  name: string;
  family: string;
  phone: string;
}

/** لیست کاربران مالی (اسپک ۰۱۷) */
export async function listFinanceUsers(): Promise<User[]> {
  return mockFetch(() => getDb().users.filter((u) => u.roles.includes('finance')));
}

/** سوپرادمین نفر مالی را تعریف می‌کند و لینک تعیین رمز پیامک می‌شود (FR-003 تا FR-005) */
export async function createFinanceUser(input: FinanceUserInput): Promise<User> {
  return mockFetch(() => {
    const db = getDb();
    const cleanPhone = normalizeDigits(input.phone).replace(/\D/g, '');

    if (!input.name.trim() || !input.family.trim()) {
      throw new Error('نام و نام خانوادگی الزامی است.');
    }
    if (!cleanPhone.startsWith('09') || cleanPhone.length !== 11) {
      throw new Error('شماره موبایل اجباری و باید ۱۱ رقم معتبر باشد.');
    }

    let user = db.users.find((u) => u.phone === cleanPhone);
    if (user) {
      if (user.roles.includes('finance')) {
        throw new Error('کاربری با این شماره قبلاً به عنوان مالی ثبت شده است.');
      }
      // یک شماره یک حساب: نقش مالی به همان حساب اضافه می‌شود
      user.roles.push('finance');
    } else {
      user = {
        id: `user-finance-${Date.now()}`,
        phone: cleanPhone,
        name: input.name.trim(),
        family: input.family.trim(),
        roles: ['finance'],
        qrCode: `QR-FIN-${cleanPhone}`,
        isProfileComplete: true,
        status: 'active',
        createdAt: new Date().toISOString(),
      };
      db.users.push(user);
    }

    user.passwordResetToken = `RESET-${Date.now()}`;
    user.passwordResetSentAt = new Date().toISOString();
    db.smsLogs.push({
      id: `sms-${Date.now()}`,
      phone: user.phone,
      text: `کاربر گرامی، شما به عنوان کاربر مالی روالید تعریف شدید. جهت تعیین رمز عبور از لینک زیر استفاده کنید: https://rowalead.ir/reset-password?token=${user.passwordResetToken}`,
      sender: 'مدیریت روالید',
      date: new Date().toISOString(),
      type: 'reset_password',
    });

    saveDb(db);
    return user;
  });
}

export async function updateFinanceUser(id: string, data: Partial<FinanceUserInput>): Promise<User> {
  return mockFetch(() => {
    const db = getDb();
    const user = db.users.find((u) => u.id === id && u.roles.includes('finance'));
    if (!user) throw new Error('کاربر پیدا نشد.');

    if (data.name !== undefined) user.name = data.name.trim();
    if (data.family !== undefined) user.family = data.family.trim();
    if (data.phone !== undefined) {
      const cleanPhone = normalizeDigits(data.phone).replace(/\D/g, '');
      if (!cleanPhone.startsWith('09') || cleanPhone.length !== 11) {
        throw new Error('شماره موبایل نامعتبر است.');
      }
      if (db.users.some((u) => u.id !== id && u.phone === cleanPhone)) {
        throw new Error('این شماره برای کاربر دیگری ثبت شده است.');
      }
      user.phone = cleanPhone;
    }

    saveDb(db);
    return user;
  });
}
