import type {
  Invoice,
  InvoiceItem,
  InvoiceSnapshotLine,
  InvoiceSnapshotParty,
  User,
} from '../../../types/domain';
import { currencyFractionDigits } from '../../../utils/money';
import { calculateSubtotal, sumMoneyAmounts, subtractMoneyAmounts } from './calculations';
import type { InvoiceDocumentData } from '../../../utils/invoicePdf';

type Amount = number | string | undefined;

const amountOrUndefined = (value: unknown): Amount =>
  typeof value === 'number' || typeof value === 'string' ? value : undefined;

const textOrUndefined = (value: unknown): string | undefined =>
  typeof value === 'string' && value.length > 0 ? value : undefined;

const sumAmounts = (values: Amount[], precision: number): string =>
  sumMoneyAmounts(values.map((value) => value ?? '0'), precision);

const safeLine = (line: InvoiceSnapshotLine | InvoiceItem, precision: number) => {
  const quantity = Number(line.quantity ?? 0);
  const savedSubtotal = amountOrUndefined(line.subtotal);
  const price = amountOrUndefined(line.unitPrice)
    ?? (savedSubtotal !== undefined && quantity > 0
      ? (Number(savedSubtotal) / quantity).toFixed(precision)
      : '0');
  const subtotal = savedSubtotal
    ?? calculateSubtotal([{ quantity: Math.max(0, quantity), price }], precision);
  const discount = amountOrUndefined(line.discount) ?? '0';
  const taxableAmount = amountOrUndefined(line.taxableAmount)
    ?? subtractMoneyAmounts(subtotal, discount, precision);
  const taxAmount = amountOrUndefined(line.taxAmount) ?? '0';
  const lineTotal = amountOrUndefined(line.total)
    ?? sumMoneyAmounts([taxableAmount, taxAmount], precision);

  return {
    name: textOrUndefined('name' in line ? line.name : undefined)
      ?? 'Item',
    description: textOrUndefined(line.description)
      ?? textOrUndefined('descriptionSnapshot' in line ? line.descriptionSnapshot : undefined),
    quantity,
    price,
    subtotal,
    discount,
    taxableAmount,
    taxRateBps: Number(line.taxRateBps ?? 0),
    taxAmount,
    total: lineTotal,
  };
};

const snapshotParty = (party: InvoiceSnapshotParty | undefined) => {
  const addresses = Array.isArray(party?.addresses) ? party.addresses : [];
  return {
    name: textOrUndefined(party?.name) ?? 'Customer details unavailable (legacy invoice)',
    company: textOrUndefined(party?.company),
    email: textOrUndefined(party?.email),
    phone: textOrUndefined(party?.phone),
    address: addresses.join(', ') || undefined,
  };
};

export const buildInvoiceDocumentData = (invoice: Invoice, merchant?: User): InvoiceDocumentData => {
  const snapshot = invoice.issuedSnapshot ?? invoice.snapshot;
  const snapshotItems = Array.isArray(snapshot?.items) ? snapshot.items : undefined;
  const sourceLines = snapshotItems ?? invoice.items ?? [];
  const precision = snapshot?.currencyPrecision
    ?? invoice.currencyPrecision
    ?? currencyFractionDigits(snapshot?.currency ?? invoice.currency ?? 'USD');
  const currency = snapshot?.currency ?? invoice.currency ?? 'USD';
  const lines = sourceLines.map((line) => safeLine(line, precision));
  const subtotal = amountOrUndefined(snapshot?.totals?.subtotal)
    ?? amountOrUndefined(invoice.subtotal)
    ?? sumAmounts(lines.map((line) => line.subtotal), precision);
  const discount = amountOrUndefined(snapshot?.totals?.discount)
    ?? amountOrUndefined(invoice.discount)
    ?? sumAmounts(lines.map((line) => line.discount), precision);
  const taxableSubtotal = amountOrUndefined(snapshot?.totals?.taxableSubtotal)
    ?? subtractMoneyAmounts(subtotal, discount, precision);
  const tax = amountOrUndefined(snapshot?.totals?.tax)
    ?? amountOrUndefined(invoice.tax)
    ?? sumAmounts(lines.map((line) => line.taxAmount), precision);
  const total = amountOrUndefined(snapshot?.totals?.total)
    ?? amountOrUndefined(invoice.total)
    ?? sumAmounts(lines.map((line) => line.total), precision);

  return {
    number: String(snapshot?.invoiceNumber ?? invoice.number ?? ''),
    issued: invoice.issued,
    due: invoice.due,
    currency,
    currencyPrecision: precision,
    merchant: {
      name: merchant?.company || merchant?.name,
      email: merchant?.email,
      phone: merchant?.phone,
      address: merchant?.address,
    },
    customer: snapshotParty(snapshot?.customer),
    lines,
    subtotal,
    discount,
    taxableSubtotal,
    tax,
    total,
    notes: invoice.notes,
  };
};
