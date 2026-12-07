import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { Button, Text as TText } from 'tamagui';
import { useForm, useFieldArray, Controller, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute, CommonActions } from '@react-navigation/native';
import invoiceSchema, { type Invoice } from '../../types/schemas/invoice.schema';
import InvoiceItemRow from '@features/invoices/components/InvoiceItemRow';
import { useInvoiceExport } from '@features/invoices/hooks/useInvoiceExport';
import { calculateGrandTotal } from '@features/invoices/utils/calculations';
import { useUpsertInvoiceMutation, useGetCustomersQuery, useGetItemsQuery } from '@store/apis/dataApi';
import Loader from '@components/Loader';
import InnerPageHeader from '@components/InnerPageHeader';
import { useAuthUser } from '@store/hooks';
import { currencyFractionDigits, formatMoney as formatCurrencyAmount } from '../../utils/money';

const DRAFT_VERSION = 1;
const DRAFT_KEY = (accountId: string, id?: string) => `invoice_draft:v${DRAFT_VERSION}:${accountId}:${id ?? 'new'}`;
const FIELD_STYLE = {
  minHeight: 40,
  borderWidth: 1,
  borderColor: 'rgba(15,23,42,0.12)',
  borderRadius: 6,
  backgroundColor: '#fff',
  paddingHorizontal: 8,
  fontSize: 14,
  color: '#0f172a',
};

type FormValues = Invoice & { issued: string | Date; due: string | Date };
const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

