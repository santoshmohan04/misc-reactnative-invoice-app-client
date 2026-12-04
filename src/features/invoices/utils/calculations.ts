import type { InvoiceItem } from '../../../types/schemas/invoice.schema';

const factorFor = (fractionDigits: number) => 10 ** Math.max(0, Math.min(4, fractionDigits));

export function calculateSubtotal(items: InvoiceItem[], fractionDigits = 2): number {
  const factor = factorFor(fractionDigits);
  const cents = items.reduce((sum, it) => {
    const qty = Number(it.quantity) || 0;
    const priceCents = Math.round((Number(it.price) || 0) * factor);
    return sum + Math.round(qty * priceCents);
  }, 0);
  return cents / factor;
}

export function calculateDiscount(items: InvoiceItem[], fractionDigits = 2): number {
  const factor = factorFor(fractionDigits);
  const cents = items.reduce((sum, it) => {
    const qty = Number(it.quantity) || 0;
    const priceCents = Math.round((Number(it.price) || 0) * factor);
    const discountPct = Number(it.discount) || 0;
    const lineCents = Math.round(qty * priceCents);
    return sum + Math.round((lineCents * discountPct) / 100);
  }, 0);
  return cents / factor;
}

export function calculateTax(amount: number, taxRatePct = 0, fractionDigits = 2): number {
  const factor = factorFor(fractionDigits);
  const rate = Number(taxRatePct) || 0;
  return Math.round((Math.round(amount * factor) * rate) / 100) / factor;
}

export function calculateGrandTotal(items: InvoiceItem[], taxRatePct = 0, fractionDigits = 2): { subtotal: number; discount: number; tax: number; total: number } {
  const factor = factorFor(fractionDigits);
  const subtotal = calculateSubtotal(items, fractionDigits);
  const discount = calculateDiscount(items, fractionDigits);
  const taxable = Math.max(0, subtotal - discount);
  const tax = calculateTax(taxable, taxRatePct, fractionDigits);
  const total = Math.max(0, Math.round((taxable + tax) * factor) / factor);
  return { subtotal, discount, tax, total };
}

export default { calculateSubtotal, calculateDiscount, calculateTax, calculateGrandTotal };
