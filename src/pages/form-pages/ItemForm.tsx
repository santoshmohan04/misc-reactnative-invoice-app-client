import React from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import InnerPageHeader from '../../components/InnerPageHeader';
import BottomActionBar from '../../components/BottomActionBar';
import { getCurrency } from '../../utils/currencies.utils';
import { showSuccessToast } from '../../shared/errors/apiErrorHandler';
import { useUpsertItemMutation } from '../../store/apis/dataApi';
import { useAuthUser } from '../../store/hooks';
import { AppTextInput } from '../../shared/components/AppTextInput';
import { AppButton } from '../../shared/components/AppButton';
import { useAppTheme } from '../../theme/ThemeProvider';
import { spacing } from '../../theme/tokens';
import type { Item, RootStackParamList } from '../../types';
import type { UpsertItemRequest } from '../../types/api';
import { formatItemTaxPercent, parseItemTaxBps } from '../../features/items/itemUtils';

type ItemFormValues = {
  name: string;
  price: string;
  description: string;
  tax: string;
};

type ItemRoute = RouteProp<RootStackParamList, 'itemForm'>;
type RootNav = NativeStackNavigationProp<RootStackParamList>;

const ItemForm: React.FC = () => {
  const navigation = useNavigation<RootNav>();
  const route = useRoute<ItemRoute>();
  const item = route.params?.item as Item | null | undefined;
  const user = useAuthUser();
  const { colors } = useAppTheme();
  const currencyCode = user?.base_currency ?? 'USD';
  const currencySymbol = getCurrency(currencyCode) ?? currencyCode;
  const [upsertItem, { isLoading }] = useUpsertItemMutation();

  const { control, handleSubmit, setValue, formState: { isDirty } } = useForm<ItemFormValues>({
    mode: 'onTouched',
    defaultValues: {
      name: item?.name ?? '',
      price: item?.price != null ? String(item.price) : '',
      description: item?.description ?? '',
      tax: item?.taxRateBps !== undefined ? formatItemTaxPercent(item.taxRateBps) : '',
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

  const onSubmit = async (values: ItemFormValues): Promise<void> => {
    const price = Number(values.price);
    if (!Number.isFinite(price) || price < 0) return;

    try {
      const description = values.description.trim();
      const fields = {
        name: values.name.trim(),
        price,
        ...(description ? { description } : {}),
      };
      const taxRateBps = parseItemTaxBps(values.tax);
      const request: UpsertItemRequest = item?._id
        ? { ...fields, _id: item._id, ...(taxRateBps !== undefined && (values.tax.trim() || item.taxRateBps !== undefined) ? { taxRateBps } : {}) }
        : fields;
      await upsertItem(request).unwrap();
      savedRef.current = true;
      showSuccessToast('Item successfully saved.');
      navigation.goBack();
    } catch (error: unknown) {
      const failure = error as { data?: { message?: string } };
      Alert.alert('Error', failure.data?.message ?? 'Failed to save item.');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <InnerPageHeader title={item ? 'Edit Item' : 'New Item'} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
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
                if (!length) return 'Name is required';
                if (length < 4) return 'Name must be at least 4 characters';
                if (length > 100) return 'Name must be at most 100 characters';
                return true;
              },
            }}
            render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
              <AppTextInput
                label="Item name"
                required
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                placeholder="Item name"
                error={error?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="price"
            rules={{
              validate: (value: string) => {
                if (!value.trim()) return 'Price is required';
                const price = Number(value);
                if (!Number.isFinite(price) || price < 0) return 'Must be a non-negative number';
                return true;
              },
            }}
            render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
              <AppTextInput
                label={`Unit price (${currencySymbol})`}
                required
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                placeholder="0.00"
                keyboardType="decimal-pad"
                onEndEditing={(event) => {
                  const parsed = Number(event.nativeEvent.text);
                  if (Number.isFinite(parsed) && parsed >= 0) {
                    setValue('price', parsed.toFixed(2), { shouldValidate: true });
                  }
                }}
                error={error?.message}
              />
            )}
          />
          <Controller
            control={control}
            name="description"
            rules={{
              validate: (value: string) =>
                value.length <= 500 || 'Description must be at most 500 characters',
            }}
            render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
              <AppTextInput
                label="Description"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                placeholder="Item description"
                multiline
                numberOfLines={3}
                error={error?.message}
              />
            )}
          />
          {item?._id ? (
            <Controller
              control={control}
              name="tax"
              rules={{ validate: (value) => parseItemTaxBps(value) !== undefined || 'Enter a tax rate between 0 and 100 with up to 2 decimal places.' }}
              render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
                <AppTextInput
                  label="Tax rate (%)"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  placeholder="0.00"
                  keyboardType="decimal-pad"
                  error={error?.message}
                />
              )}
            />
          ) : null}
          {currencyCode !== 'USD' ? (
            <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: -spacing.xs, marginBottom: spacing.md }}>
              Prices are entered in {currencyCode}.
            </Text>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
      <BottomActionBar>
        <AppButton
          title={item ? 'Save Changes' : 'Create Item'}
          loading={isLoading}
          onPress={() => { void handleSubmit(onSubmit)(); }}
        />
      </BottomActionBar>
    </View>
  );
};

export default ItemForm;
