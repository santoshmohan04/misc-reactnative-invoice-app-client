import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Invoice } from '../../../types/domain';
import StatusBadge from '../../../components/StatusBadge';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { radius, spacing } from '../../../theme/tokens';
import { formatMoney } from '../../../utils/money';
import {
  formatInvoiceDate,
  getInvoiceCustomerName,
  getInvoiceDueDate,
  getInvoiceIssuedDate,
  getInvoiceTotal,
  isInvoiceOverdue,
} from '../utils/invoiceListUtils';

interface InvoiceListItemProps {
  invoice: Invoice;
  customers: Array<{ _id?: string; id?: string; name: string }>;
  currency: string;
  onOpen: () => void;
  onPrint: () => void;
  onDownload: () => void;
}

export const InvoiceListItem: React.FC<InvoiceListItemProps> = ({
  invoice,
  customers,
  currency,
  onOpen,
  onPrint,
  onDownload,
}) => {
  const { colors } = useAppTheme();
  const overdue = isInvoiceOverdue(invoice);
  const customerName = getInvoiceCustomerName(invoice, customers);
  const invoiceCurrency = invoice.currency || invoice.issuedSnapshot?.currency || currency;
  const precision = invoice.currencyPrecision ?? invoice.issuedSnapshot?.currencyPrecision;

  return (
    <View style={{
      marginHorizontal: spacing.lg,
      marginBottom: spacing.sm,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.card,
      backgroundColor: colors.surface,
      overflow: 'hidden',
    }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open invoice ${invoice.number || 'without number'} for ${customerName}`}
        onPress={onOpen}
        style={({ pressed }) => ({
          minHeight: 112,
          padding: spacing.md,
          opacity: pressed ? 0.82 : 1,
        })}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700' }}>
              {invoice.number || 'Invoice'}
            </Text>
            <Text numberOfLines={1} style={{ color: colors.textSecondary, fontSize: 13, marginTop: 4 }}>
              {customerName}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end', maxWidth: '45%' }}>
            <Text numberOfLines={1} style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700' }}>
              {formatMoney(getInvoiceTotal(invoice), invoiceCurrency, precision)}
            </Text>
            <View style={{ marginTop: 6 }}>
              <StatusBadge status={overdue ? 'overdue' : invoice.status} />
            </View>
          </View>
        </View>

        <View style={{ flexDirection: 'row', marginTop: spacing.sm, gap: spacing.lg }}>
          <View>
            <Text style={{ color: colors.textSecondary, fontSize: 11 }}>Issued</Text>
            <Text style={{ color: colors.textPrimary, fontSize: 12, fontWeight: '600', marginTop: 2 }}>
              {formatInvoiceDate(getInvoiceIssuedDate(invoice))}
            </Text>
          </View>
          <View>
            <Text style={{ color: colors.textSecondary, fontSize: 11 }}>Due</Text>
            <Text style={{ color: overdue ? colors.error : colors.textPrimary, fontSize: 12, fontWeight: '600', marginTop: 2 }}>
              {formatInvoiceDate(getInvoiceDueDate(invoice))}
            </Text>
          </View>
        </View>
      </Pressable>

      <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Print invoice ${invoice.number}`}
          onPress={onPrint}
          style={{ flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}
        >
          <Ionicons name="print-outline" size={16} color={colors.primary} />
          <Text style={{ color: colors.primary, fontSize: 13, fontWeight: '600' }}>Print</Text>
        </Pressable>
        <View style={{ width: 1, backgroundColor: colors.border }} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Download PDF for invoice ${invoice.number}`}
          onPress={onDownload}
          style={{ flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}
        >
          <Ionicons name="download-outline" size={16} color={colors.primary} />
          <Text style={{ color: colors.primary, fontSize: 13, fontWeight: '600' }}>Download</Text>
        </Pressable>
      </View>
    </View>
  );
};
