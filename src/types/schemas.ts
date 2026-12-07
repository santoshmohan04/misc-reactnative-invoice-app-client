import { z } from 'zod';

/**
 * Auth form schemas for validation
 */

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .email('Invalid email format'),
  // Credentials are opaque: never trim or otherwise transform a password.
  password: z.string().min(1, 'Password is required'),
});

export type LoginFormData = z.infer<typeof loginSchema>;

export const BASE_CURRENCIES = ['USD', 'INR', 'EUR', 'GBP', 'AUD', 'CAD', 'JPY', 'SGD', 'AED'] as const;

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name is required')
    .min(4, 'Name must be at least 4 characters'),
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .min(6, 'Email must be at least 6 characters')
    .email('Invalid email format'),
  password: z
    .string()
    .min(1, 'Password is required')
    .min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string().min(1, 'Password confirmation is required'),
  phone: z.string().trim().min(1, 'Phone is required'),
  address: z.string().trim().min(1, 'Address is required'),
  base_currency: z.string().trim().min(1, 'Base currency is required'),
  company: z.string().trim().optional(),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

export type RegisterFormData = z.infer<typeof registerSchema>;

/**
 * Customer form schemas
 */

export const customerSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .min(2, 'Name must be at least 2 characters'),
  email: z
    .string()
    .email('Invalid email format')
    .optional()
    .or(z.literal('')),
  phone: z
    .string()
    .optional()
    .or(z.literal('')),
  company: z
    .string()
    .optional()
    .or(z.literal('')),
  address: z
    .string()
    .optional()
    .or(z.literal('')),
});

export type CustomerFormData = z.infer<typeof customerSchema>;

/**
 * Item form schemas
 */

export const itemSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .min(2, 'Name must be at least 2 characters'),
  description: z
    .string()
    .optional()
    .or(z.literal('')),
  unit_price: z
    .number()
    .positive('Price must be greater than 0'),
  quantity: z
    .number()
    .int()
    .positive('Quantity must be greater than 0')
    .optional(),
  unit: z
    .string()
    .optional()
    .or(z.literal('')),
});

export type ItemFormData = z.infer<typeof itemSchema>;
