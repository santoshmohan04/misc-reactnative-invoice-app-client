import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Button, Text } from 'tamagui';
import { Ionicons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import ListView from '../../components/ListView';
import EmptyListPlaceHolder from '../../components/EmptyListPlaceHolder';
import PageHeader from '../../components/MainPageHeader';
import { Actions } from '../../utils/NavigationService';
import { formatMoney } from '../../utils/money';
import { useGetCustomersQuery } from '../../store/apis/dataApi';
import { useAuthUser } from '../../store/hooks';
import type { Customer } from '../../types';
import RequestErrorState from '../../components/RequestErrorState';
import Loader from '../../components/Loader';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';
import { updatePageRecords } from '../../utils/list.utils';
import { useListRefresh } from '../../shared/hooks/useListRefresh';

type CustomerRecord = Customer & { total?: number; number_invoices?: number };

const Customers: React.FC = () => {
  const user = useAuthUser();
  const currency = user?.base_currency ?? 'USD';
  const [searchText, setSearchText] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadMoreRequested = useRef(false);
  const search = useDebouncedValue(searchText.trim(), 300);
  const listKey = JSON.stringify([search, sortBy, sortOrder]);
  const queryArgs = useMemo(() => ({
    page,
    limit: 25,
    search: search || undefined,
    sortBy,
    sortOrder,
  }), [page, search, sortBy, sortOrder]);
  const { currentData, isLoading, isFetching, isError, refetch } = useGetCustomersQuery(queryArgs);
  const [loadedCustomers, setLoadedCustomers] = useState<{ key: string; items: CustomerRecord[] }>({ key: '', items: [] });
  const searchSettled = search === searchText.trim();
  const { refresh, refreshing } = useListRefresh(page, setPage, listKey, searchSettled, refetch, () => {
    loadMoreRequested.current = false;
    setLoadingMore(false);
    setLoadedCustomers({ key: listKey, items: [] });
  });

  useEffect(() => {
    if (!currentData || refreshing || !searchSettled || isError) return;
    setLoadedCustomers((current) =>
      updatePageRecords(current, listKey, page, currentData.customers as CustomerRecord[]));
  }, [currentData, isError, listKey, page, refreshing, searchSettled]);

  useEffect(() => {
    if (currentData?.pagination?.page === page || isError) {
      loadMoreRequested.current = false;
      setLoadingMore(false);
    }
  }, [currentData, isError, page]);

  const customersList = searchSettled && loadedCustomers.key === listKey ? loadedCustomers.items : [];
  const loadNextPage = (): void => {
    if (!searchSettled || refreshing || isFetching || loadingMore || loadMoreRequested.current || !currentData?.pagination?.hasNextPage) return;
    loadMoreRequested.current = true;
    setLoadingMore(true);
    setPage((current) => current + 1);
  };

  return (
    <View style={styles.container}>
      {isLoading && <Loader />}
      <PageHeader title="Customers" onRefresh={() => { void refetch(); }} isRefreshing={isFetching} />
      <View style={styles.content}>
        <View style={styles.filters}>
          <View style={styles.searchWrap}>
            <TextInput
              accessibilityLabel="Search customers"
              placeholder="Search name, email or phone"
              placeholderTextColor="#64748b"
              value={searchText}
              onChangeText={(value) => { setSearchText(value); setPage(1); }}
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
          <View style={styles.filterRow}>
            <Picker
              accessibilityLabel="Sort customers by"
              selectedValue={sortBy}
              onValueChange={(value) => { setSortBy(String(value)); setPage(1); }}
              style={styles.filterPicker}
              dropdownIconColor="#475569"
            >
              {['name', 'email', 'phone', 'number_invoices', 'total'].map((value) => (
                <Picker.Item key={value} label={`Sort: ${value}`} value={value} color="#0f172a" />
              ))}
            </Picker>
            <Picker
              accessibilityLabel="Customer sort direction"
              selectedValue={sortOrder}
              onValueChange={(value) => { setSortOrder(value as 'asc' | 'desc'); setPage(1); }}
              style={styles.directionPicker}
              dropdownIconColor="#475569"
            >
              <Picker.Item label="↑" value="asc" color="#0f172a" />
              <Picker.Item label="↓" value="desc" color="#0f172a" />
            </Picker>
          </View>
        </View>
        <FlatList
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={isError
            ? <RequestErrorState onRetry={() => { void refetch(); }} />
            : isLoading || isFetching || refreshing || !searchSettled
              ? undefined
              : <EmptyListPlaceHolder type="customer" message="No customers found. Press the plus button to add new customers." />}
          ListFooterComponent={isError && customersList.length > 0
            ? <RequestErrorState onRetry={() => { void refetch(); }} />
            : loadingMore ? <Text style={styles.loadingMore}>Loading more customers…</Text> : undefined}
          data={customersList}
          onRefresh={refresh}
          refreshing={refreshing || (isFetching && !loadingMore)}
          onEndReached={loadNextPage}
          onEndReachedThreshold={0.4}
          renderItem={({ item: customer }) => (
            <ListView
              title={customer.name}
              subtitle={
                search && (customer.email || customer.phone)
                  ? `${customer.number_invoices || 0} ${customer.number_invoices === 1 ? 'invoice' : 'invoices'} • ${customer.email || customer.phone}`
                  : `${customer.number_invoices || 0} ${customer.number_invoices === 1 ? 'invoice' : 'invoices'}`
              }
              right={formatMoney(customer.total, currency)}
              handleClickEvent={() => Actions.customerForm({ customer })}
            />
          )}
          keyExtractor={(item, index) => item._id || index.toString()}
        />
        <Button circular style={styles.fab} onPress={() => Actions.customerForm({ customer: null })}>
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

export default Customers;
