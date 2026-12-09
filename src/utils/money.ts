export const currencyFractionDigits = (currencyCode: string): number => {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currencyCode })
      .resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
};

export const formatMoney = (
  value: number | string | undefined,
  currencyCode = 'USD',
  fractionDigits?: number,
): string => {
  if (value === undefined || value === null || value === '') return '';
  if (fractionDigits !== undefined) {
    const precision = Math.max(0, Math.min(4, Math.trunc(fractionDigits)));
    const match = /^(\d+)(?:\.(\d+))?$/.exec(String(value).trim());
    if (match) {
      try {
        const whole = BigInt(match[1]);
        const fraction = (match[2] ?? '').padEnd(precision, '0').slice(0, precision);
        const numberFormatter = new Intl.NumberFormat(undefined, {
          useGrouping: true,
          maximumFractionDigits: 0,
        });
        const currencyParts = new Intl.NumberFormat(undefined, {
          style: 'currency',
          currency: currencyCode,
          minimumFractionDigits: precision,
          maximumFractionDigits: precision,
        }).formatToParts(0);
        const isNumberPart = (part: Intl.NumberFormatPart) =>
          ['integer', 'group', 'decimal', 'fraction'].includes(part.type);
        const firstNumberIndex = currencyParts.findIndex(isNumberPart);
        const lastNumberIndex = currencyParts.map(isNumberPart).lastIndexOf(true);
        const prefix = currencyParts.slice(0, firstNumberIndex).map((part) => part.value).join('');
        const suffix = currencyParts.slice(lastNumberIndex + 1).map((part) => part.value).join('');
        const decimal = currencyParts.find((part) => part.type === 'decimal')?.value ?? '.';
        const amount = `${numberFormatter.format(whole)}${precision ? `${decimal}${fraction}` : ''}`;
        return `${prefix}${amount}${suffix}`;
      } catch {
        // Fall through when currency metadata is invalid.
      }
    }
  }
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '';
  try {
    const digits = fractionDigits === undefined
      ? {}
      : { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits };
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currencyCode, ...digits }).format(amount);
  } catch {
    return `${currencyCode} ${amount.toFixed(fractionDigits ?? 2)}`;
  }
};
