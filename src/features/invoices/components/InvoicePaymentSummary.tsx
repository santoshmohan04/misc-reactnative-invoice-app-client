import React from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import StatusBadge from '../../../components/StatusBadge';
import { AppButton } from '../../../shared/components/AppButton';
import { useGetInvoicePaymentsQuery } from '../../../store/apis/dataApi';
import type { Invoice, Payment } from '../../../types/domain';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { radius, spacing } from '../../../theme/tokens';
import { currencyFractionDigits, formatMoney } from '../../../utils/money';
import { Actions } from '../../../utils/NavigationService';

interface Props {
  invoice: Invoice;
}

const formatDate = (value: unknown): string => {
  if (typeof value !== 'string' && typeof value !== 'number') return 'Unavailable';
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : 'Unavailable';
};

const paymentDateText = (payment: Payment): string => {
  if (payment.status === 'completed') {
    const paid = formatDate(payment.paid_on);
    return paid === 'Unavailable' ? `Created ${formatDate(payment.createdAt)}` : `Paid ${paid}`;
  }
  return `Created ${formatDate(payment.createdAt)}`;
};

export const InvoicePaymentSummary: React.FC<Props> = ({ invoice }) => {
  const { colors } = useAppTheme();
  const [page, setPage] = React.useState(1);
  const invoiceId = invoice._id ?? invoice.id;
  const { data, isLoading, isFetching, isError, refetch } = useGetInvoicePaymentsQuery(
    { invoiceId: invoiceId ?? '', page, limit: 25, sortBy: 'createdAt', sortOrder: 'desc' },
    { skip: !invoiceId },
  );
  const currency = (invoice.currency || 'USD').toUpperCase();
  const precision = invoice.currencyPrecision ?? currencyFractionDigits(currency);
  const payments = data?.payments ?? [];
  const pagination = data?.pagination;

  const renderPayment = (payment: Payment) => {
    const paymentId = payment._id ?? payment.id;
    return (
      <Pressable
        key={paymentId ?? `${payment.createdAt}-${payment.amount}`}
        accessibilityRole="button"
        accessibilityLabel={paymentId ? `Open payment ${paymentId}` : 'Open payment details'}
        disabled={!paymentId}
        onPress={() => paymentId && Actions.paymentDetails({ paymentId })}
        style={({ pressed }) => ({
          paddingVertical: spacing.md,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          opacity: pressed ? 0.82 : 1,
        })}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.textPrimary, fontSize: 15, fontWeight: '700' }}>
              {formatMoney(payment.amount, payment.currency || currency, payment.currency ? currencyFractionDigits(payment.currency) : precision)}
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 3 }}>
              {payment.method || 'Unavailable'} · {paymentDateText(payment)}
            </Text>
          </View>
          <StatusBadge status={payment.status} />
        </View>
      </Pressable>
    );
  };

  return (
    <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface, marginBottom: spacing.md, padding: spacing.lg }}>
      <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700', marginBottom: spacing.sm }}>Payment summary</Text>
      {[
        ['Invoice total', invoice.total],
        ['Amount paid', invoice.amount_paid],
        ['Outstanding', invoice.amount_due],
      ].map(([label, value]) => (
        <View key={String(label)} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm, marginTop: 6 }}>
          <Text style={{ color: colors.textSecondary }}>{String(label)}</Text>
          <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>
            {value === undefined || value === null ? 'Unavailable' : formatMoney(value, currency, precision)}
          </Text>
        </View>
      ))}

      {invoice.status === 'issued' ? (
        <View style={{ marginTop: spacing.md }}>
          <AppButton title="Record payment" variant="outline" onPress={() => invoiceId && Actions.manualPayment({ invoiceId })} />
        </View>
      ) : null}

      <Text style={{ color: colors.textPrimary, fontSize: 15, fontWeight: '700', marginTop: spacing.lg, marginBottom: 2 }}>Payment history</Text>
      {isLoading ? (
        <View accessibilityLabel="Loading payment history" style={{ minHeight: 80, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : isError ? (
        <View style={{ alignItems: 'center', paddingVertical: spacing.md }}>
          <Text accessibilityRole="alert" style={{ color: colors.error, marginBottom: spacing.sm }}>Payment history could not be loaded</Text>
          <AppButton title="Retry" variant="outline" onPress={() => { void refetch(); }} fullWidth={false} />
        </View>
      ) : payments.length === 0 ? (
        <Text style={{ color: colors.textSecondary, paddingVertical: spacing.md }}>No payments recorded.</Text>
      ) : (
        payments.map(renderPayment)
      )}
      {pagination?.hasNextPage ? (
        <View style={{ alignItems: 'center', marginTop: spacing.sm }}>
          {isFetching ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <AppButton title="Load more" variant="outline" onPress={() => setPage((value) => value + 1)} fullWidth={false} />
          )}
        </View>
      ) : null}
    </View>
  );
};
