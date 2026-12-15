import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { User } from '../../../src/types';
import Profile from '../../../src/pages/Profile';
import Settings from '../../../src/pages/Settings';
import { ThemeProvider } from '../../../src/theme/ThemeProvider';

const mockNavigate = jest.fn();
const mockDispatch = jest.fn();
const mockRefetch = jest.fn();
const mockUpdateMutation = jest.fn();
const mockLogoutMutation = jest.fn();

let mockProfileResponse: { data?: User; isLoading: boolean; isError: boolean; refetch: jest.Mock };
let mockAuthUser: User | null;
let mockUpdateLoading: boolean;

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: mockNavigate,
    addListener: jest.fn(() => jest.fn()),
  }),
}));

jest.mock('../../../src/components/InnerPageHeader', () => {
  const ReactLocal = require('react');
  const { Text, View } = require('react-native');
  return {
    __esModule: true,
    default: ({ title }: { title: string }) =>
      ReactLocal.createElement(View, null, ReactLocal.createElement(Text, null, title)),
  };
});

jest.mock('../../../src/store/apis/authApi', () => ({
  useGetCurrentUserQuery: () => mockProfileResponse,
  useUpdateUserMutation: () => [mockUpdateMutation, { isLoading: mockUpdateLoading }],
  useLogoutUserMutation: () => [mockLogoutMutation],
}));

jest.mock('../../../src/store/hooks', () => ({
  useAuth: () => ({ user: mockAuthUser, refreshToken: null }),
  useAppDispatch: () => mockDispatch,
}));

jest.mock('@react-native-picker/picker', () => {
  const ReactLocal = require('react');
  const { Text, View } = require('react-native');
  const Picker = ({ children }: { children: React.ReactNode }) =>
    ReactLocal.createElement(View, null, children);
  Picker.Item = ({ label }: { label: string }) => ReactLocal.createElement(Text, null, label);
  return { Picker };
});

const profile: User = {
  _id: 'user-1',
  name: 'Alex Merchant',
  email: 'alex@example.com',
  company: 'Northwind Goods',
  phone: '+14155552671',
  address: '1 Market Street',
  base_currency: 'USD',
};

const withTheme = (screen: React.ReactElement) => render(<ThemeProvider>{screen}</ThemeProvider>);

describe('Profile and Settings runtime behavior', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthUser = profile;
    mockProfileResponse = {
      data: profile,
      isLoading: false,
      isError: false,
      refetch: mockRefetch,
    };
    mockUpdateLoading = false;
    mockUpdateMutation.mockReturnValue({
      unwrap: jest.fn().mockResolvedValue({}),
    });
    mockLogoutMutation.mockReturnValue({
      unwrap: jest.fn().mockResolvedValue({}),
    });
    (AsyncStorage.getItem as jest.Mock).mockResolvedValue(null);
    (AsyncStorage.setItem as jest.Mock).mockResolvedValue(undefined);
  });

  it('renders available profile details and a useful empty value for absent optional fields', async () => {
    mockProfileResponse.data = { ...profile, company: undefined, phone: undefined };
    const screen = await withTheme(<Profile />);

    expect(await screen.findByText('Alex Merchant')).toBeTruthy();
    expect(screen.getByText('alex@example.com')).toBeTruthy();
    expect(screen.getAllByText('Not provided')).toHaveLength(2);
    expect(screen.getByText('1 Market Street')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
    expect(mockNavigate).toHaveBeenCalledWith('settings');
  });

  it('validates profile fields and saves valid changes once', async () => {
    const unwrap = jest.fn().mockResolvedValue({});
    mockUpdateMutation.mockReturnValue({ unwrap });
    const screen = await withTheme(<Profile />);

    await screen.findByText('Alex Merchant');
    await fireEvent.press(screen.getByRole('button', { name: 'Edit profile' }));
    await fireEvent.changeText(screen.getByLabelText('Phone, required'), 'not a phone');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Enter a valid phone number')).toBeTruthy();
    expect(mockUpdateMutation).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Phone, required'), '+14155550000');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(unwrap).toHaveBeenCalledTimes(1));
    expect(mockUpdateMutation).toHaveBeenCalledWith({
      company: 'Northwind Goods',
      phone: '+14155550000',
      address: '1 Market Street',
      base_currency: 'USD',
    });
    expect(await screen.findByText('Business information')).toBeTruthy();
  });

  it('shows update errors and allows the user to retry', async () => {
    const unwrap = jest.fn()
      .mockRejectedValueOnce({ data: { message: 'Profile update failed' } })
      .mockResolvedValueOnce({});
    mockUpdateMutation.mockReturnValue({ unwrap });
    const screen = await withTheme(<Profile />);

    await screen.findByText('Alex Merchant');
    await fireEvent.press(screen.getByRole('button', { name: 'Edit profile' }));
    await fireEvent.changeText(screen.getByLabelText('Business name, required'), 'Contoso');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Profile update failed')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(unwrap).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Business information')).toBeTruthy();
  });

  it('retries profile loading after a query failure', async () => {
    mockProfileResponse = {
      isLoading: false,
      isError: true,
      refetch: mockRefetch,
    };
    const screen = await withTheme(<Profile />);

    expect(await screen.findByText('Your profile could not be refreshed.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it('shows a loading state when no cached profile is available', async () => {
    mockAuthUser = null;
    mockProfileResponse = {
      isLoading: true,
      isError: false,
      refetch: mockRefetch,
    };
    const screen = await withTheme(<Profile />);

    expect(await screen.findByLabelText('Loading profile')).toBeTruthy();
  });

  it('prevents duplicate profile update requests', async () => {
    let finishUpdate!: (value: unknown) => void;
    const unwrap = jest.fn(() => new Promise((resolve) => {
      finishUpdate = resolve;
    }));
    mockUpdateMutation.mockReturnValue({ unwrap });
    const screen = await withTheme(<Profile />);

    await screen.findByText('Alex Merchant');
    await fireEvent.press(screen.getByRole('button', { name: 'Edit profile' }));
    await fireEvent.changeText(screen.getByLabelText('Business name, required'), 'Contoso');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(unwrap).toHaveBeenCalledTimes(1));
    finishUpdate({});
    await screen.findByText('Business information');
  });

  it('confirms logout and reports when server logout fails', async () => {
    mockLogoutMutation.mockReturnValue({
      unwrap: jest.fn().mockRejectedValue(new Error('offline')),
    });
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const screen = await withTheme(<Profile />);

    await screen.findByText('Alex Merchant');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
    const confirmLogout = alertSpy.mock.calls[0][2]?.find((button) => button.text === 'Sign out');
    confirmLogout?.onPress?.();

    await waitFor(() => expect(alertSpy.mock.calls.some(([, message]) =>
      message === 'You were signed out on this device, but server logout could not be completed.',
    )).toBe(true));
    alertSpy.mockRestore();
  });

  it('persists theme preference changes made in Settings', async () => {
    const screen = await withTheme(<Settings />);

    await fireEvent.press(await screen.findByRole('radio', { name: 'Dark theme' }));

    await waitFor(() => expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      '@invoice-app/theme',
      'dark',
    ));
    expect(screen.getByRole('radio', { name: 'Dark theme' }).props.accessibilityState.checked).toBe(true);
  });

  it('keeps the previous theme and reports a persistence failure', async () => {
    (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error('storage unavailable'));
    const screen = await withTheme(<Settings />);

    await fireEvent.press(await screen.findByRole('radio', { name: 'Dark theme' }));

    expect(await screen.findByText('Theme preference could not be saved. Please try again.')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'System theme' }).props.accessibilityState.checked).toBe(true);
  });
});
