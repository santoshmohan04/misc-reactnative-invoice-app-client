import {
  calculateInvoiceSummary,
  formatInvoiceDate,
  getInvoiceCustomerName,
  getInvoiceTotal,
  isInvoiceOverdue,
} from '../../src/features/invoices/utils/invoiceListUtils';
import type { Invoice } from '../../src/types/domain';

const invoice = (overrides: Partial<Invoice> = {}): Invoice => ({
  number: 'INV-001',
  issued: '2026-11-01',
  due: '2026-11-15',
  status: 'issued',
  total: '100',
  currency: 'USD',
  ...overrides,
});

describe('invoice list utilities', () => {
  test('classifies overdue issued and sent invoices without marking paid or excluded statuses overdue', () => {
    const now = new Date('2026-12-01T12:00:00Z');
    expect(isInvoiceOverdue(invoice({ status: 'issued' }), now)).toBe(true);
    expect(isInvoiceOverdue(invoice({ status: 'sent' }), now)).toBe(true);
    expect(isInvoiceOverdue(invoice({ status: 'paid' }), now)).toBe(false);
    expect(isInvoiceOverdue(invoice({ status: 'draft' }), now)).toBe(false);
    expect(isInvoiceOverdue(invoice({ status: 'void' }), now)).toBe(false);
  });

  test('handles missing and invalid due dates safely', () => {
    const now = new Date('2026-12-01T12:00:00Z');
    expect(isInvoiceOverdue(invoice({ due: '' }), now)).toBe(false);
    expect(isInvoiceOverdue(invoice({ due: 'not-a-date' }), now)).toBe(false);
  });

  test('uses snapshot totals and customer details when available', () => {
    const snapshot = invoice({
      total: '100',
      customer: { name: 'Snapshot Customer' },
      issuedSnapshot: { totals: { total: '345.50' } },
    });
    expect(getInvoiceTotal(snapshot)).toBe(345.5);
    expect(getInvoiceCustomerName(snapshot)).toBe('Snapshot Customer');
  });

  test('resolves string customer ids and gracefully handles unknown customers', () => {
    expect(getInvoiceCustomerName(
      invoice({ customer: 'customer-1' }),
      [{ _id: 'customer-1', name: 'Acme' }],
    )).toBe('Acme');
    expect(getInvoiceCustomerName(invoice({ customer: undefined, customer_name: 'Legacy Customer' })))
      .toBe('Legacy Customer');
    expect(getInvoiceCustomerName(invoice({ customer: undefined }))).toBe('Unknown customer');
  });

  test('formats invalid and missing dates safely', () => {
    expect(formatInvoiceDate(undefined)).toBe('Date unavailable');
    expect(formatInvoiceDate('not-a-date')).toBe('Date unavailable');
    expect(formatInvoiceDate('2026-12-14')).toBe('14 Dec 2026');
  });

  test('returns global pagination total and page-level status counts', () => {
    const summary = calculateInvoiceSummary([
      invoice({ status: 'paid' }),
      invoice({ status: 'sent' }),
      invoice({ status: 'draft' }),
      invoice({ status: 'void' }),
    ], 42);
    expect(summary).toEqual({
      globalTotal: 42,
      paid: 1,
      pending: 1,
      draft: 1,
    });
  });

  test('uses loaded count when global pagination metadata is unavailable', () => {
    const summary = calculateInvoiceSummary([invoice(), invoice({ status: 'paid' })], undefined);
    expect(summary.globalTotal).toBeUndefined();
  });
});