const generateOperationKey = () => `invoice-${Date.now()}-${Math.random().toString(36).slice(2, 14)}`;
const newDraftId = () => `draft-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const messageFromError = (error: unknown): string | undefined => {
  if (!error || typeof error !== 'object' || !('data' in error)) return undefined;
  const data = error.data;
  return data && typeof data === 'object' && 'message' in data && typeof data.message === 'string'
    ? data.message
    : undefined;
};

const FieldError: React.FC<{ message?: string }> = ({ message }) =>
  message ? <Text style={styles.fieldError}>{message}</Text> : null;

const InvoiceForm: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const routeParams = (route.params as { invoice?: Invoice } | undefined) ?? {};
  const invoice = routeParams.invoice as Invoice | undefined;
  const isEditMode = Boolean(invoice?._id);
  const invoiceStatus = (invoice as (Invoice & { status?: string }) | undefined)?.status;
  const isEditable = !invoice || !invoiceStatus || invoiceStatus === 'draft';
  const authUser = useAuthUser();
  const accountId = authUser?._id ?? authUser?.id ?? 'unknown';
  const currency = authUser?.base_currency ?? 'USD';
  const currencyDigits = useMemo(() => currencyFractionDigits(currency), [currency]);
  const roundMoney = (amount: number) => Math.round(amount * (10 ** currencyDigits)) / (10 ** currencyDigits);
  const formatMoney = (amount: number) => formatCurrencyAmount(amount, currency);
  const draftKey = DRAFT_KEY(accountId, invoice?._id);

  const { data: customersData = [] } = useGetCustomersQuery();
  const { data: itemsData = [] } = useGetItemsQuery();
  const { print, downloadPdf } = useInvoiceExport();

  const formatDate = (d: unknown) => {
    if (!d) return '';
    if (typeof d === 'string') return d.split('T')[0];
    return d instanceof Date
      ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      : '';
  };

  const initialValues = useMemo<FormValues>(() => ({
    _id: invoice?._id,
    customer:
      (typeof invoice?.customer === 'string' ? invoice.customer : (invoice?.customer as { _id?: string } | undefined)?._id) ?? '',
    number: invoice?.number ?? 'Assigned when saved',
    issued: invoice?.issued ? formatDate(invoice.issued) : formatDate(new Date()),
    due: invoice?.due ? formatDate(invoice.due) : formatDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)),
    notes: invoice?.notes ?? '',
    items:
      invoice?.items?.map((it) => ({
        ...it,
        item:
          (typeof it.item === 'string'
            ? it.item
            : (it.item as { _id?: string; id?: string } | undefined)?._id ??
              (it.item as { _id?: string; id?: string } | undefined)?.id) ?? '',
        quantity: Number(it.quantity ?? 0),
        price: Number(it.price ?? (it.subtotal ?? 0)),
        discount: Number(it.discount ?? 0),
      })) ?? [{ item: '', quantity: 1, price: 0, discount: 0 }],
  }), [invoice]);

  const { control, handleSubmit, watch, reset, setValue, formState } = useForm<FormValues>({
    resolver: zodResolver(invoiceSchema),
    mode: 'onTouched',
    defaultValues: initialValues,
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const [upsertInvoice, { isLoading }] = useUpsertInvoiceMutation();
  const draftId = useRef(newDraftId());

  const customerOptions = useMemo(
    () =>
      customersData
        .map((customer: any) => ({
          value: String(customer?._id ?? customer?.id ?? ''),
          label: customer?.name ? `${customer.name}` : String(customer?._id ?? customer?.id ?? ''),
        }))
        .filter((c) => OBJECT_ID_REGEX.test(c.value)),
    [customersData],
  );

  const itemOptions = useMemo(
    () =>
      itemsData
        .map((item: any) => ({
          value: String(item?._id ?? item?.id ?? ''),
          label: item?.name ? `${item.name}` : String(item?._id ?? item?.id ?? ''),
          price: Number(item?.unit_price ?? item?.price ?? 0),
        }))
        .filter((i) => OBJECT_ID_REGEX.test(i.value)),
    [itemsData],
  );

  useEffect(() => {
    reset(initialValues);
  }, [initialValues, reset]);

  // Autosave draft
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydratedDraft = useRef(false);
  const allowExitRef = useRef(false);
  const watchAll = watch();
  useEffect(() => {
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    saveTimeout.current = setTimeout(async () => {
      try {
        if (!hydratedDraft.current) return;
        await AsyncStorage.setItem(draftKey, JSON.stringify({ version: DRAFT_VERSION, draftId: draftId.current, values: watchAll }));
      } catch (e) {
        // ignore
      }
    }, 800);
    return () => {
      if (saveTimeout.current) clearTimeout(saveTimeout.current);
    };
  }, [watchAll, draftKey]);

  // restore draft
  useEffect(() => {
    let mounted = true;
    hydratedDraft.current = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(draftKey);
        if (raw && mounted) {
          const parsed = JSON.parse(raw);
          if (parsed?.version === DRAFT_VERSION && parsed.values) {
            Alert.alert('Draft found', 'Restore your saved invoice draft?', [
              { text: 'Discard', style: 'destructive', onPress: () => { if (saveTimeout.current) clearTimeout(saveTimeout.current); void AsyncStorage.removeItem(draftKey); hydratedDraft.current = true; } },
              { text: 'Restore', onPress: () => { reset(parsed.values); draftId.current = parsed.draftId ?? draftId.current; hydratedDraft.current = true; } },
            ]);
          } else {
            await AsyncStorage.removeItem(draftKey);
            hydratedDraft.current = true;
          }
        } else {
          hydratedDraft.current = true;
        }
      } catch (e) {
        // ignore
        hydratedDraft.current = true;
      }
    })();
    return () => { mounted = false; };
  }, [draftKey, isEditMode, reset]);

  const watchedItems = useWatch({ control, name: 'items' }) ?? [];
  const computeTotals = useMemo(() => calculateGrandTotal(watchedItems as any, 0, currencyDigits), [watchedItems, currencyDigits]);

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
      const selected = itemOptions.find((it) => it.value === itemId);
      const currentQuantity = Number((watch('items') ?? [])[index]?.quantity ?? 1);
      const price = Number(selected?.price ?? 0);
      setValue(`items.${index}.item` as const, itemId as any, { shouldDirty: true });
      setValue(`items.${index}.quantity` as const, currentQuantity as any, { shouldDirty: true });
      setValue(`items.${index}.price` as const, price as any, { shouldDirty: true });
    },
    [itemOptions, setValue, watch],
  );

  const onSubmit = useCallback(async (values: FormValues) => {
    const customerId = getCustomerId(values.customer);
    if (!OBJECT_ID_REGEX.test(customerId)) {
      Alert.alert('Validation', 'Please select a valid customer.');
      return;
    }

    const normalizedItems = (values.items ?? [])
      .map((it) => {
        const itemId = getItemId(it.item);
        const quantity = Number(it.quantity ?? 0);
        return { item: itemId, quantity };
      })
      .filter((it) => OBJECT_ID_REGEX.test(it.item) && it.quantity > 0);

    if (normalizedItems.length === 0) {
      Alert.alert('Validation', 'Please add at least one valid item.');
      return;
    }

    const payload = {
      ...(values._id ? { _id: values._id } : {}),
      customer: customerId,
      issued: normalizeDate(values.issued),
      due: normalizeDate(values.due),
      items: normalizedItems,
      discount: String(roundMoney(computeTotals.discount)),
      notes: values.notes,
    };

    try {
      const requestText = JSON.stringify(payload);
      const keyStorage = `${draftKey}:create-operation`;
      const prior = await AsyncStorage.getItem(keyStorage);
      let operation = prior ? JSON.parse(prior) as { requestText?: string; key?: string } : {};
      if (operation.requestText !== requestText || !operation.key) {
        operation = { requestText, key: generateOperationKey() };
        await AsyncStorage.setItem(keyStorage, JSON.stringify(operation));
      }
      await AsyncStorage.setItem(draftKey, JSON.stringify({
        version: DRAFT_VERSION,
        values,
        draftId: draftId.current,
      }));
      const response = await upsertInvoice({ body: payload, idempotencyKey: operation.key! }).unwrap() as any;
      const savedInvoice = response?.invoice ?? response?.data?.invoice ?? response?.data ?? response;
      if (savedInvoice?._id && !values._id) {
        // Preserve server identity for subsequent edits/retries.
        await AsyncStorage.setItem(`${draftKey}:server-id`, String(savedInvoice._id));
      }
      await AsyncStorage.removeItem(draftKey);
      await AsyncStorage.removeItem(keyStorage);
      // Bypass dirty-state guard after a successful save.
      allowExitRef.current = true;
      reset(values);
      Alert.alert('Success', savedInvoice?.number ? `Invoice ${savedInvoice.number} saved successfully` : 'Invoice saved successfully');
      navigation.dispatch(CommonActions.goBack());
    } catch (err: unknown) {
      Alert.alert('Error', messageFromError(err) ?? 'Failed to save invoice');
    }
  }, [computeTotals.discount, draftKey, navigation, roundMoney, upsertInvoice]);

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
            void AsyncStorage.removeItem(draftKey);
            allowExitRef.current = true;
            navigation.dispatch(e.data.action);
          },
        },
      ]);
    };
    const unsubscribe = (navigation as any).addListener('beforeRemove', beforeRemove);
    return unsubscribe;
  }, [draftKey, formState.isDirty, navigation]);

  return (
    <View style={styles.container}>
      {isLoading && <Loader />}
      <InnerPageHeader title="Invoice" />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <Text style={styles.label}>Invoice Number</Text>
          <Controller
            control={control}
            name="number"
            render={({ field: { value } }) => (
              <TextInput style={[FIELD_STYLE, styles.readOnly]} value={value} editable={false} selectTextOnFocus={false} />
            )}
          />
          <FieldError message={formState.errors.number?.message} />
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Customer *</Text>
          <Controller
            control={control}
            name="customer"
            render={({ field: { onChange, onBlur, value } }) => (
              <View style={[styles.pickerWrap, formState.errors.customer && styles.invalid]}>
                <Picker
                  selectedValue={typeof value === 'string' ? value : ''}
                  onValueChange={(selectedValue) => onChange(String(selectedValue ?? ''))}
                  onBlur={onBlur}
                  style={styles.picker}
                >
                  <Picker.Item label="Select customer" value="" />
                  {customerOptions.map((opt) => (
                    <Picker.Item key={opt.value} label={opt.label} value={opt.value} />
                  ))}
                </Picker>
              </View>
            )}
          />
          <FieldError message={formState.errors.customer?.message} />
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Issued Date *</Text>
          <Controller
            control={control}
            name="issued"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                style={[FIELD_STYLE, formState.errors.issued && styles.invalid]}
                value={String(value ?? '')}
                onChangeText={onChange}
                onBlur={onBlur}
                placeholder="YYYY-MM-DD"
              />
            )}
          />
          <FieldError message={formState.errors.issued?.message} />
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Due Date *</Text>
          <Controller
            control={control}
            name="due"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                style={[FIELD_STYLE, formState.errors.due && styles.invalid]}
                value={String(value ?? '')}
                onChangeText={onChange}
                onBlur={onBlur}
                placeholder="YYYY-MM-DD"
              />
            )}
          />
          <FieldError message={formState.errors.due?.message} />
        </View>

        <Text style={styles.sectionLabel}>Items</Text>
        <FieldError message={(formState.errors.items as any)?.message ?? (formState.errors.items as any)?.root?.message} />
        {fields.map((f, i) => (
          <View key={f.id} style={styles.itemRowWrap}>
            <InvoiceItemRow control={control} index={i} name="items" itemOptions={itemOptions} onSelectItem={handleSelectItem} formatMoney={formatMoney} />
            <View style={styles.rowActions}>
              <Button size="$2" onPress={() => remove(i)}>
                <TText fontSize="$2">Remove</TText>
              </Button>
            </View>
          </View>
        ))}

        <Button onPress={() => append({ item: '', quantity: 1, price: 0, discount: 0 })}>
          <TText>+ Add Item</TText>
        </Button>

        <View style={styles.totals}>
          <Text style={styles.totalLine}>Subtotal: {formatMoney(computeTotals.subtotal)}</Text>
          <Text style={styles.totalLine}>Discount: {formatMoney(computeTotals.discount)}</Text>
          <Text style={styles.totalLine}>Tax: {formatMoney(computeTotals.tax)}</Text>
          <Text style={[styles.totalLine, { fontWeight: '700', fontSize: 16 }]}>Total: {formatMoney(computeTotals.total)}</Text>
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

      <View style={styles.footer}>
        <Button onPress={handleSubmit(onSubmit)} disabled={isLoading || !isEditable} style={styles.saveButton}>
          <TText style={styles.saveButtonText}>{isEditable ? 'Save Invoice' : 'Issued invoices cannot be edited'}</TText>
        </Button>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: 10, paddingTop: 10 },
  card: { backgroundColor: '#fff', padding: 10, marginBottom: 10, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' },
  label: { fontSize: 13, color: '#475569', marginBottom: 6 },
  pickerWrap: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.12)',
    borderRadius: 6,
    backgroundColor: '#fff',
    justifyContent: 'center',
  },
  picker: {
    minHeight: 40,
    paddingHorizontal: 8,
  },
  exportRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  exportButton: { flex: 1 },
  readOnly: { backgroundColor: '#f1f5f9', color: '#64748b' },
  readOnlyNumber: { ...FIELD_STYLE, color: '#64748b', textAlignVertical: 'center' },
  invalid: { borderColor: '#f32013' },
  fieldError: { color: '#f32013', fontSize: 12, marginTop: 4 },
  sectionLabel: { fontSize: 14, fontWeight: '600', marginVertical: 10, color: '#1e293b' },
  itemRowWrap: { marginBottom: 12, backgroundColor: '#fff', padding: 8, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' },
  rowActions: { marginTop: 8, alignItems: 'flex-end' },
  totals: { marginTop: 16, padding: 12, backgroundColor: '#f1f5f9', borderRadius: 6 },
  totalLine: { fontSize: 13, marginBottom: 4, color: '#475569' },
  footer: { padding: 10, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.06)', backgroundColor: '#fff' },
  saveButton: { width: '100%', backgroundColor: '#2563eb', alignItems: 'center', justifyContent: 'center' },
  saveButtonText: { color: '#fff', fontWeight: '700' },
});

export default InvoiceForm;
