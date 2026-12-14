import React from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { Ionicons } from '@expo/vector-icons';
import PageHeader from '../../components/MainPageHeader';
import { Actions } from '../../utils/NavigationService';
import { useGetInvoicesQuery, useGetCustomersQuery } from '../../store/apis/dataApi';
import { useAuthUser } from '../../store/hooks';
import { useInvoiceExport } from '../../features/invoices/hooks/useInvoiceExport';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';
import { useListRefresh } from '../../shared/hooks/useListRefresh';
import { InvoiceSearchBar } from '../../features/invoices/components/InvoiceSearchBar';
import { InvoiceStatusFilters } from '../../features/invoices/components/InvoiceStatusFilters';
import { InvoiceListItem } from '../../features/invoices/components/InvoiceListItem';
import { InvoiceListSkeleton } from '../../features/invoices/components/InvoiceListSkeleton';
import {
  calculateInvoiceSummary,
  INVOICE_SORT_OPTIONS,
  type InvoiceStatusFilter,
} from '../../features/invoices/utils/invoiceListUtils';
import type { Invoice } from '../../types/domain';

const Invoices: React.FC = () => {
  const user = useAuthUser();
  const currency = user?.base_currency ?? 'USD';
  const { colors } = useAppTheme();
  const { print, downloadPdf } = useInvoiceExport();

  const [searchText, setSearchText] = React.useState('');
  const [status, setStatus] = React.useState<InvoiceStatusFilter>('');
  const [sortBy, setSortBy] = React.useState('createdAt');
  const [sortOrder, setSortOrder] = React.useState<'asc' | 'desc'>('desc');
  const [page, setPage] = React.useState(1);
  const search = useDebouncedValue(searchText.trim(), 300);
  const searchSettled = search === searchText.trim();
  const queryArgs = React.useMemo(() => ({
    page,
    limit: 25,
    search: search || undefined,
    status: status || undefined,
    sortBy,
    sortOrder,
  }), [page, search, sortBy, sortOrder, status]);

  const { currentData: invoicePage, isLoading, isFetching, isError, refetch } =
    useGetInvoicesQuery(queryArgs);
  const { data: customersPage } = useGetCustomersQuery({ page: 1, limit: 50, sortBy: 'name', sortOrder: 'asc' });
  const { refresh, refreshing } = useListRefresh(page, setPage, JSON.stringify(queryArgs), searchSettled, refetch, () => {
    setPage(1);
  });

  const invoices = searchSettled ? (invoicePage?.invoices ?? []) : [];
  const customers = customersPage?.customers ?? [];
  const summary = React.useMemo(
    () => calculateInvoiceSummary(invoices, invoicePage?.pagination?.totalItems),
    [invoices, invoicePage?.pagination?.totalItems],
  );

  const resetToFirstPage = () => setPage(1);
  const clearSearch = () => {
    setSearchText('');
    setPage(1);
  };
  const clearFilters = () => {
    setSearchText('');
    setStatus('');
    setPage(1);
  };

  const pagination = invoicePage?.pagination;
  const currentPage = pagination?.page ?? page;
  const totalPages = pagination?.totalPages;
  const hasPrevious = pagination?.hasPreviousPage ?? currentPage > 1;
  const hasNext = pagination?.hasNextPage ?? false;

  const renderEmpty = () => {
    const isFiltered = Boolean(searchText.trim()) || Boolean(status);
    return (
      <View style={{
        marginHorizontal: spacing.lg,
        marginTop: spacing.xl,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.card,
        backgroundColor: colors.surface,
        padding: spacing.xl,
      }}>
        <View style={{
          width: 48,
          height: 48,
          borderRadius: radius.pill,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.surfaceSecondary,
          marginBottom: spacing.md,
        }}>
          <Ionicons name={isFiltered ? 'search-outline' : 'receipt-outline'} size={24} color={colors.primary} />
        </View>
        <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700', textAlign: 'center' }}>
          {isFiltered ? 'No matching invoices' : 'No invoices yet'}
        </Text>
        <Text style={{ color: colors.textSecondary, fontSize: 13, textAlign: 'center', marginTop: 6, marginBottom: spacing.md }}>
          {isFiltered
            ? 'Try a different search or clear the selected status.'
            : 'Create your first invoice to start managing payments.'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isFiltered ? 'Clear invoice filters' : 'Create invoice'}
          onPress={isFiltered ? clearFilters : () => Actions.invoiceForm({ invoice: null })}
          style={{ minHeight: 48, minWidth: 160, alignItems: 'center', justifyContent: 'center', borderRadius: radius.small, backgroundColor: colors.primary, paddingHorizontal: spacing.lg }}
        >
          <Text style={{ color: colors.buttonText, fontSize: 14, fontWeight: '700' }}>
            {isFiltered ? 'Clear filters' : 'Create invoice'}
          </Text>
        </Pressable>
      </View>
    );
  };

  const renderError = () => (
    <View style={{
      marginHorizontal: spacing.lg,
      marginTop: spacing.md,
      borderWidth: 1,
      borderColor: colors.error,
      borderRadius: radius.card,
      backgroundColor: colors.surface,
      padding: spacing.lg,
      alignItems: 'center',
    }}>
      <Text accessibilityRole="alert" style={{ color: colors.error, fontSize: 14, fontWeight: '700', textAlign: 'center' }}>
        Invoice data could not be loaded
      </Text>
      <Text style={{ color: colors.textSecondary, fontSize: 13, textAlign: 'center', marginTop: 6, marginBottom: spacing.md }}>
        Check your connection and try again. Your current filters will be preserved.
      </Text>
      <Pressable accessibilityRole="button" onPress={() => { void refetch(); }} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg }}>
        <Text style={{ color: colors.primary, fontSize: 14, fontWeight: '700' }}>Retry</Text>
      </Pressable>
    </View>
  );

  const listHeader = (
    <View>
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm }}>
        <InvoiceSearchBar value={searchText} onChange={(value) => { setSearchText(value); resetToFirstPage(); }} onClear={clearSearch} />
        <View style={{ marginTop: spacing.sm }}>
          <InvoiceStatusFilters value={status} onChange={(value) => { setStatus(value); resetToFirstPage(); }} />
        </View>

        <View style={{
          marginTop: spacing.sm,
          flexDirection: 'row',
          alignItems: 'center',
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.card,
          backgroundColor: colors.surface,
          padding: 4,
        }}>
          <Picker
            accessibilityLabel="Sort invoices by"
            selectedValue={sortBy}
            onValueChange={(value) => { setSortBy(String(value)); resetToFirstPage(); }}
            style={{ flex: 1, height: 48, color: colors.textPrimary }}
            dropdownIconColor={colors.textSecondary}
          >
            {INVOICE_SORT_OPTIONS.map((option) => (
              <Picker.Item key={option.value} label={option.label} value={option.value} color={colors.textPrimary} />
            ))}
          </Picker>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Sort ${sortOrder === 'desc' ? 'descending' : 'ascending'}`}
            accessibilityState={{ selected: true }}
            onPress={() => { setSortOrder((current) => current === 'desc' ? 'asc' : 'desc'); resetToFirstPage(); }}
            style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name={sortOrder === 'desc' ? 'arrow-down-outline' : 'arrow-up-outline'} size={20} color={colors.primary} />
          </Pressable>
        </View>
      </View>

      <View style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.sm,
        marginHorizontal: spacing.lg,
        marginBottom: spacing.md,
      }}>
        {[
          { label: summary.globalTotal !== undefined ? 'Total' : 'Loaded', value: String(summary.globalTotal ?? invoices.length) },
          { label: 'Paid on page', value: String(summary.paid) },
          { label: 'Pending on page', value: String(summary.pending) },
          { label: 'Draft on page', value: String(summary.draft) },
        ].map((item) => (
          <View key={item.label} style={{
            flexBasis: '48%',
            minWidth: 150,
            minHeight: 68,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.card,
            backgroundColor: colors.surface,
            padding: spacing.sm,
            justifyContent: 'center',
          }}>
            <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '600' }}>{item.label}</Text>
            <Text style={{ color: colors.textPrimary, fontSize: 18, fontWeight: '700', marginTop: 4 }}>{item.value}</Text>
          </View>
        ))}
      </View>
      {isError ? renderError() : null}
    </View>
  );

  const listFooter = (
    <View style={{
      minHeight: 64,
      marginHorizontal: spacing.lg,
      marginBottom: spacing.xxl,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Previous invoice page"
        accessibilityState={{ disabled: !hasPrevious || isFetching }}
        disabled={!hasPrevious || isFetching}
        onPress={() => setPage((current) => Math.max(1, current - 1))}
        style={{ minWidth: 96, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, opacity: !hasPrevious || isFetching ? 0.45 : 1 }}
      >
        <Ionicons name="chevron-back-outline" size={18} color={colors.primary} />
        <Text style={{ color: colors.primary, fontWeight: '700' }}>Previous</Text>
      </Pressable>
      <Text style={{ color: colors.textSecondary, fontSize: 12, textAlign: 'center' }}>
        {isFetching ? 'Updating...' : `Page ${currentPage}${totalPages ? ` of ${totalPages}` : ''}`}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Next invoice page"
        accessibilityState={{ disabled: !hasNext || isFetching }}
        disabled={!hasNext || isFetching}
        onPress={() => setPage((current) => current + 1)}
        style={{ minWidth: 96, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, opacity: !hasNext || isFetching ? 0.45 : 1 }}
      >
        <Text style={{ color: colors.primary, fontWeight: '700' }}>Next</Text>
        <Ionicons name="chevron-forward-outline" size={18} color={colors.primary} />
      </Pressable>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <PageHeader title="Invoices" onRefresh={() => { void refetch(); }} isRefreshing={refreshing || (isFetching && !isLoading)} />
      {!searchSettled || ((isLoading || isFetching) && !invoicePage) ? (
        <View style={{ flex: 1 }}>
          <View style={{ height: 64 }} />
          <InvoiceListSkeleton />
        </View>
      ) : (
        <FlatList
          data={invoices}
          keyExtractor={(item: Invoice, index) => item._id || item.id || `${item.number}-${index}`}
          onRefresh={refresh}
          refreshing={refreshing}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={isError || invoices.length > 0 ? undefined : renderEmpty()}
          ListFooterComponent={invoices.length > 0 || pagination ? listFooter : undefined}
          renderItem={({ item }) => (
            <InvoiceListItem
              invoice={item}
              customers={customers}
              currency={currency}
              onOpen={() => {
                const invoiceId = item._id || item.id;
                if (invoiceId) Actions.invoiceDetails({ invoiceId });
              }}
              onPrint={() => print(item)}
              onDownload={() => downloadPdf(item)}
            />
          )}
          contentContainerStyle={{ paddingBottom: spacing.lg }}
          keyboardShouldPersistTaps="handled"
        />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Create invoice"
        onPress={() => Actions.invoiceForm({ invoice: null })}
        style={({ pressed }) => ({
          position: 'absolute',
          right: spacing.lg,
          bottom: spacing.lg,
          width: 56,
          height: 56,
          borderRadius: radius.pill,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.primary,
          opacity: pressed ? 0.82 : 1,
        })}
      >
        <Ionicons name="add" size={30} color={colors.buttonText} />
      </Pressable>
    </View>
  );
};

export default Invoices;
