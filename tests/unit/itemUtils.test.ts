import {
  getItemDescription,
  getItemPrice,
  getItemTaxPercent,
  formatItemTaxPercent,
  parseItemTaxBps,
} from '../../src/features/items/itemUtils';

describe('item utilities', () => {
  test('handles numeric, string, zero and missing prices safely', () => {
    expect(getItemPrice({ name: 'A', price: 12 })).toBe(12);
    expect(getItemPrice({ name: 'A', price: '24.50' })).toBe(24.5);
    expect(getItemPrice({ name: 'A', price: '0' })).toBe(0);
    expect(getItemPrice({ name: 'A', price: 'invalid' })).toBe(0);
    expect(getItemPrice({ name: 'A' })).toBe(0);
  });

  test('converts basis points into percentage and ignores invalid tax values', () => {
    expect(getItemTaxPercent({ name: 'A', taxRateBps: 725 })).toBe(7.25);
    expect(getItemTaxPercent({ name: 'A', taxRateBps: 0 })).toBe(0);
    expect(getItemTaxPercent({ name: 'A', taxRateBps: -100 })).toBeUndefined();
    expect(getItemTaxPercent({ name: 'A', taxRateBps: 12.5 })).toBeUndefined();
  });

  test('trims descriptions and omits empty values', () => {
    expect(getItemDescription({ name: 'A', description: '  Consulting  ' })).toBe('Consulting');
    expect(getItemDescription({ name: 'A', description: '   ' })).toBeUndefined();
    expect(getItemDescription({ name: 'A' })).toBeUndefined();
  });

  test('formats and parses tax percentages without floating-point basis point loss', () => {
    expect(formatItemTaxPercent(729)).toBe('7.29');
    expect(parseItemTaxBps('7.29')).toBe(729);
    expect(parseItemTaxBps('100')).toBe(10000);
    expect(parseItemTaxBps('')).toBe(0);
    for (const value of ['-1', '100.01', '1.001', 'abc']) expect(parseItemTaxBps(value)).toBeUndefined();
  });
});
