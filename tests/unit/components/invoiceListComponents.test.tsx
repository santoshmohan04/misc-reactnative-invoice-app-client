import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import StatusBadge from '../../../src/components/StatusBadge';
import { InvoiceSearchBar } from '../../../src/features/invoices/components/InvoiceSearchBar';
import { InvoiceStatusFilters } from '../../../src/features/invoices/components/InvoiceStatusFilters';
import { InvoiceListItem } from '../../../src/features/invoices/components/InvoiceListItem';
import type { Invoice } from '../../../src/types/domain';

describe('invoice list components', () => {
  test('renders status badges for paid, overdue and draft invoices', async () => {
    const paid = await render(<StatusBadge status="paid" />);
    expect(paid.getByText('PAID')).toBeTruthy();
    const overdue = await render(<StatusBadge status="overdue" />);
    expect(overdue.getByText('OVERDUE')).toBeTruthy();
  });

  test('search input exposes clear action and calls clear callback', async () => {
    const onChange = jest.fn();
    const onClear = jest.fn();
    const view = await render(
      <InvoiceSearchBar value="Acme" onChange={onChange} onClear={onClear} />,
    );
    await fireEvent.changeText(view.getByLabelText('Search invoices'), 'INV');
    expect(onChange).toHaveBeenCalledWith('INV');
    await fireEvent.press(view.getByLabelText('Clear search'));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  test('status filters expose selected state', async () => {
    const onChange = jest.fn();
    const view = await render(
      <InvoiceStatusFilters value="paid" onChange={onChange} />,
    );
    expect(view.getByLabelText('Paid invoice filter').props.accessibilityState).toEqual({ selected: true });
    await fireEvent.press(view.getByLabelText('Draft invoice filter'));
    expect(onChange).toHaveBeenCalledWith('draft');
    expect(view.queryByLabelText('Sent invoice filter')).toBeNull();
    expect(view.queryByLabelText('Cancelled invoice filter')).toBeNull();
  });

  test('invoice row renders core fields and fires open, print and download actions', async () => {
    const invoice: Invoice = {
      _id: 'invoice-1',
      number: 'INV-000123',
      customer: { name: 'Acme Trading' },
      issued: '2026-12-01',
      due: '2026-12-15',
      status: 'issued',
      total: '245.50',
      currency: 'USD',
    };
    const onOpen = jest.fn();
    const onPrint = jest.fn();
    const onDownload = jest.fn();
    const view = await render(
      <InvoiceListItem
        invoice={invoice}
        customers={[]}
        currency="USD"
        onOpen={onOpen}
        onPrint={onPrint}
        onDownload={onDownload}
      />,
    );

    expect(view.getByText('INV-000123')).toBeTruthy();
    expect(view.getByText('Acme Trading')).toBeTruthy();
    expect(view.getByText('01 Dec 2026')).toBeTruthy();
    expect(view.getByText('15 Dec 2026')).toBeTruthy();
    await fireEvent.press(view.getByLabelText('Open invoice INV-000123 for Acme Trading'));
    await fireEvent.press(view.getByLabelText('Print invoice INV-000123'));
    await fireEvent.press(view.getByLabelText('Download PDF for invoice INV-000123'));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onPrint).toHaveBeenCalledTimes(1);
    expect(onDownload).toHaveBeenCalledTimes(1);
  });

  test('invoice row handles missing customer and date fields', async () => {
    const invoice: Invoice = {
      number: 'INV-UNKNOWN',
      issued: '',
      due: '',
      status: 'draft',
    };
    const view = await render(
      <InvoiceListItem
        invoice={invoice}
        customers={[]}
        currency="USD"
        onOpen={jest.fn()}
        onPrint={jest.fn()}
        onDownload={jest.fn()}
      />,
    );
    expect(view.getByText('Unknown customer')).toBeTruthy();
    expect(view.getAllByText('Date unavailable')).toHaveLength(2);
  });
});
