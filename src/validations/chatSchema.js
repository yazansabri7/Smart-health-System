import * as yup from 'yup';

export const chatMessageSchema = yup.object({
  content: yup.string().trim().required('Enter a message.').max(2000, 'Message is too long (max 2000 characters)'),
});
