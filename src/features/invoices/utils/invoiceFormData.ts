import type { Invoice as InvoiceDetail } from '../../../types/domain';
import type { Invoice as FormValues } from '../../../types/schemas/invoice.schema';
import { sumMoneyAmounts, type InvoiceCalculationResult } from './calculations';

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
        lineId: line._id,
        clientLineKey: line.clientLineKey,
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

export function reconcileRecoveredDraft(invoice: InvoiceDetail, values: FormValues): FormValues {
  if (!values || !Array.isArray(values.items)) throw new Error('Saved draft lines are invalid.');
  const saved = invoiceFormValues(invoice);
  const used = new Set<number>();
  const items = values.items.map((line) => {
    if (!line || typeof line.item !== 'string') throw new Error('Saved draft line is invalid.');
    let index = -1;
    if (line.lineId) {
      index = saved.items.findIndex((candidate) => candidate.lineId === line.lineId);
      if (index < 0) throw new Error('A recovered line no longer exists on the server.');
    } else if (line.clientLineKey) {
      index = saved.items.findIndex((candidate) => candidate.clientLineKey === line.clientLineKey);
    } else {
      const matches = saved.items.map((candidate, i) => ({ candidate, i }))
        .filter(({ candidate, i }) => !used.has(i) && candidate.item === line.item);
      if (matches.length > 1) throw new Error('Recovered lines cannot be matched unambiguously.');
      index = matches[0]?.i ?? -1;
    }
    if (index < 0) return line;
    const authoritative = saved.items[index];
    if (used.has(index) || authoritative.item !== line.item) {
      throw new Error('Recovered line does not match the saved invoice.');
    }
    used.add(index);
    return {
      ...line,
      lineId: authoritative.lineId,
      clientLineKey: authoritative.clientLineKey,
      nameSnapshot: authoritative.nameSnapshot,
      description: authoritative.description,
      price: authoritative.price,
      taxRateBps: authoritative.taxRateBps,
    };
  });
  return { ...values, _id: saved._id, customer: saved.customer, number: saved.number, items };
}

export function draftDisplayTotals(
  invoice: InvoiceDetail | undefined,
  initial: FormValues,
  items: FormValues['items'],
  calculated: InvoiceCalculationResult,
): InvoiceCalculationResult {
  const snapshot = invoice?.snapshot;
  const totals = snapshot?.totals;
  const lines = snapshot?.items;
  const precision = snapshot?.currencyPrecision;
  const amount = (value: unknown): value is string => typeof value === 'string' && /^\d+(?:\.\d+)?$/.test(value);
  if (!calculated.isValid || !totals || !Array.isArray(lines) || typeof precision !== 'number'
    || !Number.isInteger(precision) || precision < 0 || precision > 4
    || items.length !== initial.items.length || lines.length !== items.length
    || !amount(totals.subtotal) || !amount(totals.discount) || !amount(totals.taxableSubtotal)
    || !amount(totals.tax) || !amount(totals.total)
    || sumMoneyAmounts([totals.discount], precision) !== calculated.discount) {
    return calculated;
  }
  const savedLines: InvoiceCalculationResult['lines'] = [];
  const used = new Set<number>();
  for (let index = 0; index < items.length; index += 1) {
    const line = items[index];
    const savedIndex = line.lineId
      ? initial.items.findIndex((candidate) => candidate.lineId === line.lineId)
      : line.clientLineKey
        ? initial.items.findIndex((candidate) => candidate.clientLineKey === line.clientLineKey)
        : index;
    const original = initial.items[savedIndex];
    const saved = lines[savedIndex];
    if (!original || used.has(savedIndex) || line.item !== original.item || line.lineId !== original.lineId
      || line.clientLineKey !== original.clientLineKey || line.quantity !== original.quantity
      || String(line.price) !== String(original.price) || line.taxRateBps !== original.taxRateBps
      || !saved || !amount(saved.subtotal) || !amount(saved.discount) || !amount(saved.taxableAmount)
      || !amount(saved.taxAmount) || !amount(saved.total) || typeof saved.taxRateBps !== 'number'
      || !Number.isInteger(saved.taxRateBps)) {
      return calculated;
    }
    used.add(savedIndex);
    savedLines.push({
      subtotal: saved.subtotal, discount: saved.discount, taxableAmount: saved.taxableAmount,
      taxRateBps: saved.taxRateBps, taxAmount: saved.taxAmount, total: saved.total,
    });
  }
  return {
    ...calculated,
    subtotal: totals.subtotal,
    discount: totals.discount,
    taxableSubtotal: totals.taxableSubtotal,
    tax: totals.tax,
    total: totals.total,
    lines: savedLines,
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
