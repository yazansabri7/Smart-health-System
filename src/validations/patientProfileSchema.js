import * as yup from 'yup';

const measurement = label => yup.number()
  .transform((value, original) => typeof original === 'string' && original.trim() === '' ? undefined : value)
  .typeError(`${label} must be a number.`)
  .required(`${label} is required.`)
  .positive(`${label} must be positive.`)
  .test('finite', `${label} must be a finite number.`, value => value == null || Number.isFinite(value));

export const patientProfileSchema = yup.object({
  fullName: yup.string().trim().required('Full name is required.'),
  phoneNumber: yup.string().trim().required('Phone number is required.'),
  city: yup.string().trim(),
  height: measurement('Height'),
  weight: measurement('Weight'),
});
