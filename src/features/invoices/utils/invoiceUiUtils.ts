import type { Invoice } from '../../../types/domain';

export const isInvoiceEditable = (invoice?: Invoice): boolean =>
  !invoice || !invoice.status || invoice.status === 'draft';

export const invoiceFormTitle = (invoice?: Invoice): string =>
  invoice ? (isInvoiceEditable(invoice) ? 'Edit Invoice' : 'Invoice') : 'Create Invoice';

export const invoicePaymentId = (invoice: Invoice): string | undefined => {
  const payment = invoice.payment;
  if (typeof payment === 'string' && payment) return payment;
  if (payment && typeof payment === 'object') {
    const id = payment._id ?? payment.id;
    if (id) return id;
  }
  return invoice.payments?.map((entry) => entry._id ?? entry.id).find((id): id is string => Boolean(id));
};

export const invoiceSendKey = (): string =>
  `send-${Date.now()}-${Math.random().toString(36).slice(2, 14)}`;

export const retryInvoiceSendWithNewKey = (error: unknown): boolean => {
  if (!error || typeof error !== 'object' || !('data' in error)) return false;
  const data = error.data;
  if (!data || typeof data !== 'object' || !('errors' in data)) return false;
  const errors = data.errors;
  return Boolean(errors && typeof errors === 'object' && 'retryableWithSameKey' in errors && errors.retryableWithSameKey === false);
};
