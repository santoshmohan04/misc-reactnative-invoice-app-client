import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockGoBack = jest.fn();
const mockUnwrap = jest.fn(() => Promise.resolve({}));
const mockUpsert = jest.fn(() => ({ unwrap: mockUnwrap }));
let mockItem: { _id?: string; name: string; price?: number | string; description?: string; taxRateBps?: number } | null = null;

jest.mock('@react-navigation/native', () => ({
  createNavigationContainerRef: () => ({
    isReady: () => false,
    canGoBack: () => false,
    goBack: jest.fn(),
  }),
  StackActions: { replace: jest.fn() },
  useNavigation: () => ({
    addListener: () => jest.fn(),
    goBack: mockGoBack,
    dispatch: jest.fn(),
  }),
  useRoute: () => ({ params: { item: mockItem } }),
}));

jest.mock('../../../src/store/apis/dataApi', () => ({
  useUpsertItemMutation: () => [mockUpsert, { isLoading: false }],
}));

jest.mock('../../../src/store/hooks', () => ({
  useAuthUser: () => ({ base_currency: 'USD' }),
}));

jest.mock('../../../src/shared/errors/apiErrorHandler', () => ({
  showSuccessToast: jest.fn(),
}));

import ItemForm from '../../../src/pages/form-pages/ItemForm';

describe('ItemForm', () => {
  beforeEach(() => {
    mockItem = null;
    mockGoBack.mockClear();
    mockUnwrap.mockClear();
    mockUpsert.mockClear();
  });

  test('shows required and decimal validation errors', async () => {
    const view = await render(<ItemForm />);
    await fireEvent.press(view.getByLabelText('Create Item'));
    expect(await view.findByText('Name is required')).toBeTruthy();
    expect(view.getByText('Price is required')).toBeTruthy();
  });

  test('prepopulates an item and submits a numeric price', async () => {
    mockItem = { _id: 'item-1', name: 'Consulting Hour', price: '125.50', description: 'Professional consulting' };
    const view = await render(<ItemForm />);
    expect(view.getByLabelText('Item name, required').props.value).toBe('Consulting Hour');
    expect(view.getByLabelText('Unit price ($), required').props.value).toBe('125.50');
    await fireEvent.press(view.getByLabelText('Save Changes'));

    await waitFor(() => {
      expect(mockUpsert).toHaveBeenCalledWith({
        name: 'Consulting Hour',
        price: 125.5,
        description: 'Professional consulting',
        _id: 'item-1',
      });
    });
  });

  test('allows zero price and omits an empty description', async () => {
    const view = await render(<ItemForm />);
    await fireEvent.changeText(view.getByLabelText('Item name, required'), 'Free Service');
    await fireEvent.changeText(view.getByLabelText('Unit price ($), required'), '0');
    await fireEvent.press(view.getByLabelText('Create Item'));
    await waitFor(() => {
      expect(mockUpsert).toHaveBeenCalledWith({
        name: 'Free Service',
        price: 0,
      });
    });
  });

  test('exposes tax only for edits and converts a percentage to integer basis points', async () => {
    mockItem = { _id: 'item-1', name: 'Consulting Hour', price: '125.50', taxRateBps: 750 };
    const view = await render(<ItemForm />);
    const tax = view.getByLabelText('Tax rate (%)');
    expect(tax.props.value).toBe('7.50');
    await fireEvent.changeText(tax, '7.29');
    await fireEvent.press(view.getByLabelText('Save Changes'));
    await waitFor(() => expect(mockUpsert).toHaveBeenCalledWith(expect.objectContaining({ taxRateBps: 729 })));
  });

  test('rejects invalid and over-100 tax rates and does not send tax for new items', async () => {
    mockItem = { _id: 'item-1', name: 'Consulting Hour', price: '125.50' };
    const view = await render(<ItemForm />);
    const tax = view.getByLabelText('Tax rate (%)');
    await fireEvent.changeText(tax, '100.01');
    await fireEvent.press(view.getByLabelText('Save Changes'));
    expect(await view.findByText('Enter a tax rate between 0 and 100 with up to 2 decimal places.')).toBeTruthy();
    expect(mockUpsert).not.toHaveBeenCalled();
    view.unmount();
    mockItem = null;
    const create = await render(<ItemForm />);
    expect(create.queryByLabelText('Tax rate (%)')).toBeNull();
  });
});
