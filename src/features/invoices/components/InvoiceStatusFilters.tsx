import React from 'react';
import { Pressable, ScrollView, Text } from 'react-native';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { radius, spacing } from '../../../theme/tokens';
import {
  INVOICE_STATUS_FILTERS,
  type InvoiceStatusFilter,
} from '../utils/invoiceListUtils';

interface InvoiceStatusFiltersProps {
  value: InvoiceStatusFilter;
  onChange: (value: InvoiceStatusFilter) => void;
}

export const InvoiceStatusFilters: React.FC<InvoiceStatusFiltersProps> = ({
  value,
  onChange,
}) => {
  const { colors } = useAppTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs, paddingVertical: 2 }}>
      {INVOICE_STATUS_FILTERS.map((filter) => {
        const selected = value === filter.value;
        return (
          <Pressable
            key={filter.label}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`${filter.label} invoice filter`}
            onPress={() => onChange(filter.value)}
            style={({ pressed }) => ({
              minHeight: 44,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: selected ? colors.primary : colors.border,
              borderRadius: radius.pill,
              backgroundColor: selected ? colors.primary : colors.surface,
              paddingHorizontal: spacing.md,
              opacity: pressed ? 0.82 : 1,
            })}
          >
            <Text style={{ color: selected ? colors.buttonText : colors.textPrimary, fontSize: 13, fontWeight: '600' }}>
              {filter.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
};
