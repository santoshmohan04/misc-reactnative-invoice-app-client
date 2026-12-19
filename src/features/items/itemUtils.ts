import type { Item } from '../../types/domain';

export const getItemPrice = (item: Item): number => {
  const value = item.price;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

export const getItemTaxPercent = (item: Item): number | undefined => {
  if (!Number.isInteger(item.taxRateBps) || item.taxRateBps === undefined) return undefined;
  if (item.taxRateBps < 0) return undefined;
  return item.taxRateBps / 100;
};

export const formatItemTaxPercent = (basisPoints?: number): string =>
  Number.isInteger(basisPoints) && basisPoints !== undefined && basisPoints >= 0 && basisPoints <= 10000
    ? (basisPoints / 100).toFixed(2)
    : '0.00';

export const parseItemTaxBps = (value: string): number | undefined => {
  const text = value.trim();
  if (!text) return 0;
  if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(text)) return undefined;
  const [whole, fraction = ''] = text.split('.');
  const basisPoints = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return basisPoints <= 10000 ? basisPoints : undefined;
};

export const getItemDescription = (item: Item): string | undefined => {
  const description = item.description?.trim();
  return description || undefined;
};
