import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockGoBack = jest.fn();
const mockUnwrap = jest.fn(() => Promise.resolve({}));
const mockUpsert = jest.fn(() => ({ unwrap: mockUnwrap }));
let mockCustomer: {
  _id?: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  addresses?: string[];
} | null = null;

jest.mock('@react-navigation/native', () => ({
  createNavigationContainerRef: () => ({
    isReady: () => false,
    canGoBack: () => false,
    goBack: jest.fn(),
  }),
  StackActions: {
    replace: jest.fn(),
  },
  useNavigation: () => ({
    addListener: () => jest.fn(),
    goBack: mockGoBack,
    dispatch: jest.fn(),
  }),
  useRoute: () => ({ params: { customer: mockCustomer } }),
}));

jest.mock('../../../src/store/apis/dataApi', () => ({
  useUpsertCustomerMutation: () => [mockUpsert, { isLoading: false }],
}));

jest.mock('../../../src/shared/errors/apiErrorHandler', () => ({
  showSuccessToast: jest.fn(),
}));

import CustomerForm from '../../../src/pages/form-pages/CustomerForm';

describe('CustomerForm', () => {
  beforeEach(() => {
    mockCustomer = null;
    mockGoBack.mockClear();
    mockUnwrap.mockClear();
    mockUpsert.mockClear();
  });

  test('shows required validation errors and does not submit incomplete values', async () => {
    const view = await render(<CustomerForm />);
    await fireEvent.press(view.getByLabelText('Create Customer'));
    expect(await view.findByText('Customer name is required')).toBeTruthy();
    expect(view.getByText('Email is required')).toBeTruthy();
    expect(view.getByText('Phone number is required')).toBeTruthy();
    expect(view.getByText('Address is required')).toBeTruthy();
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  test('prepopulates an existing customer and sends addresses for an update', async () => {
    mockCustomer = {
      _id: 'customer-1',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      phone: '+15550100',
      addresses: ['12 Calculation Lane'],
    };
    const view = await render(<CustomerForm />);
    expect(view.getByLabelText('Customer name, required').props.value).toBe('Ada Lovelace');
    expect(view.getByLabelText('Email, required').props.value).toBe('ada@example.com');
    await fireEvent.changeText(view.getByLabelText('Address, required'), '12 Calculation Lane');
    await fireEvent.press(view.getByLabelText('Save Changes'));

    await waitFor(() => {
      expect(mockUpsert).toHaveBeenCalledWith({
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        phone: '+15550100',
        addresses: ['12 Calculation Lane'],
        _id: 'customer-1',
      });
    });
  });
});
