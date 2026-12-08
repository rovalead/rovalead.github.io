import React, { Suspense, lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppShell } from './AppShell';
import { PageSkeleton } from '@/components/PageSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { getSession } from '@/mock/api/auth';
import { UserRole } from '@/mock/types';

// Route error boundary for graceful UX when network or lazy loading issues occur
export const RouteErrorBoundary: React.FC = () => {
  return (
    <div className="min-h-[50vh] flex items-center justify-center p-6">
      <ErrorState
        title="خطا در بارگذاری صفحه"
        message="مشکلی در دریافت فایل‌های این بخش رخ داده است. لطفاً صفحه را مجدداً بارگذاری کنید."
        onRetry={() => window.location.reload()}
      />
    </div>
  );
};

// Lazy loading all pages (FR 5.3 in FRONTEND-BRIEF)
const LoginPage = lazy(() =>
  import('@/features/auth/pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const ResetPasswordPage = lazy(() =>
  import('@/features/auth/pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage }))
);
const ParticipantCardPage = lazy(() =>
  import('@/features/participant/pages/ParticipantCardPage').then((m) => ({ default: m.ParticipantCardPage }))
);
const ParticipantProfilePage = lazy(() =>
  import('@/features/participant/pages/ParticipantProfilePage').then((m) => ({ default: m.ParticipantProfilePage }))
);
const ExhibitorDashboardPage = lazy(() =>
  import('@/features/exhibitor/pages/ExhibitorDashboardPage').then((m) => ({ default: m.ExhibitorDashboardPage }))
);
const SpacesPage = lazy(() =>
  import('@/features/exhibitor/pages/SpacesPage').then((m) => ({ default: m.SpacesPage }))
);
const RepresentativesPage = lazy(() =>
  import('@/features/rep/pages/RepresentativesPage').then((m) => ({ default: m.RepresentativesPage }))
);
const ExhibitorSettingsPage = lazy(() =>
  import('@/features/exhibitor/pages/ExhibitorSettingsPage').then((m) => ({ default: m.ExhibitorSettingsPage }))
);
const ExhibitorProfilePage = lazy(() =>
  import('@/features/exhibitor/pages/ExhibitorProfilePage').then((m) => ({ default: m.ExhibitorProfilePage }))
);
const CaptureLeadPage = lazy(() =>
  import('@/features/leads/pages/CaptureLeadPage').then((m) => ({ default: m.CaptureLeadPage }))
);
const LeadsListPage = lazy(() =>
  import('@/features/leads/pages/LeadsListPage').then((m) => ({ default: m.LeadsListPage }))
);
const PackagesPage = lazy(() =>
  import('@/features/quota-packs/pages/PackagesPage').then((m) => ({ default: m.PackagesPage }))
);
const EventsListPage = lazy(() =>
  import('@/features/events/pages/EventsListPage').then((m) => ({ default: m.EventsListPage }))
);
const HallsPage = lazy(() =>
  import('@/features/halls-booths/pages/HallsPage').then((m) => ({ default: m.HallsPage }))
);
const BoothsPage = lazy(() =>
  import('@/features/halls-booths/pages/BoothsPage').then((m) => ({ default: m.BoothsPage }))
);
const ExhibitionDashboardPage = lazy(() =>
  import('@/features/exhibition-user/pages/ExhibitionDashboardPage').then((m) => ({ default: m.ExhibitionDashboardPage }))
);
const ExhibitionStaffPage = lazy(() =>
  import('@/features/exhibition-user/pages/ExhibitionStaffPage').then((m) => ({ default: m.ExhibitionStaffPage }))
);
const SuperadminDashboardPage = lazy(() =>
  import('@/features/dashboards/pages/SuperadminDashboardPage').then((m) => ({ default: m.SuperadminDashboardPage }))
);
const ExhibitionUsersAdminPage = lazy(() =>
  import('@/features/exhibition-user/pages/ExhibitionUsersAdminPage').then((m) => ({ default: m.ExhibitionUsersAdminPage }))
);
const FinanceUsersAdminPage = lazy(() =>
  import('@/features/finance/pages/FinanceUsersAdminPage').then((m) => ({ default: m.FinanceUsersAdminPage }))
);
const FinanceInvoicesPage = lazy(() =>
  import('@/features/finance/pages/FinanceInvoicesPage').then((m) => ({ default: m.FinanceInvoicesPage }))
);
const FinanceRevenuePage = lazy(() =>
  import('@/features/finance/pages/FinanceRevenuePage').then((m) => ({ default: m.FinanceRevenuePage }))
);
const FinanceExhibitorsPage = lazy(() =>
  import('@/features/finance/pages/FinanceExhibitorsPage').then((m) => ({ default: m.FinanceExhibitorsPage }))
);
const SmsTemplatesPage = lazy(() =>
  import('@/features/sms/pages/SmsTemplatesPage').then((m) => ({ default: m.SmsTemplatesPage }))
);
const SmsLogsPage = lazy(() =>
  import('@/features/sms/pages/SmsLogsPage').then((m) => ({ default: m.SmsLogsPage }))
);
const VisitInviteSmsPage = lazy(() =>
  import('@/features/sms/pages/VisitInviteSmsPage').then((m) => ({ default: m.VisitInviteSmsPage }))
);
const EventAttendeesPage = lazy(() =>
  import('@/features/events/pages/EventAttendeesPage').then((m) => ({ default: m.EventAttendeesPage }))
);
const OnsiteScanPage = lazy(() =>
  import('@/features/events/pages/OnsiteScanPage').then((m) => ({ default: m.OnsiteScanPage }))
);

const RoleGuard: React.FC<{
  allowedRoles: UserRole[];
  children: React.ReactNode;
}> = ({ allowedRoles, children }) => {
  const session = getSession();
  if (!session) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(session.activeRole)) {
    // Redirect to user's home role
    const homePaths: Record<UserRole, string> = {
      participant: '/participant/card',
      exhibitor: '/exhibitor/dashboard',
      rep: '/leads/capture',
      exhibition_user: '/exhibition/dashboard',
      finance: '/finance/revenue',
      superadmin: '/admin/dashboard',
    };
    return <Navigate to={homePaths[session.activeRole]} replace />;
  }

  return (
    <AppShell>
      <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
    </AppShell>
  );
};

const RootRedirect: React.FC = () => {
  const session = getSession();
  if (!session) {
    return <Navigate to="/login" replace />;
  }
  if (session.activeRole === 'participant' && !session.user.isProfileComplete) {
    return <Navigate to="/participant/profile" replace />;
  }
  if (session.activeRole === 'exhibitor' && !session.user.isProfileComplete) {
    return <Navigate to="/exhibitor/profile" replace />;
  }
  const homePaths: Record<UserRole, string> = {
    participant: '/participant/card',
    exhibitor: '/exhibitor/dashboard',
    rep: '/leads/capture',
    exhibition_user: '/exhibition/dashboard',
    finance: '/finance/invoices',
    superadmin: '/admin/dashboard',
  };
  return <Navigate to={homePaths[session.activeRole] || '/login'} replace />;
};

export const router = createBrowserRouter([
  {
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        path: '/',
        element: <RootRedirect />,
      },
      {
        path: '/login',
        element: (
          <Suspense fallback={<PageSkeleton type="form" />}>
            <LoginPage />
          </Suspense>
        ),
      },
      {
        path: '/admin/login',
        element: (
          <Suspense fallback={<PageSkeleton type="form" />}>
            <LoginPage isAdminLogin />
          </Suspense>
        ),
      },
      {
        path: '/reset-password',
        element: (
          <Suspense fallback={<PageSkeleton type="form" />}>
            <ResetPasswordPage />
          </Suspense>
        ),
      },
      // Participant Routes
      {
        path: '/participant/card',
        element: (
          <RoleGuard allowedRoles={['participant']}>
            <ParticipantCardPage />
          </RoleGuard>
        ),
      },
      {
        path: '/participant/profile',
        element: (
          <RoleGuard allowedRoles={['participant', 'exhibitor', 'rep', 'exhibition_user', 'finance', 'superadmin']}>
            <ParticipantProfilePage />
          </RoleGuard>
        ),
      },
      // Exhibitor & Rep Shared Routes
      {
        path: '/exhibitor/dashboard',
        element: (
          <RoleGuard allowedRoles={['exhibitor', 'rep']}>
            <ExhibitorDashboardPage />
          </RoleGuard>
        ),
      },
      {
        path: '/leads/capture',
        element: (
          <RoleGuard allowedRoles={['exhibitor', 'rep']}>
            <CaptureLeadPage />
          </RoleGuard>
        ),
      },
      {
        path: '/leads',
        element: (
          <RoleGuard allowedRoles={['exhibitor', 'rep']}>
            <LeadsListPage />
          </RoleGuard>
        ),
      },
      {
        path: '/exhibitor/spaces',
        element: (
          <RoleGuard allowedRoles={['exhibitor']}>
            <SpacesPage />
          </RoleGuard>
        ),
      },
      {
        path: '/exhibitor/representatives',
        element: (
          <RoleGuard allowedRoles={['exhibitor']}>
            <RepresentativesPage />
          </RoleGuard>
        ),
      },
      {
        path: '/quota/packages',
        element: (
          <RoleGuard allowedRoles={['exhibitor', 'finance', 'superadmin']}>
            <PackagesPage />
          </RoleGuard>
        ),
      },
      {
        path: '/exhibitor/settings',
        element: (
          <RoleGuard allowedRoles={['exhibitor']}>
            <ExhibitorSettingsPage />
          </RoleGuard>
        ),
      },
      {
        path: '/exhibitor/profile',
        element: (
          <RoleGuard allowedRoles={['exhibitor']}>
            <ExhibitorProfilePage />
          </RoleGuard>
        ),
      },
      // Exhibition User & Superadmin Shared Routes
      {
        path: '/events',
        element: (
          <RoleGuard allowedRoles={['exhibition_user', 'superadmin']}>
            <EventsListPage />
          </RoleGuard>
        ),
      },
      {
        path: '/halls',
        element: (
          <RoleGuard allowedRoles={['exhibition_user', 'superadmin']}>
            <HallsPage />
          </RoleGuard>
        ),
      },
      {
        path: '/booths',
        element: (
          <RoleGuard allowedRoles={['exhibition_user', 'superadmin']}>
            <BoothsPage />
          </RoleGuard>
        ),
      },
      {
        path: '/exhibition/dashboard',
        element: (
          <RoleGuard allowedRoles={['exhibition_user']}>
            <ExhibitionDashboardPage />
          </RoleGuard>
        ),
      },
      {
        path: '/exhibition/users',
        element: (
          <RoleGuard allowedRoles={['exhibition_user']}>
            <ExhibitionStaffPage />
          </RoleGuard>
        ),
      },
      // Superadmin Exclusive Routes
      {
        path: '/admin/dashboard',
        element: (
          <RoleGuard allowedRoles={['superadmin']}>
            <SuperadminDashboardPage />
          </RoleGuard>
        ),
      },
      {
        path: '/admin/exhibition-users',
        element: (
          <RoleGuard allowedRoles={['superadmin']}>
            <ExhibitionUsersAdminPage />
          </RoleGuard>
        ),
      },
      {
        path: '/admin/finance-users',
        element: (
          <RoleGuard allowedRoles={['superadmin']}>
            <FinanceUsersAdminPage />
          </RoleGuard>
        ),
      },
      {
        path: '/finance/invoices',
        element: (
          <RoleGuard allowedRoles={['finance', 'superadmin']}>
            <FinanceInvoicesPage />
          </RoleGuard>
        ),
      },
      {
        path: '/finance/revenue',
        element: (
          <RoleGuard allowedRoles={['finance', 'superadmin']}>
            <FinanceRevenuePage />
          </RoleGuard>
        ),
      },
      {
        path: '/finance/exhibitors',
        element: (
          <RoleGuard allowedRoles={['finance', 'superadmin']}>
            <FinanceExhibitorsPage />
          </RoleGuard>
        ),
      },
      {
        path: '/admin/sms-templates',
        element: (
          <RoleGuard allowedRoles={['superadmin']}>
            <SmsTemplatesPage />
          </RoleGuard>
        ),
      },
      {
        path: '/admin/sms-logs',
        element: (
          <RoleGuard allowedRoles={['superadmin']}>
            <SmsLogsPage />
          </RoleGuard>
        ),
      },
      {
        path: '/admin/invite-sms',
        element: (
          <RoleGuard allowedRoles={['superadmin']}>
            <VisitInviteSmsPage />
          </RoleGuard>
        ),
      },
      {
        path: '/admin/onsite-scan',
        element: (
          <RoleGuard allowedRoles={['superadmin', 'exhibition_user']}>
            <OnsiteScanPage />
          </RoleGuard>
        ),
      },
      {
        path: '/admin/events/:eventId/onsite-scan',
        element: (
          <RoleGuard allowedRoles={['superadmin', 'exhibition_user']}>
            <OnsiteScanPage />
          </RoleGuard>
        ),
      },
      {
        path: '/admin/attendees',
        element: (
          <RoleGuard allowedRoles={['superadmin']}>
            <EventAttendeesPage />
          </RoleGuard>
        ),
      },
      {
        path: '/admin/events/:eventId/attendees',
        element: (
          <RoleGuard allowedRoles={['superadmin']}>
            <EventAttendeesPage />
          </RoleGuard>
        ),
      },
      {
        path: '*',
        element: <Navigate to="/" replace />,
      },
    ],
  },
], { basename: import.meta.env.BASE_URL });
