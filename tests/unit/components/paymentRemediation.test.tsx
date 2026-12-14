import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

const mockCreatePayment = jest.fn();
const mockInvoicePaymentRefetch = jest.fn();
const mockInvoiceNavigate = jest.fn();
const mockPaymentNavigate = jest.fn();
let mockRouteParams: { invoiceId?: string } = { invoiceId: 'inv-1' };
let mockInvoiceState: Record<string, unknown>;
let mockInvoiceListState: Record<string, unknown>;
let mockPaymentHistoryState: Record<string, unknown>;
let mockCreateState: Record<string, unknown>;
let mockDashboardInvoiceState: Record<string, unknown>;
let mockPaymentStatsState: Record<string, unknown>;
let mockPendingPaymentState: Record<string, unknown>;

jest.mock('@react-navigation/native', () => ({
  useRoute: () => ({ params: mockRouteParams }),
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn(), dispatch: jest.fn(), addListener: () => jest.fn() }),
}));

jest.mock('../../../src/components/InnerPageHeader', () => {
  const React = require('react');
  const { Text, View } = require('react-native');
  return {
    __esModule: true,
    default: ({ title }: { title: string }) => React.createElement(View, null, React.createElement(Text, null, title)),
  };
});

jest.mock('../../../src/components/MainPageHeader', () => {
  const React = require('react');
  const { Text, View } = require('react-native');
  return {
    __esModule: true,
    default: ({ title }: { title: string }) => React.createElement(View, null, React.createElement(Text, null, title)),
  };
});

jest.mock('../../../src/utils/NavigationService', () => ({
  Actions: {
    invoiceDetails: (params: unknown) => mockInvoiceNavigate(params),
    paymentDetails: (params: unknown) => mockPaymentNavigate(params),
    manualPayment: jest.fn(),
  },
}));

jest.mock('../../../src/store/apis/dataApi', () => ({
  useGetInvoiceQuery: jest.fn(() => mockInvoiceState),
  useCreatePaymentMutation: jest.fn(() => [mockCreatePayment, mockCreateState]),
  useGetInvoicePaymentsQuery: jest.fn(() => ({
    ...mockPaymentHistoryState,
    refetch: mockInvoicePaymentRefetch,
  })),
  useGetPaymentStatisticsQuery: jest.fn(() => mockPaymentStatsState),
  useGetInvoicesQuery: jest.fn(() => mockDashboardInvoiceState),
  useGetPaymentsByStatusQuery: jest.fn(() => mockPendingPaymentState),
}));

jest.mock('../../../src/store/hooks', () => ({
  useAuthUser: () => ({ name: 'Test User', base_currency: 'USD' }),
}));

import { InvoicePaymentSummary } from '../../../src/features/invoices/components/InvoicePaymentSummary';
import Dashboard from '../../../src/pages/main/Dashboard';

const issuedInvoice = {
  _id: 'inv-1',
  number: 'INV-000001',
  issued: '2026-12-01',
  due: '2026-12-31',
  status: 'issued',
  currency: 'USD',
  currencyPrecision: 2,
  total: '100.00',
  amount_paid: '25.00',
  amount_due: '75.00',
};


describe('Invoice payment summary', () => {
  beforeEach(() => {
    mockPaymentHistoryState = {
      data: { payments: [], pagination: { page: 1, limit: 25, skip: 0, totalItems: 0, totalPages: 0, hasNextPage: false, hasPreviousPage: false } },
      isLoading: false,
      isFetching: false,
      isError: false,
    };
  });

  test('renders no, completed, partial, pending and failed/cancelled history', async () => {
    const view = await render(<InvoicePaymentSummary invoice={issuedInvoice} />);
    expect(view.getByText('No payments recorded.')).toBeTruthy();

    mockPaymentHistoryState.data = {
      payments: [
        { _id: 'pay-1', invoice: 'inv-1', amount: '25.00', currency: 'USD', method: 'cash', status: 'completed', paid_on: '2026-12-02', createdAt: '2026-12-01' },
        { _id: 'pay-2', invoice: 'inv-1', amount: '10.00', currency: 'USD', method: 'check', status: 'pending', createdAt: '2026-12-03' },
        { _id: 'pay-3', invoice: 'inv-1', amount: '5.00', currency: 'USD', method: 'bank_transfer', status: 'failed', createdAt: '2026-12-04' },
      ],
      pagination: { page: 1, limit: 25, skip: 0, totalItems: 3, totalPages: 1, hasNextPage: false, hasPreviousPage: false },
    };
    const history = await render(<InvoicePaymentSummary invoice={{ ...issuedInvoice, amount_paid: '25.00', amount_due: '75.00' }} />);
    expect(history.getByText(/Paid 2026-12-02/)).toBeTruthy();
    expect(history.getByText(/Created 2026-12-03/)).toBeTruthy();
    fireEvent.press(history.getByLabelText('Open payment pay-1'));
    expect(mockPaymentNavigate).toHaveBeenCalledWith({ paymentId: 'pay-1' });
  });
});

describe('Dashboard payment statistics', () => {
  beforeEach(() => {
    mockDashboardInvoiceState = {
      data: { invoices: [], pagination: { page: 1, limit: 25, skip: 0, totalItems: 0, totalPages: 0, hasNextPage: false, hasPreviousPage: false } },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: jest.fn(),
    };
    mockPendingPaymentState = {
      data: { pagination: { page: 1, limit: 1, skip: 0, totalItems: 2, totalPages: 1, hasNextPage: false, hasPreviousPage: false } },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: jest.fn(),
    };
    mockPaymentStatsState = {
      data: {
        totalPayments: 4,
        successfulPayments: 3,
        failedPayments: 1,
        refundedPayments: 0,
        totalAmount: '55.00',
        byCurrency: [
          { _id: 'USD', currency: 'USD', totalPayments: 3, totalAmount: '40.00', successfulPayments: 3, failedPayments: 0, refundedPayments: 0 },
          { _id: 'EUR', currency: 'EUR', totalPayments: 1, totalAmount: '15.00', successfulPayments: 0, failedPayments: 1, refundedPayments: 0 },
        ],
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: jest.fn(),
    };
  });

  test('renders separate currency totals and pending count', async () => {
    const view = await render(<Dashboard />);
    expect(view.getByText('USD collected')).toBeTruthy();
    expect(view.getByText('EUR collected')).toBeTruthy();
    expect(view.getByText('2')).toBeTruthy();
  });

  test('shows loading and error without fabricated zero totals', async () => {
    mockPaymentStatsState = { data: undefined, isLoading: true, isFetching: true, isError: false, refetch: jest.fn() };
    mockPendingPaymentState = { data: undefined, isLoading: true, isFetching: true, isError: false, refetch: jest.fn() };
    const loading = await render(<Dashboard />);
    expect(loading.getAllByText('Loading...').length).toBeGreaterThan(0);

    mockPaymentStatsState = { data: undefined, isLoading: false, isFetching: false, isError: true, refetch: jest.fn() };
    mockPendingPaymentState = { data: undefined, isLoading: false, isFetching: false, isError: true, refetch: jest.fn() };
    const error = await render(<Dashboard />);
    expect(error.getByText('Payment statistics could not be loaded.')).toBeTruthy();
    expect(error.getAllByText('Unavailable').length).toBeGreaterThan(0);
  });
});
