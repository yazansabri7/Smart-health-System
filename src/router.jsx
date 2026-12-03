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
import AccessDenied from './pages/dashboard/AccessDenied';
import NotFound from './pages/NotFound';
import ProtectedRoute from './auth/ProtectedRoute';
import HealthReadings from './pages/readings/HealthReadings';
import ChatPage from './pages/chat/ChatPage.jsx';
import Medications from './pages/medications/Medications.jsx';
import AvailableDoctors from './pages/doctors/AvailableDoctors.jsx';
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
          { index: true, element: <DashboardPlaceholder title="Dashboard" icon="dashboard" role="Patient" /> },
          { path: 'readings', element: <HealthReadings /> },
          { path: 'medications', element: <Medications /> },
          { path: 'available-doctors', element: <AvailableDoctors /> },
          { path: 'doctors', element: <DashboardPlaceholder title="My Doctors" icon="medical_services" role="Patient" /> },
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
          { index: true, element: <DashboardPlaceholder title="Dashboard" icon="dashboard" role="Doctor" /> },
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
          { index: true, element: <DashboardPlaceholder title="Dashboard" icon="dashboard" role="Admin" /> },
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
