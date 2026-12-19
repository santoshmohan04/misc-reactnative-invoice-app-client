import React from 'react';
import { Alert, Text, View } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

let detailsParams: { invoiceId?: string } = { invoiceId: '507f1f77bcf86cd799439011' };
let previewParams: { invoiceId?: string } = { invoiceId: '507f1f77bcf86cd799439011' };
let mockRouteParams: { invoiceId?: string } = { invoiceId: '507f1f77bcf86cd799439011' };
const mockInvoiceUnwrap = jest.fn();
const mockLazyTrigger = jest.fn(() => ({ unwrap: mockInvoiceUnwrap }));
const mockPrint = jest.fn();
const mockDownload = jest.fn();
const mockPreviewNavigate = jest.fn();
const mockEditNavigate = jest.fn();
const mockStatusUnwrap = jest.fn();
const mockStatusMutation = jest.fn(() => ({ unwrap: mockStatusUnwrap }));
const mockSendUnwrap = jest.fn();
const mockSendMutation = jest.fn(() => ({ unwrap: mockSendUnwrap }));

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

jest.mock('../../../src/store/apis/dataApi', () => ({
  useLazyGetInvoiceQuery: () => [mockLazyTrigger],
  useUpdateInvoiceStatusMutation: () => [mockStatusMutation, { isLoading: false }],
  useSendInvoiceMutation: () => [mockSendMutation, { isLoading: false }],
  useGetInvoicePaymentsQuery: () => ({
    data: { payments: [], pagination: undefined },
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: jest.fn(),
  }),
}));

jest.mock('../../../src/features/invoices/hooks/useInvoiceExport', () => ({
  useInvoiceExport: () => ({
    print: mockPrint,
    downloadPdf: mockDownload,
  }),
}));

jest.mock('../../../src/utils/NavigationService', () => ({
  Actions: {
    invoicePdfPreview: (params: unknown) => mockPreviewNavigate(params),
    invoiceForm: (params: unknown) => mockEditNavigate(params),
    manualPayment: jest.fn(),
    paymentDetails: jest.fn(),
  },
}));

jest.mock('../../../src/utils/invoicePdf', () => ({
  generateInvoicePdfFile: jest.fn(),
  openInvoicePdf: jest.fn(),
  printInvoice: jest.fn(),
}));

jest.mock('../../../src/features/invoices/utils/invoiceDocument', () => ({
  buildInvoiceDocumentData: jest.fn(() => ({
    number: 'INV-000123',
    currency: 'USD',
    currencyPrecision: 2,
    merchant: {},
    customer: {},
    lines: [],
    subtotal: '0',
    discount: '0',
    taxableSubtotal: '0',
    tax: '0',
    total: '0',
  })),
}));

import InvoiceDetails from '../../../src/pages/invoices/InvoiceDetails';
import InvoicePdfPreview from '../../../src/pages/invoices/InvoicePdfPreview';
import { generateInvoicePdfFile, openInvoicePdf, printInvoice } from '../../../src/utils/invoicePdf';

const invoice = (status: 'draft' | 'issued' | 'paid' = 'draft') => ({
  _id: '507f1f77bcf86cd799439011',
  number: 'INV-000123',
  issued: '2026-12-01',
  due: '2026-12-31',
  status,
  currency: 'USD',
  currencyPrecision: 2,
  snapshot: {
    invoiceNumber: 'INV-000123',
    currency: 'USD',
    currencyPrecision: 2,
    customer: { name: 'Historical Customer', email: 'history@example.com' },
    items: [{
      itemId: '507f1f77bcf86cd799439012',
      name: 'Historical Service',
      description: 'Historical description',
      quantity: 2,
      unitPrice: '10.00',
      subtotal: '20.00',
      discount: '1.00',
      taxRateBps: 750,
      taxAmount: '1.43',
      total: '20.43',
    }],
    totals: {
      subtotal: '20.00',
      discount: '1.00',
      taxableSubtotal: '19.00',
      tax: '1.43',
      total: '20.43',
    },
  },
  items: [],
  total: '20.43',
});

