import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { useRoute, type RouteProp } from '@react-navigation/native';
import InnerPageHeader from '../../components/InnerPageHeader';
import { AppButton } from '../../shared/components/AppButton';
import { AppEmptyState } from '../../shared/components/AppEmptyState';
import { AppErrorMessage } from '../../shared/components/AppErrorMessage';
import { AppLoadingState } from '../../shared/components/AppLoadingState';
import { AppTextInput } from '../../shared/components/AppTextInput';
import { useCreatePaymentMutation, useGetInvoiceQuery, useGetInvoicesQuery } from '../../store/apis/dataApi';
import type { RootStackParamList } from '../../types';
import type { CreatePaymentRequest } from '../../types/api';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';
import { currencyFractionDigits, formatMoney } from '../../utils/money';
import { Actions } from '../../utils/NavigationService';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';

type ManualRoute = RouteProp<RootStackParamList, 'manualPayment'>;

const makeIdempotencyKey = (): string =>
  `manual-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

const ManualPayment: React.FC = () => {
  const route = useRoute<ManualRoute>();
  const initialInvoiceId = route.params?.invoiceId ?? '';
  const { colors } = useAppTheme();
  const [invoiceId, setInvoiceId] = React.useState(initialInvoiceId);
  const [amount, setAmount] = React.useState('');
  const [method, setMethod] = React.useState<'cash' | 'bank_transfer' | 'check'>('cash');
  const [error, setError] = React.useState('');
  const [submitted, setSubmitted] = React.useState(false);
  const [success, setSuccess] = React.useState('');
  const [searchText, setSearchText] = React.useState('');
  const [invoicePage, setInvoicePage] = React.useState(1);
  const navigationTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const keyRef = React.useRef('');
  const logicalRequestRef = React.useRef('');
  const [createPayment, createResult] = useCreatePaymentMutation();

  const invoiceQuery = useGetInvoiceQuery(initialInvoiceId, { skip: !initialInvoiceId });
  const search = useDebouncedValue(searchText.trim(), 300);
  const invoiceListArgs = React.useMemo(() => ({
    page: invoicePage,
    limit: 25,
    search: search || undefined,
    status: 'issued',
    sortBy: 'createdAt',
    sortOrder: 'desc' as const,
  }), [invoicePage, search]);
  const invoicesQuery = useGetInvoicesQuery(
    invoiceListArgs,
    { skip: Boolean(initialInvoiceId) },
  );

  const selectedInvoice = initialInvoiceId
    ? invoiceQuery.data
    : invoicesQuery.data?.invoices.find((invoice) => invoice._id === invoiceId);
  const invoiceCurrency = (selectedInvoice?.currency || 'USD').toUpperCase();
  const precision = selectedInvoice?.currencyPrecision ?? currencyFractionDigits(invoiceCurrency);
  const outstanding = selectedInvoice?.amount_due;
  const eligible = selectedInvoice?.status === 'issued';

  const selectableInvoices = initialInvoiceId ? [] : (invoicesQuery.data?.invoices ?? []).filter((invoice) => invoice.status === 'issued');

  React.useEffect(() => () => {
    if (navigationTimer.current) clearTimeout(navigationTimer.current);
  }, []);

  const amountIsValid = (value: string): boolean => {
    if (!/^\d+(?:\.\d+)?$/.test(value.trim())) return false;
    const parts = value.trim().split('.');
    if (parts.length === 2 && parts[1].length > precision) return false;
    return parts[0] !== '0' || (parts[1]?.split('').some((digit) => digit !== '0') ?? false);
  };

  const overOutstanding = React.useMemo(() => {
    if (!amountIsValid(amount) || outstanding === undefined) return false;
    const dueMinor = toMinorUnits(String(outstanding), precision);
    const enteredMinor = toMinorUnits(amount.trim(), precision);
    return enteredMinor !== null && dueMinor !== null && enteredMinor > dueMinor;
  }, [amount, outstanding, precision]);

  const submit = async () => {
    setError('');
    setSuccess('');
    if (!invoiceId) {
      setError('Select an invoice.');
      return;
    }
    if (!selectedInvoice || !eligible) {
      setError('The invoice must be issued before recording a payment.');
      return;
    }
    if (!amountIsValid(amount)) {
      setError(`Enter a positive amount with no more than ${precision} decimal places.`);
      return;
    }

    const body: CreatePaymentRequest = {
      invoice: invoiceId,
      amount: amount.trim(),
      currency: invoiceCurrency,
      method,
      status: 'completed',
    };
    const logicalRequest = JSON.stringify(body);

    if (submitted && logicalRequestRef.current === logicalRequest) return;
    if (logicalRequestRef.current !== logicalRequest) {
      logicalRequestRef.current = logicalRequest;
      keyRef.current = makeIdempotencyKey();
    }
    setSubmitted(true);

    try {
      await createPayment({ body, idempotencyKey: keyRef.current }).unwrap();
      setSubmitted(true);
      setSuccess('Payment recorded successfully.');
      navigationTimer.current = setTimeout(() => Actions.invoiceDetails({ invoiceId }), 500);
    } catch (requestError: unknown) {
      setSubmitted(false);
      const record = requestError as { data?: { message?: string; errors?: unknown } };
      if (typeof record.data?.message === 'string') {
        setError(record.data.message);
      } else if (Array.isArray(record.data?.errors)) {
        setError(record.data.errors.join(' '));
      } else {
        setError('Payment could not be recorded. The same submission can be retried safely.');
      }
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <InnerPageHeader title="Record payment" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}>
        {!initialInvoiceId ? (
          <>
            <AppTextInput
              label="Search invoices"
              value={searchText}
              onChangeText={(value) => {
                setSearchText(value);
                setInvoicePage(1);
                setInvoiceId('');
                setSubmitted(false);
              }}
              placeholder="Invoice number or customer"
            />
            {invoicesQuery.isLoading ? (
              <AppLoadingState message="Loading issued invoices..." size="small" style={{ padding: spacing.md }} />
            ) : invoicesQuery.isError ? (
              <View style={{ marginBottom: spacing.md }}>
                <AppErrorMessage message="Invoices could not be loaded." />
                <AppButton title="Retry" variant="outline" onPress={() => { void invoicesQuery.refetch(); }} fullWidth={false} />
              </View>
            ) : selectableInvoices.length === 0 ? (
              <AppEmptyState
                title="No eligible invoices"
                message="No issued invoices are available. Add or issue an invoice before recording a payment."
                icon="document-text-outline"
                style={{ marginBottom: spacing.md }}
              />
            ) : (
              <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface, marginBottom: spacing.sm, paddingHorizontal: spacing.sm }}>
                <Picker
                  accessibilityLabel="Invoice"
                  selectedValue={invoiceId}
                  onValueChange={(value) => { setInvoiceId(String(value)); setSubmitted(false); setSuccess(''); }}
                  style={{ height: 52, color: colors.textPrimary }}
                  dropdownIconColor={colors.textSecondary}
                >
                  <Picker.Item label="Select an issued invoice" value="" color={colors.textPrimary} />
                  {selectableInvoices.map((invoice) => {
                    const customer = typeof invoice.customer === 'object' ? invoice.customer : null;
                    const customerLabel = customer?.name || customer?.company || '';
                    const outstandingLabel = invoice.amount_due === undefined || invoice.amount_due === null
                      ? 'Outstanding unavailable'
                      : `Outstanding ${formatMoney(invoice.amount_due, invoice.currency || 'USD', invoice.currencyPrecision ?? currencyFractionDigits(invoice.currency || 'USD'))}`;
                    return (
                      <Picker.Item
                        key={invoice._id ?? invoice.id}
                        label={[invoice.number, customerLabel, outstandingLabel].filter(Boolean).join(' · ')}
                        value={invoice._id ?? invoice.id}
                        color={colors.textPrimary}
                      />
                    );
                  })}
                </Picker>
              </View>
            )}
            {invoicesQuery.data?.pagination?.hasNextPage ? (
              <AppButton
                title="Load more invoices"
                variant="outline"
                loading={invoicesQuery.isFetching}
                onPress={() => setInvoicePage((value) => value + 1)}
                fullWidth={false}
              />
            ) : null}
          </>
        ) : null}

        {initialInvoiceId && invoiceQuery.isLoading ? (
          <AppLoadingState message="Loading invoice..." size="small" style={{ padding: spacing.md }} />
        ) : selectedInvoice ? (
          <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface, padding: spacing.lg, marginBottom: spacing.md }}>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Invoice</Text>
            <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700', marginTop: 3 }}>{selectedInvoice.number}</Text>
            <Text style={{ color: colors.textSecondary, marginTop: 6 }}>
              Outstanding: {outstanding === undefined ? 'Unavailable' : formatMoney(outstanding, invoiceCurrency, precision)}
            </Text>
          </View>
        ) : null}
        {initialInvoiceId && invoiceQuery.isError ? (
          <View style={{ marginBottom: spacing.md }}>
            <AppErrorMessage message="Invoice could not be loaded." />
            <AppButton title="Retry invoice" variant="outline" onPress={() => { void invoiceQuery.refetch(); }} />
          </View>
        ) : null}
        {selectedInvoice && !eligible ? (
          <Text accessibilityRole="alert" style={{ color: colors.warning, marginBottom: spacing.md }}>
            This invoice is not eligible. Only issued invoices can receive payments.
          </Text>
        ) : null}

        <AppTextInput
          label="Amount"
          required
          value={amount}
          onChangeText={(value) => { setAmount(value); setSubmitted(false); }}
          keyboardType="decimal-pad"
          placeholder={`0.${'0'.repeat(precision)}`}
          error={amount.length > 0 && !amountIsValid(amount) ? `Use a positive decimal with ${precision} decimal places or fewer.` : undefined}
        />
        {overOutstanding ? (
          <Text accessibilityRole="alert" style={{ color: colors.warning, fontSize: 13, marginBottom: spacing.md }}>
            This amount is greater than the displayed outstanding balance. The backend will remain authoritative.
          </Text>
        ) : null}

        <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface, marginBottom: spacing.md, paddingHorizontal: spacing.sm }}>
          <Picker
            accessibilityLabel="Payment method"
            selectedValue={method}
            onValueChange={(value) => { setMethod(value as 'cash' | 'bank_transfer' | 'check'); setSubmitted(false); }}
            style={{ height: 52, color: colors.textPrimary }}
            dropdownIconColor={colors.textSecondary}
          >
            <Picker.Item label="Cash" value="cash" color={colors.textPrimary} />
            <Picker.Item label="Bank transfer" value="bank_transfer" color={colors.textPrimary} />
            <Picker.Item label="Check" value="check" color={colors.textPrimary} />
          </Picker>
        </View>

        {error ? <Text accessibilityRole="alert" style={{ color: colors.error, marginBottom: spacing.md }}>{error}</Text> : null}
        {success ? (
          <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ color: colors.success, marginBottom: spacing.md }}>{success}</Text>
        ) : null}
        <AppButton
          title="Record completed payment"
          onPress={() => { void submit(); }}
          loading={createResult.isLoading}
          disabled={createResult.isLoading || submitted || !eligible}
        />
      </ScrollView>
    </View>
  );
};

const toMinorUnits = (value: string, precision: number): bigint | null => {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!match) return null;
  const fraction = (match[2] ?? '').padEnd(precision, '0').slice(0, precision);
  const scale = 10n ** BigInt(precision);
  return BigInt(match[1]) * scale + (fraction ? BigInt(fraction) : 0n);
};

export default ManualPayment;
