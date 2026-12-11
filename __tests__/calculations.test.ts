import { calculateGrandTotal, calculateSubtotal } from '../src/features/invoices/utils/calculations';

describe('invoice calculations', () => {
  test('matches backend discount allocation and per-line tax rounding', () => {
    const result = calculateGrandTotal([
      { quantity: 2, price: '10.00', taxRateBps: 750 },
      { quantity: 1, price: '5.00', taxRateBps: 750 },
    ], '1.00', 2);

    expect(result).toMatchObject({
      subtotal: '25.00',
      discount: '1.00',
      taxableSubtotal: '24.00',
      tax: '1.80',
      total: '25.80',
      isValid: true,
    });
    expect(result.lines.map((line) => line.discount)).toEqual(['0.80', '0.20']);
    expect(result.lines.map((line) => line.taxAmount)).toEqual(['1.44', '0.36']);
  });

  test('keeps zero- and three-decimal currencies at their configured precision', () => {
    const yen = calculateGrandTotal([{ quantity: 1, price: '1000', taxRateBps: 800 }], '0', 0);
    expect(yen).toMatchObject({ subtotal: '1000', tax: '80', total: '1080' });

    const dinar = calculateGrandTotal([{ quantity: 2, price: '1.2345', taxRateBps: 500 }], '0', 3);
    expect(dinar).toMatchObject({ subtotal: '2.470', tax: '0.124', total: '2.594' });
  });

  test('reports discounts that exceed the subtotal as invalid', () => {
    const result = calculateGrandTotal([{ quantity: 1, price: '5.00' }], '5.01', 2);
    expect(result.isValid).toBe(false);
  });

  test('calculates line subtotals using decimal minor units', () => {
    expect(calculateSubtotal([{ quantity: 3, price: '0.10' }], 2)).toBe('0.30');
  });
});
