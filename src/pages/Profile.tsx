import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  ActivityIndicator,
  Keyboard,
  Text,
  View,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { Controller, type Control, type FieldPath } from 'react-hook-form';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import InnerPageHeader from '../components/InnerPageHeader';
import { AppButton } from '../shared/components/AppButton';
import { AppCard } from '../shared/components/AppCard';
import { AppErrorMessage } from '../shared/components/AppErrorMessage';
import { AppScreen } from '../shared/components/AppScreen';
import { AppTextInput } from '../shared/components/AppTextInput';
import { useZodForm } from '../shared/forms/hooks/useZodForm';
import { extractErrorMessage } from '../shared/errors/errorTypes';
import { showSuccessToast, showWarningToast } from '../shared/errors/apiErrorHandler';
import profileSchema, { type ProfileFormData } from '../shared/validation/profileSchema';
import { useUpdateUserMutation, useLogoutUserMutation, useGetCurrentUserQuery } from '../store/apis/authApi';
import { useAppDispatch, useAuth } from '../store/hooks';
import { setUser } from '../store/slices/authSlice';
import { useAppTheme } from '../theme/ThemeProvider';
import { radius, spacing } from '../theme/tokens';
import { currencies } from '../utils/currencies.utils';
import type { RootStackParamList, User } from '../types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;
type ProfileFieldName = FieldPath<ProfileFormData>;

const ProfileTextField: React.FC<{
  control: Control<ProfileFormData>;
  name: ProfileFieldName;
  label: string;
  placeholder: string;
  multiline?: boolean;
  keyboardType?: 'default' | 'phone-pad';
}> = ({ control, name, label, placeholder, multiline, keyboardType = 'default' }) => (
  <Controller
    control={control}
    name={name}
    render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
      <AppTextInput
        label={label}
        required
        placeholder={placeholder}
        value={String(value ?? '')}
        onChangeText={onChange}
        onBlur={onBlur}
        multiline={multiline}
        keyboardType={keyboardType}
        error={error?.message}
      />
    )}
  />
);

const profileValues = (user: User): ProfileFormData => ({
  company: user.company ?? '',
  phone: user.phone ?? '',
  address: user.address ?? '',
  base_currency: user.base_currency ?? '',
});

const initialsFor = (name?: string, email?: string): string => {
  const source = name?.trim() || email?.trim() || 'A';
  const initials = source.includes('@')
    ? source.slice(0, 1)
    : source.split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('');
  return initials.toUpperCase();
};

const ProfileDetail: React.FC<{ label: string; value?: string }> = ({ label, value }) => {
  const { colors } = useAppTheme();
  return (
    <View style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <Text style={{ color: colors.textSecondary, fontSize: 13, marginBottom: 3 }}>{label}</Text>
      <Text style={{ color: value ? colors.textPrimary : colors.textDisabled, fontSize: 15 }}>
        {value?.trim() || 'Not provided'}
      </Text>
    </View>
  );
};

