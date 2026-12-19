import React from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import InnerPageHeader from '../../components/InnerPageHeader';
import StatusBadge from '../../components/StatusBadge';
import { AppButton } from '../../shared/components/AppButton';
import { AppErrorMessage } from '../../shared/components/AppErrorMessage';
import { useLazyGetInvoiceQuery, useSendInvoiceMutation, useUpdateInvoiceStatusMutation } from '../../store/apis/dataApi';
import type { RootStackParamList } from '../../types';
import type { Invoice } from '../../types/domain';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';
import { currencyFractionDigits, formatMoney } from '../../utils/money';
import { presentInvoice } from '../../features/invoices/utils/invoicePresentation';
import { Actions } from '../../utils/NavigationService';
import { useInvoiceExport } from '../../features/invoices/hooks/useInvoiceExport';
import { InvoicePaymentSummary } from '../../features/invoices/components/InvoicePaymentSummary';
import { invoicePaymentId, invoiceSendKey, retryInvoiceSendWithNewKey } from '../../features/invoices/utils/invoiceUiUtils';
import { extractErrorMessage } from '../../shared/errors/errorTypes';

type DetailsRoute = RouteProp<RootStackParamList, 'invoiceDetails'>;
const formatDate = (value: string | number | undefined): string => {
  if (!value) return 'Unavailable';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const timestamp = typeof value === 'number' ? value : new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return 'Unavailable';
  const date = new Date(timestamp).toISOString().split('T')[0];
  return date.includes('NaN') ? 'Unavailable' : date;
};

