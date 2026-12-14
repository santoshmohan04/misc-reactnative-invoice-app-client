import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import InnerPageHeader from '../../components/InnerPageHeader';
import StatusBadge from '../../components/StatusBadge';
import { AppButton } from '../../shared/components/AppButton';
import { useGetPaymentQuery } from '../../store/apis/dataApi';
import type { RootStackParamList } from '../../types';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';
import { currencyFractionDigits, formatMoney } from '../../utils/money';
import { Actions } from '../../utils/NavigationService';

type DetailsRoute = RouteProp<RootStackParamList, 'paymentDetails'>;

const formatDate = (value: unknown): string => {
  if (typeof value !== 'string' && typeof value !== 'number') return 'Unavailable';
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : 'Unavailable';
};

const PaymentDetails: React.FC = () => {
  const route = useRoute<DetailsRoute>();
  const { colors } = useAppTheme();
  const paymentId = route.params?.paymentId;
  const { data: payment, isLoading, isError, refetch } = useGetPaymentQuery(paymentId);

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <InnerPageHeader title="Payment" />
        <View accessibilityLabel="Loading payment" style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.textSecondary }}>Loading payment...</Text>
        </View>
      </View>
    );
  }

  if (isError || !payment) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <InnerPageHeader title="Payment" />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg }}>
          <Text accessibilityRole="alert" style={{ color: colors.error, fontSize: 16, fontWeight: '700' }}>Payment unavailable</Text>
          <Text style={{ color: colors.textSecondary, marginVertical: spacing.md, textAlign: 'center' }}>The payment could not be loaded.</Text>
          <AppButton title="Retry" onPress={() => { void refetch(); }} />
        </View>
      </View>
    );
  }

  const populatedInvoice = typeof payment.invoice === 'object' ? payment.invoice : null;
  const invoiceId = populatedInvoice?._id ?? (typeof payment.invoice === 'string' ? payment.invoice : undefined);
  const customer = populatedInvoice?.customer;
  const customerName = typeof customer === 'object' ? customer.name : undefined;
  const customerCompany = typeof customer === 'object' ? customer.company : undefined;
  const currency = (payment.currency || populatedInvoice?.currency || 'USD').toUpperCase();
  const precision = populatedInvoice?.currencyPrecision ?? currencyFractionDigits(currency);
  const dateRows: Array<[string, string]> = payment.status === 'completed'
    ? [
        ['Paid / processed', formatDate(payment.paid_on ?? payment.processedAt)],
      ]
    : [];

  const rows: Array<[string, string]> = [
    ['Payment ID', payment._id ?? payment.id ?? 'Unavailable'],
    ['Invoice', populatedInvoice?.number ?? invoiceId ?? 'Unavailable'],
    ['Customer', customerName || customerCompany || 'Unavailable'],
    ['Method', payment.method ?? 'Unavailable'],
    ['Status', payment.status],
    ['Created', formatDate(payment.createdAt)],
    ['Updated', formatDate(payment.updatedAt)],
    ...dateRows,
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <InnerPageHeader title="Payment" />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}>
        <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface, padding: spacing.lg, marginBottom: spacing.md }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.sm }}>
            <View>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Amount</Text>
              <Text style={{ color: colors.textPrimary, fontSize: 24, fontWeight: '800', marginTop: 4 }}>
                {formatMoney(payment.amount, currency, precision)}
              </Text>
            </View>
            <StatusBadge status={payment.status} />
          </View>
        </View>
        <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface, padding: spacing.lg, marginBottom: spacing.md }}>
          {rows.map(([label, value], index) => (
            <View key={label} style={{ paddingVertical: 9, borderTopWidth: index === 0 ? 0 : 1, borderTopColor: colors.border }}>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{label}</Text>
              <Text selectable style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '600', marginTop: 3 }}>{value}</Text>
            </View>
          ))}
        </View>
        {invoiceId ? (
          <AppButton title="View invoice" variant="outline" onPress={() => Actions.invoiceDetails({ invoiceId })} />
        ) : null}
      </ScrollView>
    </View>
  );
};

export default PaymentDetails;
