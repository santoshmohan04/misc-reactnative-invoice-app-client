import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { TamaguiProvider } from 'tamagui';
import tamaguiConfig from '../../../tamagui.config';

const mockNavigate = jest.fn();
const mockDispatch = jest.fn();
const mockLoginTrigger = jest.fn();

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
}));

jest.mock('@store/hooks', () => ({
  useAppDispatch: () => mockDispatch,
  useAuth: () => ({ isAuthenticated: false, error: null }),
}));

jest.mock('@store/apis/authApi', () => ({
  useLoginMutation: () => [mockLoginTrigger, { isLoading: false, error: null }],
}));

import Login from '../../../src/pages/authentication/Login';

const renderLogin = () =>
  render(
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      <Login />
    </TamaguiProvider>,
  );

describe('Login screen', () => {
  beforeEach(() => {
    mockLoginTrigger.mockReturnValue({
      unwrap: () => Promise.resolve({ success: true }),
    });
  });

  it('renders Email, Password, Sign In, and navigation links', async () => {
    const { getByText, getByPlaceholderText } = await renderLogin();
    expect(getByText('Welcome Back')).toBeTruthy();
    expect(getByPlaceholderText('Email')).toBeTruthy();
    expect(getByPlaceholderText('Password')).toBeTruthy();
    expect(getByText('Sign In')).toBeTruthy();
    expect(getByText('Forgot Password?')).toBeTruthy();
    expect(getByText('Sign up')).toBeTruthy();
  });

  it('shows validation errors when submitting empty credentials', async () => {
    const { getByText } = await renderLogin();
    await fireEvent.press(getByText('Sign In'));

    await waitFor(() => {
      expect(getByText('Email is required')).toBeTruthy();
      expect(getByText('Password is required')).toBeTruthy();
    });
    expect(mockLoginTrigger).not.toHaveBeenCalled();
  });

  it('toggles password visibility with Show/Hide button', async () => {
    const { getByLabelText, getByPlaceholderText } = await renderLogin();
    const passwordInput = getByPlaceholderText('Password');

    expect(passwordInput.props.secureTextEntry).toBe(true);
    await fireEvent.press(getByLabelText('Show password'));
    expect(passwordInput.props.secureTextEntry).toBe(false);
    await fireEvent.press(getByLabelText('Hide password'));
    expect(passwordInput.props.secureTextEntry).toBe(true);
  });

  it('submits valid credentials and navigates to signup/forgot-password', async () => {
    const { getByText, getByPlaceholderText } = await renderLogin();

    await fireEvent.changeText(getByPlaceholderText('Email'), 'markrayn@gmail.com');
    await fireEvent.changeText(getByPlaceholderText('Password'), '06c01a1036');
    await fireEvent.press(getByText('Sign In'));

    await waitFor(() => {
      expect(mockLoginTrigger).toHaveBeenCalledWith({
        email: 'markrayn@gmail.com',
        password: '06c01a1036',
      });
    });

    await fireEvent.press(getByText('Forgot Password?'));
    expect(mockNavigate).toHaveBeenCalledWith('forgot-password');

    await fireEvent.press(getByText('Sign up'));
    expect(mockNavigate).toHaveBeenCalledWith('signup');
  });
});
