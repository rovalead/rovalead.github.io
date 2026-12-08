import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { resetDb } from '@/mock/db';
import { saveSession, verifyOtp, loginWithPassword } from '@/mock/api/auth';
import { LoginPage } from '@/features/auth/pages/LoginPage';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

function renderLogin(isAdminLogin = false) {
  return render(
    <MemoryRouter initialEntries={[isAdminLogin ? '/admin/login' : '/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/admin/login" element={<LoginPage isAdminLogin />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('LoginPage redesigned 3-step flow', () => {
  beforeEach(() => {
    resetDb();
    saveSession(null);
    mockNavigate.mockReset();
  });

  it('renders Step 1 on /login without password field or admin link', () => {
    renderLogin(false);

    expect(screen.getByRole('heading', { name: 'RovaLead' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'ورود بازدیدکننده' })).toBeInTheDocument();
    expect(screen.getByLabelText(/شماره موبایل/)).toHaveAttribute('dir', 'ltr');
    expect(screen.getByRole('button', { name: 'دریافت کد تایید' })).toBeInTheDocument();
    expect(screen.getByText('یا ورود به عنوان')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'غرفه‌دار' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'مسئول نمایشگاه' })).toBeInTheDocument();

    expect(screen.queryByLabelText(/رمز عبور/)).not.toBeInTheDocument();
    expect(screen.queryByText(/ورود با رمز عبور/)).not.toBeInTheDocument();
    expect(screen.queryByText(/سوپرادمین/)).not.toBeInTheDocument();
  });

  it('switches role title and swaps active role into the secondary buttons', () => {
    renderLogin(false);

    expect(screen.getByRole('heading', { name: 'ورود بازدیدکننده' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'غرفه‌دار' }));
    expect(screen.getByRole('heading', { name: 'ورود غرفه‌دار' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'بازدیدکننده' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'مسئول نمایشگاه' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'بازدیدکننده' }));
    expect(screen.getByRole('heading', { name: 'ورود بازدیدکننده' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'مسئول نمایشگاه' }));
    expect(screen.getByRole('heading', { name: 'ورود مسئول نمایشگاه' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'بازدیدکننده' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'غرفه‌دار' })).toBeInTheDocument();
  });

  it('transitions Step 1 -> Step 2 (OTP) -> Step 3 (Password with show/hide) -> Forgot Password', async () => {
    renderLogin(false);

    fireEvent.change(screen.getByLabelText(/شماره موبایل/), { target: { value: '09901000001' } });
    fireEvent.click(screen.getByRole('button', { name: 'دریافت کد تایید' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'کد تایید را وارد کنید' })).toBeInTheDocument();
    });

    expect(screen.getByText('۰۹۹۰۱۰۰۰۰۰۱')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ارسال مجدد کد' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'تغییر شماره موبایل' })).toBeInTheDocument();

    // Go to Step 3 via Step 2 link
    fireEvent.click(screen.getByRole('button', { name: /ورود با رمز عبور/ }));
    expect(screen.getByRole('heading', { name: 'رمز عبور را وارد کنید' })).toBeInTheDocument();

    const pwdInput = screen.getByLabelText(/رمز عبور/, { selector: 'input' });
    expect(pwdInput).toHaveAttribute('type', 'password');

    fireEvent.click(screen.getByRole('button', { name: 'نمایش رمز عبور' }));
    expect(pwdInput).toHaveAttribute('type', 'text');

    // Back to OTP via Step 3 link
    fireEvent.click(screen.getByRole('button', { name: /ورود با پیامک/ }));
    expect(screen.getByRole('heading', { name: 'کد تایید را وارد کنید' })).toBeInTheDocument();

    // Open Forgot Password from Step 3
    fireEvent.click(screen.getByRole('button', { name: /ورود با رمز عبور/ }));
    fireEvent.click(screen.getByRole('button', { name: 'فراموشی رمز عبور' }));
    expect(screen.getByRole('heading', { name: 'بازیابی رمز عبور' })).toBeInTheDocument();
  });

  it('logs in booth registrar (rep) through Exhibitor role', async () => {
    renderLogin(false);

    fireEvent.click(screen.getByRole('button', { name: 'غرفه‌دار' }));
    fireEvent.change(screen.getByLabelText(/شماره موبایل/), { target: { value: '09351110001' } });
    fireEvent.click(screen.getByRole('button', { name: 'دریافت کد تایید' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'کد تایید را وارد کنید' })).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/کد تایید ۵ رقمی/), { target: { value: '12345' } });
    fireEvent.click(screen.getByRole('button', { name: 'تایید' }));

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/leads/capture');
    });
  });

  it('renders /admin/login without role buttons and enforces admin-only auth rules', async () => {
    renderLogin(true);

    expect(screen.getByRole('heading', { name: 'RovaLead' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'غرفه‌دار' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'مسئول نمایشگاه' })).not.toBeInTheDocument();

    // Unknown phone rejected and never auto-registered on admin login
    await expect(verifyOtp('09129999999', '12345', 'superadmin')).rejects.toThrow(
      'کاربری با این شماره در سامانه تعریف نشده است.'
    );

    // Superadmin and finance cannot log in from /login
    await expect(verifyOtp('09120000001', '12345', 'participant')).rejects.toThrow(
      'ورود مدیران و کاربران مالی از این بخش مجاز نیست.'
    );
    await expect(loginWithPassword('09120000002', 'finance', 'participant')).rejects.toThrow(
      'ورود مدیران و کاربران مالی از این بخش مجاز نیست.'
    );

    // Superadmin and finance CAN log in on /admin/login
    const adminSession = await verifyOtp('09120000001', '12345', 'superadmin');
    expect(adminSession.activeRole).toBe('superadmin');

    const financeSession = await loginWithPassword('09120000002', 'finance', 'superadmin');
    expect(financeSession.activeRole).toBe('finance');
  });

  it('redirects first-time participant login (incomplete profile) to /participant/profile', async () => {
    renderLogin(false);

    fireEvent.change(screen.getByLabelText(/شماره موبایل/), { target: { value: '09909998877' } });
    fireEvent.click(screen.getByRole('button', { name: 'دریافت کد تایید' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'کد تایید را وارد کنید' })).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/کد تایید ۵ رقمی/), { target: { value: '12345' } });
    fireEvent.click(screen.getByRole('button', { name: 'تایید' }));

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/participant/profile');
    });
  });
});
