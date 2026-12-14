import React from 'react';
import { Alert, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { z } from 'zod';
import type { RootStackParamList } from '../../types';
import { useAppDispatch, useAuth } from '../../store/hooks';
import { logout } from '../../store/slices/authSlice';
import {
  useChangePasswordMutation,
  useConfirmPasswordResetMutation,
  useRequestPasswordResetMutation,
} from '../../store/apis/authApi';
import { passwordError, requestError } from './recoveryUtils';
import InnerPageHeader from '../../components/InnerPageHeader';
import { useAppTheme } from '../../theme/ThemeProvider';
import { spacing } from '../../theme/tokens';
import { AppScreen } from '../../shared/components/AppScreen';
import { AppCard } from '../../shared/components/AppCard';
import { AppTextInput } from '../../shared/components/AppTextInput';
import { AppPasswordInput } from '../../shared/components/AppPasswordInput';
import { AppButton } from '../../shared/components/AppButton';
import { AppErrorMessage } from '../../shared/components/AppErrorMessage';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

export const ResetTokenContext = React.createContext<{
  token: string | null;
  clear: () => void;
}>({ token: null, clear: () => undefined });

const RecoveryLayout: React.FC<React.PropsWithChildren<{
  title: string;
  subtitle: string;
  hasHeader?: boolean;
}>> = ({ title, subtitle, children }) => {
  const { colors } = useAppTheme();
  return (
    <AppScreen scrollProps={{ contentContainerStyle: { justifyContent: 'flex-start' } }}>
      <AppCard>
        <Text style={{ fontSize: 28, lineHeight: 34, fontWeight: '700', color: colors.textPrimary, textAlign: 'center', marginBottom: 6 }}>
          {title}
        </Text>
        <Text style={{ fontSize: 14, color: colors.textSecondary, textAlign: 'center', marginBottom: spacing.lg }}>
          {subtitle}
        </Text>
        {children}
      </AppCard>
    </AppScreen>
  );
};

export const ForgotPassword: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { colors } = useAppTheme();
  const [email, setEmail] = React.useState('');
  const [message, setMessage] = React.useState('');
  const [error, setError] = React.useState('');
  const pending = React.useRef(false);
  const [request, { isLoading }] = useRequestPasswordResetMutation();

  const submit = async () => {
    if (pending.current) return;
    const normalized = email.trim().toLowerCase();
    if (!z.string().email().safeParse(normalized).success) {
      setError(normalized ? 'Enter a valid email address.' : 'Email is required.');
      return;
    }
    pending.current = true;
    setError('');
    setMessage('');
    try {
      const result = await request({ email: normalized }).unwrap();
      setMessage(result.message);
    } catch (failure) {
      setError(requestError(failure, 'forgot'));
    } finally {
      pending.current = false;
    }
  };

  return (
    <RecoveryLayout title="Forgot Password" subtitle="Enter your email to receive reset instructions.">
      <AppTextInput
        label="Email"
        required
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="emailAddress"
        placeholder="you@example.com"
        returnKeyType="send"
        onSubmitEditing={() => { void submit(); }}
        error={error && !message ? undefined : undefined}
      />
      <AppErrorMessage message={error || null} />
      {message ? (
        <Text accessibilityRole="alert" style={{ color: colors.success, fontSize: 14, textAlign: 'center', marginBottom: spacing.md }}>
          {message}
        </Text>
      ) : null}
      <AppButton title="Send Reset Instructions" loading={isLoading} onPress={() => { void submit(); }} />
      <AppButton
        title="Back to Login"
        variant="ghost"
        onPress={() => navigation.navigate('login')}
      />
    </RecoveryLayout>
  );
};

