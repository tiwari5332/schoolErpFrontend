import { lazy, Suspense } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { ROUTES } from './routes';
import { RequirePermission } from './RequirePermission';
import { ROUTE_PERMISSIONS } from '@/shared/utils/permissions';
import AuthPageSkelton from '@/components/Loaders/AuthPageSkelton';

const LoginPage = lazy(() => import('@/pages/LoginPage.tsx'));
const SignupPage = lazy(() => import('@/pages/SignupPage.tsx'));
const ForgotPasswordPage = lazy(() => import('@/pages/ForgotPasswordPage.tsx'));
const ForceChangePasswordPage = lazy(() => import('@/pages/ForceChangePasswordPage.tsx'));
const AdminLayout = lazy(() => import('@/layout/AdminLayout'));
const DashboardPage = lazy(() => import('@/pages/DashboardPage.tsx'));
const HrPayrollPage = lazy(() => import('@/pages/HrPayrollPage.tsx'));
const StudentsPage = lazy(() => import('@/pages/StudentManagementPage.tsx'));
const AdmissionsPage = lazy(() => import('@/pages/AdmissionsPage.tsx'));
const TeachersPage = lazy(() => import('@/pages/TeachersPage.tsx'));
const AdminsPage = lazy(() => import('@/pages/AdminsPage.tsx'));
const FeeManagementPage = lazy(() => import('@/pages/FeeManagementPage.tsx'));
const ScheduleManagementPage = lazy(() => import('@/pages/ScheduleManagementPage.tsx'));
const CommunicationPage = lazy(() => import('@/pages/CommunicationPage.tsx'));
const AcademicSetupPage = lazy(() => import('@/pages/AcademicSetupPage.tsx'));
const SettingsPage = lazy(() => import('@/pages/SettingsPage.tsx'));
const ProfilePage = lazy(() => import('@/pages/ProfilePage.tsx'));
const AttendancePage = lazy(() => import('@/pages/AttendanceManagementPage.tsx'));
const ReportsPage = lazy(() => import('@/pages/ReportsPage.tsx'));
const BulkUploadPage = lazy(() => import('@/pages/BulkUploadPage.tsx'));
const ExamsPage = lazy(() => import('@/pages/ExamsPage.tsx'));

const ParentPortal = lazy(() =>
  import('@/components/ParentPortal').then((m) => ({ default: m.ParentPortal }))
);
const StudentPortal = lazy(() =>
  import('@/components/StudentPortal').then((m) => ({ default: m.StudentPortal }))
);

export const AppRouter = createBrowserRouter([
  {
    path: ROUTES.DEFAULT_ROUTE,
    element: (
      <Suspense fallback={<AuthPageSkelton />}>
        <LoginPage />
      </Suspense>
    ),
  },
  {
    path: ROUTES.LOGIN,
    element: (
      <Suspense fallback={<AuthPageSkelton />}>
        <LoginPage />
      </Suspense>
    ),
  },
  {
    path: ROUTES.SIGNUP,
    element: (
      <Suspense fallback={<AuthPageSkelton />}>
        <SignupPage />
      </Suspense>
    ),
  },
  {
    path: ROUTES.FORGOT_PASSWORD,
    element: (
      <Suspense fallback={<AuthPageSkelton />}>
        <ForgotPasswordPage />
      </Suspense>
    ),
  },
  {
    path: ROUTES.CHANGE_PASSWORD,
    element: (
      <Suspense fallback={<AuthPageSkelton />}>
        <ForceChangePasswordPage />
      </Suspense>
    ),
  },
  {
    path: '/portal',
    element: (
      <Suspense fallback={<AuthPageSkelton />}>
        <ParentPortal />
      </Suspense>
    ),
  },
  {
    path: '/portal/student',
    element: (
      <Suspense fallback={<AuthPageSkelton />}>
        <StudentPortal />
      </Suspense>
    ),
  },
  {
    path: ROUTES.ADMIN_DASHBOARD,
    element: (
      <Suspense fallback={<AuthPageSkelton />}>
        <AdminLayout />
      </Suspense>
    ),
    children: [
      {
        index: true,
        element: (
          <RequirePermission anyOf={ROUTE_PERMISSIONS.DASHBOARD} redirectToResolved>
            <DashboardPage />
          </RequirePermission>
        ),
      },
      {
        path: 'hr-payroll',
        element: (
          <RequirePermission anyOf={ROUTE_PERMISSIONS.HR_PAYROLL}>
            <HrPayrollPage />
          </RequirePermission>
        ),
      },
      {
        path: 'attendance',
        element: (
          <RequirePermission anyOf={ROUTE_PERMISSIONS.ATTENDANCE}>
            <AttendancePage />
          </RequirePermission>
        ),
      },
      {
        path: 'students',
        element: (
          <RequirePermission anyOf={ROUTE_PERMISSIONS.STUDENTS}>
            <StudentsPage />
          </RequirePermission>
        ),
      },
      {
        path: 'admissions',
        element: (
          <RequirePermission anyOf={ROUTE_PERMISSIONS.ADMISSIONS}>
            <AdmissionsPage />
          </RequirePermission>
        ),
      },
      {
        path: 'teachers',
        element: (
          <RequirePermission anyOf={ROUTE_PERMISSIONS.TEACHERS}>
            <TeachersPage />
          </RequirePermission>
        ),
      },
      {
        path: 'fees',
        element: (
          <RequirePermission anyOf={ROUTE_PERMISSIONS.FEES}>
            <FeeManagementPage />
          </RequirePermission>
        ),
      },
      {
        path: 'schedule',
        element: (
          <RequirePermission anyOf={ROUTE_PERMISSIONS.SCHEDULE}>
            <ScheduleManagementPage />
          </RequirePermission>
        ),
      },
      {
        path: 'communication',
        element: (
          <RequirePermission anyOf={ROUTE_PERMISSIONS.COMMUNICATION}>
            <CommunicationPage />
          </RequirePermission>
        ),
      },
      {
        path: 'academic-setup',
        element: (
          <RequirePermission anyOf={ROUTE_PERMISSIONS.ACADEMIC_SETUP}>
            <AcademicSetupPage />
          </RequirePermission>
        ),
      },
      {
        path: 'admins',
        element: (
          <RequirePermission anyOf={ROUTE_PERMISSIONS.ADMINS}>
            <AdminsPage />
          </RequirePermission>
        ),
      },
      {
        path: 'reports',
        element: (
          <RequirePermission anyOf={ROUTE_PERMISSIONS.REPORTS}>
            <ReportsPage />
          </RequirePermission>
        ),
      },
      {
        path: 'bulk-upload',
        element: (
          <RequirePermission anyOf={ROUTE_PERMISSIONS.BULK_UPLOAD}>
            <BulkUploadPage />
          </RequirePermission>
        ),
      },
      {
        path: 'exams',
        element: (
          <RequirePermission anyOf={ROUTE_PERMISSIONS.EXAMS}>
            <ExamsPage />
          </RequirePermission>
        ),
      },
      {
        path: 'settings',
        element: (
          <RequirePermission anyOf={ROUTE_PERMISSIONS.SETTINGS}>
            <SettingsPage />
          </RequirePermission>
        ),
      },
      {
        path: 'profile',
        element: (
          <RequirePermission>
            <ProfilePage />
          </RequirePermission>
        ),
      },
    ],
  },
]);

export default AppRouter;
