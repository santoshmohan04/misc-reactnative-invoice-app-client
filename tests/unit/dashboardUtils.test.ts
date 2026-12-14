import { calculateDashboardMetrics, getCustomerName, getInvoiceTotal } from '../../src/features/dashboard/dashboardUtils';
import type { Invoice } from '../../src/types/domain';

const invoice = (overrides: Partial<Invoice>): Invoice => ({
  number: 'INV-001',
  issued: '2026-12-01',
  due: '2026-12-15',
  status: 'issued',
  total: '100',
  currency: 'USD',
  ...overrides,
});

describe('dashboard calculations', () => {
  test('counts paid and pending statuses and excludes draft, void and archived revenue', () => {
    const invoices = [
      invoice({ status: 'paid', total: '250' }),
      invoice({ status: 'issued', total: '100' }),
      invoice({ status: 'draft', total: '500' }),
      invoice({ status: 'void', total: '300' }),
      invoice({ status: 'archived', total: '200' }),
    ];

    expect(calculateDashboardMetrics(invoices, 42, 'USD')).toEqual({
      totalInvoices: 42,
      isGlobalTotal: true,
      paidInvoices: 1,
      pendingInvoices: 1,
      paidRevenue: 250,
      paidRevenueCurrencies: 0,
    });
  });

  test('does not add paid invoices from other currencies to base-currency revenue', () => {
    const invoices = [
      invoice({ status: 'paid', total: '100', currency: 'USD' }),
      invoice({ status: 'paid', total: '500', currency: 'EUR' }),
    ];
    const metrics = calculateDashboardMetrics(invoices, undefined, 'USD');

    expect(metrics.paidRevenue).toBe(100);
    expect(metrics.paidRevenueCurrencies).toBe(1);
    expect(metrics.isGlobalTotal).toBe(false);
    expect(metrics.totalInvoices).toBe(2);
  });

  test('uses snapshot totals and snapshot customer names safely', () => {
    const snapshotInvoice = invoice({
      customer: { name: 'Snapshot Customer' },
      issuedSnapshot: {
        totals: { total: '345.50' },
      },
    });

    expect(getInvoiceTotal(snapshotInvoice)).toBe(345.5);
    expect(getCustomerName(snapshotInvoice)).toBe('Snapshot Customer');
  });

  test('handles missing totals and customer names as zero and unknown', () => {
    const missing = invoice({ total: undefined, customer: undefined });
    expect(getInvoiceTotal(missing)).toBe(0);
    expect(getCustomerName(missing)).toBe('Unknown customer');
  });
});