const Profile: React.FC = () => {
  const navigation = useNavigation<Navigation>();
  const { colors } = useAppTheme();
  const auth = useAuth();
  const dispatch = useAppDispatch();
  const pending = useRef(false);
  const [isEditing, setIsEditing] = useState(false);
  const [updateError, setUpdateError] = useState('');
  const profileQuery = useGetCurrentUserQuery(undefined, { refetchOnMountOrArgChange: true });
  const user = profileQuery.data ?? auth.user;

  const { control, handleSubmit, reset, formState: { isDirty } } = useZodForm({
    schema: profileSchema,
    defaultValues: {
      company: user?.company ?? '',
      phone: user?.phone ?? '',
      address: user?.address ?? '',
      base_currency: user?.base_currency ?? '',
    },
  });
  const [updateUser, { isLoading: isUpdating }] = useUpdateUserMutation();
  const [logoutUser] = useLogoutUserMutation();

  useEffect(() => {
    if (profileQuery.data) dispatch(setUser(profileQuery.data));
  }, [dispatch, profileQuery.data]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      void profileQuery.refetch();
    });
    return unsubscribe;
  }, [navigation, profileQuery.refetch]);

  useEffect(() => {
    if (user && !isEditing) reset(profileValues(user));
  }, [isEditing, reset, user]);

  const onSubmit = useCallback(async (values: ProfileFormData) => {
    if (pending.current) return;
    pending.current = true;
    setUpdateError('');
    Keyboard.dismiss();
    try {
      await updateUser(values).unwrap();
      reset(values);
      setIsEditing(false);
      showSuccessToast('Profile successfully updated.');
    } catch (failure) {
      setUpdateError(extractErrorMessage(failure));
    } finally {
      pending.current = false;
    }
  }, [reset, updateUser]);

  const startEditing = () => {
    if (user) reset(profileValues(user));
    setUpdateError('');
    setIsEditing(true);
  };

  const cancelEditing = () => {
    if (user) reset(profileValues(user));
    setUpdateError('');
    setIsEditing(false);
    Keyboard.dismiss();
  };

  const onLogout = useCallback(() => {
    const performLogout = async () => {
      try {
        await logoutUser(auth.refreshToken).unwrap();
      } catch {
        showWarningToast('You were signed out on this device, but server logout could not be completed.');
      }
    };

    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => { void performLogout(); } },
    ]);
  }, [auth.refreshToken, logoutUser]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <InnerPageHeader title="Profile" />
      <AppScreen centered={false} scrollProps={{
        contentContainerStyle: {
          paddingTop: spacing.md,
          paddingBottom: spacing.lg,
        },
        keyboardShouldPersistTaps: 'handled',
      }}>
        <View style={{
          alignItems: 'center',
          paddingVertical: spacing.lg,
          marginBottom: spacing.md,
        }}>
          <View style={{
            width: 72,
            height: 72,
            borderRadius: radius.pill,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.primary,
            marginBottom: spacing.sm,
          }}>
            <Text accessibilityLabel={`${user?.name || 'Account'} avatar`} style={{
              color: colors.buttonText,
              fontSize: 24,
              fontWeight: '700',
            }}>
              {initialsFor(user?.name, user?.email)}
            </Text>
          </View>
          <Text style={{ color: colors.textPrimary, fontSize: 22, fontWeight: '700', textAlign: 'center' }}>
            {user?.name || 'Your profile'}
          </Text>
          {user?.email ? (
            <Text style={{ color: colors.textSecondary, fontSize: 14, marginTop: 4 }}>
              {user.email}
            </Text>
          ) : null}
        </View>

        {profileQuery.isLoading && !user ? (
          <View accessibilityLabel="Loading profile" style={{ alignItems: 'center', padding: spacing.xl }}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={{ color: colors.textSecondary, marginTop: spacing.sm }}>Loading profile...</Text>
          </View>
        ) : null}

        {profileQuery.isError ? (
          <AppCard style={{ marginBottom: spacing.md }}>
            <AppErrorMessage message="Your profile could not be refreshed." />
            <AppButton title="Retry" variant="outline" onPress={() => { void profileQuery.refetch(); }} />
          </AppCard>
        ) : null}

        {user ? (
          isEditing ? (
            <AppCard style={{ marginBottom: spacing.md }}>
              <Text style={{ color: colors.textPrimary, fontSize: 17, fontWeight: '700', marginBottom: spacing.md }}>
                Edit business profile
              </Text>
              <AppErrorMessage message={updateError || null} />
              <ProfileTextField control={control} name="company" label="Business name" placeholder="Business name" />
              <ProfileTextField control={control} name="phone" label="Phone" placeholder="Phone number" keyboardType="phone-pad" />
              <ProfileTextField control={control} name="address" label="Address" placeholder="Street address" multiline />
              <Controller
                control={control}
                name="base_currency"
                render={({ field: { value, onChange }, fieldState: { error } }) => (
                  <View style={{ marginBottom: spacing.md }}>
                    <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '600', marginBottom: 6 }}>
                      Base currency *
                    </Text>
                    <View style={{
                      minHeight: 48,
                      justifyContent: 'center',
                      borderWidth: 1,
                      borderColor: error ? colors.error : colors.inputBorder,
                      borderRadius: radius.input,
                      backgroundColor: colors.inputBackground,
                    }}>
                      <Picker
                        accessibilityLabel="Base currency"
                        selectedValue={String(value ?? '')}
                        onValueChange={(next) => onChange(String(next ?? ''))}
                        style={{ color: colors.textPrimary }}
                      >
                        <Picker.Item label="Select currency" value="" color={colors.textSecondary} />
                        {currencies.map((currency) => (
                          <Picker.Item
                            key={currency._id}
                            label={`${currency.name} (${currency.symbol})`}
                            value={currency._id}
                            color={colors.textPrimary}
                          />
                        ))}
                      </Picker>
                    </View>
                    {error ? (
                      <Text accessibilityRole="alert" style={{ color: colors.error, fontSize: 12, marginTop: 4 }}>
                        {error.message}
                      </Text>
                    ) : null}
                  </View>
                )}
              />
              <AppButton
                title="Save changes"
                loading={isUpdating}
                disabled={!isDirty}
                onPress={() => { void handleSubmit(onSubmit)(); }}
              />
              <View style={{ height: spacing.xs }} />
              <AppButton title="Cancel" variant="ghost" disabled={isUpdating} onPress={cancelEditing} />
            </AppCard>
          ) : (
            <AppCard style={{ marginBottom: spacing.md }}>
              <Text style={{ color: colors.textPrimary, fontSize: 17, fontWeight: '700', marginBottom: spacing.xs }}>
                Business information
              </Text>
              <ProfileDetail label="Business name" value={user.company} />
              <ProfileDetail label="Phone" value={user.phone} />
              <ProfileDetail label="Address" value={user.address} />
              <ProfileDetail label="Base currency" value={user.base_currency} />
              <View style={{ height: spacing.md }} />
              <AppButton title="Edit profile" variant="outline" onPress={startEditing} />
            </AppCard>
          )
        ) : null}

        <AppCard style={{ marginBottom: spacing.md }}>
          <Text style={{ color: colors.textPrimary, fontSize: 17, fontWeight: '700', marginBottom: spacing.md }}>
            Account
          </Text>
          <AppButton title="Settings" variant="secondary" onPress={() => navigation.navigate('settings')} />
          <View style={{ height: spacing.xs }} />
          <AppButton title="Change password" variant="outline" onPress={() => navigation.navigate('change-password')} />
          <View style={{ height: spacing.xs }} />
          <AppButton title="Sign out" variant="destructive" onPress={onLogout} />
        </AppCard>
      </AppScreen>
    </View>
  );
};

export default Profile;
