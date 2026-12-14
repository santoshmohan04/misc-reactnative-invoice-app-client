import React from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { z } from 'zod';
import type { RootStackParamList } from '../../types';
import { useAppDispatch, useAuth } from '../../store/hooks';
import { logout } from '../../store/slices/authSlice';
import {
  useChangePasswordMutation, useConfirmPasswordResetMutation, useRequestPasswordResetMutation,
} from '../../store/apis/authApi';
import { passwordError, requestError } from './recoveryUtils';
import InnerPageHeader from '../../components/InnerPageHeader';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

export const ResetTokenContext = React.createContext<{
  token: string | null;
  clear: () => void;
}>({ token: null, clear: () => undefined });

const Layout: React.FC<React.PropsWithChildren<{ title: string; subtitle?: string; hasHeader?: boolean }>> = ({
  title,
  subtitle,
  hasHeader = false,
  children,
}) => {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: hasHeader ? 20 : 20 + insets.top,
            paddingBottom: 20 + insets.bottom,
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          {children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const Action: React.FC<{ title: string; onPress: () => void; disabled?: boolean; loading?: boolean }> = ({
  title, onPress, disabled, loading,
}) => (
  <Pressable accessibilityRole="button" disabled={disabled || loading} onPress={onPress}
    style={[styles.button, (disabled || loading) && styles.disabled]}>
    {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{title}</Text>}
  </Pressable>
);

const Link: React.FC<{ title: string; onPress: () => void }> = ({ title, onPress }) => (
  <Text accessibilityRole="link" style={styles.link} onPress={onPress}>{title}</Text>
);

const PasswordField: React.FC<{ label: string; value: string; onChange: (value: string) => void }> = ({
  label, value, onChange,
}) => {
  const [visible, setVisible] = React.useState(false);
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.passwordRow}>
        <TextInput accessibilityLabel={label} style={styles.passwordInput} value={value}
          onChangeText={onChange} secureTextEntry={!visible} autoCapitalize="none"
          autoCorrect={false} textContentType="password" />
        <Pressable accessibilityRole="button" accessibilityLabel={`${visible ? 'Hide' : 'Show'} ${label}`}
          onPress={() => setVisible(!visible)} style={styles.toggle}>
          <Text style={styles.toggleText}>{visible ? 'Hide' : 'Show'}</Text>
        </Pressable>
      </View>
    </View>
  );
};

export const ForgotPassword: React.FC = () => {
  const navigation = useNavigation<Navigation>();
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
    <Layout title="Forgot Password" subtitle="Enter your email to request reset instructions.">
      <Text style={styles.label}>Email</Text>
      <TextInput accessibilityLabel="Email" style={styles.input} value={email} onChangeText={setEmail}
        keyboardType="email-address" autoCapitalize="none" autoCorrect={false} textContentType="emailAddress" />
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {message ? <Text accessibilityRole="alert" style={styles.success}>{message}</Text> : null}
      <Action title="Send Reset Instructions" loading={isLoading} onPress={() => { void submit(); }} />
      <Link title="Back to Login" onPress={() => navigation.navigate('login')} />
    </Layout>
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
    <Layout title="Reset Password" subtitle="Choose a new password.">
      {!token ? <Text accessibilityRole="alert" style={styles.error}>This link is missing or invalid. Please request a new one.</Text> : null}
      <PasswordField label="New password" value={password} onChange={setPassword} />
      <PasswordField label="Confirm password" value={confirm} onChange={setConfirm} />
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <Action title="Reset Password" disabled={!token} loading={isLoading} onPress={() => { void submit(); }} />
      <Link title="Back to Login" onPress={back} />
    </Layout>
  );
};

export const ChangePassword: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const dispatch = useAppDispatch();
  const { user } = useAuth();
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
    <View style={styles.container}>
      <InnerPageHeader title="Change Password" />
      <Layout hasHeader title="Change Password" subtitle="All sessions will be signed out after changing your password.">
        <PasswordField label="Current password" value={current} onChange={setCurrent} />
        <PasswordField label="New password" value={password} onChange={setPassword} />
        <Text style={styles.helper}>Use at least 8 characters with letters and numbers.</Text>
        <PasswordField label="Confirm password" value={confirm} onChange={setConfirm} />
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <Action title="Change Password" loading={isLoading} onPress={() => { void submit(); }} />
        <Link title="Back to Profile" onPress={() => navigation.goBack()} />
      </Layout>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 20 },
  card: { backgroundColor: '#fff', borderRadius: 8, padding: 20, elevation: 3 },
  title: { fontSize: 24, fontWeight: '600', color: '#333', textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#666', textAlign: 'center', marginBottom: 20 },
  group: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '600', color: '#333', marginBottom: 6 },
  input: { borderWidth: 1, borderColor: '#ddd', borderRadius: 6, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#333', backgroundColor: '#fafafa', marginBottom: 16 },
  passwordRow: { flexDirection: 'row', borderWidth: 1, borderColor: '#ddd', borderRadius: 6, backgroundColor: '#fafafa' },
  passwordInput: { flex: 1, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#333' },
  toggle: { justifyContent: 'center', paddingHorizontal: 12 },
  toggleText: { color: '#1E90FF', fontWeight: '600' },
  helper: { fontSize: 12, color: '#64748b', marginTop: -10, marginBottom: 14 },
  error: { color: '#c0392b', marginBottom: 12 },
  success: { color: '#16723c', marginBottom: 12 },
  button: { backgroundColor: '#1E90FF', borderRadius: 6, minHeight: 48, justifyContent: 'center', alignItems: 'center', marginVertical: 12 },
  disabled: { backgroundColor: '#999' },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  link: { color: '#1E90FF', fontWeight: '600', textAlign: 'center', padding: 12 },
});
