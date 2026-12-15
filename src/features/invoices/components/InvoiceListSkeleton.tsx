import React from 'react';
import { View } from 'react-native';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { radius, spacing } from '../../../theme/tokens';

export const InvoiceListSkeleton: React.FC = () => {
  const { colors } = useAppTheme();
  return (
    <View accessibilityLabel="Loading invoices">
      {[0, 1, 2].map((item) => (
        <View
          key={item}
          style={{
            minHeight: 112,
            marginHorizontal: spacing.lg,
            marginBottom: spacing.sm,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.card,
            backgroundColor: colors.surfaceSecondary,
            padding: spacing.md,
          }}
        >
          <View style={{ width: '48%', height: 16, borderRadius: radius.small, backgroundColor: colors.border }} />
          <View style={{ width: '70%', height: 12, borderRadius: radius.small, backgroundColor: colors.border, marginTop: spacing.sm }} />
          <View style={{ width: '38%', height: 14, borderRadius: radius.small, backgroundColor: colors.border, marginTop: spacing.lg }} />
        </View>
      ))}
    </View>
  );
};
