import * as yup from 'yup';

export const doctorProfileSchema = yup.object({
  fullName: yup.string().trim().required('Full name is required.'),
  phoneNumber: yup.string(),
  city: yup.string(),
});
