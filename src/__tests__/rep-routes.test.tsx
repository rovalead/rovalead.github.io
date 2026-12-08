import React from 'react';
import '@testing-library/jest-dom';
import { render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { resetDb, getDb, saveDb } from '../mock/db';
import { saveSession } from '../mock/api/auth';
import { describe, it, expect, beforeEach, beforeAll } from 'vitest';

import { CaptureLeadPage } from '../features/leads/pages/CaptureLeadPage';
import { LeadsListPage } from '../features/leads/pages/LeadsListPage';
import { ExhibitorDashboardPage } from '../features/exhibitor/pages/ExhibitorDashboardPage';
import { RepresentativesPage } from '../features/rep/pages/RepresentativesPage';
import { AppShell } from '../app/AppShell';

beforeAll(() => {
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.scrollTo = () => {};
});

describe('Rep Role Pages Tests', () => {
  beforeEach(() => {
    resetDb();
    const db = getDb();
    const targetUser = db.users.find((u) => u.roles.includes('rep'));
    saveSession({
      user: targetUser!,
      activeRole: 'rep',
      token: `mock-dev-token-${targetUser!.id}`,
    });
  });

  it('renders CaptureLeadPage for rep without error', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AppShell>
            <CaptureLeadPage />
          </AppShell>
        </BrowserRouter>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/اسکن و ثبت لید جدید/i)).toBeInTheDocument();
    });
  });

  it('renders LeadsListPage for rep without error', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AppShell>
            <LeadsListPage />
          </AppShell>
        </BrowserRouter>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getAllByText(/لیست لیدها/i).length).toBeGreaterThan(0);
    });
  });

  it('renders ExhibitorDashboardPage for rep without error', async () => {
    // حساب غیرپرو: خرید نمونه ناموفق می‌شود تا قفل داشبورد تست شود
    const db = getDb();
    db.purchases.filter((p) => p.exhibitorId === 'exh-1').forEach((p) => (p.status = 'failed'));
    saveDb(db);
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AppShell>
            <ExhibitorDashboardPage />
          </AppShell>
        </BrowserRouter>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/گزارشات آماری برای اکانت پرو فعال است/i)).toBeInTheDocument();
    }, { timeout: 4000 });
  });

  it('renders RepresentativesPage for exhibitor', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AppShell>
            <RepresentativesPage />
          </AppShell>
        </BrowserRouter>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/مدیریت ثبت‌کنندگان غرفه/i)).toBeInTheDocument();
    });
  });
});
