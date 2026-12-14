import {
  getCustomerAddress,
  getCustomerInitials,
  getCustomerInvoiceCount,
} from '../../src/features/customers/customerUtils';
import type { Customer } from '../../src/types/domain';

describe('customer utilities', () => {
  test('derives stable initials and handles missing names', () => {
    expect(getCustomerInitials({ name: 'Ada Lovelace' })).toBe('AL');
    expect(getCustomerInitials({ name: '  Acme  ' })).toBe('A');
    expect(getCustomerInitials({ name: '' })).toBe('?');
  });

  test('uses singular address or the first available addresses entry', () => {
    expect(getCustomerAddress({ name: 'Acme', address: '1 Main Street' })).toBe('1 Main Street');
    expect(getCustomerAddress({ name: 'Acme', addresses: ['2 Market Road'] })).toBe('2 Market Road');
    expect(getCustomerAddress({ name: 'Acme' })).toBeUndefined();
  });

  test('returns only a valid non-negative invoice count', () => {
    expect(getCustomerInvoiceCount({ name: 'Acme', number_invoices: 3 })).toBe(3);
    expect(getCustomerInvoiceCount({ name: 'Acme', number_invoices: -1 })).toBe(0);
    expect(getCustomerInvoiceCount({ name: 'Acme' })).toBe(0);
  });
});
