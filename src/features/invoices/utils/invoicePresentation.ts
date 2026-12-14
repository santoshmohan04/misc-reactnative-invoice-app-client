import type {
  Invoice,
  InvoiceItem,
  InvoiceSnapshot,
  InvoiceSnapshotLine,
  InvoiceSnapshotParty,
} from '../../../types/domain';

export interface InvoicePresentationLine {
  name: string;
  description?: string;
  quantity: number;
  price: number | string | undefined;
  subtotal: number | string | undefined;
  discount: number | string | undefined;
  taxableAmount: number | string | undefined;
  taxRateBps: number;
  taxAmount: number | string | undefined;
  total: number | string | undefined;
}

export interface InvoicePresentation {
  number: string;
  status?: Invoice['status'];
  issued?: string | number;
  due?: string | number;
  currency: string;
  currencyPrecision?: number;
  customer: InvoiceSnapshotParty | undefined;
  merchant: InvoiceSnapshotParty | undefined;
  lines: InvoicePresentationLine[];
  subtotal: number | string | undefined;
  discount: number | string | undefined;
  taxableSubtotal: number | string | undefined;
  tax: number | string | undefined;
  total: number | string | undefined;
  notes?: string;
}

const snapshotFor = (invoice: Invoice): InvoiceSnapshot | undefined =>
  invoice.issuedSnapshot ?? invoice.snapshot;

const lineName = (line: InvoiceSnapshotLine | InvoiceItem): string => {
  if ('name' in line && typeof line.name === 'string' && line.name.trim()) return line.name.trim();
  if (typeof line.description === 'string' && line.description.trim()) return line.description.trim();
  if ('descriptionSnapshot' in line && typeof line.descriptionSnapshot === 'string' && line.descriptionSnapshot.trim()) {
    return line.descriptionSnapshot.trim();
  }
  return 'Item';
};

const lineDescription = (line: InvoiceSnapshotLine | InvoiceItem): string | undefined => {
  if (typeof line.description === 'string' && line.description.trim()) return line.description.trim();
  if ('descriptionSnapshot' in line && typeof line.descriptionSnapshot === 'string' && line.descriptionSnapshot.trim()) {
    return line.descriptionSnapshot.trim();
  }
  return undefined;
};

export const presentInvoice = (invoice: Invoice): InvoicePresentation => {
  const snapshot = snapshotFor(invoice);
  const snapshotLines = snapshot?.items;
  const sourceLines: Array<InvoiceSnapshotLine | InvoiceItem> =
    snapshotLines?.length === invoice.items?.length
      ? (snapshotLines ?? [])
      : (invoice.items ?? snapshotLines ?? []);

  const lines: InvoicePresentationLine[] = sourceLines.map((line, index) => {
    const liveLine = invoice.items?.[index];
    const snapshotLine = snapshotLines?.[index];
    const unitPrice = snapshotLine && 'unitPrice' in snapshotLine
      ? snapshotLine.unitPrice
      : liveLine?.unitPrice ?? liveLine?.price;

    return {
      name: snapshotLine ? lineName(snapshotLine) : lineName(line),
      description: snapshotLine ? lineDescription(snapshotLine) : lineDescription(line),
      quantity: Number(line.quantity ?? liveLine?.quantity ?? 0),
      price: unitPrice,
      subtotal: snapshotLine?.subtotal ?? (liveLine?.subtotal),
      discount: snapshotLine?.discount ?? liveLine?.discount,
      taxableAmount: snapshotLine?.taxableAmount ?? liveLine?.taxableAmount,
      taxRateBps: Number(snapshotLine?.taxRateBps ?? liveLine?.taxRateBps ?? 0),
      taxAmount: snapshotLine?.taxAmount ?? liveLine?.taxAmount,
      total: snapshotLine?.total ?? liveLine?.total,
    };
  });

  return {
    number: snapshot?.invoiceNumber ?? invoice.number,
    status: invoice.status,
    issued: invoice.issued,
    due: invoice.due,
    currency: snapshot?.currency ?? invoice.currency ?? 'USD',
    currencyPrecision: snapshot?.currencyPrecision ?? invoice.currencyPrecision,
    customer: snapshot?.customer
      ?? (typeof invoice.customer === 'object' ? invoice.customer : undefined),
    merchant: snapshot?.merchant,
    lines,
    subtotal: snapshot?.totals?.subtotal ?? invoice.subtotal,
    discount: snapshot?.totals?.discount ?? invoice.discount,
    taxableSubtotal: snapshot?.totals?.taxableSubtotal,
    tax: snapshot?.totals?.tax ?? invoice.tax,
    total: snapshot?.totals?.total ?? invoice.total,
    notes: invoice.notes,
  };
};
