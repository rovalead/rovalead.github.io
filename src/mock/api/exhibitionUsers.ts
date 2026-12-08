import { getDb, saveDb } from '../db';
import { User, ExhibitionPermissions } from '../types';
import { mockFetch } from '../handlers';
import { normalizeDigits } from '../../lib/formatters';

export interface ExhibitionUserInput {
  name: string;
  family: string;
  phone: string;
  provinceId: string;
  title?: string;
  ownerId?: string;
  permissions?: ExhibitionPermissions;
}

export interface ExhibitionManagerInput {
  name: string;
  family: string;
  phone: string;
  provinceId: string;
}

export interface ExhibitionStaffInput {
  title: string;
  name: string;
  family: string;
  phone: string;
  provinceId: string;
  ownerId?: string;
  permissions: ExhibitionPermissions;
}

export async function listExhibitionUsers(): Promise<User[]> {
  return mockFetch(() => {
    const db = getDb();
    return db.users.filter((u) => u.roles.includes('exhibition_user'));
  });
}

/**
 * Returns Province Exhibition Managers (defined by superadmin for a province, without ownerId)
 */
export async function listProvinceManagers(): Promise<User[]> {
  return mockFetch(() => {
    const db = getDb();
    return db.users.filter((u) => u.roles.includes('exhibition_user') && !u.ownerId);
  });
}

/**
 * Returns Exhibition staff/users under a specific province or manager
 */
export async function listExhibitionStaff(provinceId?: string, managerId?: string): Promise<User[]> {
  return mockFetch(() => {
    const db = getDb();
    return db.users.filter((u) => {
      if (!u.roles.includes('exhibition_user')) return false;
      // If managerId specified and matches
      if (managerId && u.ownerId === managerId) return true;
      // Or matches province and is a staff member (has ownerId or title)
      if (provinceId && u.provinceId === provinceId && u.ownerId) return true;
      // If no filters, return all staff who have an ownerId
      if (!provinceId && !managerId) return Boolean(u.ownerId);
      return false;
    });
  });
}

/**
 * Superadmin defines an Exhibition Manager for a province (WITHOUT permission ticks)
 */
export async function createExhibitionManager(input: ExhibitionManagerInput): Promise<User> {
  return mockFetch(() => {
    const db = getDb();
    const cleanPhone = normalizeDigits(input.phone).replace(/\D/g, '');

    if (!cleanPhone.startsWith('09') || cleanPhone.length !== 11) {
      throw new Error('شماره موبایل اجباری و باید ۱۱ رقم معتبر باشد.');
    }
    if (!input.provinceId) {
      throw new Error('انتخاب استان الزامی است.');
    }

    const fullPermissions: ExhibitionPermissions = {
      canCreate: true,
      canView: true,
      canEdit: true,
      canDelete: true,
      canDeactivate: true,
    };

    let user = db.users.find((u) => u.phone === cleanPhone);
    if (user) {
      if (user.roles.includes('exhibition_user') && !user.ownerId) {
        throw new Error('کاربری با این شماره قبلاً به عنوان مدیر نمایشگاه ثبت شده است.');
      }
      if (!user.roles.includes('exhibition_user')) {
        user.roles.push('exhibition_user');
      }
      user.provinceId = input.provinceId;
      user.title = user.title || 'مدیر نمایشگاه استان';
      user.exhibitionPermissions = fullPermissions;
      user.name = input.name.trim();
      user.family = input.family.trim();
      delete user.ownerId;
    } else {
      user = {
        id: `user-exh-${Date.now()}`,
        phone: cleanPhone,
        name: input.name.trim(),
        family: input.family.trim(),
        title: 'مدیر نمایشگاه استان',
        roles: ['exhibition_user'],
        provinceId: input.provinceId,
        exhibitionPermissions: fullPermissions,
        qrCode: `QR-EXH-${cleanPhone}`,
        isProfileComplete: true,
        status: 'active',
        createdAt: new Date().toISOString(),
      };
      db.users.push(user);
    }

    saveDb(db);
    return user;
  });
}

