import React from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Customer } from '../../../types/domain';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { radius, spacing } from '../../../theme/tokens';
import { getCustomerAddress, getCustomerInitials, getCustomerInvoiceCount } from '../customerUtils';

type CustomerRecord = Customer & { number_invoices?: number; total?: number | string };

export const CustomerListItem: React.FC<{
  customer: CustomerRecord;
  onEdit: () => void;
}> = ({ customer, onEdit }) => {
  const { colors } = useAppTheme();
  const address = getCustomerAddress(customer);
  const invoiceCount = getCustomerInvoiceCount(customer);

  const openEmail = () => {
    if (customer.email?.trim()) void Linking.openURL(`mailto:${customer.email.trim()}`);
  };
  const openPhone = () => {
    const phone = customer.phone?.trim();
    if (phone) void Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`);
  };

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
        accessibilityLabel={`Edit customer ${customer.name}`}
        onPress={onEdit}
        style={({ pressed }) => ({
          minHeight: 96,
          flexDirection: 'row',
          alignItems: 'flex-start',
          padding: spacing.md,
          opacity: pressed ? 0.82 : 1,
        })}
      >
        <View style={{
          width: 48,
          height: 48,
          borderRadius: radius.pill,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.primary,
          marginRight: spacing.sm,
        }}>
          <Text style={{ color: colors.buttonText, fontSize: 14, fontWeight: '700' }}>
            {getCustomerInitials(customer)}
          </Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={2} style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700' }}>
            {customer.name || 'Unnamed customer'}
          </Text>
          {customer.company ? (
            <Text numberOfLines={1} style={{ color: colors.textSecondary, fontSize: 13, marginTop: 3 }}>
              {customer.company}
            </Text>
          ) : null}
          {customer.email ? (
            <Text numberOfLines={1} ellipsizeMode="tail" style={{ color: colors.textSecondary, fontSize: 12, marginTop: 5 }}>
              {customer.email}
            </Text>
          ) : null}
          {customer.phone ? (
            <Text numberOfLines={1} style={{ color: colors.textSecondary, fontSize: 12, marginTop: 3 }}>
              {customer.phone}
            </Text>
          ) : null}
          {address ? (
            <Text numberOfLines={2} ellipsizeMode="tail" style={{ color: colors.textSecondary, fontSize: 12, marginTop: 3 }}>
              {address}
            </Text>
          ) : null}
          {invoiceCount > 0 ? (
            <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700', marginTop: 5 }}>
              {invoiceCount} {invoiceCount === 1 ? 'invoice' : 'invoices'}
            </Text>
          ) : null}
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      </Pressable>

      {(customer.email || customer.phone) ? (
        <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border }}>
          {customer.email ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Email ${customer.name}`}
              onPress={openEmail}
              style={{ flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}
            >
              <Ionicons name="mail-outline" size={16} color={colors.primary} />
              <Text style={{ color: colors.primary, fontSize: 13, fontWeight: '600' }}>Email</Text>
            </Pressable>
          ) : null}
          {customer.email && customer.phone ? <View style={{ width: 1, backgroundColor: colors.border }} /> : null}
          {customer.phone ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Call ${customer.name}`}
              onPress={openPhone}
              style={{ flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}
            >
              <Ionicons name="call-outline" size={16} color={colors.primary} />
              <Text style={{ color: colors.primary, fontSize: 13, fontWeight: '600' }}>Call</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
};
