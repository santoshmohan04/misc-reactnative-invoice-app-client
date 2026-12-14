import moment from 'moment';
import type { Invoice } from '../../../types/domain';

export type InvoiceStatusFilter =
  | ''
  | 'draft'
  | 'issued'
  | 'sent'
  | 'paid'
  | 'void'
  | 'archived'
  | 'cancelled';

export interface InvoiceSummary {
  globalTotal?: number;
  paid: number;
  pending: number;
  draft: number;
}

export const INVOICE_STATUS_FILTERS: Array<{ label: string; value: InvoiceStatusFilter }> = [
  { label: 'All', value: '' },
  { label: 'Draft', value: 'draft' },
  { label: 'Issued', value: 'issued' },
  { label: 'Sent', value: 'sent' },
  { label: 'Paid', value: 'paid' },
  { label: 'Void', value: 'void' },
  { label: 'Archived', value: 'archived' },
  { label: 'Cancelled', value: 'cancelled' },
];

export const INVOICE_SORT_OPTIONS = [
  { label: 'Created date', value: 'createdAt' },
  { label: 'Invoice date', value: 'issued' },
  { label: 'Due date', value: 'due' },
  { label: 'Invoice number', value: 'number' },
  { label: 'Total', value: 'total' },
] as const;

export const getInvoiceCustomerName = (
  invoice: Invoice,
  customers: Array<{ _id?: string; id?: string; name: string }> = [],
): string => {
  if (typeof invoice.customer === 'object' && invoice.customer) {
    return invoice.customer.name || invoice.customer.company || 'Unknown customer';
  }
  if (typeof invoice.customer === 'string') {
    const customer = customers.find((item) =>
      item._id === invoice.customer || item.id === invoice.customer);
    if (customer?.name) return customer.name;
  }
  return invoice.customer_name?.trim() || 'Unknown customer';
};

export const getInvoiceIssuedDate = (invoice: Invoice): string | number | undefined =>
  invoice.issued || invoice.created_at || invoice.createdAt;

export const getInvoiceDueDate = (invoice: Invoice): string | number | undefined =>
  invoice.due || invoice.due_date;

export const getInvoiceTotal = (invoice: Invoice): number => {
  const value = invoice.issuedSnapshot?.totals?.total
    ?? invoice.snapshot?.totals?.total
    ?? invoice.total
    ?? 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const isInvoiceOverdue = (invoice: Invoice, now = new Date()): boolean => {
  const status = invoice.status?.toLowerCase();
  if (!status || status === 'draft' || status === 'paid' || status === 'void'
    || status === 'archived' || status === 'cancelled') return false;
  const due = getInvoiceDueDate(invoice);
  if (due === undefined || due === null || due === '') return false;
  const dueMoment = moment(due);
  if (!dueMoment.isValid()) return false;
  return dueMoment.endOf('day').isBefore(now);
};

export const formatInvoiceDate = (value: string | number | undefined): string => {
  if (value === undefined || value === null || value === '') return 'Date unavailable';
  const date = moment(value);
  return date.isValid() ? date.format('DD MMM YYYY') : 'Date unavailable';
};

export const calculateInvoiceSummary = (
  invoices: Invoice[],
  globalTotal?: number,
): InvoiceSummary => {
  let paid = 0;
  let pending = 0;
  let draft = 0;

  for (const invoice of invoices) {
    const status = invoice.status?.toLowerCase();
    if (status === 'paid') paid += 1;
    else if (status === 'issued' || status === 'sent') pending += 1;
    else if (status === 'draft') draft += 1;
  }

  return {
    globalTotal: typeof globalTotal === 'number' && globalTotal >= 0 ? globalTotal : undefined,
    paid,
    pending,
    draft,
  };
};
