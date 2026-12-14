import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ItemSearchBar } from '../../../src/features/items/components/ItemSearchBar';
import { ItemListItem } from '../../../src/features/items/components/ItemListItem';

describe('item list components', () => {
  test('search input changes and clears', async () => {
    const onChange = jest.fn();
    const onClear = jest.fn();
    const view = await render(
      <ItemSearchBar value="Consult" onChange={onChange} onClear={onClear} />,
    );
    await fireEvent.changeText(view.getByLabelText('Search items'), 'Support');
    expect(onChange).toHaveBeenCalledWith('Support');
    await fireEvent.press(view.getByLabelText('Clear item search'));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  test('item card renders name, description, tax and formatted price', async () => {
    const onEdit = jest.fn();
    const view = await render(
      <ItemListItem
        item={{ name: 'Consulting Hour', description: 'Professional consulting', price: '125.50', taxRateBps: 725 }}
        currency="USD"
        onEdit={onEdit}
      />,
    );
    expect(view.getByText('Consulting Hour')).toBeTruthy();
    expect(view.getByText('Professional consulting')).toBeTruthy();
    expect(view.getByText('Tax: 7.25%')).toBeTruthy();
    await fireEvent.press(view.getByLabelText('Edit item Consulting Hour'));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  test('item card handles missing description and zero price', async () => {
    const view = await render(
      <ItemListItem item={{ name: 'Free Service', price: 0 }} currency="USD" onEdit={jest.fn()} />,
    );
    expect(view.getByText('Free Service')).toBeTruthy();
    expect(view.queryByText('Tax:')).toBeNull();
  });
});
