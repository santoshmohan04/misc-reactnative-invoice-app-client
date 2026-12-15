import { z } from 'zod';

export const profileSchema = z.object({
  company: z.string().optional(),
  phone: z.string().trim().regex(/^\+?[1-9]\d{1,14}$/, 'Enter a valid phone number'),
  address: z.string().trim().min(1, 'Address is required'),
  base_currency: z.string().min(1, 'Currency is required'),
});

export type ProfileFormData = z.infer<typeof profileSchema>;

export default profileSchema;
