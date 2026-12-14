import React from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { Ionicons } from '@expo/vector-icons';
import MainPageHeader from '../../components/MainPageHeader';
import StatusBadge from '../../components/StatusBadge';
import { AppButton } from '../../shared/components/AppButton';
import { useGetPaymentsQuery, useGetPaymentsByStatusQuery, useGetPaymentStatisticsQuery } from '../../store/apis/dataApi';
import type { Payment } from '../../types/domain';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';
import { currencyFractionDigits, formatMoney } from '../../utils/money';
import { Actions } from '../../utils/NavigationService';

type PaymentStatus = 'pending' | 'completed' | 'failed' | 'cancelled';

const statuses: Array<{ label: string; value: '' | PaymentStatus }> = [
  { label: 'All', value: '' },
  { label: 'Completed', value: 'completed' },
  { label: 'Pending', value: 'pending' },
  { label: 'Failed', value: 'failed' },
  { label: 'Cancelled', value: 'cancelled' },
];

const paymentInvoice = (payment: Payment): { id?: string; number?: string; customerName?: string } => {
  if (typeof payment.invoice === 'string') return { id: payment.invoice };
  const customer = payment.invoice.customer;
  return {
    id: payment.invoice._id,
    number: payment.invoice.number,
    customerName: typeof customer === 'object' ? customer.name : undefined,
  };
};

const formatDate = (value: unknown): string => {
  if (typeof value !== 'string' && typeof value !== 'number') return 'Unavailable';
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : 'Unavailable';
};

