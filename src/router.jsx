import { createBrowserRouter } from 'react-router-dom';
import Authlayout from './layouts/Authlayout';
import Register from './pages/register/Register';
import Login from './pages/login/Login';
import SendCode from './pages/sendcode/SendCode';
import ResetPassword from './pages/reset/ResetPassword';
import DoctorRegister from './pages/docregister/DoctorRegister';
import ResubmitCertificate from './pages/docregister/ResubmitCertificate';
import PatientLayout from './layouts/PatientLayout';
import DoctorLayout from './layouts/DoctorLayout';
import AdminLayout from './layouts/AdminLayout';
import DashboardPlaceholder from './pages/dashboard/DashboardPlaceholder';
import PatientDashboard from './pages/dashboard/PatientDashboard';
import DoctorDashboard from './pages/dashboard/DoctorDashboard';
import AdminDashboard from './pages/dashboard/AdminDashboard';
import AdminUsers from './pages/dashboard/AdminUsers';
import AdminAddDoctor from './pages/dashboard/AdminAddDoctor';
import AdminAuditLogs from './pages/dashboard/AdminAuditLogs';
import AdminProfile from './pages/dashboard/AdminProfile';
import DoctorApprovals from './pages/doctors/DoctorApprovals.jsx';
import AccessDenied from './pages/dashboard/AccessDenied';
import NotFound from './pages/NotFound';
import ProtectedRoute from './auth/ProtectedRoute';
import HealthReadings from './pages/readings/HealthReadings';
import ChatPage from './pages/chat/ChatPage.jsx';
import Medications from './pages/medications/Medications.jsx';
import AvailableDoctors from './pages/doctors/AvailableDoctors.jsx';
import MyDoctors from './pages/doctors/MyDoctors.jsx';
import MyPatients from './pages/patients/MyPatients.jsx';
import PatientDetails from './pages/patients/PatientDetails.jsx';
import DoctorProfile from './pages/doctors/DoctorProfile.jsx';
import PatientProfile from './pages/patients/PatientProfile.jsx';

const router = createBrowserRouter([
  {
    path: '/',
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
    children: [
      {
        element: (
          <ProtectedRoute role="Patient">
            <PatientLayout />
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
    children: [
      {
        element: (
          <ProtectedRoute role="Doctor">
            <DoctorLayout />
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
    children: [
      {
        element: (
          <ProtectedRoute role="Admin">
            <AdminLayout />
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
