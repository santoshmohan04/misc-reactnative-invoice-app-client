import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockPaymentNavigate = jest.fn();
const mockManualNavigate = jest.fn();
const mockInvoiceNavigate = jest.fn();
const mockAllRefetch = jest.fn();
const mockStatusRefetch = jest.fn();
const mockStatsRefetch = jest.fn();
const mockPendingRefetch = jest.fn();

let mockAllState: Record<string, unknown>;
let mockStatusState: Record<string, unknown>;
let mockStatsState: Record<string, unknown>;
let mockPendingState: Record<string, unknown>;

jest.mock('@react-navigation/native', () => ({
  useRoute: () => ({ params: { paymentId: 'pay-1', invoiceId: 'inv-1' } }),
  useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn(), dispatch: jest.fn(), addListener: () => jest.fn() }),
}));

jest.mock('../../../src/components/MainPageHeader', () => {
  const React = require('react');
  const { Pressable, Text, View } = require('react-native');
  return {
    __esModule: true,
    default: ({ title, onRefresh }: { title: string; onRefresh?: () => void }) =>
      React.createElement(View, null,
        React.createElement(Text, null, title),
        onRefresh ? React.createElement(Pressable, { accessibilityLabel: 'Refresh payments', onPress: onRefresh },
          React.createElement(Text, null, 'Refresh')) : null,
      ),
  };
});

jest.mock('../../../src/components/InnerPageHeader', () => {
  const React = require('react');
  const { Text, View } = require('react-native');
  return {
    __esModule: true,
    default: ({ title }: { title: string }) => React.createElement(View, null, React.createElement(Text, null, title)),
  };
});

jest.mock('../../../src/utils/NavigationService', () => ({
  Actions: {
    paymentDetails: (params: unknown) => mockPaymentNavigate(params),
    manualPayment: (params?: unknown) => mockManualNavigate(params),
    invoiceDetails: (params: unknown) => mockInvoiceNavigate(params),
  },
}));

jest.mock('../../../src/store/apis/dataApi', () => ({
  useGetPaymentsQuery: jest.fn((args: unknown, options?: { skip?: boolean }) => ({
    ...mockAllState,
    args,
    skip: options?.skip,
  })),
  useGetPaymentsByStatusQuery: jest.fn((args: unknown, options?: { skip?: boolean }) => (
    args && typeof args === 'object' && 'status' in args && args.status === 'pending' && 'limit' in args && args.limit === 1
      ? { ...mockPendingState, args, skip: options?.skip }
      : { ...mockStatusState, args, skip: options?.skip }
  )),
  useGetPaymentStatisticsQuery: jest.fn(() => ({
    ...mockStatsState,
    refetch: mockStatsRefetch,
  })),
  useGetPaymentQuery: jest.fn(() => ({
    data: null,
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
  })),
  useGetInvoiceQuery: jest.fn(() => ({
    data: {
      _id: 'inv-1',
      number: 'INV-000001',
      status: 'issued',
      currency: 'USD',
      currencyPrecision: 2,
      amount_due: '75.00',
    },
    isLoading: false,
    isError: false,
  })),
  useGetInvoicesQuery: jest.fn(() => ({ data: { invoices: [] }, isLoading: false, isFetching: false, isError: false })),
  useCreatePaymentMutation: jest.fn(() => [jest.fn(), { isLoading: false }]),
}));

import Payments from '../../../src/pages/payments/Payments';
import PaymentDetails from '../../../src/pages/payments/PaymentDetails';
import ManualPayment from '../../../src/pages/payments/ManualPayment';
import { useGetPaymentsQuery, useGetPaymentsByStatusQuery, useGetPaymentQuery } from '../../../src/store/apis/dataApi';

const basePayment = {
  _id: 'pay-1',
  invoice: { _id: 'inv-1', number: 'INV-000001', currency: 'USD', customer: { name: 'Acme' } },
  amount: '25.50',
  amount_paid: '25.50',
  amount_due: '74.50',
  currency: 'USD',
  method: 'bank_transfer',
  status: 'completed',
  createdAt: '2026-12-01T00:00:00.000Z',
  paid_on: '2026-12-02T00:00:00.000Z',
};

