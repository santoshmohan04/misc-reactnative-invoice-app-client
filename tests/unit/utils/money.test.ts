import { currencyFractionDigits, formatMoney } from '../../../src/utils/money';

describe('money utilities', () => {
  describe('currencyFractionDigits', () => {
    it('returns standard fraction digits for common currencies', () => {
      expect(currencyFractionDigits('USD')).toBe(2);
      expect(currencyFractionDigits('JPY')).toBe(0);
      expect(currencyFractionDigits('KWD')).toBe(3);
    });

    it('falls back to 2 for invalid currency codes', () => {
      expect(currencyFractionDigits('INVALID_CODE')).toBe(2);
    });
  });

  describe('formatMoney', () => {
    it('returns empty string for missing or non-finite values', () => {
      expect(formatMoney(undefined)).toBe('');
      expect(formatMoney('')).toBe('');
      expect(formatMoney('not-a-number')).toBe('');
      expect(formatMoney(NaN)).toBe('');
      expect(formatMoney(Infinity)).toBe('');
    });

    it('formats USD numbers with grouping and 2 decimals', () => {
      expect(formatMoney(1234.5, 'USD', 2)).toContain('1,234.50');
      expect(formatMoney(0, 'USD', 2)).toContain('0.00');
    });

    it('formats large decimal strings precisely using BigInt path', () => {
      const formatted = formatMoney('999999999999.95', 'USD', 2);
      expect(formatted.replace(/,/g, '')).toContain('999999999999.95');
    });

    it('respects 0-decimal and 3-decimal currencies', () => {
      expect(formatMoney('1500', 'JPY', 0)).toContain('1,500');
      expect(formatMoney('12.345', 'KWD', 3)).toContain('12.345');
    });

    it('falls back gracefully when currency code is invalid', () => {
      expect(formatMoney(42.5, 'NOT_A_CURR', 2)).toBe('NOT_A_CURR 42.50');
    });
  });
});
