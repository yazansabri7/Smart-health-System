import { api } from './client.js';

export async function loginUser(data, client = api) {
  const response = await client.post('/Account/Login', data, { publicAuth: true });
  return response.data;
}

export async function registerPatient(data) {
  const response = await api.post('/Account/RegisterPatient', data);
  return response.data;
}

export async function registerDoctor(data) {
  const formData = new FormData();
  formData.append('City', data.city.trim());
  formData.append('PhoneNumber', data.phoneNumber.trim());
  formData.append('fullName', data.fullName);
  formData.append('userName', data.userName);
  formData.append('email', data.email);
  formData.append('password', data.password);
  formData.append('confirmPassword', data.confirmPassword);
  formData.append('specialization', data.specialization);
  formData.append('dateOfBirth', data.dateOfBirth);
  formData.append('gender', data.gender);
  formData.append('CertificateFile', data.certificate);
  const response = await api.post('/Account/RegisterDoctor', formData);
  return response.data;
}

export async function logoutUser() {
  const response = await api.post('/Account/Logout');
  return response.data;
}

export async function resendConfirmationEmail(data) {
  const response = await api.post('/Account/ResendConfirmationEmail', data, { publicAuth: true });
  return response.data;
}

export async function resubmitDoctorCertificate(data) {
  const formData = new FormData();
  formData.append('email', data.email);
  formData.append('password', data.password);
  formData.append('certificateFile', data.certificate);
  const response = await api.post('/Account/ResubmitDoctorCertificate', formData, { publicAuth: true });
  return response.data;
}

export async function sendCode(data) {
  const response = await api.post('/Account/SendCode', data);
  return response.data;
}

export async function resetPassword(data) {
  const response = await api.patch('/Account/ResetPassword', data);
  return response.data;
}
