import React from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { Ionicons } from '@expo/vector-icons';
import PageHeader from '../../components/MainPageHeader';
import { Actions } from '../../utils/NavigationService';
import { useGetItemsQuery } from '../../store/apis/dataApi';
import { useAuthUser } from '../../store/hooks';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';
import { useListRefresh } from '../../shared/hooks/useListRefresh';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';
import { ItemSearchBar } from '../../features/items/components/ItemSearchBar';
import { ItemListItem } from '../../features/items/components/ItemListItem';
import { ItemListSkeleton } from '../../features/items/components/ItemListSkeleton';
import type { Item } from '../../types/domain';

const ITEM_SORT_OPTIONS = [
  { label: 'Name', value: 'name' },
  { label: 'Price', value: 'price' },
] as const;

const Items: React.FC = () => {
  const user = useAuthUser();
  const currency = user?.base_currency ?? 'USD';
  const { colors } = useAppTheme();
  const [searchText, setSearchText] = React.useState('');
  const [sortBy, setSortBy] = React.useState('name');
  const [sortOrder, setSortOrder] = React.useState<'asc' | 'desc'>('asc');
  const [page, setPage] = React.useState(1);
  const search = useDebouncedValue(searchText.trim(), 300);
  const searchSettled = search === searchText.trim();
  const queryArgs = React.useMemo(() => ({
    page,
    limit: 25,
    search: search || undefined,
    sortBy,
    sortOrder,
  }), [page, search, sortBy, sortOrder]);
  const { currentData, isLoading, isFetching, isError, refetch } =
    useGetItemsQuery(queryArgs);
  const { refresh, refreshing } = useListRefresh(
    page,
    setPage,
    JSON.stringify(queryArgs),
    searchSettled,
    refetch,
    () => setPage(1),
  );

  const items = searchSettled ? (currentData?.items ?? []) as Item[] : [];
  const pagination = currentData?.pagination;
  const currentPage = pagination?.page ?? page;
  const totalPages = pagination?.totalPages;
  const hasPrevious = pagination?.hasPreviousPage ?? currentPage > 1;
  const hasNext = pagination?.hasNextPage ?? false;

  const clearSearch = () => {
    setSearchText('');
    setPage(1);
  };

  const renderEmpty = () => (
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
        <Ionicons name={searchText ? 'search-outline' : 'cube-outline'} size={24} color={colors.primary} />
      </View>
      <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700', textAlign: 'center' }}>
        {searchText ? 'No matching items' : 'No items yet'}
      </Text>
      <Text style={{ color: colors.textSecondary, fontSize: 13, textAlign: 'center', marginTop: 6, marginBottom: spacing.md }}>
        {searchText
          ? 'Try a different item name or description.'
          : 'Add an item to use it when creating invoices.'}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={searchText ? 'Clear item search' : 'Create item'}
        onPress={searchText ? clearSearch : () => Actions.itemForm({ item: null })}
        style={{ minHeight: 48, minWidth: 160, alignItems: 'center', justifyContent: 'center', borderRadius: radius.small, backgroundColor: colors.primary, paddingHorizontal: spacing.lg }}
      >
        <Text style={{ color: colors.buttonText, fontSize: 14, fontWeight: '700' }}>
          {searchText ? 'Clear search' : 'Create item'}
        </Text>
      </Pressable>
    </View>
  );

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
        Item data could not be loaded
      </Text>
      <Text style={{ color: colors.textSecondary, fontSize: 13, textAlign: 'center', marginTop: 6, marginBottom: spacing.md }}>
        Check your connection and try again. Your search and sorting will be preserved.
      </Text>
      <Pressable accessibilityRole="button" onPress={() => { void refetch(); }} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg }}>
        <Text style={{ color: colors.primary, fontSize: 14, fontWeight: '700' }}>Retry</Text>
      </Pressable>
    </View>
  );

  const listHeader = (
    <View>
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm }}>
        <ItemSearchBar
          value={searchText}
          onChange={(value) => { setSearchText(value); setPage(1); }}
          onClear={clearSearch}
        />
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
            accessibilityLabel="Sort items by"
            selectedValue={sortBy}
            onValueChange={(value) => { setSortBy(String(value)); setPage(1); }}
            style={{ flex: 1, height: 48, color: colors.textPrimary }}
            dropdownIconColor={colors.textSecondary}
          >
            {ITEM_SORT_OPTIONS.map((option) => (
              <Picker.Item key={option.value} label={option.label} value={option.value} color={colors.textPrimary} />
            ))}
          </Picker>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Sort ${sortOrder === 'desc' ? 'descending' : 'ascending'}`}
            onPress={() => { setSortOrder((current) => current === 'desc' ? 'asc' : 'desc'); setPage(1); }}
            style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name={sortOrder === 'desc' ? 'arrow-down-outline' : 'arrow-up-outline'} size={20} color={colors.primary} />
          </Pressable>
        </View>
      </View>

      {pagination?.totalItems !== undefined ? (
        <View style={{
          marginHorizontal: spacing.lg,
          marginBottom: spacing.md,
          minHeight: 68,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.card,
          backgroundColor: colors.surface,
          padding: spacing.sm,
          justifyContent: 'center',
        }}>
          <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '600' }}>Total items</Text>
          <Text style={{ color: colors.textPrimary, fontSize: 18, fontWeight: '700', marginTop: 4 }}>
            {pagination.totalItems}
          </Text>
        </View>
      ) : null}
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
        accessibilityLabel="Previous item page"
        accessibilityState={{ disabled: !hasPrevious || isFetching }}
        disabled={!hasPrevious || isFetching}
        onPress={() => setPage((current) => Math.max(1, current - 1))}
        style={{ minWidth: 96, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, opacity: !hasPrevious || isFetching ? 0.45 : 1 }}
      >
        <Ionicons name="chevron-back-outline" size={18} color={colors.primary} />
        <Text style={{ color: colors.primary, fontWeight: '700' }}>Previous</Text>
      </Pressable>
      <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
        {isFetching ? 'Updating...' : `Page ${currentPage}${totalPages ? ` of ${totalPages}` : ''}`}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Next item page"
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
      <PageHeader title="Items" onRefresh={() => { void refetch(); }} isRefreshing={refreshing || (isFetching && !isLoading)} />
      {!searchSettled || ((isLoading || isFetching) && !currentData) ? (
        <View style={{ flex: 1 }}>
          <View style={{ height: 64 }} />
          <ItemListSkeleton />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item, index) => item._id || `${item.name}-${index}`}
          onRefresh={refresh}
          refreshing={refreshing}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={isError || items.length > 0 ? undefined : renderEmpty()}
          ListFooterComponent={items.length > 0 || pagination ? listFooter : undefined}
          renderItem={({ item }) => (
            <ItemListItem
              item={item}
              currency={currency}
              onEdit={() => Actions.itemForm({ item })}
            />
          )}
          contentContainerStyle={{ paddingBottom: spacing.lg }}
          keyboardShouldPersistTaps="handled"
        />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Create item"
        onPress={() => Actions.itemForm({ item: null })}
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

export default Items;
