import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { registerSchema, BASE_CURRENCIES, type RegisterFormData } from '@app-types/schemas';
import { getCurrency } from '../../utils/currencies.utils';
import { useRegisterMutation } from '@store/apis/authApi';
import { useAppDispatch, useAuth } from '@store/hooks';
import { setError as setAuthError } from '@store/slices/authSlice';
import type { RootStackParamList } from '@app-types/navigation';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';
import { AppScreen } from '../../shared/components/AppScreen';
import { AppCard } from '../../shared/components/AppCard';
import { AppTextInput } from '../../shared/components/AppTextInput';
import { AppPasswordInput } from '../../shared/components/AppPasswordInput';
import { AppButton } from '../../shared/components/AppButton';
import { AppErrorMessage } from '../../shared/components/AppErrorMessage';

export default function SignUp() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const dispatch = useAppDispatch();
  const { error: authError } = useAuth();
  const { colors } = useAppTheme();
  const [register, { isLoading, error: registerError }] = useRegisterMutation();
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);

  const { control, handleSubmit, formState: { errors } } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '', email: '', password: '', confirmPassword: '',
      phone: '', address: '', base_currency: 'USD', company: '',
    },
  });

  const onSubmit = async (data: RegisterFormData) => {
    try {
      dispatch(setAuthError(null));
      const { confirmPassword, company, ...rest } = data;
      const registerData = company ? { ...rest, company } : rest;
      await register(registerData).unwrap();
    } catch (failure: unknown) {
      const candidate = failure as { data?: { message?: string } };
      dispatch(setAuthError(candidate.data?.message || 'Registration failed. Please try again.'));
    }
  };

  const apiErrorMessage =
    registerError && 'data' in registerError
      ? ((registerError.data as { message?: string } | undefined)?.message ?? null)
      : null;
  const displayError = authError || apiErrorMessage;

  const Section: React.FC<{ title: string }> = ({ title }) => (
    <Text style={{
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
      marginTop: spacing.sm,
      marginBottom: spacing.sm,
    }}>
      {title}
    </Text>
  );

  return (
    <AppScreen centered={false}>
      <AppCard>
        <View style={{ marginBottom: spacing.lg }}>
          <Text style={{ color: colors.textPrimary, fontSize: 28, lineHeight: 34, fontWeight: '700', marginBottom: 6 }}>
            Create Account
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 14 }}>Add your account and business details</Text>
        </View>

        <AppErrorMessage message={displayError} />
        <Section title="Account details" />

        <Controller control={control} name="name" render={({ field: { value, onChange, onBlur } }) => (
          <AppTextInput label="Full name" required value={value} onChangeText={onChange} onBlur={onBlur}
            placeholder="Full name" autoCapitalize="words" autoCorrect={false} error={errors.name?.message} />
        )} />
        <Controller control={control} name="email" render={({ field: { value, onChange, onBlur } }) => (
          <AppTextInput label="Email" required value={value} onChangeText={onChange} onBlur={onBlur}
            placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none"
            autoCorrect={false} textContentType="emailAddress" error={errors.email?.message} />
        )} />
        <Controller control={control} name="password" render={({ field: { value, onChange, onBlur } }) => (
          <AppPasswordInput label="Password" required value={value} onChangeText={onChange} onBlur={onBlur}
            placeholder="At least 8 characters" textContentType="newPassword" showValue={showPassword}
            onToggleVisibility={() => setShowPassword((current) => !current)} error={errors.password?.message} />
        )} />
        <Controller control={control} name="confirmPassword" render={({ field: { value, onChange, onBlur } }) => (
          <AppPasswordInput label="Confirm password" required value={value} onChangeText={onChange} onBlur={onBlur}
            placeholder="Re-enter password" textContentType="newPassword" showValue={showConfirmPassword}
            onToggleVisibility={() => setShowConfirmPassword((current) => !current)} error={errors.confirmPassword?.message} />
        )} />

        <Section title="Business details" />
        <Controller control={control} name="phone" render={({ field: { value, onChange, onBlur } }) => (
          <AppTextInput label="Phone" required value={value} onChangeText={onChange} onBlur={onBlur}
            placeholder="Phone number" keyboardType="phone-pad" textContentType="telephoneNumber" error={errors.phone?.message} />
        )} />
        <Controller control={control} name="address" render={({ field: { value, onChange, onBlur } }) => (
          <AppTextInput label="Address" required value={value} onChangeText={onChange} onBlur={onBlur}
            placeholder="Business address" textContentType="fullStreetAddress" error={errors.address?.message} />
        )} />
        <Controller control={control} name="company" render={({ field: { value, onChange, onBlur } }) => (
          <AppTextInput label="Company" value={value} onChangeText={onChange} onBlur={onBlur}
            placeholder="Company name (optional)" autoCapitalize="words" />
        )} />

        <Section title="Preferences" />
        <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '600', marginBottom: 6 }}>Base Currency *</Text>
        <Controller control={control} name="base_currency" render={({ field: { value, onChange } }) => (
          <View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md }}>
              {BASE_CURRENCIES.map((code) => {
                const selected = value === code;
                return (
                  <Pressable
                    key={code}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    onPress={() => onChange(code)}
                    style={{
                      minHeight: 44,
                      justifyContent: 'center',
                      borderWidth: 1,
                      borderColor: selected ? colors.primary : colors.border,
                      borderRadius: radius.pill,
                      backgroundColor: selected ? colors.primary : colors.inputBackground,
                      paddingHorizontal: spacing.sm,
                      paddingVertical: spacing.xs,
                    }}
                  >
                    <Text style={{ color: selected ? '#FFFFFF' : colors.textPrimary, fontSize: 13, fontWeight: '600' }}>
                      {code} ({getCurrency(code) ?? code})
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {errors.base_currency ? (
              <Text accessibilityRole="alert" style={{ color: colors.error, fontSize: 12, marginTop: -10, marginBottom: spacing.md }}>
                {errors.base_currency.message}
              </Text>
            ) : null}
          </View>
        )} />

        <AppButton title="Create Account" loading={isLoading} onPress={() => { void handleSubmit(onSubmit)(); }} />
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: spacing.lg }}>
          <Text style={{ color: colors.textSecondary, fontSize: 14 }}>Already have an account? </Text>
          <Pressable accessibilityRole="link" onPress={() => navigation.navigate('login')} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ color: colors.primary, fontSize: 14, fontWeight: '600' }}>Sign in</Text>
          </Pressable>
        </View>
      </AppCard>
    </AppScreen>
  );
}
