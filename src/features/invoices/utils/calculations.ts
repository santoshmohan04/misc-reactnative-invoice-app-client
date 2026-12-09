export interface InvoiceCalculationItem {
  quantity: number;
  price: number | string;
  taxRateBps?: number;
}

export interface InvoiceCalculationLine {
  subtotal: string;
  discount: string;
  taxableAmount: string;
  taxRateBps: number;
  taxAmount: string;
  total: string;
}

export interface InvoiceCalculationResult {
  subtotal: string;
  discount: string;
  taxableSubtotal: string;
  tax: string;
  total: string;
  isValid: boolean;
  error?: string;
  lines: InvoiceCalculationLine[];
}

const precisionFor = (precision: number): number =>
  Math.max(0, Math.min(4, Math.trunc(Number.isFinite(precision) ? precision : 2)));

const toMinorUnits = (value: number | string, precision: number): bigint => {
  const text = String(value ?? '').trim();
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match || (typeof value === 'number' && !Number.isFinite(value))) {
    throw new Error('Invoice amounts must be non-negative decimal values');
  }

  const digits = match[2] ?? '';
  const retained = digits.slice(0, precision).padEnd(precision, '0');
  let amount = BigInt(match[1]) * (10n ** BigInt(precision));
  if (precision > 0) amount += BigInt(retained || '0');
  if (digits.length > precision && Number(digits[precision]) >= 5) amount += 1n;
  return amount;
};

const fromMinorUnits = (amount: bigint, precision: number): string => {
  const scale = 10n ** BigInt(precision);
  const whole = amount / scale;
  if (precision === 0) return whole.toString();
  return `${whole}.${(amount % scale).toString().padStart(precision, '0')}`;
};

const allocateProportionally = (amount: bigint, weights: bigint[], totalWeight: bigint): bigint[] => {
  if (amount === 0n) return weights.map(() => 0n);
  const allocations = weights.map((weight, index) => {
    const numerator = amount * weight;
    return { index, value: numerator / totalWeight, remainder: numerator % totalWeight };
  });
  const allocated = allocations.reduce((sum, allocation) => sum + allocation.value, 0n);
  let remaining = amount - allocated;
  const byRemainder = [...allocations].sort((a, b) => {
    if (a.remainder === b.remainder) return a.index - b.index;
    return a.remainder > b.remainder ? -1 : 1;
  });
  for (let index = 0; remaining > 0n; index += 1, remaining -= 1n) {
    byRemainder[index].value += 1n;
  }
  const result = new Array<bigint>(weights.length);
  for (const allocation of allocations) result[allocation.index] = allocation.value;
  return result;
};

export const sumMoneyAmounts = (values: Array<number | string>, precision: number): string =>
  fromMinorUnits(values.reduce((sum, value) => sum + toMinorUnits(value, precision), 0n), precision);

export const subtractMoneyAmounts = (
  left: number | string,
  right: number | string,
  precision: number,
): string => {
  const result = toMinorUnits(left, precision) - toMinorUnits(right, precision);
  return fromMinorUnits(result > 0n ? result : 0n, precision);
};

export function calculateSubtotal(items: InvoiceCalculationItem[], fractionDigits = 2): string {
  const precision = precisionFor(fractionDigits);
  const subtotal = items.reduce((sum, item) => {
    const quantity = Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 0) {
      throw new Error('Invoice quantities must be non-negative integers');
    }
    return sum + toMinorUnits(item.price, precision) * BigInt(quantity);
  }, 0n);
  return fromMinorUnits(subtotal, precision);
}

export function calculateGrandTotal(
  items: InvoiceCalculationItem[],
  invoiceDiscount: number | string = 0,
  fractionDigits = 2,
): InvoiceCalculationResult {
  const precision = precisionFor(fractionDigits);
  let validationError: string | undefined;
  const calculated = items.map((item) => {
    const quantity = Number(item.quantity);
    const validQuantity = Number.isInteger(quantity) && quantity > 0;
    if (!validQuantity) validationError = 'Enter a whole-number quantity greater than zero.';
    const requestedRate = item.taxRateBps ?? 0;
    const validRate = Number.isInteger(requestedRate) && requestedRate >= 0 && requestedRate <= 10000;
    if (!validRate) validationError = 'Item tax rates must be between 0 and 10000 basis points.';
    let unitPrice = 0n;
    try {
      unitPrice = toMinorUnits(item.price, precision);
    } catch {
      validationError = 'Enter valid non-negative item prices.';
    }
    const taxRateBps = validRate ? requestedRate : 0;
    return {
      gross: unitPrice * BigInt(validQuantity ? quantity : 0),
      taxRateBps,
    };
  });
  const subtotalMinor = calculated.reduce((sum, line) => sum + line.gross, 0n);
  let discountMinor = 0n;
  try {
    discountMinor = toMinorUnits(invoiceDiscount, precision);
  } catch {
    validationError = 'Enter a valid non-negative invoice discount.';
  }
  const discountWithinSubtotal = discountMinor <= subtotalMinor;
  if (!discountWithinSubtotal) validationError = 'Discount cannot exceed the invoice subtotal.';
  const isValid = !validationError;
  const appliedDiscount = isValid ? discountMinor : 0n;
  const discounts = subtotalMinor === 0n
    ? calculated.map(() => 0n)
    : allocateProportionally(appliedDiscount, calculated.map((line) => line.gross), subtotalMinor);

  let taxableSubtotalMinor = 0n;
  let taxMinor = 0n;
  const lines = calculated.map((line, index) => {
    const taxable = line.gross - discounts[index];
    const lineTax = (taxable * BigInt(line.taxRateBps) + 5000n) / 10000n;
    taxableSubtotalMinor += taxable;
    taxMinor += lineTax;
    return {
      subtotal: fromMinorUnits(line.gross, precision),
      discount: fromMinorUnits(discounts[index], precision),
      taxableAmount: fromMinorUnits(taxable, precision),
      taxRateBps: line.taxRateBps,
      taxAmount: fromMinorUnits(lineTax, precision),
      total: fromMinorUnits(taxable + lineTax, precision),
    };
  });

  return {
    subtotal: fromMinorUnits(subtotalMinor, precision),
    discount: fromMinorUnits(discountMinor, precision),
    taxableSubtotal: fromMinorUnits(taxableSubtotalMinor, precision),
    tax: fromMinorUnits(taxMinor, precision),
    total: fromMinorUnits(taxableSubtotalMinor + taxMinor, precision),
    isValid,
    error: validationError,
    lines,
  };
}

export default { calculateSubtotal, calculateGrandTotal, sumMoneyAmounts, subtractMoneyAmounts };
