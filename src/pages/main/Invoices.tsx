import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Button, Text } from 'tamagui';
import { Ionicons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import moment from 'moment';
import ListView from '../../components/ListView';
import StatusBadge from '../../components/StatusBadge';
import EmptyListPlaceHolder from '../../components/EmptyListPlaceHolder';
import Loader from '../../components/Loader';
import PageHeader from '../../components/MainPageHeader';
import { Actions } from '../../utils/NavigationService';
import { formatMoney } from '../../utils/money';
import { useGetInvoicesQuery, useGetCustomersQuery } from '../../store/apis/dataApi';
import { useAuthUser } from '../../store/hooks';
import { useInvoiceExport } from '../../features/invoices/hooks/useInvoiceExport';
import type { Customer, Invoice } from '../../types';
import RequestErrorState from '../../components/RequestErrorState';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';
import { canLoadNextInvoicePage, updatePageRecords } from '../../utils/list.utils';
import { useListRefresh } from '../../shared/hooks/useListRefresh';

type InvoiceRecord = Invoice & { customer?: string };
type CustomerRecord = Customer & { total?: number; number_invoices?: number };

const Invoices: React.FC = () => {
  const user = useAuthUser();
  const currency = user?.base_currency ?? 'USD';
  const { print, downloadPdf } = useInvoiceExport();

  const [searchText, setSearchText] = useState('');
  const [status, setStatus] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadMoreRequested = useRef(false);
  const search = useDebouncedValue(searchText.trim(), 300);
  const listKey = JSON.stringify([search, status, sortBy, sortOrder]);
  const queryArgs = useMemo(() => ({
    page,
    limit: 25,
    search: search || undefined,
    status: status || undefined,
    sortBy,
    sortOrder,
  }), [page, search, sortBy, sortOrder, status]);
  const { currentData: invoicePage, isLoading, isFetching, isError, refetch } = useGetInvoicesQuery(queryArgs);
  const { data: customersPage } = useGetCustomersQuery({ page: 1, limit: 50 });
  const [loadedInvoices, setLoadedInvoices] = useState<{ key: string; items: InvoiceRecord[] }>({ key: '', items: [] });
  const searchSettled = search === searchText.trim();
  const { refresh, refreshing } = useListRefresh(page, setPage, listKey, searchSettled, refetch, () => {
    loadMoreRequested.current = false;
    setLoadingMore(false);
    setLoadedInvoices({ key: listKey, items: [] });
  });

  useEffect(() => {
    if (!invoicePage || refreshing || !searchSettled || isError) return;
    setLoadedInvoices((current) =>
      updatePageRecords(current, listKey, page, invoicePage.invoices as InvoiceRecord[]));
  }, [invoicePage, isError, listKey, page, refreshing, searchSettled]);

  useEffect(() => {
    if (invoicePage?.pagination?.page === page || isError) {
      loadMoreRequested.current = false;
      setLoadingMore(false);
    }
  }, [invoicePage, isError, page]);

  const invoicesList = searchSettled && loadedInvoices.key === listKey ? loadedInvoices.items : [];
  const customersList = (customersPage?.customers ?? []) as CustomerRecord[];

  const addNewInvoice = (): void => Actions.invoiceForm({ invoice: null });
  const loadNextPage = (): void => {
    if (!searchSettled || refreshing || isFetching || loadingMore || loadMoreRequested.current
      || !canLoadNextInvoicePage(page, queryArgs.limit, invoicePage?.pagination?.hasNextPage ?? false)) return;
    loadMoreRequested.current = true;
    setLoadingMore(true);
    setPage((current) => current + 1);
  };

  return (
    <View style={styles.container}>
      {isLoading && <Loader />}
      <PageHeader title="Invoices" onRefresh={() => { void refetch(); }} isRefreshing={isFetching} />
      <View style={styles.content}>
        <View style={styles.filters}>
          <View style={styles.searchWrap}>
            <TextInput
              accessibilityLabel="Search invoices"
              placeholder="Search invoice or customer"
              placeholderTextColor="#64748b"
              value={searchText}
              onChangeText={(value) => {
                setSearchText(value);
                setPage(1);
              }}
              style={styles.search}
            />
            {searchText.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                onPress={() => { setSearchText(''); setPage(1); }}
                style={styles.clearBtn}
              >
                <Ionicons name="close-circle" size={18} color="#64748b" />
              </Pressable>
            ) : null}
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {[
              { label: 'All', value: '' },
              { label: 'Draft', value: 'draft' },
              { label: 'Issued', value: 'issued' },
              { label: 'Paid', value: 'paid' },
              { label: 'Void', value: 'void' },
              { label: 'Archived', value: 'archived' },
            ].map((chip) => {
              const active = status === chip.value;
              return (
                <Pressable
                  key={chip.label}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => { setStatus(chip.value); setPage(1); }}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{chip.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={styles.filterRow}>
            <Picker
              accessibilityLabel="Sort invoices by"
              selectedValue={sortBy}
              onValueChange={(value) => { setSortBy(String(value)); setPage(1); }}
              style={styles.filterPicker}
              dropdownIconColor="#475569"
            >
              {['createdAt', 'issued', 'due', 'number', 'total'].map((value) => (
                <Picker.Item key={value} label={`Sort: ${value}`} value={value} color="#0f172a" />
              ))}
            </Picker>
            <Picker
              accessibilityLabel="Invoice sort direction"
              selectedValue={sortOrder}
              onValueChange={(value) => { setSortOrder(value as 'asc' | 'desc'); setPage(1); }}
              style={styles.directionPicker}
              dropdownIconColor="#475569"
            >
              <Picker.Item label="↓" value="desc" color="#0f172a" />
              <Picker.Item label="↑" value="asc" color="#0f172a" />
            </Picker>
          </View>
        </View>
        <FlatList
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={isError
            ? <RequestErrorState onRetry={() => { void refetch(); }} />
            : isLoading || isFetching || refreshing || !searchSettled
              ? undefined
              : <EmptyListPlaceHolder type="invoice" message="No invoices found. Press the plus button to add an invoice." />}
          ListFooterComponent={isError && invoicesList.length > 0
            ? <RequestErrorState onRetry={() => { void refetch(); }} />
            : loadingMore ? <Text style={styles.loadingMore}>Loading more invoices…</Text> : undefined}
          data={invoicesList}
          onRefresh={refresh}
          refreshing={refreshing || (isFetching && !loadingMore)}
          onEndReached={loadNextPage}
          onEndReachedThreshold={0.4}
          renderItem={({ item: invoice }) => (
            <ListView
              title={((typeof invoice.customer === 'object' ? invoice.customer : customersList.find((c) => c._id === invoice.customer)) || {}).name}
              subtitle={invoice.number}
              right={formatMoney(invoice.total, invoice.currency ?? currency)}
              rightSub={moment(invoice.issued).format('DD/MM/YYYY')}
              badge={<StatusBadge status={invoice.status} />}
              handleClickEvent={() => Actions.invoiceForm({ invoice })}
              actions={[
                { label: 'Print', onPress: () => print(invoice) },
                { label: 'Download PDF', onPress: () => downloadPdf(invoice) },
              ]}
            />
          )}
          keyExtractor={(item, index) => item._id || index.toString()}
        />
        <Button circular style={styles.fab} onPress={addNewInvoice}>
          <Text style={styles.fabText}>+</Text>
        </Button>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1 },
  filters: { paddingHorizontal: 12, paddingVertical: 8, gap: 6 },
  searchWrap: { position: 'relative', justifyContent: 'center' },
  search: { minHeight: 40, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 6, paddingLeft: 10, paddingRight: 34, color: '#0f172a', backgroundColor: '#ffffff' },
  clearBtn: { position: 'absolute', right: 6, padding: 6 },
  chipsRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  chip: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#fff',
  },
  chipActive: { borderColor: '#2563eb', backgroundColor: '#2563eb' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  chipTextActive: { color: '#fff' },
  filterRow: { flexDirection: 'row', alignItems: 'center' },
  filterPicker: { flex: 1, height: 54, color: '#0f172a' },
  directionPicker: { width: 76, height: 54, color: '#0f172a' },
  listContent: { paddingBottom: 96 },
  loadingMore: { padding: 12, textAlign: 'center', color: '#64748b' },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#5067FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabText: {
    color: '#ffffff',
    fontSize: 28,
    lineHeight: 28,
    marginTop: -2,
  },
});

export default Invoices;
