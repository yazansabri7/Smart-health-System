import { Register, SendCode, ResetPassword, DoctorRegister, ResubmitCertificate, PatientDashboard, DoctorDashboard, AdminDashboard, AdminUsers, AdminAddDoctor, AdminAuditLogs, AdminProfile, DoctorApprovals, HealthReadings, ChatPage, Medications, AvailableDoctors, MyDoctors, MyPatients, PatientDetails, DoctorProfile, PatientProfile, PatientLayout, DoctorLayout, AdminLayout } from './pages/LazyPages.jsx';
import { Suspense } from 'react';
import PageLoader from './components/layout/PageLoader.jsx';
import PageLoadError from './components/layout/PageLoadError.jsx';
import { createBrowserRouter } from 'react-router-dom';
import Authlayout from './layouts/Authlayout';
import Login from './pages/login/Login';
import DashboardPlaceholder from './pages/dashboard/DashboardPlaceholder';
import AccessDenied from './pages/dashboard/AccessDenied';
import NotFound from './pages/NotFound';
import ProtectedRoute from './auth/ProtectedRoute';

const router = createBrowserRouter([
  {
    path: '/',
    errorElement: <PageLoadError />,
    element: <Authlayout />,
    children: [
      { path: '/register', element: <Register /> },
      { index: true, element: <Login /> },
      { path: 'login', element: <Login /> },
      { path: '/sendcode', element: <SendCode /> },
      { path: '/resetpassword', element: <ResetPassword /> },
      { path: '/docregister', element: <DoctorRegister /> },
      { path: '/resubmit-certificate', element: <ResubmitCertificate /> },
    ],
  },
  {
    path: '/patient',
    errorElement: <PageLoadError />,
    children: [
      {
        element: (
          <ProtectedRoute role="Patient">
            <Suspense fallback={<PageLoader />}><PatientLayout /></Suspense>
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: <PatientDashboard /> },
          { path: 'readings', element: <HealthReadings /> },
          { path: 'medications', element: <Medications /> },
          { path: 'available-doctors', element: <AvailableDoctors /> },
          { path: 'doctors', element: <MyDoctors /> },
          { path: 'messages', element: <ChatPage role="Patient" /> },
          { path: 'alerts', element: <DashboardPlaceholder title="Alerts" icon="notifications" role="Patient" /> },
          { path: 'predictions', element: <DashboardPlaceholder title="AI Predictions" icon="psychology" role="Patient" /> },
          { path: 'profile', element: <PatientProfile /> },
        ],
      },
      {
        path: '*',
        element: (
          <ProtectedRoute role="Patient">
            <NotFound />
          </ProtectedRoute>
        ),
      },
    ],
  },
  {
    path: '/doctor',
    errorElement: <PageLoadError />,
    children: [
      {
        element: (
          <ProtectedRoute role="Doctor">
            <Suspense fallback={<PageLoader />}><DoctorLayout /></Suspense>
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: <DoctorDashboard /> },
          { path: 'patients', element: <MyPatients /> },
          { path: 'patients/:patientId', element: <PatientDetails /> },
          { path: 'messages', element: <ChatPage role="Doctor" /> },
          { path: 'profile', element: <DoctorProfile /> },
        ],
      },
      {
        path: '*',
        element: (
          <ProtectedRoute role="Doctor">
            <NotFound />
          </ProtectedRoute>
        ),
      },
    ],
  },
  {
    path: '/admin',
    errorElement: <PageLoadError />,
    children: [
      {
        element: (
          <ProtectedRoute role="Admin">
            <Suspense fallback={<PageLoader />}><AdminLayout /></Suspense>
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: <AdminDashboard /> },
          { path: 'doctors', element: <DoctorApprovals /> },
          { path: 'doctors/new', element: <AdminAddDoctor /> },
          { path: 'users', element: <AdminUsers /> },
          { path: 'audit-logs', element: <AdminAuditLogs /> },
          { path: 'profile', element: <AdminProfile /> },
        ],
      },
      {
        path: '*',
        element: (
          <ProtectedRoute role="Admin">
            <NotFound />
          </ProtectedRoute>
        ),
      },
    ],
  },
  { path: '/unauthorized', element: <AccessDenied /> },
  { path: '*', element: <NotFound /> },
]);

export default router;