/**
 * Exhibition Manager defines a staff member with:
 * - عنوان (title)
 * - اسم (name)
 * - فامیل (family)
 * - شماره (phone)
 * - ۵ تیک دسترسی (permissions)
 */
export async function createExhibitionStaff(input: ExhibitionStaffInput): Promise<User> {
  return mockFetch(() => {
    const db = getDb();
    const cleanPhone = normalizeDigits(input.phone).replace(/\D/g, '');

    if (!input.title || !input.title.trim()) {
      throw new Error('وارد کردن عنوان شغلی الزامی است.');
    }
    if (!input.name || !input.name.trim()) {
      throw new Error('وارد کردن نام الزامی است.');
    }
    if (!input.family || !input.family.trim()) {
      throw new Error('وارد کردن نام خانوادگی الزامی است.');
    }
    if (!cleanPhone.startsWith('09') || cleanPhone.length !== 11) {
      throw new Error('شماره موبایل اجباری و باید ۱۱ رقم معتبر باشد.');
    }

    let user = db.users.find((u) => u.phone === cleanPhone);
    if (user) {
      if (user.roles.includes('exhibition_user')) {
        throw new Error('کاربری با این شماره قبلاً در کادر نمایشگاه ثبت شده است.');
      }
      user.roles.push('exhibition_user');
      user.provinceId = input.provinceId;
      user.ownerId = input.ownerId;
      user.title = input.title.trim();
      user.exhibitionPermissions = input.permissions;
      user.name = input.name.trim();
      user.family = input.family.trim();
    } else {
      user = {
        id: `user-exh-staff-${Date.now()}`,
        phone: cleanPhone,
        name: input.name.trim(),
        family: input.family.trim(),
        title: input.title.trim(),
        roles: ['exhibition_user'],
        provinceId: input.provinceId,
        ownerId: input.ownerId,
        exhibitionPermissions: input.permissions,
        qrCode: `QR-STAFF-${cleanPhone}`,
        isProfileComplete: true,
        status: 'active',
        createdAt: new Date().toISOString(),
      };
      db.users.push(user);
    }

    saveDb(db);
    return user;
  });
}

export async function updateExhibitionStaff(
  id: string,
  data: {
    title?: string;
    name?: string;
    family?: string;
    phone?: string;
    permissions?: ExhibitionPermissions;
  }
): Promise<User> {
  return mockFetch(() => {
    const db = getDb();
    const user = db.users.find((u) => u.id === id);
    if (!user) throw new Error('کاربر پیدا نشد.');

    if (data.title !== undefined) user.title = data.title.trim();
    if (data.name !== undefined) user.name = data.name.trim();
    if (data.family !== undefined) user.family = data.family.trim();
    if (data.permissions !== undefined) user.exhibitionPermissions = data.permissions;
    if (data.phone !== undefined) {
      const cleanPhone = normalizeDigits(data.phone).replace(/\D/g, '');
      if (!cleanPhone.startsWith('09') || cleanPhone.length !== 11) {
        throw new Error('شماره موبایل نامعتبر است.');
      }
      user.phone = cleanPhone;
    }

    saveDb(db);
    return user;
  });
}

export async function createExhibitionUser(input: ExhibitionUserInput): Promise<User> {
  if (input.ownerId || input.title) {
    return createExhibitionStaff({
      title: input.title || 'پرسنل نمایشگاه',
      name: input.name,
      family: input.family,
      phone: input.phone,
      provinceId: input.provinceId,
      ownerId: input.ownerId,
      permissions: input.permissions || {
        canCreate: true,
        canView: true,
        canEdit: false,
        canDelete: false,
        canDeactivate: false,
      },
    });
  }
  return createExhibitionManager({
    name: input.name,
    family: input.family,
    phone: input.phone,
    provinceId: input.provinceId,
  });
}

