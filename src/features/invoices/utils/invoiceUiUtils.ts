import type { Invoice } from '../../../types/domain';

export const isInvoiceEditable = (invoice?: Invoice): boolean =>
  !invoice || !invoice.status || invoice.status === 'draft';

export const invoiceFormTitle = (invoice?: Invoice): string =>
  invoice ? (isInvoiceEditable(invoice) ? 'Edit Invoice' : 'Invoice') : 'Create Invoice';
