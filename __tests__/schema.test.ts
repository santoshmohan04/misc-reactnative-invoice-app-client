import invoiceSchema from '../src/types/schemas/invoice.schema';

const validInvoice = () => ({
  customer: '0123456789abcdef01234567',
  number: 'INV-0001',
  issued: '2026-01-01',
  due: '2026-02-01',
  items: [{ item: 'abcdef0123456789abcdef01', description: 'Item', quantity: 1, price: 10 }],
});

describe('invoice schema', () => {
  test('valid invoice passes', () => {
    const parsed = invoiceSchema.parse(validInvoice());
    expect(parsed).toBeTruthy();
  });

  test('missing items fails', () => {
    const data = { ...validInvoice(), items: [] };
    expect(() => invoiceSchema.parse(data)).toThrow();
  });
});
