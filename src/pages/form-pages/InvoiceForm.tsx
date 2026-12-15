import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { Button, Text as TText } from 'tamagui';
import { useForm, useFieldArray, Controller, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigation, useRoute, CommonActions } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import invoiceSchema, { type Invoice } from '../../types/schemas/invoice.schema';
import InvoiceItemRow from '@features/invoices/components/InvoiceItemRow';
import { useInvoiceExport } from '@features/invoices/hooks/useInvoiceExport';
import { calculateGrandTotal } from '@features/invoices/utils/calculations';
import { draftDisplayTotals, invoiceFormValues, issuedInvoiceValues, loadInvoiceDetail, reconcileRecoveredDraft } from '@features/invoices/utils/invoiceFormData';
import { useUpsertInvoiceMutation, useGetCustomersQuery, useGetItemsQuery, useLazyGetInvoiceQuery } from '@store/apis/dataApi';
import Loader from '@components/Loader';
import InnerPageHeader from '@components/InnerPageHeader';
import BottomActionBar from '@components/BottomActionBar';
import RequestErrorState from '@components/RequestErrorState';
import StatusBadge from '@components/StatusBadge';
import { useAuthUser } from '@store/hooks';
import { currencyFractionDigits, formatMoney as formatCurrencyAmount } from '../../utils/money';
import type { UpsertInvoiceRequest } from '../../types/api';
import type { Invoice as InvoiceDetail } from '../../types/domain';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';
import { ensureSelectedOption } from '../../utils/list.utils';
import {
  createInvoiceSaveLock,
  InvoiceDraftPersistence,
  invoiceDraftKey,
  saveInvoiceWithRecovery,
} from '@features/invoices/utils/invoiceDraftPersistence';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';
import { invoiceFormTitle } from '@features/invoices/utils/invoiceUiUtils';
import { AppButton } from '../../shared/components/AppButton';

type InvoiceSavePayload = Omit<
  UpsertInvoiceRequest,
  'number' | 'payment' | 'subtotal' | 'total' | 'discount'
> & { discount: string };

const draftPersistence = new InvoiceDraftPersistence<InvoiceSavePayload>();
const FIELD_STYLE = {
  minHeight: 48,
  borderWidth: 1,
  borderRadius: 6,
  paddingHorizontal: 8,
  fontSize: 14,
};

type FormValues = Invoice & { issued: string | Date; due: string | Date };
const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

