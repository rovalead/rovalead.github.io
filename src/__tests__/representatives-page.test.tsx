import React from 'react';
import '@testing-library/jest-dom';
import { render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RepresentativesPage } from '../features/rep/pages/RepresentativesPage';
import { resetDb } from '../mock/db';
import { saveSession } from '../mock/api/auth';
import { describe, it, expect, beforeEach } from 'vitest';

describe('RepresentativesPage render test', () => {
  beforeEach(() => {
    resetDb();
    saveSession({
      user: {
        id: 'usr-exhibitor-1',
        phone: '09121000001',
        name: 'علی',
        family: 'کاظمی',
        roles: ['exhibitor'],
        qrCode: 'QR-EXH-001',
        isProfileComplete: true,
        status: 'active',
        createdAt: new Date().toISOString(),
      },
      activeRole: 'exhibitor',
      token: 'mock-token',
    });
  });

  it('renders RepresentativesPage without crashing', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <RepresentativesPage />
        </BrowserRouter>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/مدیریت ثبت‌کنندگان غرفه/i)).toBeInTheDocument();
    });
  });
});