describe('InvoiceDetails', () => {
  beforeEach(() => {
    detailsParams = { invoiceId: '507f1f77bcf86cd799439011' };
    previewParams = { invoiceId: '507f1f77bcf86cd799439011' };
    mockRouteParams = detailsParams;
    mockInvoiceUnwrap.mockReset();
    mockPrint.mockReset();
    mockDownload.mockReset();
    mockPreviewNavigate.mockReset();
    mockEditNavigate.mockReset();
    mockStatusUnwrap.mockReset();
    mockStatusMutation.mockClear();
    mockSendUnwrap.mockReset();
    mockSendMutation.mockClear();
  });

  test('renders loading, then historical details and PDF navigation', async () => {
    let resolveInvoice: ((value: ReturnType<typeof invoice>) => void) | undefined;
    mockInvoiceUnwrap.mockImplementationOnce(() => new Promise((resolve) => { resolveInvoice = resolve; }));
    const view = await render(<InvoiceDetails />);
    expect(view.getByLabelText('Loading invoice')).toBeTruthy();
    resolveInvoice?.(invoice());
    expect(await view.findByText('INV-000123')).toBeTruthy();
    expect(view.getByText('Historical Customer')).toBeTruthy();
    expect(view.getByText('Historical Service')).toBeTruthy();
    expect(view.getByText('Edit Invoice')).toBeTruthy();
    await fireEvent.press(view.getByText('Preview PDF'));
    expect(mockPreviewNavigate).toHaveBeenCalledWith({ invoiceId: '507f1f77bcf86cd799439011' });
  });

  test('hides edit action for issued invoices and exposes print/share', async () => {
    mockInvoiceUnwrap.mockResolvedValueOnce(invoice('issued'));
    const view = await render(<InvoiceDetails />);
    expect(await view.findByText('INV-000123')).toBeTruthy();
    expect(view.queryByText('Edit Invoice')).toBeNull();
    await fireEvent.press(view.getByLabelText('Print invoice'));
    await fireEvent.press(view.getByLabelText('Download or share PDF'));
    expect(mockPrint).toHaveBeenCalledTimes(1);
    expect(mockDownload).toHaveBeenCalledTimes(1);
  });

  test('shows missing identifier and retry error states', async () => {
    mockRouteParams = {};
    const view = await render(<InvoiceDetails />);
    expect(await view.findByText('Invoice unavailable')).toBeTruthy();
    expect(view.getByText('Retry')).toBeTruthy();
  });

  test('shows API error and retries successfully', async () => {
    mockInvoiceUnwrap
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(invoice());
    const view = await render(<InvoiceDetails />);
    expect(await view.findByText('Invoice unavailable')).toBeTruthy();
    await fireEvent.press(view.getByText('Retry'));
    expect(await view.findByText('INV-000123')).toBeTruthy();
  });

  test('confirms issue, refreshes authoritative detail and exposes manual payment after issuing', async () => {
    mockInvoiceUnwrap.mockResolvedValueOnce(invoice()).mockResolvedValueOnce(invoice('issued'));
    mockStatusUnwrap.mockResolvedValueOnce({ invoice: { status: 'issued' } });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const view = await render(<InvoiceDetails />);
    expect(await view.findByText('INV-000123')).toBeTruthy();
    await fireEvent.press(view.getByText('Issue invoice'));
    expect(mockStatusMutation).not.toHaveBeenCalled();
    const buttons = alert.mock.calls[0][2];
    await act(async () => { await buttons?.find((button) => button.text === 'Issue')?.onPress?.(); });
    await waitFor(() => expect(mockStatusMutation).toHaveBeenCalledWith({
      invoiceId: '507f1f77bcf86cd799439011', status: 'issued',
    }));
    expect(await view.findByText('Record payment')).toBeTruthy();
    expect(view.queryByText('Issue invoice')).toBeNull();
    alert.mockRestore();
  });

  test('shows a missing send payment explicitly', async () => {
    mockInvoiceUnwrap.mockResolvedValueOnce(invoice('issued'));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const view = await render(<InvoiceDetails />);
    expect(await view.findByText('INV-000123')).toBeTruthy();
    expect(view.getByLabelText('Send invoice').props.accessibilityState.disabled).toBe(true);
    expect(view.getByText(/A payment record is required/)).toBeTruthy();
    alert.mockRestore();
  });

  test('sends the existing payment reference after confirmation', async () => {
    const withPayment = { ...invoice('issued'), payment: { _id: 'payment-1' } };
    mockInvoiceUnwrap.mockResolvedValueOnce(withPayment);
    mockSendUnwrap.mockResolvedValueOnce({ delivery: { status: 'queued' } });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const available = await render(<InvoiceDetails />);
    expect(await available.findByText('INV-000123')).toBeTruthy();
    await fireEvent.press(available.getByLabelText('Send invoice'));
    const buttons = alert.mock.calls[0][2];
    await act(async () => { await buttons?.find((button) => button.text === 'Send')?.onPress?.(); });
    await waitFor(() => expect(mockSendMutation).toHaveBeenCalledWith({
      invoiceId: '507f1f77bcf86cd799439011', paymentId: 'payment-1', idempotencyKey: expect.any(String),
    }));
    alert.mockRestore();
  });

  test('keeps a failed issue editable and reports the backend error', async () => {
    mockInvoiceUnwrap.mockResolvedValueOnce(invoice());
    mockStatusUnwrap.mockRejectedValueOnce({ data: { message: 'Invoice status changed; reload and retry' } });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const view = await render(<InvoiceDetails />);
    expect(await view.findByText('INV-000123')).toBeTruthy();
    await fireEvent.press(view.getByText('Issue invoice'));
    const buttons = alert.mock.calls[0][2];
    await act(async () => { await buttons?.find((button) => button.text === 'Issue')?.onPress?.(); });
    expect(await view.findByText('Invoice status changed; reload and retry')).toBeTruthy();
    expect(view.getByText('Edit Invoice')).toBeTruthy();
    alert.mockRestore();
  });
});

