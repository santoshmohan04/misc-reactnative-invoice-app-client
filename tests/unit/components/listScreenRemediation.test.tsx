import React from 'react';
import { render, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

const mockInvoices = jest.fn(() => ({ currentData: { invoices: [], pagination: { totalItems: 0 } }, isLoading: false, isFetching: false, refetch: jest.fn() }));
const mockCustomers = jest.fn(() => ({ currentData: { customers: [], pagination: { totalItems: 0 } }, data: { customers: [] }, isLoading: false, isFetching: false, refetch: jest.fn() }));
const mockItems = jest.fn(() => ({ currentData: { items: [], pagination: { totalItems: 0 } }, isLoading: false, isFetching: false, refetch: jest.fn() }));

jest.mock('@react-native-picker/picker', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Picker = ({ children, ...props }: { children: React.ReactNode }) => React.createElement(View, props, children);
  Picker.Item = ({ ...props }: object) => React.createElement(View, props);
  return { Picker };
});
jest.mock('../../../src/store/apis/dataApi', () => ({
  useGetInvoicesQuery: () => mockInvoices(),
  useGetCustomersQuery: () => mockCustomers(),
  useGetItemsQuery: () => mockItems(),
}));
jest.mock('../../../src/store/hooks', () => ({ useAuthUser: () => ({ base_currency: 'USD' }) }));
jest.mock('../../../src/shared/hooks/useDebouncedValue', () => ({ useDebouncedValue: (value: unknown) => value }));
jest.mock('../../../src/features/invoices/hooks/useInvoiceExport', () => ({
  useInvoiceExport: () => ({ print: jest.fn(), downloadPdf: jest.fn() }),
}));
jest.mock('../../../src/components/MainPageHeader', () => {
  const React = require('react');
  const { View } = require('react-native');
  return { __esModule: true, default: () => React.createElement(View) };
});
jest.mock('../../../src/utils/NavigationService', () => ({
  Actions: { invoiceForm: jest.fn(), customerForm: jest.fn(), itemForm: jest.fn() },
}));

import Invoices from '../../../src/pages/main/Invoices';
import Customers from '../../../src/pages/main/Customers';
import Items from '../../../src/pages/main/Items';

test('invoice sort label is rendered separately from the native picker', async () => {
  const invoiceView = await render(<Invoices />);
  const label = invoiceView.getByTestId('sort-label-invoices');
  expect(StyleSheet.flatten(label.props.style)).toMatchObject({ lineHeight: 20 });
  expect(invoiceView.getByLabelText('Sort invoices by').props.accessibilityValue).toEqual({ text: 'Created date' });
});

test('customer sort label is rendered separately from the native picker', async () => {
  const customerView = await render(<Customers />);
  expect(customerView.getByTestId('sort-label-customers')).toBeTruthy();
});

test('item sort label is rendered separately from the native picker', async () => {
  const itemView = await render(<Items />);
  expect(itemView.getByTestId('sort-label-items')).toBeTruthy();
});

test('invoice create action reserves its own footer instead of overlaying list cards', async () => {
  const view = await render(<Invoices />);
  const footer = view.getByTestId('invoice-create-footer');
  expect(StyleSheet.flatten(footer.props.style)).toMatchObject({ alignItems: 'flex-end' });
  const button = within(footer).getByLabelText('Create invoice');
  expect(StyleSheet.flatten(button.props.style).position).not.toBe('absolute');
});
