import React from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Button, Text } from 'tamagui';
import moment from 'moment';
import ListView from '../../components/ListView';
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

type InvoiceRecord = Invoice & { customer?: string };
type CustomerRecord = Customer & { total?: number; number_invoices?: number };

const Invoices: React.FC = () => {
  const user = useAuthUser();
  const currency = user?.base_currency ?? 'USD';
  const { print, downloadPdf } = useInvoiceExport();

  const { data: invoicePage, isLoading, isFetching, isError, refetch } = useGetInvoicesQuery({ limit: 100, skip: 0, sortBy: 'createdAt', sortOrder: 'desc' });
  const { data: customersData = [] } = useGetCustomersQuery();

  const invoicesList = (invoicePage?.invoices ?? []) as InvoiceRecord[];
  const customersList = customersData as CustomerRecord[];

  const addNewInvoice = (): void => Actions.invoiceForm({ invoice: null });

  return (
    <View style={styles.container}>
      {isLoading && <Loader />}
      <PageHeader title="Invoices" />
      <View style={styles.content}>
        <FlatList
          ListEmptyComponent={isError ? <RequestErrorState onRetry={() => { void refetch(); }} /> : (
            <EmptyListPlaceHolder
              type="invoice"
              message="No invoices found. Press the plus button to add an invoice."
            />
          )}
          data={invoicesList}
          onRefresh={refetch}
          refreshing={isFetching}
          renderItem={({ item: invoice }) => (
            <ListView
              title={((typeof invoice.customer === 'object' ? invoice.customer : customersList.find((c) => c._id === invoice.customer)) || {}).name}
              subtitle={invoice.number}
              right={formatMoney(invoice.total, invoice.currency ?? currency)}
              rightSub={moment(invoice.issued).format('DD/MM/YYYY')}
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