export const ResetPassword: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const dispatch = useAppDispatch();
  const { isAuthenticated } = useAuth();
  const { token, clear } = React.useContext(ResetTokenContext);
  React.useEffect(() => () => clear(), [clear]);
  const [password, setPassword] = React.useState('');
  const [confirm, setConfirm] = React.useState('');
  const [error, setError] = React.useState('');
  const pending = React.useRef(false);
  const [reset, { isLoading }] = useConfirmPasswordResetMutation();

  const back = () => {
    clear();
    if (isAuthenticated) dispatch(logout());
    else navigation.reset({ index: 0, routes: [{ name: 'login' }] });
  };

  const submit = async () => {
    if (pending.current) return;
    if (!token) { setError('This link is missing or invalid. Please request a new one.'); return; }
    const validation = passwordError(password);
    if (validation) { setError(validation); return; }
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    pending.current = true;
    setError('');
    try {
      await reset({ token, password, confirmPassword: confirm }).unwrap();
      clear();
      setPassword('');
      setConfirm('');
      if (!isAuthenticated) navigation.reset({ index: 0, routes: [{ name: 'login' }] });
      dispatch(logout());
      Alert.alert('Password reset', 'Your password has been reset. Please sign in.');
    } catch (failure) {
      setError(requestError(failure, 'reset'));
    } finally {
      pending.current = false;
    }
  };

  return (
    <RecoveryLayout title="Reset Password" subtitle="Choose a new password.">
      {!token ? <AppErrorMessage message="This link is missing or invalid. Please request a new one." /> : null}
      <AppPasswordInput label="New password" required value={password} onChangeText={setPassword}
        textContentType="newPassword" />
      <AppPasswordInput label="Confirm password" required value={confirm} onChangeText={setConfirm}
        textContentType="newPassword" />
      <AppErrorMessage message={error || null} />
      <AppButton title="Reset Password" disabled={!token} loading={isLoading} onPress={() => { void submit(); }} />
      <AppButton title="Back to Login" variant="ghost" onPress={back} />
    </RecoveryLayout>
  );
};

export const ChangePassword: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const { colors } = useAppTheme();
  const [current, setCurrent] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [confirm, setConfirm] = React.useState('');
  const [error, setError] = React.useState('');
  const pending = React.useRef(false);
  const [change, { isLoading }] = useChangePasswordMutation();

  const submit = async () => {
    if (pending.current) return;
    if (!current || current.length > 128) { setError('Enter your current password (up to 128 characters).'); return; }
    const validation = passwordError(password);
    if (validation) { setError(validation); return; }
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    if (!user?.email) { setError('Your account email is unavailable. Please sign in again.'); return; }
    pending.current = true;
    setError('');
    try {
      await change({ email: user.email, currentPassword: current, newPassword: password, confirmPassword: confirm }).unwrap();
      setCurrent('');
      setPassword('');
      setConfirm('');
      dispatch(logout());
      Alert.alert('Password changed', 'Your sessions were signed out. Please sign in again.');
    } catch (failure) {
      setError(requestError(failure, 'change'));
    } finally {
      pending.current = false;
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <InnerPageHeader title="Change Password" />
      <AppScreen scrollProps={{ contentContainerStyle: { justifyContent: 'flex-start' } }}>
        <AppCard>
          <Text style={{ fontSize: 14, color: colors.textSecondary, marginBottom: spacing.lg, textAlign: 'center' }}>
            All sessions will be signed out after changing your password.
          </Text>
          <AppPasswordInput label="Current password" required value={current} onChangeText={setCurrent} textContentType="password" />
          <AppPasswordInput label="New password" required value={password} onChangeText={setPassword} textContentType="newPassword" />
          <AppPasswordInput label="Confirm password" required value={confirm} onChangeText={setConfirm} textContentType="newPassword" />
          <AppErrorMessage message={error || null} />
          <AppButton title="Change Password" loading={isLoading} onPress={() => { void submit(); }} />
          <AppButton title="Back to Profile" variant="ghost" onPress={() => navigation.goBack()} />
        </AppCard>
      </AppScreen>
    </View>
  );
};
