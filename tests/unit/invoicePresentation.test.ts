import { presentInvoice } from '../../src/features/invoices/utils/invoicePresentation';
import type { Invoice } from '../../src/types/domain';

describe('invoice presentation', () => {
  test('uses snapshot customer and item values instead of live master values', () => {
    const invoice: Invoice = {
      _id: '507f1f77bcf86cd799439011',
      number: 'INV-000123',
      issued: '2026-12-01',
      due: '2026-12-31',
      currency: 'USD',
      currencyPrecision: 2,
      status: 'issued',
      customer: { _id: 'customer-1', name: 'Updated customer' },
      items: [{
        _id: 'line-1',
        item: { _id: 'item-1', name: 'Updated item', description: 'Updated description' },
        quantity: 2,
        price: '99.00',
        total: '198.00',
      }],
      snapshot: {
        invoiceNumber: 'INV-000123',
        currency: 'USD',
        currencyPrecision: 2,
        customer: { id: 'customer-1', name: 'Historical customer', email: 'historical@example.com' },
        items: [{
          itemId: 'item-1',
          name: 'Historical item',
          description: 'Historical description',
          quantity: 2,
          unitPrice: '10.00',
          subtotal: '20.00',
          discount: '1.00',
          taxableAmount: '19.00',
          taxRateBps: 750,
          taxAmount: '1.43',
          total: '20.43',
        }],
        totals: {
          subtotal: '20.00',
          discount: '1.00',
          taxableSubtotal: '19.00',
          tax: '1.43',
          total: '20.43',
        },
      },
    };

    const presentation = presentInvoice(invoice);
    expect(presentation.customer?.name).toBe('Historical customer');
    expect(presentation.customer?.email).toBe('historical@example.com');
    expect(presentation.lines[0]).toMatchObject({
      name: 'Historical item',
      description: 'Historical description',
      quantity: 2,
      price: '10.00',
      discount: '1.00',
      taxRateBps: 750,
      taxAmount: '1.43',
      total: '20.43',
    });
    expect(presentation.total).toBe('20.43');
  });

  test('falls back to backend invoice fields without recalculation', () => {
    const presentation = presentInvoice({
      number: 'INV-000456',
      issued: '2026-12-01',
      due: '2026-12-31',
      status: 'draft',
      subtotal: '50.00',
      discount: '5.00',
      tax: '3.38',
      total: '48.38',
      items: [{
        quantity: 1,
        price: '50.00',
        taxRateBps: 750,
        total: '48.38',
      }],
    });
    expect(presentation.subtotal).toBe('50.00');
    expect(presentation.discount).toBe('5.00');
    expect(presentation.tax).toBe('3.38');
    expect(presentation.total).toBe('48.38');
  });
});
