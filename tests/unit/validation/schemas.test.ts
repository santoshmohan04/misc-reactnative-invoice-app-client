import {
  customerSchema,
  itemSchema,
  loginSchema,
  registerSchema,
} from '../../../src/types/schemas';
import { profileSchema } from '../../../src/shared/validation/profileSchema';

describe('validation schemas', () => {
  describe('loginSchema', () => {
    it('accepts valid credentials and trims email without altering password', () => {
      const parsed = loginSchema.parse({
        email: '  user@example.com  ',
        password: ' secret ',
      });
      expect(parsed).toEqual({
        email: 'user@example.com',
        password: ' secret ',
      });
    });

    it('rejects empty or malformed email and empty password', () => {
      expect(loginSchema.safeParse({ email: '', password: '' }).success).toBe(false);
      expect(loginSchema.safeParse({ email: 'bad-email', password: 'abc' }).success).toBe(false);
    });
  });

  describe('registerSchema', () => {
    const valid = {
      name: 'Mark Rayn',
      email: 'mark@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      phone: '5551234567',
      address: '100 Main St',
      base_currency: 'USD',
    };

    it('accepts valid registration data', () => {
      expect(registerSchema.safeParse(valid).success).toBe(true);
    });

    it('rejects mismatched passwords and short password/name', () => {
      expect(
        registerSchema.safeParse({ ...valid, confirmPassword: 'Different123' }).success,
      ).toBe(false);
      expect(registerSchema.safeParse({ ...valid, name: 'Ab' }).success).toBe(false);
      expect(
        registerSchema.safeParse({ ...valid, password: 'short', confirmPassword: 'short' }).success,
      ).toBe(false);
    });
  });

  describe('customerSchema', () => {
    it('accepts minimal customer with optional empty strings', () => {
      expect(customerSchema.safeParse({ name: 'AC', email: '', phone: '' }).success).toBe(true);
    });

    it('rejects invalid email and single-character name', () => {
      expect(customerSchema.safeParse({ name: 'A' }).success).toBe(false);
      expect(customerSchema.safeParse({ name: 'Acme', email: 'nope' }).success).toBe(false);
    });
  });

  describe('itemSchema', () => {
    it('requires positive price and valid name', () => {
      expect(itemSchema.safeParse({ name: 'Widget', unit_price: 25 }).success).toBe(true);
      expect(itemSchema.safeParse({ name: 'Widget', unit_price: 0 }).success).toBe(false);
      expect(itemSchema.safeParse({ name: 'Widget', unit_price: -5 }).success).toBe(false);
    });
  });

  describe('profileSchema', () => {
    it('accepts valid profile and validates E.164-like phone numbers', () => {
      expect(
        profileSchema.safeParse({
          company: 'Acme',
          phone: '+15551234567',
          address: 'Kokapet',
          base_currency: 'USD',
        }).success,
      ).toBe(true);
      expect(
        profileSchema.safeParse({
          phone: 'abc',
          address: 'Kokapet',
          base_currency: 'USD',
        }).success,
      ).toBe(false);
    });
  });
});
