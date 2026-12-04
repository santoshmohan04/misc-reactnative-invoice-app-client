import React from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Button, Text } from 'tamagui';
import ListView from '../../components/ListView';
import EmptyListPlaceHolder from '../../components/EmptyListPlaceHolder';
import Loader from '../../components/Loader';
import PageHeader from '../../components/MainPageHeader';
import { Actions } from '../../utils/NavigationService';
import { formatMoney } from '../../utils/money';
import { useGetItemsQuery } from '../../store/apis/dataApi';
import { useAuthUser } from '../../store/hooks';
import type { Item } from '../../types';
import RequestErrorState from '../../components/RequestErrorState';

type ItemRecord = Item & { price?: number; description?: string };

const Items: React.FC = () => {
  const user = useAuthUser();
  const currency = user?.base_currency ?? 'USD';
  const { data: itemsData = [], isLoading, isFetching, isError, refetch } = useGetItemsQuery();

  const itemsList = itemsData as ItemRecord[];

  return (
    <View style={styles.container}>
      {isLoading && <Loader />}
      <PageHeader title="Items" />
      <View style={styles.content}>
        <FlatList
          ListEmptyComponent={isError ? <RequestErrorState onRetry={() => { void refetch(); }} /> : (
            <EmptyListPlaceHolder
              type="item"
              message="No items found.\nPress the plus button to add new items."
            />
          )}
          data={itemsList}
          onRefresh={refetch}
          refreshing={isFetching}
          renderItem={({ item }) => (
            <ListView
              title={item.name}
              subtitle={item.description}
              right={formatMoney(item.price, currency)}
              handleClickEvent={() => Actions.itemForm({ item })}
            />
          )}
          keyExtractor={(item, index) => item._id || index.toString()}
        />
        <Button circular style={styles.fab} onPress={() => Actions.itemForm({ item: null })}>
          <Text style={styles.fabText}>+</Text>
        </Button>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1 },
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

export default Items;
