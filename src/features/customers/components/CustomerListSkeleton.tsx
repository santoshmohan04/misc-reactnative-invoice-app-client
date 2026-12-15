import React from 'react';
import { View } from 'react-native';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { radius, spacing } from '../../../theme/tokens';

export const CustomerListSkeleton: React.FC = () => {
  const { colors } = useAppTheme();
  return (
    <View accessibilityLabel="Loading customers">
      {[0, 1, 2].map((item) => (
        <View key={item} style={{
          minHeight: 96,
          marginHorizontal: spacing.lg,
          marginBottom: spacing.sm,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.card,
          backgroundColor: colors.surfaceSecondary,
          padding: spacing.md,
          flexDirection: 'row',
        }}>
          <View style={{ width: 48, height: 48, borderRadius: radius.pill, backgroundColor: colors.border, marginRight: spacing.sm }} />
          <View style={{ flex: 1 }}>
            <View style={{ width: '55%', height: 16, borderRadius: radius.small, backgroundColor: colors.border }} />
            <View style={{ width: '75%', height: 12, borderRadius: radius.small, backgroundColor: colors.border, marginTop: spacing.sm }} />
          </View>
        </View>
      ))}
    </View>
  );
};
