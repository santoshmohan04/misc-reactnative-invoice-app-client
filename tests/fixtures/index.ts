import type { Customer, Invoice, Item, User } from '../../src/types/domain';

export const mockUser: User = {
  _id: '507f1f77bcf86cd799439011',
  name: 'Test Merchant',
  email: 'merchant@example.com',
  phone: '5551234567',
  address: '100 Market St',
  company: 'Acme Billing LLC',
  base_currency: 'USD',
};

export const mockCustomer: Customer = {
  _id: '507f1f77bcf86cd799439022',
  name: 'Acme Client',
  email: 'client@example.com',
  phone: '5559876543',
  address: '200 Client Ave',
};

export const mockItem: Item = {
  _id: '507f1f77bcf86cd799439033',
  name: 'Consulting Hour',
  price: 150,
  description: 'Senior engineering consulting',
};

export const mockInvoice: Invoice = {
  _id: '507f1f77bcf86cd799439044',
  number: 'INV-000101',
  status: 'draft',
  currency: 'USD',
  issued: '2026-12-01',
  due: '2026-12-31',
  customer: mockCustomer,
  items: [
    {
      item: mockItem,
      quantity: 2,
      price: 150,
      discount: 0,
      description: 'Senior engineering consulting',
    },
  ],
  subtotal: 300,
  discount: 0,
  total: 300,
};