const Payments: React.FC = () => {
  const { colors } = useAppTheme();
  const [status, setStatus] = React.useState<'' | PaymentStatus>('');
  const [page, setPage] = React.useState(1);
  const [sortOrder, setSortOrder] = React.useState<'asc' | 'desc'>('desc');
  const params = React.useMemo(() => ({ page, limit: 25, sortBy: 'createdAt' as const, sortOrder }), [page, sortOrder]);

  const allQuery = useGetPaymentsQuery(params);
  const statusQuery = useGetPaymentsByStatusQuery(
    status ? { status, ...params } : { status: 'pending', ...params },
  );
  const pendingQuery = useGetPaymentsByStatusQuery({ status: 'pending', page: 1, limit: 1 });
  const statisticsQuery = useGetPaymentStatisticsQuery();

  const activeQuery = status ? statusQuery : allQuery;
  const pageData = activeQuery.data;
  const payments = pageData?.payments ?? [];
  const pagination = pageData?.pagination;

  React.useEffect(() => { setPage(1); }, [status, sortOrder]);

  const renderPayment = ({ item }: { item: Payment }) => {
    const invoice = paymentInvoice(item);
    const invoiceCurrency = typeof item.invoice === 'object' ? item.invoice.currency : undefined;
    const currency = (item.currency || invoiceCurrency || 'USD').toUpperCase();
    const precision = currencyFractionDigits(currency);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open payment ${item._id ?? item.id ?? 'details'}`}
        onPress={() => Actions.paymentDetails({ paymentId: item._id ?? item.id ?? '' })}
        style={({ pressed }) => ({
          marginHorizontal: spacing.lg,
          marginBottom: spacing.sm,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.card,
          backgroundColor: colors.surface,
          padding: spacing.lg,
          opacity: pressed ? 0.82 : 1,
        })}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Invoice</Text>
            <Text numberOfLines={1} style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700', marginTop: 3 }}>
              {invoice.number || 'Unavailable'}
            </Text>
            {invoice.customerName ? <Text numberOfLines={1} style={{ color: colors.textSecondary, fontSize: 13, marginTop: 3 }}>{invoice.customerName}</Text> : null}
          </View>
          <StatusBadge status={item.status} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: spacing.md }}>
          <View>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Method</Text>
            <Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: '600', marginTop: 3 }}>{item.method || 'Unavailable'}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ color: colors.textPrimary, fontSize: 20, fontWeight: '800' }}>
              {formatMoney(item.amount, currency, precision)}
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 3 }}>{formatDate(item.paid_on ?? item.createdAt)}</Text>
          </View>
        </View>
      </Pressable>
    );
  };

  const stats = statisticsQuery.data;
  const pendingCount = pendingQuery.data?.pagination?.totalItems;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <MainPageHeader
        title="Payments"
        onRefresh={() => { void activeQuery.refetch(); void statisticsQuery.refetch(); void pendingQuery.refetch(); }}
        isRefreshing={activeQuery.isFetching}
      />
      <FlatList
        data={payments}
        keyExtractor={(item) => item._id ?? item.id ?? `${item.createdAt}-${item.amount}`}
        renderItem={renderPayment}
        refreshControl={<RefreshControl refreshing={activeQuery.isFetching && page === 1} onRefresh={() => { void activeQuery.refetch(); void statisticsQuery.refetch(); void pendingQuery.refetch(); }} />}
        contentContainerStyle={{ paddingBottom: spacing.xxxl }}
        ListHeaderComponent={
          <View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, margin: spacing.lg, marginBottom: spacing.md }}>
              {[
                { label: 'Payments', value: String(stats?.totalPayments ?? (pagination?.totalItems ?? 0)) },
                { label: 'Collected', value: stats?.totalAmount == null ? 'Unavailable' : formatMoney(stats.totalAmount, stats.byCurrency[0]?.currency || 'USD', currencyFractionDigits(stats.byCurrency[0]?.currency || 'USD')) },
                { label: 'Pending', value: String(pendingCount ?? 0) },
              ].map((item) => (
                <View key={item.label} style={{ flexBasis: '48%', minWidth: 150, minHeight: 68, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface, padding: spacing.sm, justifyContent: 'center' }}>
                  <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '600' }}>{item.label}</Text>
                  <Text numberOfLines={2} style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700', marginTop: 4 }}>{item.value}</Text>
                </View>
              ))}
            </View>
            {stats?.byCurrency.length ? (
              <View style={{ marginHorizontal: spacing.lg, marginBottom: spacing.md }}>
                {stats.byCurrency.map((row) => (
                  <Text key={row.currency} style={{ color: colors.textSecondary, fontSize: 12 }}>
                    {row.currency}: {row.totalAmount == null ? 'Unavailable' : formatMoney(row.totalAmount, row.currency, currencyFractionDigits(row.currency))} collected
                  </Text>
                ))}
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', marginHorizontal: spacing.lg, marginBottom: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface }}>
              <Picker selectedValue={status} onValueChange={(value) => setStatus(value as '' | PaymentStatus)} style={{ flex: 1, height: 48, color: colors.textPrimary }} dropdownIconColor={colors.textSecondary}>
                {statuses.map((item) => <Picker.Item key={item.value || 'all'} label={item.label} value={item.value} color={colors.textPrimary} />)}
              </Picker>
              <Pressable accessibilityRole="button" accessibilityLabel={`Sort ${sortOrder === 'desc' ? 'descending' : 'ascending'}`} onPress={() => setSortOrder((value) => value === 'desc' ? 'asc' : 'desc')} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={sortOrder === 'desc' ? 'arrow-down-outline' : 'arrow-up-outline'} size={20} color={colors.primary} />
              </Pressable>
            </View>
            {activeQuery.isError ? (
              <View style={{ marginHorizontal: spacing.lg, marginBottom: spacing.md, alignItems: 'center' }}>
                <Text accessibilityRole="alert" style={{ color: colors.error, fontWeight: '700' }}>Payments could not be loaded</Text>
                <AppButton title="Retry" variant="outline" onPress={() => { void activeQuery.refetch(); }} fullWidth={false} />
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={activeQuery.isLoading ? (
          <View accessibilityLabel="Loading payments" style={{ minHeight: 180, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator size="large" color={colors.primary} /></View>
        ) : (
          <View style={{ marginHorizontal: spacing.lg, alignItems: 'center', padding: spacing.xl, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface }}>
            <Ionicons name="wallet-outline" size={28} color={colors.primary} />
            <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700', marginTop: spacing.sm }}>No payments</Text>
            <Text style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 6 }}>Record a manual payment for an issued invoice.</Text>
            <View style={{ marginTop: spacing.md, width: 180 }}><AppButton title="Record payment" onPress={() => Actions.manualPayment()} /></View>
          </View>
        )}
        ListFooterComponent={
          activeQuery.isFetching && page > 1 ? (
            <View style={{ alignItems: 'center', padding: spacing.md }}><ActivityIndicator color={colors.primary} /></View>
          ) : pagination?.hasNextPage ? (
            <View style={{ alignItems: 'center', padding: spacing.md }}>
              <AppButton title="Load more" variant="outline" onPress={() => setPage((value) => value + 1)} fullWidth={false} />
            </View>
          ) : (
            <View />
          )
        }
      />
    </View>
  );
};

export default Payments;
