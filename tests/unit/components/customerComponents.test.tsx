import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { CustomerSearchBar } from '../../../src/features/customers/components/CustomerSearchBar';
import { CustomerListItem } from '../../../src/features/customers/components/CustomerListItem';

describe('customer list components', () => {
  test('search input exposes clear action and calls callbacks', async () => {
    const onChange = jest.fn();
    const onClear = jest.fn();
    const view = await render(
      <CustomerSearchBar value="Acme" onChange={onChange} onClear={onClear} />,
    );
    await fireEvent.changeText(view.getByLabelText('Search customers'), 'Ada');
    expect(onChange).toHaveBeenCalledWith('Ada');
    await fireEvent.press(view.getByLabelText('Clear customer search'));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  test('customer card renders name, contact details, address and initials', async () => {
    const onEdit = jest.fn();
    const view = await render(
      <CustomerListItem
        customer={{
          name: 'Ada Lovelace',
          company: 'Analytical Engines',
          email: 'ada@example.com',
          phone: '+1 555 0100',
          addresses: ['12 Calculation Lane'],
          number_invoices: 2,
        }}
        onEdit={onEdit}
      />,
    );
    expect(view.getByText('Ada Lovelace')).toBeTruthy();
    expect(view.getByText('Analytical Engines')).toBeTruthy();
    expect(view.getByText('ada@example.com')).toBeTruthy();
    expect(view.getByText('+1 555 0100')).toBeTruthy();
    expect(view.getByText('12 Calculation Lane')).toBeTruthy();
    expect(view.getByText('AL')).toBeTruthy();
    expect(view.getByText('2 invoices')).toBeTruthy();
    await fireEvent.press(view.getByLabelText('Edit customer Ada Lovelace'));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  test('customer card handles missing optional fields', async () => {
    const view = await render(
      <CustomerListItem customer={{ name: 'Minimal Customer' }} onEdit={jest.fn()} />,
    );
    expect(view.getByText('Minimal Customer')).toBeTruthy();
    expect(view.queryByText('Email')).toBeNull();
    expect(view.queryByText('Call')).toBeNull();
  });

  test('email and call controls call valid native actions', async () => {
    const openUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const view = await render(
      <CustomerListItem
        customer={{ name: 'Ada Lovelace', email: 'ada@example.com', phone: '+1 555 0100' }}
        onEdit={jest.fn()}
      />,
    );
    await fireEvent.press(view.getByLabelText('Email Ada Lovelace'));
    await fireEvent.press(view.getByLabelText('Call Ada Lovelace'));
    expect(openUrl).toHaveBeenNthCalledWith(1, 'mailto:ada@example.com');
    expect(openUrl).toHaveBeenNthCalledWith(2, 'tel:+15550100');
    openUrl.mockRestore();
  });
});
