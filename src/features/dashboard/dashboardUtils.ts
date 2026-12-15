import type { Invoice } from '../../types/domain';

export interface DashboardMetrics {
  totalInvoices: number;
  isGlobalTotal: boolean;
  paidInvoices: number;
  pendingInvoices: number;
  paidRevenue: number;
  paidRevenueCurrencies: number;
}

const toNumber = (value: number | string | undefined): number => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

export const getInvoiceTotal = (invoice: Invoice): number =>
  toNumber(invoice.issuedSnapshot?.totals?.total
    ?? invoice.snapshot?.totals?.total
    ?? invoice.total);

export const getCustomerName = (invoice: Invoice): string => {
  if (typeof invoice.customer === 'object') {
    return invoice.customer.name || invoice.customer.company || 'Unknown customer';
  }
  return invoice.customer_name?.trim() || 'Unknown customer';
};

export const getInvoiceDate = (invoice: Invoice): string | number | undefined =>
  invoice.issued || invoice.created_at || invoice.createdAt;

export const calculateDashboardMetrics = (
  invoices: Invoice[],
  totalItems: number | undefined,
  baseCurrency: string,
): DashboardMetrics => {
  let paidRevenue = 0;
  let paidRevenueCurrencies = 0;
  let paidCount = 0;
  let pendingCount = 0;

  for (const invoice of invoices) {
    const status = invoice.status?.toLowerCase();
    if (status === 'paid') {
      paidCount += 1;
      const invoiceCurrency = invoice.currency || baseCurrency;
      if (invoiceCurrency === baseCurrency) {
        paidRevenue += getInvoiceTotal(invoice);
      } else {
        paidRevenueCurrencies += 1;
      }
    } else if (status === 'issued' || status === 'sent') {
      pendingCount += 1;
    }
  }

  return {
    totalInvoices: typeof totalItems === 'number' && totalItems >= 0 ? totalItems : invoices.length,
    isGlobalTotal: typeof totalItems === 'number' && totalItems >= 0,
    paidInvoices: paidCount,
    pendingInvoices: pendingCount,
    paidRevenue,
    paidRevenueCurrencies,
  };
};
