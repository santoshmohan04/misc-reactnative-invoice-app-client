import React from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Text as TamaText } from 'tamagui';
import { registerSchema, BASE_CURRENCIES, type RegisterFormData } from '@app-types/schemas';
import { getCurrency } from '../../utils/currencies.utils';
import { useRegisterMutation } from '@store/apis/authApi';
import { useAppDispatch, useAuth } from '@store/hooks';
import { setError as setAuthError } from '@store/slices/authSlice';
import type { RootStackParamList } from '@app-types/navigation';

/**
 * Modern SignUp component using react-hook-form
 * Replaces legacy redux-form SignUp.js
 */
function SignUp() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const { isAuthenticated, error: authError } = useAuth();
  
  const [register, { isLoading, error: registerError }] = useRegisterMutation();
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
      phone: '',
      address: '',
      base_currency: 'USD',
      company: '',
    },
  });



  // Handle form submission
  const onSubmit = async (data: RegisterFormData) => {
    try {
      dispatch(setAuthError(null));
      // Remove confirmPassword before sending to backend
      const { confirmPassword, company, ...rest } = data;
      const registerData = company ? { ...rest, company } : rest;
      await register(registerData).unwrap();
      // Navigation happens automatically via useEffect when isAuthenticated changes
    } catch (err: any) {
      const errorMessage = err?.data?.message || 'Registration failed. Please try again.';
      dispatch(setAuthError(errorMessage));
    }
  };

  const handleLoginPress = () => {
    navigation.navigate('login');
  };

  const apiErrorMessage =
    registerError && 'data' in registerError
      ? ((registerError.data as { message?: string } | undefined)?.message ?? null)
      : null;
  const displayError = authError || apiErrorMessage || null;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: 20 + insets.top, paddingBottom: 20 + insets.bottom },
        ]}
      >
        <View style={styles.card}>
          {/* Header */}
          <Text style={styles.title}>Create Account</Text>
          <Text style={styles.subtitle}>Join us to get started</Text>

          {/* Error Message */}
          {displayError && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{displayError}</Text>
            </View>
          )}

          {/* Account Details */}
          <Text style={styles.sectionTitle}>Account Details</Text>
          {/* Name Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Full Name</Text>
            <Controller
              control={control}
              name="name"
              render={({ field: { value, onChange } }) => (
                <View>
                  <TextInput
                    style={styles.input}
                    value={value}
                    onChangeText={onChange}
                    placeholder="Full name"
                    autoCapitalize="words"
                    autoCorrect={false}
                  />
                  {errors.name && (
                    <Text style={styles.fieldError}>
                      {errors.name.message}
                    </Text>
                  )}
                </View>
              )}
            />
          </View>

          {/* Email Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email</Text>
            <Controller
              control={control}
              name="email"
              render={({ field: { value, onChange } }) => (
                <View>
                  <TextInput
                    style={styles.input}
                    value={value}
                    onChangeText={onChange}
                    placeholder="Email"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    textContentType="emailAddress"
                  />
                  {errors.email && (
                    <Text style={styles.fieldError}>
                      {errors.email.message}
                    </Text>
                  )}
                </View>
              )}
            />
          </View>

          {/* Password Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Password</Text>
            <Controller
              control={control}
              name="password"
              render={({ field: { value, onChange } }) => (
                <View>
                  <View style={styles.passwordRow}>
                    <TextInput
                      style={styles.passwordInput}
                      value={value}
                      onChangeText={onChange}
                      placeholder="Password"
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      textContentType="newPassword"
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                      onPress={() => setShowPassword((prev) => !prev)}
                      style={styles.passwordToggle}
                    >
                      <Text style={styles.passwordToggleText}>{showPassword ? 'Hide' : 'Show'}</Text>
                    </Pressable>
                  </View>
                  {errors.password && (
                    <Text style={styles.fieldError}>
                      {errors.password.message}
                    </Text>
                  )}
                </View>
              )}
            />
          </View>

          {/* Confirm Password Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Confirm Password</Text>
            <Controller
              control={control}
              name="confirmPassword"
              render={({ field: { value, onChange } }) => (
                <View>
                  <View style={styles.passwordRow}>
                    <TextInput
                      style={styles.passwordInput}
                      value={value}
                      onChangeText={onChange}
                      placeholder="Confirm password"
                      secureTextEntry={!showConfirmPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      textContentType="newPassword"
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      onPress={() => setShowConfirmPassword((prev) => !prev)}
                      style={styles.passwordToggle}
                    >
                      <Text style={styles.passwordToggleText}>{showConfirmPassword ? 'Hide' : 'Show'}</Text>
                    </Pressable>
                  </View>
                  {errors.confirmPassword && (
                    <Text style={styles.fieldError}>
                      {errors.confirmPassword.message}
                    </Text>
                  )}
                </View>
              )}
            />
          </View>

          {/* Business Details */}
          <Text style={styles.sectionTitle}>Business Details</Text>
          {/* Phone Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Phone</Text>
            <Controller
              control={control}
              name="phone"
              render={({ field: { value, onChange } }) => (
                <View>
                  <TextInput
                    style={styles.input}
                    value={value}
                    onChangeText={onChange}
                    placeholder="Phone"
                    keyboardType="phone-pad"
                    textContentType="telephoneNumber"
                  />
                  {errors.phone && (
                    <Text style={styles.fieldError}>{errors.phone.message}</Text>
                  )}
                </View>
              )}
            />
          </View>

          {/* Address Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Address</Text>
            <Controller
              control={control}
              name="address"
              render={({ field: { value, onChange } }) => (
                <View>
                  <TextInput
                    style={styles.input}
                    value={value}
                    onChangeText={onChange}
                    placeholder="Address"
                    textContentType="fullStreetAddress"
                  />
                  {errors.address && (
                    <Text style={styles.fieldError}>{errors.address.message}</Text>
                  )}
                </View>
              )}
            />
          </View>

          {/* Company Input (optional) */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Company (optional)</Text>
            <Controller
              control={control}
              name="company"
              render={({ field: { value, onChange } }) => (
                <TextInput
                  style={styles.input}
                  value={value}
                  onChangeText={onChange}
                  placeholder="Company"
                  autoCapitalize="words"
                />
              )}
            />
          </View>

          {/* Base Currency Selector */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Base Currency</Text>
            <Controller
              control={control}
              name="base_currency"
              render={({ field: { value, onChange } }) => (
                <View>
                  <View style={styles.currencyRow}>
                    {BASE_CURRENCIES.map((code) => (
                      <Text
                        key={code}
                        onPress={() => onChange(code)}
                        style={[
                          styles.currencyChip,
                          value === code && styles.currencyChipActive,
                        ]}
                      >
                        {`${code} (${getCurrency(code) ?? code})`}
                      </Text>
                    ))}
                  </View>
                  {errors.base_currency && (
                    <Text style={styles.fieldError}>
                      {errors.base_currency.message}
                    </Text>
                  )}
                </View>
              )}
            />
          </View>

          {/* Sign Up Button */}
          <Button
            onPress={() => { void handleSubmit(onSubmit)(); }}
            disabled={isLoading}
            size="$5"
            backgroundColor={isLoading ? '#999' : '#27AE60'}
            borderRadius={6}
            marginTop={20}
            marginBottom={16}
            pressStyle={{ opacity: 0.8 }}
          >
            {isLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <TamaText color="#fff" fontSize={16} fontWeight="600">
                Create Account
              </TamaText>
            )}
          </Button>

          {/* Login Link */}
          <View style={styles.loginContainer}>
            <Text style={styles.loginText}>Already have an account? </Text>
            <Text
              style={styles.loginLink}
              onPress={handleLoginPress}
            >
              Sign in
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 20,
    textAlign: 'center',
  },
  errorContainer: {
    backgroundColor: '#FEE',
    borderRadius: 6,
    padding: 12,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#E74C3C',
  },
  errorText: {
    color: '#E74C3C',
    fontSize: 13,
    fontWeight: '500',
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 4,
    marginBottom: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#333',
    backgroundColor: '#fafafa',
  },
  passwordRow: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 6,
    backgroundColor: '#fafafa',
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#333',
  },
  passwordToggle: {
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  passwordToggleText: {
    color: '#1E90FF',
    fontSize: 13,
    fontWeight: '600',
  },
  fieldError: {
    color: '#E74C3C',
    fontSize: 12,
    marginTop: 4,
  },
  currencyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  currencyChip: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    fontSize: 13,
    color: '#333',
    backgroundColor: '#fafafa',
    overflow: 'hidden',
  },
  currencyChipActive: {
    borderColor: '#27AE60',
    backgroundColor: '#27AE60',
    color: '#fff',
  },
  signUpButton: {
    marginTop: 20,
    marginBottom: 16,
    paddingVertical: 12,
    borderRadius: 6,
  },
  signUpButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  loginContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loginText: {
    fontSize: 13,
    color: '#666',
  },
  loginLink: {
    fontSize: 13,
    color: '#1E90FF',
    fontWeight: '600',
  },
});

export default SignUp;
