export const patientNavigation = [
  { label: 'Dashboard', icon: 'dashboard', path: '/patient' },
  { label: 'Health Readings', icon: 'monitor_heart', path: '/patient/readings' },
  { label: 'Medications', icon: 'medication', path: '/patient/medications' },
  { label: 'Available Doctors', icon: 'person_search', path: '/patient/available-doctors' },
  { label: 'My Doctors', icon: 'medical_services', path: '/patient/doctors' },
  { label: 'Messages', icon: 'chat', path: '/patient/messages' },
  { label: 'Alerts', icon: 'notifications', path: '/patient/alerts' },
  { label: 'AI Predictions', icon: 'psychology', path: '/patient/predictions' },
  { label: 'Profile', icon: 'person', path: '/patient/profile' },
];
export const doctorNavigation = [
  { label: 'Dashboard', icon: 'dashboard', path: '/doctor' },
  { label: 'My Patients', icon: 'groups', path: '/doctor/patients' },
  { label: 'Messages', icon: 'chat', path: '/doctor/messages' },
  { label: 'Profile', icon: 'person', path: '/doctor/profile' },
];
export const adminNavigation = [
  { label: 'Dashboard', icon: 'dashboard', path: '/admin' },
  { label: 'Doctor approvals', icon: 'verified_user', path: '/admin/doctors' },
  { label: 'Users', icon: 'manage_accounts', path: '/admin/users' },
  { label: 'Audit log', icon: 'receipt_long', path: '/admin/audit-logs' },
  { label: 'Profile', icon: 'person', path: '/admin/profile' },
];
