import { getDb, saveDb } from '../db';
import { User } from '../types';
import { mockFetch } from '../handlers';
import { normalizeDigits } from '../../lib/formatters';
import { getSession, saveSession } from './auth';

export interface ParticipantRegistrationInput {
  phone: string;
  name: string;
  family: string;
  provinceId: string;
  cardQr?: string;
  instagram?: string;
  telegram?: string;
  linkedin?: string;
  avatarUrl?: string;
  password?: string;
}

export async function registerParticipantWithCard(
  cardQr: string,
  input: ParticipantRegistrationInput
): Promise<User> {
  return mockFetch(() => {
    const db = getDb();
    const cleanPhone = normalizeDigits(input.phone).replace(/\D/g, '');

    // Check card
    const card = db.physicalCards.find((c) => c.qrCode.toLowerCase() === cardQr.trim().toLowerCase());
    if (card && card.isRegistered) {
      throw new Error('این کارت قبلاً ثبت شده است.');
    }

    if (!input.name.trim() || !input.family.trim() || !input.provinceId) {
      throw new Error('نام، نام خانوادگی و استان اجباری هستند.');
    }

    let user = db.users.find((u) => u.phone === cleanPhone);
    const isComplete = Boolean(input.name.trim() && input.family.trim() && input.provinceId);

    if (user) {
      // Connect to existing account
      if (!user.roles.includes('participant')) {
        user.roles.push('participant');
      }
      user.name = input.name.trim();
      user.family = input.family.trim();
      user.provinceId = input.provinceId;
      user.isProfileComplete = isComplete;
      if (input.instagram) user.instagram = input.instagram;
      if (input.telegram) user.telegram = input.telegram;
      if (input.linkedin) user.linkedin = input.linkedin;
      if (input.avatarUrl) user.avatarUrl = input.avatarUrl;
      if (input.password) user.password = input.password;
    } else {
      user = {
        id: `part-${Date.now()}`,
        phone: cleanPhone,
        name: input.name.trim(),
        family: input.family.trim(),
        provinceId: input.provinceId,
        roles: ['participant'],
        qrCode: cardQr || `QR-${cleanPhone}`,
        isProfileComplete: isComplete,
        instagram: input.instagram,
        telegram: input.telegram,
        linkedin: input.linkedin,
        avatarUrl: input.avatarUrl,
        password: input.password,
        status: 'active',
        createdAt: new Date().toISOString(),
      };
      db.users.push(user);
    }

    // Mark card as registered
    if (card) {
      card.isRegistered = true;
      card.registeredUserId = user.id;
    } else {
      db.physicalCards.push({
        id: `card-${Date.now()}`,
        qrCode: cardQr,
        isRegistered: true,
        registeredUserId: user.id,
      });
    }

    saveDb(db);
    return user;
  });
}

export async function registerParticipantWithSiteQr(
  input: ParticipantRegistrationInput
): Promise<User> {
  return mockFetch(() => {
    const db = getDb();
    const cleanPhone = normalizeDigits(input.phone).replace(/\D/g, '');

    if (!input.name.trim() || !input.family.trim() || !input.provinceId) {
      throw new Error('نام، نام خانوادگی و استان اجباری هستند.');
    }

    let user = db.users.find((u) => u.phone === cleanPhone);
    const isComplete = Boolean(input.name.trim() && input.family.trim() && input.provinceId);

    if (user) {
      if (!user.roles.includes('participant')) {
        user.roles.push('participant');
      }
      user.name = input.name.trim();
      user.family = input.family.trim();
      user.provinceId = input.provinceId;
      user.isProfileComplete = isComplete;
      if (input.password) user.password = input.password;
    } else {
      user = {
        id: `part-${Date.now()}`,
        phone: cleanPhone,
        name: input.name.trim(),
        family: input.family.trim(),
        provinceId: input.provinceId,
        roles: ['participant'],
        qrCode: `QR-SITE-${cleanPhone}`,
        isProfileComplete: isComplete,
        password: input.password,
        status: 'active',
        createdAt: new Date().toISOString(),
      };
      db.users.push(user);
    }

    saveDb(db);
    return user;
  });
}

export async function manualRegisterByExhibitor(
  phone: string,
  name: string,
  family: string,
  provinceId?: string
): Promise<User> {
  return mockFetch(() => {
    const db = getDb();
    const cleanPhone = normalizeDigits(phone).replace(/\D/g, '');
    if (!cleanPhone.startsWith('09') || cleanPhone.length !== 11) {
      throw new Error('شماره موبایل نامعتبر است.');
    }

    let user = db.users.find((u) => u.phone === cleanPhone);
    const isComplete = Boolean(name.trim() && family.trim() && provinceId);

    if (user) {
      if (!user.roles.includes('participant')) {
        user.roles.push('participant');
      }
      if (name) user.name = name.trim();
      if (family) user.family = family.trim();
      if (provinceId) user.provinceId = provinceId;
    } else {
      user = {
        id: `part-${Date.now()}`,
        phone: cleanPhone,
        name: name.trim(),
        family: family.trim(),
        provinceId,
        roles: ['participant'],
        qrCode: `QR-${cleanPhone}`,
        isProfileComplete: isComplete,
        status: 'active',
        createdAt: new Date().toISOString(),
      };
      db.users.push(user);
    }

    // Send manual registration SMS (FR-006)
    db.smsLogs.push({
      id: `sms-${Date.now()}`,
      phone: cleanPhone,
      text: 'شما در روالید ثبت‌نام شدید! برای مشاهده کارت دیجیتال و تکمیل مشخصات خود وارد شوید: https://rowalead.ir/login',
      sender: 'سیستم روالید',
      date: new Date().toISOString(),
      type: 'otp',
    });

    saveDb(db);
    return user;
  });
}

export async function updateParticipantProfile(
  userId: string,
  data: Partial<ParticipantRegistrationInput>
): Promise<User> {
  return mockFetch(() => {
    const db = getDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) throw new Error('کاربر یافت نشد.');

    if (data.name !== undefined) user.name = data.name.trim();
    if (data.family !== undefined) user.family = data.family.trim();
    if (data.provinceId !== undefined) user.provinceId = data.provinceId;
    if (data.instagram !== undefined) user.instagram = data.instagram.trim();
    if (data.telegram !== undefined) user.telegram = data.telegram.trim();
    if (data.linkedin !== undefined) user.linkedin = data.linkedin.trim();
    if (data.avatarUrl !== undefined) user.avatarUrl = data.avatarUrl;

    // Check completeness
    user.isProfileComplete = Boolean(user.name && user.family && user.provinceId);

    saveDb(db);
    return user;
  });
}

export async function updateParticipantOptOut(
  userId: string,
  optOut: boolean
): Promise<User> {
  return mockFetch(() => {
    const db = getDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) throw new Error('کاربر یافت نشد.');

    user.optOutVisitInviteSms = optOut;
    saveDb(db);

    // Sync session
    try {
      const session = getSession();
      if (session && session.user && session.user.id === userId) {
        session.user.optOutVisitInviteSms = optOut;
        saveSession(session);
      }
    } catch {
      // ignore
    }

    return user;
  });
}
