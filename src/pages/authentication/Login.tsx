import React from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { loginSchema, type LoginFormData } from '@app-types/schemas';
import { useLoginMutation } from '@store/apis/authApi';
import { useAppDispatch, useAuth } from '@store/hooks';
import { setError as setAuthError } from '@store/slices/authSlice';
import type { RootStackParamList } from '@app-types/navigation';
import { useAppTheme } from '../../theme/ThemeProvider';
import { spacing } from '../../theme/tokens';
import { AppScreen } from '../../shared/components/AppScreen';
import { AppCard } from '../../shared/components/AppCard';
import { AppTextInput } from '../../shared/components/AppTextInput';
import { AppPasswordInput } from '../../shared/components/AppPasswordInput';
import { AppButton } from '../../shared/components/AppButton';
import { AppErrorMessage } from '../../shared/components/AppErrorMessage';

export default function Login() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const dispatch = useAppDispatch();
  const { error: authError } = useAuth();
  const { colors, preference, setPreference } = useAppTheme();
  const [login, { isLoading, error: loginError }] = useLoginMutation();
  const [showPassword, setShowPassword] = React.useState(false);

  const { control, handleSubmit, formState: { errors } } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (data: LoginFormData) => {
    try {
      dispatch(setAuthError(null));
      await login(data).unwrap();
    } catch (failure: unknown) {
      const candidate = failure as { data?: { message?: string } };
      dispatch(setAuthError(candidate.data?.message || 'Login failed. Please try again.'));
    }
  };

  const apiErrorMessage =
    loginError && 'data' in loginError
      ? ((loginError.data as { message?: string } | undefined)?.message ?? null)
      : null;
  const displayError = authError || apiErrorMessage;
  const cycleTheme = async () => {
    const next = preference === 'system' ? 'light' : preference === 'light' ? 'dark' : 'system';
    try {
      await setPreference(next);
    } catch {
      Alert.alert('Theme update failed', 'Your theme preference could not be saved. Please try again.');
    }
  };

  return (
    <AppScreen>
      <View style={{ alignItems: 'flex-end', marginBottom: spacing.sm }}>
        <Pressable accessibilityRole="button" onPress={() => { void cycleTheme(); }} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm }}>
          <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: '600' }}>
            Theme: {preference === 'system' ? 'System' : preference === 'dark' ? 'Dark' : 'Light'}
          </Text>
        </Pressable>
      </View>
      <AppCard>
        <View style={{ alignItems: 'center', marginBottom: spacing.lg }}>
          <Text style={{ color: colors.primary, fontSize: 32, lineHeight: 38, fontWeight: '700', marginBottom: spacing.xs }}>
            Invoice App
          </Text>
          <Text style={{ color: colors.textPrimary, fontSize: 28, lineHeight: 34, fontWeight: '700', marginBottom: 6 }}>
            Welcome Back
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 14, textAlign: 'center' }}>
            Sign in to manage your invoices
          </Text>
        </View>

        <AppErrorMessage message={displayError} />

        <Controller
          control={control}
          name="email"
          render={({ field: { value, onChange, onBlur } }) => (
            <AppTextInput
              label="Email"
              required
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              placeholder="Email"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="emailAddress"
              returnKeyType="next"
              error={errors.email?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="password"
          render={({ field: { value, onChange, onBlur } }) => (
            <AppPasswordInput
              label="Password"
              required
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              placeholder="Password"
              showValue={showPassword}
              onToggleVisibility={() => setShowPassword((current) => !current)}
              returnKeyType="done"
              onSubmitEditing={() => { void handleSubmit(onSubmit)(); }}
              error={errors.password?.message}
            />
          )}
        />

        <Pressable
          accessibilityRole="link"
          onPress={() => navigation.navigate('forgot-password')}
          style={{ alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', marginBottom: spacing.xs }}
        >
          <Text style={{ color: colors.primary, fontSize: 14, fontWeight: '600' }}>Forgot Password?</Text>
        </Pressable>

        <AppButton
          title="Sign In"
          loading={isLoading}
          onPress={() => { void handleSubmit(onSubmit)(); }}
        />

        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: spacing.lg }}>
          <Text style={{ color: colors.textSecondary, fontSize: 14 }}>Don't have an account? </Text>
          <Pressable accessibilityRole="link" onPress={() => navigation.navigate('signup')} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ color: colors.primary, fontSize: 14, fontWeight: '600' }}>Sign up</Text>
          </Pressable>
        </View>
      </AppCard>
    </AppScreen>
  );
}
