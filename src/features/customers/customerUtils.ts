import type { Customer } from '../../types/domain';

export const getCustomerInitials = (customer: Customer): string => {
  const name = customer.name?.trim();
  if (!name) return '?';
  const parts = name.split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join('');
};

export const getCustomerAddress = (customer: Customer): string | undefined => {
  if (customer.address?.trim()) return customer.address.trim();
  if (customer.addresses?.length) return customer.addresses.find((address) => address?.trim())?.trim();
  return undefined;
};

export const getCustomerInvoiceCount = (customer: Customer & {
  number_invoices?: number;
  total?: number | string;
}): number => {
  const count = customer.number_invoices;
  return typeof count === 'number' && Number.isFinite(count) && count >= 0 ? count : 0;
};
