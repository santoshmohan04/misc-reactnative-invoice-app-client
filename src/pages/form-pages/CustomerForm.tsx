import React from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import InnerPageHeader from '../../components/InnerPageHeader';
import BottomActionBar from '../../components/BottomActionBar';
import { useUpsertCustomerMutation } from '../../store/apis/dataApi';
import { showSuccessToast } from '../../shared/errors/apiErrorHandler';
import { AppTextInput } from '../../shared/components/AppTextInput';
import { AppButton } from '../../shared/components/AppButton';
import { useAppTheme } from '../../theme/ThemeProvider';
import { spacing } from '../../theme/tokens';
import type { Customer, RootStackParamList } from '../../types';

type CustomerFormValues = {
  name: string;
  email: string;
  phone: string;
  address: string;
};

type CustomerRoute = RouteProp<RootStackParamList, 'customerForm'>;
type RootNav = NativeStackNavigationProp<RootStackParamList>;

const CustomerForm: React.FC = () => {
  const navigation = useNavigation<RootNav>();
  const route = useRoute<CustomerRoute>();
  const customer = route.params?.customer as Customer | null | undefined;
  const { colors } = useAppTheme();
  const [upsertCustomer, { isLoading }] = useUpsertCustomerMutation();

  const { control, handleSubmit, formState: { isDirty } } = useForm<CustomerFormValues>({
    mode: 'onTouched',
    defaultValues: {
      name: customer?.name ?? '',
      email: customer?.email ?? '',
      phone: customer?.phone ?? '',
      address: customer?.address ?? customer?.addresses?.[0] ?? '',
    },
  });

  const savedRef = React.useRef(false);
  React.useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (event) => {
      if (!isDirty || savedRef.current) return;
      event.preventDefault();
      Alert.alert('Discard changes?', 'You have unsaved changes. Leave without saving?', [
        { text: 'Keep editing', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => navigation.dispatch(event.data.action) },
      ]);
    });
    return unsubscribe;
  }, [navigation, isDirty]);

  const onSubmit = async (values: CustomerFormValues): Promise<void> => {
    try {
      const address = values.address.trim();
      await upsertCustomer({
        name: values.name.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        addresses: address ? [address] : [],
        ...(customer?._id ? { _id: customer._id } : {}),
      }).unwrap();
      savedRef.current = true;
      showSuccessToast('Customer successfully saved.');
      navigation.goBack();
    } catch (error: unknown) {
      const failure = error as { data?: { message?: string } };
      Alert.alert('Error', failure.data?.message ?? 'Failed to save customer.');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <InnerPageHeader title={customer ? 'Edit Customer' : 'New Customer'} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.lg }}
        >
          <Controller
            control={control}
            name="name"
            rules={{
              validate: (value: string) => {
                const length = value.trim().length;
                if (!length) return 'Customer name is required';
                if (length < 2) return 'Customer name must be at least 2 characters';
                if (length > 100) return 'Customer name cannot exceed 100 characters';
                return true;
              },
            }}
            render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
              <AppTextInput
                label="Customer name"
                required
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                placeholder="Customer name"
                autoCapitalize="words"
                error={error?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="email"
            rules={{
              validate: (value: string) => {
                const email = value.trim();
                if (!email) return 'Email is required';
                return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || 'Please provide a valid email address';
              },
            }}
            render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
              <AppTextInput
                label="Email"
                required
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                placeholder="customer@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                error={error?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="phone"
            rules={{
              validate: (value: string) => {
                const length = value.trim().length;
                if (!length) return 'Phone number is required';
                if (length < 8) return 'Phone number must be at least 8 characters';
                if (length > 20) return 'Phone number cannot exceed 20 characters';
                return true;
              },
            }}
            render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
              <AppTextInput
                label="Phone"
                required
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                placeholder="Phone number"
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                error={error?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="address"
            rules={{
              validate: (value: string) => {
                const length = value.trim().length;
                if (!length) return 'Address is required';
                if (length < 10) return 'Address must be at least 10 characters';
                if (length > 500) return 'Address cannot exceed 500 characters';
                return true;
              },
            }}
            render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
              <AppTextInput
                label="Address"
                required
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                placeholder="Customer address"
                multiline
                numberOfLines={3}
                error={error?.message}
              />
            )}
          />
        </ScrollView>
      </KeyboardAvoidingView>
      <BottomActionBar>
        <AppButton
          title={customer ? 'Save Changes' : 'Create Customer'}
          loading={isLoading}
          onPress={() => { void handleSubmit(onSubmit)(); }}
        />
      </BottomActionBar>
    </View>
  );
};

export default CustomerForm;