describe('PaymentManagement runtime behavior', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAllState = {
      data: undefined,
      currentData: undefined,
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: mockAllRefetch,
    };
    mockStatusState = {
      data: undefined,
      currentData: undefined,
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: mockStatusRefetch,
    };
    mockStatsState = {
      data: {
        totalPayments: 3,
        successfulPayments: 2,
        failedPayments: 1,
        refundedPayments: 0,
        totalAmount: '125.50',
        byCurrency: [{ _id: 'USD', currency: 'USD', totalPayments: 3, totalAmount: '125.50', successfulPayments: 2, failedPayments: 1, refundedPayments: 0 }],
      },
      isLoading: false,
      isFetching: false,
      isError: false,
    };
    mockPendingState = {
      data: { payments: [], pagination: { page: 1, limit: 1, skip: 0, totalItems: 1, totalPages: 1, hasNextPage: false, hasPreviousPage: false } },
      currentData: undefined,
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: mockPendingRefetch,
    };
  });

  test('shows initial loading and avoids inactive all/status queries', async () => {
    mockAllState.isLoading = true;
    const view = await render(<Payments />);
    expect(view.getByLabelText('Loading payments...')).toBeTruthy();
    expect(useGetPaymentsQuery).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, limit: 25 }),
      { skip: false },
    );
    expect(useGetPaymentsByStatusQuery).toHaveBeenCalled();
  });

  test('renders payment and navigates to details', async () => {
    mockAllState.currentData = {
      payments: [basePayment],
      pagination: { page: 1, limit: 25, skip: 0, totalItems: 1, totalPages: 1, hasNextPage: false, hasPreviousPage: false },
    };
    mockAllState.data = mockAllState.currentData;
    const view = await render(<Payments />);
    expect(view.getByText('INV-000001')).toBeTruthy();
    expect(view.getByText('Acme')).toBeTruthy();
    fireEvent.press(view.getByLabelText('Open payment pay-1'));
    expect(mockPaymentNavigate).toHaveBeenCalledWith({ paymentId: 'pay-1' });
  });

  test('renders empty, API error, retry and refresh states', async () => {
    mockAllState.currentData = { payments: [], pagination: { page: 1, limit: 25, skip: 0, totalItems: 0, totalPages: 0, hasNextPage: false, hasPreviousPage: false } };
    mockAllState.data = mockAllState.currentData;
    const view = await render(<Payments />);
    expect(view.getByText('No payments')).toBeTruthy();

    mockAllState.isError = true;
    mockAllState.currentData = undefined;
    mockAllState.data = undefined;
    const errorView = await render(<Payments />);
    expect(errorView.getByText('Payments could not be loaded')).toBeTruthy();
    expect(errorView.queryByText('No payments')).toBeNull();
    fireEvent.press(errorView.getByText('Retry'));
    expect(mockAllRefetch).toHaveBeenCalled();
  });

  test('shows a filter-specific empty state with a clear-filter action', async () => {
    mockStatusState.currentData = {
      payments: [],
      pagination: { page: 1, limit: 25, skip: 0, totalItems: 0, totalPages: 0, hasNextPage: false, hasPreviousPage: false },
    };
    const view = await render(<Payments />);
    fireEvent(view.getByLabelText('Payment status'), 'valueChange', 'failed');
    await waitFor(() => expect(view.getByText('No failed payments')).toBeTruthy());
    expect(view.queryByText('Record payment')).toBeNull();

    fireEvent.press(view.getByText('Show all payments'));
    await waitFor(() => expect(view.getByText('No payments')).toBeTruthy());
    expect(view.getByText('Record payment')).toBeTruthy();
  });

  test('uses only active status query and resets filter pagination', async () => {
    mockAllState.currentData = { payments: [basePayment], pagination: { page: 3, limit: 25, skip: 50, totalItems: 100, totalPages: 4, hasNextPage: false, hasPreviousPage: true } };
    mockAllState.data = mockAllState.currentData;
    const view = await render(<Payments />);
    const picker = view.getByLabelText('Payment status');
    fireEvent(picker, 'valueChange', 'pending');
    await waitFor(() => {
      expect(useGetPaymentsByStatusQuery).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'pending', page: 1, limit: 25 }),
        { skip: false },
      );
    });
  });

  test('shows loading and unavailable statistics instead of fabricated totals', async () => {
    mockStatsState.isLoading = true;
    mockStatsState.data = undefined;
    const view = await render(<Payments />);
    expect(view.getAllByText('Loading...').length).toBeGreaterThan(0);

    mockStatsState.isLoading = false;
    mockStatsState.isError = true;
    mockStatsState.data = undefined;
    const errorView = await render(<Payments />);
    expect(errorView.getAllByText('Unavailable').length).toBeGreaterThan(0);
    fireEvent.press(errorView.getByText('Retry statistics'));
    expect(mockStatsRefetch).toHaveBeenCalled();
  });
});

describe('PaymentDetails runtime behavior', () => {
  test('shows loading, error, successful rendering and missing invoice gracefully', async () => {
    (useGetPaymentQuery as jest.Mock).mockReturnValueOnce({
      data: undefined,
      isLoading: true,
      isError: false,
      refetch: jest.fn(),
    });
    const loading = await render(<PaymentDetails />);
    expect(loading.getByLabelText('Loading payment')).toBeTruthy();

    (useGetPaymentQuery as jest.Mock).mockReturnValueOnce({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: jest.fn(),
    });
    const error = await render(<PaymentDetails />);
    expect(error.getByText('Payment unavailable')).toBeTruthy();

    (useGetPaymentQuery as jest.Mock).mockReturnValueOnce({
      data: { ...basePayment, invoice: 'inv-1', customer: undefined },
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    });
    const view = await render(<PaymentDetails />);
    expect(view.getByText('$25.50')).toBeTruthy();
    expect(view.getByText('Customer')).toBeTruthy();
  });
});

describe('Manual payment runtime behavior', () => {
  test('shows precision validation, outstanding warning and supported method selectors', async () => {
    const view = await render(<ManualPayment />);
    fireEvent.changeText(view.getByLabelText('Amount, required'), '10.123');
    await waitFor(() => expect(view.getByText(/2 decimal places/)).toBeTruthy());
    fireEvent.changeText(view.getByLabelText('Amount, required'), '76.00');
    await waitFor(() => expect(view.getByText(/greater than the displayed outstanding balance/)).toBeTruthy());
    expect(view.getByLabelText('Payment method')).toBeTruthy();
  });
});
