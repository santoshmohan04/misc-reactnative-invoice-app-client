import type { Invoice as InvoiceDetail } from '../../../types/domain';
import type { Invoice as FormValues } from '../../../types/schemas/invoice.schema';

export async function loadInvoiceDetail(
  id: string,
  fetchDetail: (id: string) => Promise<InvoiceDetail>,
): Promise<InvoiceDetail> {
  const invoice = await fetchDetail(id);
  if (!invoice || (invoice._id ?? invoice.id) !== id || !Array.isArray(invoice.items) || invoice.items.length === 0) {
    throw new Error('Complete invoice details could not be loaded.');
  }
  return invoice;
}

const dateOnly = (value: string | number): string =>
  typeof value === 'string' ? value.split('T')[0] : new Date(value).toISOString().slice(0, 10);

export function invoiceFormValues(invoice: InvoiceDetail): FormValues {
  if (!Array.isArray(invoice.items) || !invoice.items.length) {
    throw new Error('Complete invoice details are required.');
  }

  const snapshot = invoice.issuedSnapshot ?? invoice.snapshot;
  const snapshotLines = snapshot?.items?.length === invoice.items.length ? snapshot.items : undefined;
  const customer = typeof invoice.customer === 'string'
    ? invoice.customer
    : invoice.customer?._id ?? invoice.customer?.id ?? snapshot?.customer?.id ?? '';
  return {
    _id: invoice._id ?? invoice.id,
    number: invoice.number,
    customer,
    issued: dateOnly(invoice.issued),
    due: dateOnly(invoice.due),
    notes: invoice.notes ?? '',
    discount: snapshot?.totals?.discount ?? invoice.discount ?? 0,
    items: invoice.items.map((line, index) => {
      const saved = snapshotLines?.[index];
      const item = typeof line.item === 'string'
        ? line.item
        : line.item?._id ?? line.item?.id ?? saved?.itemId ?? '';
      const price = saved?.unitPrice ?? line.unitPrice;
      if (price == null) throw new Error('A saved invoice line has no unit price.');
      return {
        item,
        nameSnapshot: saved?.name ?? '',
        description: saved?.description ?? line.descriptionSnapshot ?? line.description ?? '',
        quantity: saved?.quantity ?? line.quantity,
        price,
        discount: saved?.discount ?? line.discount,
        taxRateBps: saved?.taxRateBps ?? line.taxRateBps,
      };
    }),
  };
}

export function issuedInvoiceValues(invoice: InvoiceDetail) {
  const snapshot = invoice.issuedSnapshot ?? invoice.snapshot;
  if (!Array.isArray(invoice.items) || (snapshot && !Array.isArray(snapshot.items))) {
    throw new Error('Complete invoice details are required.');
  }
  const lines = snapshot?.items ?? invoice.items;
  return {
    number: snapshot?.invoiceNumber ?? invoice.number,
    customer: snapshot?.customer?.name ?? 'Customer details unavailable (legacy invoice)',
    currency: snapshot?.currency ?? invoice.currency,
    precision: snapshot?.currencyPrecision ?? invoice.currencyPrecision,
    lines: lines.map((line) => ({
      name: 'name' in line ? line.name : undefined,
      description: line.description ?? ('descriptionSnapshot' in line ? line.descriptionSnapshot : undefined),
      quantity: line.quantity,
      price: line.unitPrice,
      subtotal: line.subtotal,
      discount: line.discount,
      taxRateBps: line.taxRateBps,
      taxAmount: line.taxAmount,
      total: 'total' in line ? line.total : undefined,
    })),
    subtotal: snapshot?.totals?.subtotal ?? invoice.subtotal,
    discount: snapshot?.totals?.discount ?? invoice.discount,
    taxableSubtotal: snapshot?.totals?.taxableSubtotal,
    tax: snapshot?.totals?.tax ?? invoice.tax,
    total: snapshot?.totals?.total ?? invoice.total,
  };
}