export async function updateExhibitionUser(
  id: string,
  data: {
    title?: string;
    name?: string;
    family?: string;
    phone?: string;
    permissions?: ExhibitionPermissions;
  }
): Promise<User> {
  return updateExhibitionStaff(id, data);
}

export async function deactivateExhibitionUser(id: string): Promise<User> {
  return mockFetch(() => {
    const db = getDb();
    const user = db.users.find((u) => u.id === id);
    if (!user) throw new Error('کاربر پیدا نشد.');

    user.status = 'inactive';
    user.deactivatedAt = new Date().toISOString();
    saveDb(db);
    return user;
  });
}

export async function reactivateExhibitionUser(id: string): Promise<{
  user: User;
  isSilent: boolean;
  message: string;
}> {
  return mockFetch(() => {
    const db = getDb();
    const user = db.users.find((u) => u.id === id);
    if (!user) throw new Error('کاربر پیدا نشد.');

    const deactivatedTime = user.deactivatedAt ? new Date(user.deactivatedAt).getTime() : 0;
    const now = Date.now();
    const elapsedHours = (now - deactivatedTime) / (3600 * 1000);

    user.status = 'active';

    if (elapsedHours > 24) {
      // Over 24 hours: Security rule! Requires new password, send link/SMS
      user.requiresPasswordReset = true;
      user.passwordResetToken = `RESET-${Date.now()}`;
      user.passwordResetSentAt = new Date().toISOString();
      delete user.password; // Old password invalidated!

      db.smsLogs.push({
        id: `sms-${Date.now()}`,
        phone: user.phone,
        text: `کاربر گرامی، حساب شما در روالید مجدداً فعال شد. با توجه به گذشت بیش از ۲۴ ساعت از غیرفعال‌سازی، جهت حفظ امنیت لطفاً از طریق لینک زیر رمز عبور جدید ثبت کنید: https://rowalead.ir/reset-password?token=${user.passwordResetToken}`,
        sender: 'مدیریت روالید',
        date: new Date().toISOString(),
        type: 'reset_password',
      });

      saveDb(db);
      return {
        user,
        isSilent: false,
        message: 'به دلیل گذشت بیش از یک روز از غیرفعال‌سازی، لینک تعیین رمز جدید پیامک شد و رمز قبلی باطل گردید.',
      };
    } else {
      // Under 24 hours: Silent reactivation with old password
      saveDb(db);
      return {
        user,
        isSilent: true,
        message: 'کاربر با موفقیت و بدون تغییر رمز فعال شد.',
      };
    }
  });
}

export async function resendPasswordResetLink(id: string): Promise<{ success: boolean; message: string }> {
  return mockFetch(() => {
    const db = getDb();
    const user = db.users.find((u) => u.id === id);
    if (!user) throw new Error('کاربر پیدا نشد.');

    const now = Date.now();
    if (user.passwordResetSentAt) {
      const elapsedMs = now - new Date(user.passwordResetSentAt).getTime();
      if (elapsedMs < 120000) {
        const remainingSec = Math.ceil((120000 - elapsedMs) / 1000);
        throw new Error(`لطفاً ${remainingSec} ثانیه تا ارسال مجدد لینک صبر کنید.`);
      }
    }

    user.passwordResetSentAt = new Date().toISOString();
    user.passwordResetToken = `RESET-${Date.now()}`;

    db.smsLogs.push({
      id: `sms-${Date.now()}`,
      phone: user.phone,
      text: `لینک مجدد تعیین رمز عبور روالید: https://rowalead.ir/reset-password?token=${user.passwordResetToken}`,
      sender: 'مدیریت روالید',
      date: new Date().toISOString(),
      type: 'reset_password',
    });

    saveDb(db);
    return {
      success: true,
      message: 'لینک جدید تغییر رمز به شماره کاربر ارسال شد.',
    };
  });
}
