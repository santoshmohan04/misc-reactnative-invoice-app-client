import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGetInvoicesQuery, useGetPaymentStatisticsQuery, useGetPaymentsByStatusQuery } from '../../store/apis/dataApi';
import { useAuthUser } from '../../store/hooks';
import { Actions } from '../../utils/NavigationService';
import { currencyFractionDigits, formatMoney } from '../../utils/money';
import { useAppTheme } from '../../theme/ThemeProvider';
import { spacing } from '../../theme/tokens';
import { AppErrorMessage } from '../../shared/components/AppErrorMessage';
import MainPageHeader from '../../components/MainPageHeader';
import { DashboardSummaryCard } from '../../features/dashboard/DashboardSummaryCard';
import { DashboardQuickActions } from '../../features/dashboard/DashboardQuickActions';
import { RecentInvoices } from '../../features/dashboard/RecentInvoices';
import { calculateDashboardMetrics } from '../../features/dashboard/dashboardUtils';

const Dashboard: React.FC = () => {
  const insets = useSafeAreaInsets();
  const user = useAuthUser();
  const { colors } = useAppTheme();
  const currency = user?.base_currency || 'USD';
  const queryArgs = React.useMemo(() => ({
    page: 1,
    limit: 25,
    sortBy: 'createdAt',
    sortOrder: 'desc' as const,
  }), []);
  const { data, isLoading, isFetching, isError, refetch } = useGetInvoicesQuery(queryArgs);
  const paymentStatsQuery = useGetPaymentStatisticsQuery();
  const pendingPaymentsQuery = useGetPaymentsByStatusQuery({ status: 'pending', page: 1, limit: 1 });

  const invoices = data?.invoices ?? [];
  const metrics = React.useMemo(
    () => calculateDashboardMetrics(invoices, data?.pagination?.totalItems, currency),
    [invoices, data?.pagination?.totalItems, currency],
  );

  const greeting = (() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  })();
  const firstName = user?.name?.trim().split(/\s+/)[0] || 'there';

  const quickActions = [
    { label: 'Create invoice', icon: 'document-text-outline' as const, onPress: () => Actions.invoiceForm({ invoice: null }) },
    { label: 'Add customer', icon: 'person-add-outline' as const, onPress: () => Actions.customerForm({ customer: null }) },
    { label: 'Add item', icon: 'cube-outline' as const, onPress: () => Actions.itemForm({ item: null }) },
    { label: 'View invoices', icon: 'receipt-outline' as const, onPress: Actions.invoices },
    { label: 'View payments', icon: 'wallet-outline' as const, onPress: Actions.payments },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <MainPageHeader
        title="Dashboard"
        onRefresh={() => { void refetch(); void paymentStatsQuery.refetch(); void pendingPaymentsQuery.refetch(); }}
        isRefreshing={isFetching || paymentStatsQuery.isFetching || pendingPaymentsQuery.isFetching}
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.lg,
          paddingBottom: spacing.xl + insets.bottom,
        }}
      >
        <View style={{ marginBottom: spacing.lg }}>
          <Text style={{ color: colors.textSecondary, fontSize: 14 }}>{greeting}</Text>
          <Text style={{ color: colors.textPrimary, fontSize: 28, lineHeight: 34, fontWeight: '700', marginTop: 2 }}>
            {firstName}
          </Text>
        </View>

        {isLoading && !data ? (
          <View accessibilityLabel="Loading dashboard" style={{ minHeight: 220, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <>
            {isError ? <AppErrorMessage message="Invoice data could not be loaded. Retry to refresh the dashboard." /> : null}
            {isError ? (
              <Pressable accessibilityRole="button" onPress={() => { void refetch(); }} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md }}>
                <Text style={{ color: colors.primary, fontWeight: '700' }}>Retry</Text>
              </Pressable>
            ) : null}

            <Text style={{ color: colors.textSecondary, fontSize: 12, marginBottom: spacing.sm }}>
              Page-level paid, pending and revenue totals cover the first 25 invoices.
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg }}>
              <DashboardSummaryCard label={metrics.isGlobalTotal ? 'Total invoices' : 'Loaded invoices'} value={String(metrics.totalInvoices)} icon="receipt-outline" />
              <DashboardSummaryCard label="Paid on this page" value={String(metrics.paidInvoices)} icon="checkmark-circle-outline" />
              <DashboardSummaryCard label="Pending on this page" value={String(metrics.pendingInvoices)} icon="time-outline" />
              <DashboardSummaryCard
                label="Paid revenue on this page"
                value={formatMoney(metrics.paidRevenue, currency)}
                icon="wallet-outline"
                accessibilityLabel={
                  metrics.paidRevenueCurrencies > 0
                    ? `Paid revenue on this page excludes ${metrics.paidRevenueCurrencies} invoices in other currencies`
                    : undefined
                }
              />
              <DashboardSummaryCard
                label="Payments"
                value={paymentStatsQuery.isLoading ? 'Loading...' : paymentStatsQuery.isError ? 'Unavailable' : String(paymentStatsQuery.data?.totalPayments ?? 0)}
                icon="wallet-outline"
              />
              <DashboardSummaryCard
                label="Pending payments"
                value={pendingPaymentsQuery.isLoading ? 'Loading...' : pendingPaymentsQuery.isError ? 'Unavailable' : String(pendingPaymentsQuery.data?.pagination?.totalItems ?? 0)}
                icon="time-outline"
              />
              {paymentStatsQuery.data?.byCurrency.map((row) => (
                <DashboardSummaryCard
                  key={row.currency}
                  label={`${row.currency} collected`}
                  value={row.totalAmount == null ? 'Unavailable' : formatMoney(row.totalAmount, row.currency, currencyFractionDigits(row.currency))}
                  icon="cash-outline"
                />
              ))}
            </View>
            {paymentStatsQuery.isError || pendingPaymentsQuery.isError ? (
              <View style={{ marginBottom: spacing.md, alignItems: 'center' }}>
                <Text accessibilityRole="alert" style={{ color: colors.error, textAlign: 'center', marginBottom: spacing.sm }}>
                  Payment statistics could not be loaded.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    void paymentStatsQuery.refetch();
                    void pendingPaymentsQuery.refetch();
                  }}
                  style={{ minHeight: 44, minWidth: 96, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Text style={{ color: colors.primary, fontWeight: '700' }}>Retry</Text>
                </Pressable>
              </View>
            ) : null}

            <View style={{ marginBottom: spacing.lg }}>
              <Text style={{ color: colors.textPrimary, fontSize: 20, fontWeight: '700', marginBottom: spacing.sm }}>Quick actions</Text>
              <DashboardQuickActions actions={quickActions} />
            </View>

            <RecentInvoices
              invoices={invoices}
              currency={currency}
              onViewAll={Actions.invoices}
              onCreate={() => Actions.invoiceForm({ invoice: null })}
            />
          </>
        )}
      </ScrollView>
    </View>
  );
};

export default Dashboard;