describe('InvoicePdfPreview', () => {
  beforeEach(() => {
    previewParams = { invoiceId: '507f1f77bcf86cd799439011' };
    detailsParams = { invoiceId: '507f1f77bcf86cd799439011' };
    mockRouteParams = previewParams;
    mockInvoiceUnwrap.mockReset();
    (generateInvoicePdfFile as jest.Mock).mockReset();
    (openInvoicePdf as jest.Mock).mockReset();
    (printInvoice as jest.Mock).mockReset();
  });

  test('generates PDF once and opens or shares it', async () => {
    mockInvoiceUnwrap.mockResolvedValueOnce(invoice());
    (generateInvoicePdfFile as jest.Mock).mockResolvedValueOnce({
      uri: 'file:///cache/invoice-INV-000123.pdf',
      name: 'invoice-INV-000123.pdf',
    });
    (openInvoicePdf as jest.Mock).mockResolvedValueOnce(true);
    const view = await render(<InvoicePdfPreview />);
    expect(await view.findByText('PDF ready')).toBeTruthy();
    expect(generateInvoicePdfFile).toHaveBeenCalledTimes(1);
    await fireEvent.press(view.getByText('Open or Share PDF'));
    expect(openInvoicePdf).toHaveBeenCalledWith('file:///cache/invoice-INV-000123.pdf');
  });

  test('does not regenerate on rerender with the same route and invoice', async () => {
    mockInvoiceUnwrap.mockResolvedValueOnce(invoice());
    (generateInvoicePdfFile as jest.Mock).mockResolvedValueOnce({
      uri: 'file:///cache/invoice-INV-000123.pdf',
      name: 'invoice-INV-000123.pdf',
    });
    const view = await render(<InvoicePdfPreview />);
    expect(await view.findByText('PDF ready')).toBeTruthy();
    view.rerender(<InvoicePdfPreview />);
    await waitFor(() => expect(generateInvoicePdfFile).toHaveBeenCalledTimes(1));
  });

  test('shows missing invoice identifier state', async () => {
    mockRouteParams = {};
    const view = await render(<InvoicePdfPreview />);
    expect(await view.findByText('PDF unavailable')).toBeTruthy();
    expect(view.getByText('Invoice identifier is missing.')).toBeTruthy();
  });

  test('shows generation failure and retries successfully', async () => {
    mockInvoiceUnwrap.mockResolvedValueOnce(invoice());
    (generateInvoicePdfFile as jest.Mock)
      .mockRejectedValueOnce(new Error('generation failed'))
      .mockResolvedValueOnce({
        uri: 'file:///cache/invoice-INV-000123.pdf',
        name: 'invoice-INV-000123.pdf',
      });
    const view = await render(<InvoicePdfPreview />);
    expect(await view.findByText('PDF unavailable')).toBeTruthy();
    await fireEvent.press(view.getByText('Retry'));
    expect(await view.findByText('PDF ready')).toBeTruthy();
    expect(generateInvoicePdfFile).toHaveBeenCalledTimes(2);
  });

  test('prints the generated invoice document', async () => {
    mockInvoiceUnwrap.mockResolvedValueOnce(invoice());
    (generateInvoicePdfFile as jest.Mock).mockResolvedValueOnce({
      uri: 'file:///cache/invoice-INV-000123.pdf',
      name: 'invoice-INV-000123.pdf',
    });
    (printInvoice as jest.Mock).mockResolvedValueOnce(undefined);
    const view = await render(<InvoicePdfPreview />);
    expect(await view.findByText('PDF ready')).toBeTruthy();
    await fireEvent.press(view.getByText('Print'));
    await waitFor(() => expect(printInvoice).toHaveBeenCalledTimes(1));
  });
});
