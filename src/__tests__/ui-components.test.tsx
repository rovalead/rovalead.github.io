import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { resetDb } from '@/mock/db';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { StatCard } from '@/components/StatCard';
import { OfflineBanner } from '@/components/OfflineBanner';
import { DevToolbar } from '@/components/DevToolbar';
import { getMockDevSettings, saveMockDevSettings } from '@/mock/handlers';
import { Users } from 'lucide-react';
import { Toaster } from '@/components/ui/toaster';
import { toast } from '@/components/ui/use-toast';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
  },
});

const renderWithProviders = (ui: React.ReactElement) => {
  return render(
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>{ui}</BrowserRouter>
    </QueryClientProvider>
  );
};

describe('Rowalead UI Components & DevToolbar', () => {
  beforeEach(() => {
    resetDb();
    saveMockDevSettings({ isSimulatedOffline: false });
  });

  it('renders StatCard with Persian numbers and trend badge', () => {
    renderWithProviders(
      <StatCard
        title="کل لیدها"
        value={150}
        icon={<Users className="h-4 w-4" />}
        subtitle="ثبت شده در تمام غرفه‌ها"
        trend={{ value: '۱۲٪', isPositive: true }}
      />
    );

    expect(screen.getByText('کل لیدها')).toBeInTheDocument();
    expect(screen.getByText('۱۵۰')).toBeInTheDocument();
    expect(screen.getByText('ثبت شده در تمام غرفه‌ها')).toBeInTheDocument();
    expect(screen.getByText('۱۲٪')).toBeInTheDocument();
  });

  it('renders EmptyState with action button', () => {
    let clicked = false;
    renderWithProviders(
      <EmptyState
        title="هیچ لیدی ثبت نشده است"
        description="برای شروع اولین کارت ویزیت یا بارکد را اسکن کنید."
        actionText="ثبت لید جدید"
        onAction={() => {
          clicked = true;
        }}
      />
    );

    expect(screen.getByText('هیچ لیدی ثبت نشده است')).toBeInTheDocument();
    const btn = screen.getByRole('button', { name: 'ثبت لید جدید' });
    fireEvent.click(btn);
    expect(clicked).toBe(true);
  });

  it('renders ErrorState with retry trigger', () => {
    let retried = false;
    renderWithProviders(
      <ErrorState
        title="خطا در ارتباط با سرور"
        message="لطفاً اتصال اینترنت خود را بررسی نمایید."
        onRetry={() => {
          retried = true;
        }}
      />
    );

    expect(screen.getByText('خطا در ارتباط با سرور')).toBeInTheDocument();
    const retryBtn = screen.getByRole('button', { name: /تلاش دوباره/ });
    fireEvent.click(retryBtn);
    expect(retried).toBe(true);
  });

  it('toggles DevToolbar offline simulation state', () => {
    renderWithProviders(
      <div>
        <OfflineBanner />
        <DevToolbar />
      </div>
    );

    const toggleBtn = screen.getByText(/نوار ابزار تست/);
    expect(toggleBtn).toBeInTheDocument();
    expect(getMockDevSettings().isSimulatedOffline).toBe(false);

    // Expand DevToolbar
    fireEvent.click(toggleBtn);

    // Toggle offline mode button
    const offlineBtn = screen.getByRole('button', { name: /شبیه‌سازی آفلاین/ });
    fireEvent.click(offlineBtn);
    expect(getMockDevSettings().isSimulatedOffline).toBe(true);

    // Toggle back
    const toggleBackBtn = screen.getByRole('button', { name: /قطع شبیه‌سازی آفلاین/ });
    fireEvent.click(toggleBackBtn);
    expect(getMockDevSettings().isSimulatedOffline).toBe(false);
  });

  it('renders Toast notification with clear title and description', async () => {
    renderWithProviders(
      <div>
        <Toaster />
        <button
          onClick={() =>
            toast({
              title: 'عملیات با موفقیت انجام شد',
              description: 'اطلاعات در سرور ذخیره گردید.',
              variant: 'success',
            })
          }
        >
          نمایش تست
        </button>
      </div>
    );

    const triggerBtn = screen.getByRole('button', { name: 'نمایش تست' });
    fireEvent.click(triggerBtn);

    await waitFor(() => {
      expect(screen.getByText('عملیات با موفقیت انجام شد')).toBeInTheDocument();
      expect(screen.getByText('اطلاعات در سرور ذخیره گردید.')).toBeInTheDocument();
    });
  });

  it('renders Select with placeholder properly', () => {
    const templates = [{ id: 'tpl-1', title: 'قالب اول' }];
    const currentTemplateId = 'non-existent-template';
    const selectedTemplate = templates.find((t) => t.id === currentTemplateId);

    const { container } = renderWithProviders(
      <Select value={selectedTemplate ? currentTemplateId : undefined}>
        <SelectTrigger className="h-8 text-xs w-44">
          <SelectValue placeholder="انتخاب قالب">
            {selectedTemplate ? selectedTemplate.title : 'انتخاب قالب'}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {templates.map((tpl) => (
            <SelectItem key={tpl.id} value={tpl.id}>
              {tpl.title}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
    expect(screen.getByText('انتخاب قالب')).toBeInTheDocument();
  });
});