const InvoiceDetails: React.FC = () => {
  const route = useRoute<DetailsRoute>();
  const { colors } = useAppTheme();
  const [getInvoice] = useLazyGetInvoiceQuery();
  const [updateStatus, statusResult] = useUpdateInvoiceStatusMutation();
  const [sendInvoice, sendResult] = useSendInvoiceMutation();
  const { print, downloadPdf } = useInvoiceExport();
  const [attempt, setAttempt] = React.useState(0);
  const [invoice, setInvoice] = React.useState<Invoice | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [actionMessage, setActionMessage] = React.useState<string | null>(null);
  const actionPending = React.useRef(false);
  const sendOperation = React.useRef<{ invoiceId: string; paymentId: string; key: string } | null>(null);
  const invoiceId = route.params?.invoiceId;

  React.useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    setActionError(null);
    setActionMessage(null);
    sendOperation.current = null;
    if (!invoiceId) {
      setLoading(false);
      setError(true);
      return () => { active = false; };
    }
    void getInvoice(invoiceId).unwrap()
      .then((detail) => {
        if (!active) return;
        setInvoice(detail);
      })
      .catch(() => {
        if (!active) return;
        setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [attempt, getInvoice, invoiceId]);

  const issueInvoice = () => {
    if (!invoiceId || actionPending.current) return;
    Alert.alert('Issue invoice?', 'Issued invoices cannot be edited. Continue?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Issue', onPress: () => {
        if (actionPending.current) return;
        actionPending.current = true;
        setActionError(null);
        setActionMessage(null);
        return (async () => {
          try {
            const result = await updateStatus({ invoiceId, status: 'issued' }).unwrap();
            if (result?.invoice?.status === 'issued') {
              setInvoice((current) => current ? { ...current, status: 'issued' } : current);
            }
            try {
              const refreshed = await getInvoice(invoiceId, true).unwrap();
              setInvoice(refreshed);
            } catch {
              setActionError('Invoice was issued, but details could not be refreshed. Reopen the invoice to reload.');
            }
            setActionMessage('Invoice issued successfully.');
          } catch (failure) {
            setActionError(extractErrorMessage(failure));
          } finally {
            actionPending.current = false;
          }
        })();
      } },
    ]);
  };

  const send = () => {
    if (!invoice || !invoiceId || actionPending.current) return;
    const paymentId = invoicePaymentId(invoice);
    if (!paymentId) {
      setActionError('A payment record is required to send this invoice by email.');
      return;
    }
    Alert.alert('Send invoice?', 'This will email the invoice to the saved customer.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Send', onPress: () => {
        if (actionPending.current) return;
        actionPending.current = true;
        setActionError(null);
        setActionMessage(null);
        if (sendOperation.current?.invoiceId !== invoiceId || sendOperation.current.paymentId !== paymentId) {
          sendOperation.current = { invoiceId, paymentId, key: invoiceSendKey() };
        }
        const operation = sendOperation.current;
        return (async () => {
          try {
            await sendInvoice({ invoiceId, paymentId, idempotencyKey: operation.key }).unwrap();
            setActionMessage('Invoice email was accepted by the provider.');
          } catch (failure) {
            if (retryInvoiceSendWithNewKey(failure)) sendOperation.current = null;
            setActionError(extractErrorMessage(failure));
          } finally {
            actionPending.current = false;
          }
        })();
      } },
    ]);
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <InnerPageHeader title="Invoice" />
        <View accessibilityLabel="Loading invoice" style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.textSecondary }}>Loading invoice...</Text>
        </View>
      </View>
    );
  }

  if (error || !invoice) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <InnerPageHeader title="Invoice" />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg }}>
          <Text accessibilityRole="alert" style={{ color: colors.error, fontSize: 16, fontWeight: '700', textAlign: 'center' }}>
            Invoice unavailable
          </Text>
          <Text style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 6, marginBottom: spacing.md }}>
            The invoice could not be loaded or the identifier is invalid.
          </Text>
          <AppButton title="Retry" onPress={() => setAttempt((value) => value + 1)} />
        </View>
      </View>
    );
  }

  const presentation = presentInvoice(invoice);
  const precision = presentation.currencyPrecision ?? currencyFractionDigits(presentation.currency);
  const money = (value: number | string | undefined) =>
    value === undefined || value === null || value === ''
      ? 'Unavailable'
      : formatMoney(value, presentation.currency, precision);

  const editable = !invoice.status || invoice.status === 'draft';
  const canSend = invoice.status === 'issued';
  const paymentId = invoicePaymentId(invoice);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <InnerPageHeader title="Invoice" />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}>
        <View style={{
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.card,
          backgroundColor: colors.surface,
          padding: spacing.lg,
          marginBottom: spacing.md,
        }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Invoice number</Text>
              <Text numberOfLines={2} style={{ color: colors.textPrimary, fontSize: 22, fontWeight: '700', marginTop: 4 }}>
                {presentation.number || 'Unavailable'}
              </Text>
            </View>
            <StatusBadge status={presentation.status} />
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.xl, marginTop: spacing.lg }}>
            <View>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Issued</Text>
              <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '600', marginTop: 3 }}>
                {formatDate(presentation.issued)}
              </Text>
            </View>
            <View>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Due</Text>
              <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '600', marginTop: 3 }}>
                {formatDate(presentation.due)}
              </Text>
            </View>
          </View>
        </View>

        {presentation.customer ? (
          <View style={{
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.card,
            backgroundColor: colors.surface,
            padding: spacing.lg,
            marginBottom: spacing.md,
          }}>
            <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700', marginBottom: spacing.sm }}>Bill to</Text>
            {presentation.customer.name ? <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>{presentation.customer.name}</Text> : null}
            {presentation.customer.company ? <Text style={{ color: colors.textSecondary, marginTop: 3 }}>{presentation.customer.company}</Text> : null}
            {presentation.customer.email ? <Text style={{ color: colors.textSecondary, marginTop: 3 }}>{presentation.customer.email}</Text> : null}
            {presentation.customer.phone ? <Text style={{ color: colors.textSecondary, marginTop: 3 }}>{presentation.customer.phone}</Text> : null}
            {presentation.customer.addresses?.length ? (
              <Text style={{ color: colors.textSecondary, marginTop: 3 }}>{presentation.customer.addresses.join(', ')}</Text>
            ) : presentation.customer.address ? (
              <Text style={{ color: colors.textSecondary, marginTop: 3 }}>{presentation.customer.address}</Text>
            ) : null}
          </View>
        ) : null}

        {presentation.merchant ? (
          <View style={{
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.card,
            backgroundColor: colors.surface,
            padding: spacing.lg,
            marginBottom: spacing.md,
          }}>
            <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700', marginBottom: spacing.sm }}>From</Text>
            {presentation.merchant.name ? <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>{presentation.merchant.name}</Text> : null}
            {presentation.merchant.company ? <Text style={{ color: colors.textSecondary, marginTop: 3 }}>{presentation.merchant.company}</Text> : null}
            {presentation.merchant.email ? <Text style={{ color: colors.textSecondary, marginTop: 3 }}>{presentation.merchant.email}</Text> : null}
            {presentation.merchant.phone ? <Text style={{ color: colors.textSecondary, marginTop: 3 }}>{presentation.merchant.phone}</Text> : null}
            {presentation.merchant.address ? <Text style={{ color: colors.textSecondary, marginTop: 3 }}>{presentation.merchant.address}</Text> : null}
          </View>
        ) : null}

        <View style={{
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.card,
          backgroundColor: colors.surface,
          marginBottom: spacing.md,
          overflow: 'hidden',
        }}>
          <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700', padding: spacing.lg, paddingBottom: spacing.sm }}>Items</Text>
          {presentation.lines.map((line, index) => (
            <View
              key={index}
              style={{
                paddingHorizontal: spacing.lg,
                paddingVertical: spacing.md,
                borderTopWidth: index === 0 ? 0 : 1,
                borderTopColor: colors.border,
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm }}>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={2} style={{ color: colors.textPrimary, fontWeight: '700' }}>{line.name}</Text>
                  {line.description ? <Text numberOfLines={3} style={{ color: colors.textSecondary, fontSize: 12, marginTop: 3 }}>{line.description}</Text> : null}
                  <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 5 }}>
                    Qty {line.quantity} × {money(line.price)}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', maxWidth: '42%' }}>
                  <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>{money(line.total)}</Text>
                  {line.discount !== undefined ? <Text style={{ color: colors.textSecondary, fontSize: 11, marginTop: 3 }}>Discount {money(line.discount)}</Text> : null}
                  {line.taxAmount !== undefined ? <Text style={{ color: colors.textSecondary, fontSize: 11, marginTop: 3 }}>Tax {line.taxRateBps / 100}%: {money(line.taxAmount)}</Text> : null}
                </View>
              </View>
            </View>
          ))}
        </View>

        <View style={{
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.card,
          backgroundColor: colors.surfaceSecondary,
          padding: spacing.lg,
          marginBottom: spacing.md,
        }}>
          <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700', marginBottom: spacing.sm }}>Summary</Text>
          {[
            ['Subtotal', presentation.subtotal],
            ['Discount', presentation.discount],
            ['Taxable subtotal', presentation.taxableSubtotal],
            ['Tax', presentation.tax],
            ['Total', presentation.total],
          ].map(([label, value]) => (
            <View key={String(label)} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm, marginTop: 6 }}>
              <Text style={{ color: label === 'Total' ? colors.textPrimary : colors.textSecondary, fontWeight: label === 'Total' ? '700' : '500' }}>{String(label)}</Text>
              <Text style={{ color: label === 'Total' ? colors.textPrimary : colors.textSecondary, fontWeight: label === 'Total' ? '700' : '500' }}>{money(value as number | string | undefined)}</Text>
            </View>
          ))}
        </View>

        <InvoicePaymentSummary invoice={invoice} />

        {presentation.notes ? (
          <View style={{
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.card,
            backgroundColor: colors.surface,
            padding: spacing.lg,
            marginBottom: spacing.md,
          }}>
            <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700', marginBottom: spacing.xs }}>Notes</Text>
            <Text style={{ color: colors.textSecondary }}>{presentation.notes}</Text>
          </View>
        ) : null}

        <View style={{ gap: spacing.sm }}>
          <AppErrorMessage message={actionError} />
          {actionMessage ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ color: colors.success }}>{actionMessage}</Text> : null}
          {invoice.status === 'draft' ? (
            <AppButton title="Issue invoice" onPress={issueInvoice} loading={statusResult.isLoading} />
          ) : null}
          {canSend ? (
            <>
              <AppButton title="Send invoice" variant="outline" onPress={send} disabled={!paymentId} loading={sendResult.isLoading} />
              {!paymentId ? <Text style={{ color: colors.textSecondary }}>A payment record is required to send this invoice by email.</Text> : null}
            </>
          ) : null}
          <AppButton
            title="Preview PDF"
            onPress={() => Actions.invoicePdfPreview({ invoiceId })}
          />
          {editable ? (
            <AppButton
              title="Edit Invoice"
              variant="outline"
              onPress={() => Actions.invoiceForm({ invoice })}
            />
          ) : null}
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Print invoice"
              onPress={() => print(invoice)}
              style={{ flex: 1, minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: radius.small, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}
            >
              <Ionicons name="print-outline" size={18} color={colors.primary} />
              <Text style={{ color: colors.primary, fontWeight: '700' }}>Print</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Download or share PDF"
              onPress={() => downloadPdf(invoice)}
              style={{ flex: 1, minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: radius.small, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}
            >
              <Ionicons name="share-outline" size={18} color={colors.primary} />
              <Text style={{ color: colors.primary, fontWeight: '700' }}>Share PDF</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

export default InvoiceDetails;