const newDraftId = () => `draft-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const asRecord = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;

const messageFromError = (error: unknown): string | undefined => {
  if (!error || typeof error !== 'object' || !('data' in error)) return undefined;
  const data = error.data;
  return data && typeof data === 'object' && 'message' in data && typeof data.message === 'string'
    ? data.message
    : undefined;
};

const invoiceFromResponse = (response: unknown): Record<string, unknown> | null => {
  const root = asRecord(response);
  const data = asRecord(root?.data);
  return asRecord(root?.invoice) ?? asRecord(data?.invoice) ?? data ?? root;
};

const FieldError: React.FC<{ message?: string }> = ({ message }) => {
  const { colors } = useAppTheme();
  return message ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.fieldError, { color: colors.error }]}>{message}</Text> : null;
};

const InvoiceFormContent: React.FC<{ invoice?: InvoiceDetail }> = ({ invoice }) => {
  const navigation = useNavigation();
  const { colors } = useAppTheme();
  const isEditMode = Boolean(invoice?._id ?? invoice?.id);
  const invoiceStatus = invoice?.status;
  const isEditable = !invoice || !invoiceStatus || invoiceStatus === 'draft';
  const authUser = useAuthUser();
  const accountId = authUser?._id ?? authUser?.id ?? null;
  const currency = invoice?.snapshot?.currency ?? invoice?.currency ?? authUser?.base_currency ?? 'USD';
  const currencyDigits = invoice?.snapshot?.currencyPrecision ?? invoice?.currencyPrecision ?? currencyFractionDigits(currency);
  const formatMoney = (amount: number | string) => formatCurrencyAmount(amount, currency, currencyDigits);
  const draftKey = accountId ? invoiceDraftKey(accountId, invoice?._id ?? invoice?.id) : null;

  const [customerSearchText, setCustomerSearchText] = useState('');
  const [itemSearchText, setItemSearchText] = useState('');
  const [retainedCustomerOption, setRetainedCustomerOption] = useState<{ value: string; label: string } | null>(null);
  const customerSearch = useDebouncedValue(customerSearchText.trim(), 300);
  const itemSearch = useDebouncedValue(itemSearchText.trim(), 300);
  const { currentData: customerPage } = useGetCustomersQuery({
    page: 1, limit: 50, search: customerSearch || undefined, sortBy: 'name', sortOrder: 'asc',
  });
  const { currentData: itemPage } = useGetItemsQuery({
    page: 1, limit: 50, search: itemSearch || undefined, sortBy: 'name', sortOrder: 'asc',
  });
  const customersData = customerPage?.customers ?? [];
  const itemsData = itemPage?.items ?? [];
  const { print, downloadPdf } = useInvoiceExport();

  const formatDate = (d: unknown) => {
    if (!d) return '';
    if (typeof d === 'string') return d.split('T')[0];
    return d instanceof Date
      ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      : '';
  };

  const initialValues = useMemo<FormValues>(() => invoice ? invoiceFormValues(invoice) : ({
    customer: '',
    number: 'Assigned when saved',
    issued: formatDate(new Date()),
    due: formatDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)),
    notes: '',
    discount: 0,
    items: [{ item: '', quantity: 1, price: 0, discount: 0 }],
  }), [invoice]);

  const { control, handleSubmit, watch, reset, setValue, formState } = useForm<FormValues>({
    resolver: zodResolver(invoiceSchema),
    mode: 'onTouched',
    defaultValues: initialValues,
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const [upsertInvoice, { isLoading }] = useUpsertInvoiceMutation();
  const [isSaving, setIsSaving] = useState(false);
  const [recoveryBlocked, setRecoveryBlocked] = useState(false);
  const [readyDraftKey, setReadyDraftKey] = useState<string | null>(null);
  const draftId = useRef(newDraftId());
  const saveLock = useRef(createInvoiceSaveLock()).current;
  const storageAlertShown = useRef(false);
  const draftFinalized = useRef(false);

  const showStorageError = useCallback((message: string) => {
    if (storageAlertShown.current) return;
    storageAlertShown.current = true;
    Alert.alert('Draft storage unavailable', message);
  }, []);

  const customerOptions = useMemo(
    () => {
      const options = customersData
        .map((customer: any) => ({
          value: String(customer?._id ?? customer?.id ?? ''),
          label: customer?.name ? `${customer.name}` : String(customer?._id ?? customer?.id ?? ''),
        }))
        .filter((c) => OBJECT_ID_REGEX.test(c.value));
      const selectedCustomerId = watch('customer');
      const savedCustomer = invoice?.snapshot?.customer ?? invoice?.issuedSnapshot?.customer;
      const selected = typeof selectedCustomerId === 'string' && OBJECT_ID_REGEX.test(selectedCustomerId)
        ? retainedCustomerOption?.value === selectedCustomerId
          ? retainedCustomerOption
          : {
            value: selectedCustomerId,
            label: savedCustomer?.name ?? `Saved customer (${selectedCustomerId})`,
          }
        : null;
      return ensureSelectedOption(options, selected);
    },
    [customersData, invoice, retainedCustomerOption, watch],
  );

  const itemOptions = useMemo(
    () =>
      itemsData
        .map((item: any) => ({
          value: String(item?._id ?? item?.id ?? ''),
          label: item?.name ? `${item.name}` : String(item?._id ?? item?.id ?? ''),
          price: item?.unit_price ?? item?.price ?? 0,
          description: item?.description ?? '',
          taxRateBps: Number(item?.taxRateBps ?? 0),
        }))
        .filter((i) => OBJECT_ID_REGEX.test(i.value)),
    [itemsData],
  );

  // Autosave draft
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydratedDraft = useRef(false);
  const allowExitRef = useRef(false);
  const watchAll = watch();
  useEffect(() => {
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    if (!draftKey || !accountId || !hydratedDraft.current || draftFinalized.current || recoveryBlocked) {
      return () => {
        if (saveTimeout.current) clearTimeout(saveTimeout.current);
      };
    }
    saveTimeout.current = setTimeout(async () => {
      if (!draftKey || !accountId || !hydratedDraft.current || draftFinalized.current || recoveryBlocked) {
        return;
      }
      try {
        await draftPersistence.saveDraft(draftKey, {
          version: 1,
          accountId,
          draftId: draftId.current,
          values: watchAll,
        });
        storageAlertShown.current = false;
      } catch {
        showStorageError('Your invoice draft could not be saved. Check device storage before leaving this form.');
      }
    }, 800);
    return () => {
      if (saveTimeout.current) clearTimeout(saveTimeout.current);
    };
  }, [accountId, draftKey, recoveryBlocked, showStorageError, watchAll]);

  // restore draft
  useEffect(() => {
    let mounted = true;
    hydratedDraft.current = false;
    draftFinalized.current = false;
    storageAlertShown.current = false;
    setRecoveryBlocked(false);
    if (!draftKey || !accountId) {
      setReadyDraftKey(null);
      return () => { mounted = false; };
    }
    (async () => {
      try {
        const { draft, operation } = await draftPersistence.load(draftKey, accountId);
        if (!mounted) return;

        if (operation?.completed) {
          draftFinalized.current = true;
          const cleanupError = await draftPersistence.cleanupCompleted(draftKey);
          if (!mounted) return;
          if (cleanupError) {
            setRecoveryBlocked(true);
            showStorageError('An invoice was already saved, but its local recovery data could not be cleared. Resolve the storage issue before creating another invoice.');
          } else if (draft) {
            Alert.alert('Invoice already saved', 'This saved draft was already submitted. Its recovery record has been cleared.');
          }
          hydratedDraft.current = true;
          setReadyDraftKey(draftKey);
          return;
        }

        if (operation && !draft) {
          setRecoveryBlocked(true);
          draftFinalized.current = true;
          hydratedDraft.current = true;
          setReadyDraftKey(draftKey);
          Alert.alert(
            'Invoice recovery needed',
            'A previous invoice save is unresolved, but its form draft is missing. Do not start another invoice until the previous save is recovered.',
          );
          return;
        }

        if (draft) {
          const restoreDraft = () => {
            if (!mounted) return;
            try {
              const restored = invoice
                ? reconcileRecoveredDraft(invoice, draft.values as FormValues)
                : draft.values as FormValues;
              reset(restored);
            } catch {
              setRecoveryBlocked(true);
              setReadyDraftKey(draftKey);
              Alert.alert('Invoice recovery needed', 'The saved draft no longer matches the server invoice. It has been retained; resolve the conflict before saving.');
              return;
            }
            draftId.current = draft.draftId;
            hydratedDraft.current = true;
            setReadyDraftKey(draftKey);
          };
          if (operation) {
            Alert.alert(
              'Invoice save interrupted',
              'Recovering reuses the saved request key to find the same server invoice and avoid creating a duplicate.',
              [
                {
                  text: 'Not now',
                  style: 'cancel',
                  onPress: () => {
                    setRecoveryBlocked(true);
                    setReadyDraftKey(draftKey);
                  },
                },
                {
                  text: 'Recover invoice',
                  onPress: restoreDraft,
                },
              ],
            );
          } else {
            Alert.alert('Draft found', 'Restore your saved invoice draft?', [
              {
                text: 'Discard',
                style: 'destructive',
                onPress: () => {
                  void draftPersistence.discard(draftKey).then((discarded) => {
                    if (!mounted) return;
                    if (!discarded) {
                      Alert.alert('Invoice recovery needed', 'This draft has an unresolved save and cannot be discarded safely.');
                      setRecoveryBlocked(true);
                      return;
                    }
                    hydratedDraft.current = true;
                    setReadyDraftKey(draftKey);
                  }).catch(() => {
                    if (!mounted) return;
                    showStorageError('The saved invoice draft could not be discarded. It has been retained.');
                    setRecoveryBlocked(true);
                    setReadyDraftKey(draftKey);
                  });
                },
              },
              { text: 'Restore', onPress: restoreDraft },
            ]);
          }
        } else {
          hydratedDraft.current = true;
          setReadyDraftKey(draftKey);
        }
      } catch {
        if (!mounted) return;
        hydratedDraft.current = true;
        draftFinalized.current = true;
        setRecoveryBlocked(true);
        setReadyDraftKey(draftKey);
        showStorageError('The saved invoice draft or recovery record could not be read. It has been retained to prevent data loss or a duplicate invoice.');
      }
    })();
    return () => { mounted = false; };
  }, [accountId, draftKey, invoice, reset, showStorageError]);

  const watchedItems = useWatch({ control, name: 'items' }) ?? [];
  const watchedDiscount = useWatch({ control, name: 'discount' }) ?? 0;
  const previewItems = useMemo(
    () => watchedItems.map((line) => {
      const selectedId = typeof line.item === 'string'
        ? line.item
        : String((line.item as { _id?: string; id?: string } | undefined)?._id
          ?? (line.item as { id?: string } | undefined)?.id
          ?? '');
      const catalogRate = itemOptions.find((item) => item.value === selectedId)?.taxRateBps;
      return {
        quantity: Number(line.quantity ?? 0),
        price: String(line.price ?? 0),
        taxRateBps: line.taxRateBps ?? (invoice ? Number.NaN : catalogRate ?? 0),
      };
    }),
    [invoice, itemOptions, watchedItems],
  );
  const computeTotals = useMemo(
    () => calculateGrandTotal(previewItems, String(watchedDiscount), currencyDigits),
    [currencyDigits, previewItems, watchedDiscount],
  );
  const displayedTotals = draftDisplayTotals(invoice, initialValues, watchedItems, computeTotals);

  const normalizeDate = (value: string | Date) => {
    if (typeof value === 'string') return value.split('T')[0];
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
  };

  const getCustomerId = (value: unknown): string => {
    if (typeof value === 'string') return value;
    if (value && typeof value === 'object' && '_id' in (value as any)) {
      return String((value as any)._id ?? '');
    }
    if (value && typeof value === 'object' && 'id' in (value as any)) {
      return String((value as any).id ?? '');
    }
    return '';
  };

  const getItemId = (value: unknown): string => {
    if (typeof value === 'string') return value;
    if (value && typeof value === 'object' && '_id' in (value as any)) {
      return String((value as any)._id ?? '');
    }
    if (value && typeof value === 'object' && 'id' in (value as any)) {
      return String((value as any).id ?? '');
    }
    return '';
  };

  const handleSelectItem = useCallback(
    (index: number, itemId: string) => {
      if ((watch('items') ?? [])[index]?.item === itemId) return true;
      if (itemId && invoice && authUser?.base_currency?.toUpperCase() !== currency) {
        Alert.alert('Currency mismatch', 'New items cannot be added while the business currency differs from this draft currency.');
        return false;
      }
      const selected = itemOptions.find((it) => it.value === itemId);
      const currentQuantity = Number((watch('items') ?? [])[index]?.quantity ?? 1);
      const price = selected?.price ?? 0;
      setValue(`items.${index}.item` as const, itemId as any, { shouldDirty: true });
      setValue(`items.${index}.quantity` as const, currentQuantity as any, { shouldDirty: true });
      setValue(`items.${index}.price` as const, price as any, { shouldDirty: true });
      setValue(`items.${index}.nameSnapshot` as const, selected?.label ?? '', { shouldDirty: true });
      setValue(`items.${index}.description` as const, selected?.description ?? '', { shouldDirty: true });
      setValue(`items.${index}.taxRateBps` as const, selected?.taxRateBps ?? 0, { shouldDirty: true });
      setValue(`items.${index}.lineId` as const, undefined, { shouldDirty: true });
      setValue(`items.${index}.clientLineKey` as const, itemId ? newDraftId() : undefined, { shouldDirty: true });
      return true;
    },
    [authUser?.base_currency, currency, invoice, itemOptions, setValue, watch],
  );

  const onSubmit = useCallback(async (values: FormValues) => {
    const currentDraftKey = draftKey;
    const currentAccountId = accountId;
    if (!currentDraftKey || !currentAccountId) {
      Alert.alert('Error', 'Your account could not be identified. Sign in again before saving this invoice.');
      return;
    }
    if (recoveryBlocked) {
      Alert.alert('Invoice recovery needed', 'Resolve the saved draft or recovery-storage issue before saving another invoice.');
      return;
    }

    await saveLock.run(async () => {
      setIsSaving(true);
      try {
        const customerId = getCustomerId(values.customer);
        if (!OBJECT_ID_REGEX.test(customerId)) {
          Alert.alert('Validation', 'Please select a valid customer.');
          return;
        }

        const normalizedItems = (values.items ?? [])
          .map((it) => {
            const itemId = getItemId(it.item);
            const quantity = Number(it.quantity ?? 0);
            return {
              item: itemId,
              quantity,
              ...(it.lineId ? { lineId: it.lineId } : {}),
              ...(it.clientLineKey ? { clientLineKey: it.clientLineKey } : {}),
            };
          });

        if (normalizedItems.length === 0 || normalizedItems.some((it) => !OBJECT_ID_REGEX.test(it.item) || !Number.isInteger(it.quantity) || it.quantity < 1)) {
          Alert.alert('Validation', 'Please add at least one valid item.');
          return;
        }
        if (!computeTotals.isValid) {
          Alert.alert('Validation', computeTotals.error ?? 'Invoice amounts are invalid.');
          return;
        }

        const payload = {
          ...(values._id ? { _id: values._id } : {}),
          customer: customerId,
          issued: normalizeDate(values.issued),
          due: normalizeDate(values.due),
          items: normalizedItems,
          discount: computeTotals.discount,
        };

        const outcome = await saveInvoiceWithRecovery({
          persistence: draftPersistence,
          draftKey: currentDraftKey,
          accountId: currentAccountId,
          draftId: draftId.current,
          values,
          payload,
          save: (body, idempotencyKey) =>
            upsertInvoice({ body, idempotencyKey }).unwrap(),
          onServerSaved: () => { draftFinalized.current = true; },
        });

        if (outcome.recoveryRequired) {
          Alert.alert(
            outcome.cleanupError ? 'Invoice save confirmed; recovery needed' : 'Invoice recovery needed',
            outcome.cleanupError
              ? 'The server saved the invoice, but recovery details could not be stored. Do not start another invoice; retry this same save to recover it.'
              : 'The save may have reached the server, but its identity is not available yet. Retry this same invoice; the saved idempotency key will be reused.',
          );
          return;
        }

        const savedInvoice = invoiceFromResponse(outcome.response);
        const cleanupMessage = outcome.cleanupError
          ? ' The invoice is saved, but local draft cleanup failed. Do not create another copy; the saved operation will be recovered safely.'
          : '';
        allowExitRef.current = true;
        reset(values);
        Alert.alert(
          'Success',
          `${savedInvoice?.number ? `Invoice ${String(savedInvoice.number)} saved successfully.` : 'Invoice saved successfully.'}${cleanupMessage}`,
        );
        navigation.dispatch(CommonActions.goBack());
      } catch (err: unknown) {
        const message = messageFromError(err) ?? (err instanceof Error ? err.message : undefined);
        Alert.alert(
          'Error',
          `${message ?? 'Failed to save invoice.'} If this was a timeout, retry this same invoice; its idempotency key will be reused.`,
        );
      } finally {
        setIsSaving(false);
      }
    });
  }, [
    accountId,
    computeTotals.discount,
    computeTotals.error,
    computeTotals.isValid,
    draftKey,
    navigation,
    recoveryBlocked,
    reset,
    upsertInvoice,
  ]);

  // dirty guard
  useEffect(() => {
    const beforeRemove = (e: any) => {
      if (allowExitRef.current) return;
      if (!formState.isDirty) return;
      e.preventDefault();

      Alert.alert('Unsaved changes', 'You have unsaved changes. Discard them?', [
        { text: 'Cancel', style: 'cancel', onPress: () => {} },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            if (!draftKey) {
              allowExitRef.current = true;
              navigation.dispatch(e.data.action);
              return;
            }
            void draftPersistence.discard(draftKey).then((discarded) => {
              if (!discarded) {
                Alert.alert(
                  'Invoice recovery needed',
                  'This invoice has an unresolved save and cannot be discarded safely.',
                );
                return;
              }
              allowExitRef.current = true;
              navigation.dispatch(e.data.action);
            }).catch(() => {
              showStorageError('The invoice draft could not be discarded. It has been retained.');
            });
          },
        },
      ]);
    };
    const unsubscribe = (navigation as any).addListener('beforeRemove', beforeRemove);
    return unsubscribe;
  }, [draftKey, formState.isDirty, navigation, showStorageError]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {(isLoading || isSaving) && <Loader message={isSaving ? 'Saving invoice...' : 'Loading invoice...'} />}
      <InnerPageHeader title={invoiceFormTitle(invoice)} />
      <ScrollView contentContainerStyle={[styles.scrollContent, { paddingHorizontal: spacing.lg, paddingTop: spacing.lg }]}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.card }]}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Invoice Number</Text>
          <Controller
            control={control}
            name="number"
            render={({ field: { value } }) => (
              <TextInput
                accessibilityLabel="Invoice number"
                accessibilityState={{ disabled: true }}
                style={[FIELD_STYLE, styles.readOnly, {
                  borderColor: colors.border,
                  backgroundColor: colors.surfaceSecondary,
                  color: colors.textSecondary,
                }]}
                value={value}
                editable={false}
                selectTextOnFocus={false}
              />
            )}
          />
          <FieldError message={formState.errors.number?.message} />
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.card }]}>
          <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>Customer</Text>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Customer *</Text>
          <Controller
            control={control}
            name="customer"
            render={({ field: { onChange, onBlur, value } }) => (
              <View>
                <TextInput
                  accessibilityLabel="Search customers"
                  accessibilityHint="Search for a customer, then select one from the customer list."
                  placeholder="Search customers"
                  value={customerSearchText}
                  onChangeText={setCustomerSearchText}
                  placeholderTextColor={colors.placeholder}
                  style={[styles.selectionSearch, {
                    borderColor: colors.inputBorder,
                    backgroundColor: colors.inputBackground,
                    color: colors.textPrimary,
                  }]}
                />
                <View style={[styles.pickerWrap, {
                  borderColor: formState.errors.customer ? colors.error : colors.inputBorder,
                  backgroundColor: colors.inputBackground,
                }]}>
                  <Picker
                    accessibilityLabel="Customer, required"
                    accessibilityHint={formState.errors.customer?.message}
                    selectedValue={typeof value === 'string' ? value : ''}
                    onValueChange={(selectedValue) => {
                      const customerId = String(selectedValue ?? '');
                      setRetainedCustomerOption(customerOptions.find((option) => option.value === customerId) ?? null);
                      onChange(customerId);
                    }}
                    onBlur={onBlur}
                    style={[styles.picker, { color: colors.textPrimary }]}
                  >
                    <Picker.Item label="Select customer" value="" />
                    {customerOptions.map((opt) => (
                      <Picker.Item key={opt.value} label={opt.label} value={opt.value} />
                    ))}
                  </Picker>
                </View>
              </View>
            )}
          />
          <FieldError message={formState.errors.customer?.message} />
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.card }]}>
          <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>Invoice details</Text>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Issued Date *</Text>
          <Controller
            control={control}
            name="issued"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                accessibilityLabel="Issued date, required"
                accessibilityHint={formState.errors.issued?.message}
                style={[FIELD_STYLE, {
                  borderColor: formState.errors.issued ? colors.error : colors.inputBorder,
                  backgroundColor: colors.inputBackground,
                  color: colors.textPrimary,
                }]}
                value={String(value ?? '')}
                onChangeText={onChange}
                onBlur={onBlur}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.placeholder}
              />
            )}
          />
          <FieldError message={formState.errors.issued?.message} />
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.card }]}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Due Date *</Text>
          <Controller
            control={control}
            name="due"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                accessibilityLabel="Due date, required"
                accessibilityHint={formState.errors.due?.message}
                style={[FIELD_STYLE, {
                  borderColor: formState.errors.due ? colors.error : colors.inputBorder,
                  backgroundColor: colors.inputBackground,
                  color: colors.textPrimary,
                }]}
                value={String(value ?? '')}
                onChangeText={onChange}
                onBlur={onBlur}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.placeholder}
              />
            )}
          />
          <FieldError message={formState.errors.due?.message} />
        </View>

        <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>Invoice items</Text>
        <FieldError message={(formState.errors.items as any)?.message ?? (formState.errors.items as any)?.root?.message} />
        {fields.map((f, i) => (
          <View key={f.id} style={[styles.itemRowWrap, {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.card,
          }]}>
            <InvoiceItemRow
              control={control}
              index={i}
              name="items"
              itemOptions={(() => {
                const line = watchedItems[i];
                const itemId = typeof line?.item === 'string' ? line.item : '';
                if (!itemId || itemOptions.some((option) => option.value === itemId)) return itemOptions;
                return [{
                  value: itemId,
                  label: line.nameSnapshot || `Saved item (${itemId})`,
                  price: line.price,
                }, ...itemOptions];
              })()}
              itemSearch={itemSearchText}
              onItemSearchChange={setItemSearchText}
              onSelectItem={handleSelectItem}
              formatMoney={formatMoney}
              linePreview={displayedTotals.isValid ? displayedTotals.lines[i] : undefined}
              description={watchedItems[i]?.description}
              price={watchedItems[i]?.price}
            />
            <View style={styles.rowActions}>
              <AppButton
                title={`Remove item ${i + 1}`}
                accessibilityLabel={`Remove invoice item ${i + 1}`}
                variant="destructive"
                fullWidth={false}
                onPress={() => remove(i)}
              />
            </View>
          </View>
        ))}

        <Button accessibilityRole="button" accessibilityLabel="Add invoice item" onPress={() => append({ item: '', quantity: 1, price: 0, discount: 0 })}>
          <TText>+ Add Item</TText>
        </Button>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.card }]}>
          <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>Discount</Text>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Invoice discount</Text>
          <Controller
            control={control}
            name="discount"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                accessibilityLabel="Invoice discount"
                accessibilityHint={formState.errors.discount?.message}
                style={[FIELD_STYLE, {
                  borderColor: colors.inputBorder,
                  backgroundColor: colors.inputBackground,
                  color: colors.textPrimary,
                }]}
                value={value == null ? '0' : String(value)}
                onChangeText={(text) => onChange(text === '' ? 0 : text)}
                onBlur={onBlur}
                keyboardType="decimal-pad"
              />
            )}
          />
          {!computeTotals.isValid ? (
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.fieldError, { color: colors.error }]}>{computeTotals.error}</Text>
          ) : null}
          <FieldError message={formState.errors.discount?.message} />
        </View>

        <View style={[styles.totals, {
          backgroundColor: colors.surfaceSecondary,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: radius.card,
        }]}>
          <Text style={[styles.previewNotice, { color: colors.textSecondary }]}>Preview only. Saved lines retain their prices and tax rates; new items use current catalogue values.</Text>
          {displayedTotals.isValid ? (
            <>
              <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>Invoice summary</Text>
              <Text style={[styles.totalLine, { color: colors.textSecondary }]}>Subtotal: {formatMoney(displayedTotals.subtotal)}</Text>
              <Text style={[styles.totalLine, { color: colors.textSecondary }]}>Discount: {formatMoney(displayedTotals.discount)}</Text>
              <Text style={[styles.totalLine, { color: colors.textSecondary }]}>Taxable subtotal: {formatMoney(displayedTotals.taxableSubtotal)}</Text>
              <Text style={[styles.totalLine, { color: colors.textSecondary }]}>Tax: {formatMoney(displayedTotals.tax)}</Text>
              <Text style={[styles.totalLine, { color: colors.textPrimary, fontWeight: '700', fontSize: 16 }]}>Total: {formatMoney(displayedTotals.total)}</Text>
            </>
          ) : null}
        </View>

        {isEditMode && invoice ? (
          <View style={styles.exportRow}>
            <Button style={styles.exportButton} onPress={() => print(invoice)}>
              <TText>Print</TText>
            </Button>
            <Button style={styles.exportButton} onPress={() => downloadPdf(invoice)}>
              <TText>Download PDF</TText>
            </Button>
          </View>
        ) : null}

        <View style={{ height: 32 }} />
      </ScrollView>

      <BottomActionBar>
        {isEditable && displayedTotals.isValid ? (
          <View style={styles.stickyTotalRow}>
            <Text style={[styles.stickyTotalLabel, { color: colors.textSecondary }]}>Total</Text>
            <Text style={[styles.stickyTotalValue, { color: colors.textPrimary }]}>{formatMoney(displayedTotals.total)}</Text>
          </View>
        ) : null}
        <AppButton
          title={isEditable ? 'Save Invoice' : 'Issued invoices cannot be edited'}
          loading={isLoading || isSaving}
          disabled={
            isLoading ||
            isSaving ||
            recoveryBlocked ||
            !accountId ||
            readyDraftKey !== draftKey ||
            !isEditable
          }
          onPress={() => { void handleSubmit(onSubmit)(); }}
        />
      </BottomActionBar>
    </View>
  );
};

const IssuedInvoice: React.FC<{ invoice: InvoiceDetail }> = ({ invoice }) => {
  const data = issuedInvoiceValues(invoice);
  const { print, downloadPdf } = useInvoiceExport();
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const money = (value: number | string | undefined) => value == null || !data.currency
    ? 'Unavailable'
    : formatCurrencyAmount(value, data.currency, data.precision);
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <InnerPageHeader title="Invoice" />
      <ScrollView contentContainerStyle={[styles.scrollContent, { paddingBottom: 24 + insets.bottom }]}>
        <View style={styles.detailHeaderRow}>
          <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>{data.number}</Text>
          <StatusBadge status={invoice.status ?? 'issued'} />
        </View>
        <Text style={[styles.totalLine, { color: colors.textSecondary }]}>Customer: {data.customer}</Text>
        <Text style={[styles.totalLine, { color: colors.textSecondary }]}>Issued: {String(invoice.issued ?? '').split('T')[0]}</Text>
        <Text style={[styles.totalLine, { color: colors.textSecondary }]}>Due: {String(invoice.due ?? '').split('T')[0]}</Text>
        <Text style={[styles.totalLine, { color: colors.textSecondary }]}>Currency: {data.currency ?? 'Unavailable'}</Text>
        {data.lines.map((line, index) => (
          <View key={index} style={[styles.itemRowWrap, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.card }]}>
            <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>{line.name ?? 'Item details unavailable'}</Text>
            {line.description ? <Text style={[styles.totalLine, { color: colors.textSecondary }]}>{line.description}</Text> : null}
            <Text style={[styles.totalLine, { color: colors.textSecondary }]}>Quantity: {line.quantity}</Text>
            <Text style={[styles.totalLine, { color: colors.textSecondary }]}>Unit price: {money(line.price)}</Text>
            <Text style={[styles.totalLine, { color: colors.textSecondary }]}>Subtotal: {money(line.subtotal)}</Text>
            <Text style={[styles.totalLine, { color: colors.textSecondary }]}>Discount: {money(line.discount)}</Text>
            <Text style={[styles.totalLine, { color: colors.textSecondary }]}>Tax ({line.taxRateBps === undefined ? 'rate unavailable' : `${line.taxRateBps / 100}%`}): {money(line.taxAmount)}</Text>
            <Text style={[styles.totalLine, { color: colors.textPrimary }]}>Line total: {money(line.total)}</Text>
          </View>
        ))}
        <View style={[styles.totals, { backgroundColor: colors.surfaceSecondary, borderColor: colors.border, borderWidth: 1, borderRadius: radius.card }]}>
          <Text style={[styles.totalLine, { color: colors.textSecondary }]}>Subtotal: {money(data.subtotal)}</Text>
          <Text style={[styles.totalLine, { color: colors.textSecondary }]}>Discount: {money(data.discount)}</Text>
          <Text style={[styles.totalLine, { color: colors.textSecondary }]}>Taxable subtotal: {money(data.taxableSubtotal)}</Text>
          <Text style={[styles.totalLine, { color: colors.textSecondary }]}>Tax: {money(data.tax)}</Text>
          <Text style={[styles.totalLine, { color: colors.textPrimary, fontWeight: '700' }]}>Total: {money(data.total)}</Text>
        </View>
        <View style={styles.exportRow}>
          <Button style={styles.exportButton} onPress={() => print(invoice)}><TText>Print</TText></Button>
          <Button style={styles.exportButton} onPress={() => downloadPdf(invoice)}><TText>Download PDF</TText></Button>
        </View>
        <Text style={[styles.previewNotice, { color: colors.textSecondary }]}>Issued invoices cannot be edited.</Text>
      </ScrollView>
    </View>
  );
};

const InvoiceForm: React.FC = () => {
  const route = useRoute();
  const { colors } = useAppTheme();
  const params = route.params as { invoice?: { _id?: string; id?: string } | null } | undefined;
  const reference = params?.invoice;
  const id = reference?._id ?? reference?.id;
  const [getInvoice] = useLazyGetInvoiceQuery();
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ id: string; invoice: InvoiceDetail } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setLoaded(null);
    setFailed(false);
    if (id) {
      void loadInvoiceDetail(id, (invoiceId) => getInvoice(invoiceId).unwrap())
        .then((detail) => {
          if (detail.issuedSnapshot || (detail.status && detail.status !== 'draft')) issuedInvoiceValues(detail);
          else invoiceFormValues(detail);
          if (active) setLoaded({ id, invoice: detail });
        })
        .catch(() => { if (active) setFailed(true); });
    } else if (reference) {
      setFailed(true);
    }
    return () => { active = false; };
  }, [getInvoice, id, attempt, Boolean(reference)]);

  if (!reference) return <InvoiceFormContent />;
  if (failed) return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <InnerPageHeader title="Invoice" />
      <RequestErrorState message="Could not load complete invoice details." onRetry={() => setAttempt((value) => value + 1)} />
    </View>
  );
  if (!loaded || loaded.id !== id) return <View style={[styles.container, { backgroundColor: colors.background }]}><InnerPageHeader title="Invoice" /><Loader /></View>;
  if (loaded.invoice.issuedSnapshot || (loaded.invoice.status && loaded.invoice.status !== 'draft')) return <IssuedInvoice invoice={loaded.invoice} />;
  return <InvoiceFormContent key={id} invoice={loaded.invoice} />;
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: 10, paddingTop: 10 },
  card: { padding: 10, marginBottom: 10, borderWidth: 1 },
  label: { fontSize: 13, marginBottom: 6 },
  selectionSearch: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    marginBottom: 4,
  },
  pickerWrap: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 6,
    justifyContent: 'center',
  },
  picker: {
    minHeight: 48,
    paddingHorizontal: 8,
  },
  exportRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  exportButton: { flex: 1 },
  readOnly: {},
  readOnlyNumber: { ...FIELD_STYLE, textAlignVertical: 'center' },
  invalid: {},
  fieldError: { fontSize: 12, marginTop: 4 },
  sectionLabel: { fontSize: 14, fontWeight: '600', marginVertical: 10 },
  itemRowWrap: { marginBottom: 12, padding: 8, borderWidth: 1 },
  rowActions: { marginTop: 8, alignItems: 'flex-end' },
  totals: { marginTop: 16, padding: 12 },
  totalLine: { fontSize: 13, marginBottom: 4 },
  previewNotice: { fontSize: 12, marginBottom: 6 },
  stickyTotalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  stickyTotalLabel: { fontSize: 14, fontWeight: '600' },
  stickyTotalValue: { fontSize: 16, fontWeight: '700' },
  detailHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});

export default InvoiceForm;
