import React from 'react';
import { Pressable, Text, View } from 'react-native';
import moment from 'moment';
import type { Invoice } from '../../types/domain';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';
import { formatMoney } from '../../utils/money';
import { getCustomerName, getInvoiceDate, getInvoiceTotal } from './dashboardUtils';

interface RecentInvoicesProps {
  invoices: Invoice[];
  currency: string;
  onViewAll: () => void;
  onCreate: () => void;
}

export const RecentInvoices: React.FC<RecentInvoicesProps> = ({
  invoices,
  currency,
  onViewAll,
  onCreate,
}) => {
  const { colors } = useAppTheme();

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm }}>
        <Text style={{ color: colors.textPrimary, fontSize: 20, fontWeight: '700' }}>Recent invoices</Text>
        {invoices.length > 0 ? (
          <Pressable accessibilityRole="button" onPress={onViewAll} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.xs }}>
            <Text style={{ color: colors.primary, fontSize: 14, fontWeight: '600' }}>View all</Text>
          </Pressable>
        ) : null}
      </View>

      {invoices.length === 0 ? (
        <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface, padding: spacing.lg, alignItems: 'center' }}>
          <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700', textAlign: 'center' }}>No invoices yet</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 13, textAlign: 'center', marginTop: 6, marginBottom: spacing.md }}>
            Create your first invoice to start tracking payments.
          </Text>
          <Pressable accessibilityRole="button" onPress={onCreate} style={{ minHeight: 44, borderRadius: radius.small, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg }}>
            <Text style={{ color: colors.buttonText, fontSize: 14, fontWeight: '700' }}>Create invoice</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, backgroundColor: colors.surface, overflow: 'hidden' }}>
          {invoices.slice(0, 5).map((invoice, index) => {
            const status = invoice.status?.toLowerCase() || 'draft';
            const date = getInvoiceDate(invoice);
            const formattedDate = date ? moment(date).isValid() ? moment(date).format('DD MMM YYYY') : 'Date unavailable' : 'Date unavailable';
            return (
              <View
                key={invoice._id || invoice.id || invoice.number || index}
                style={{
                  minHeight: 76,
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.sm,
                  borderBottomWidth: index === Math.min(invoices.length, 5) - 1 ? 0 : 1,
                  borderBottomColor: colors.border,
                }}
              >
                <View style={{ flex: 1, paddingRight: spacing.sm }}>
                  <Text numberOfLines={1} style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '700' }}>{invoice.number || 'Invoice'}</Text>
                  <Text numberOfLines={1} style={{ color: colors.textSecondary, fontSize: 12, marginTop: 3 }}>{getCustomerName(invoice)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', maxWidth: '45%' }}>
                  <Text numberOfLines={1} style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '700' }}>
                    {formatMoney(getInvoiceTotal(invoice), invoice.currency || currency)}
                  </Text>
                  <Text numberOfLines={1} style={{ color: colors.textSecondary, fontSize: 11, marginTop: 3 }}>{formattedDate}</Text>
                  <Text style={{ color: status === 'paid' ? colors.success : status === 'void' || status === 'archived' ? colors.textSecondary : colors.primary, fontSize: 10, fontWeight: '700', marginTop: 3 }}>
                    {status.toUpperCase()}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
};
