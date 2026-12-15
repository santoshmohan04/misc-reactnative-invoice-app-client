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

export const getItemDescription = (item: Item): string | undefined => {
  const description = item.description?.trim();
  return description || undefined;
};
