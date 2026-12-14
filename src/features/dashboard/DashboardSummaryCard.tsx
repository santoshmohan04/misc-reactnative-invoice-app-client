import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';

interface DashboardSummaryCardProps {
  label: string;
  value: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  accessibilityLabel?: string;
}

export const DashboardSummaryCard: React.FC<DashboardSummaryCardProps> = ({
  label,
  value,
  icon,
  accessibilityLabel,
}) => {
  const { colors } = useAppTheme();
  return (
    <View
      accessibilityLabel={accessibilityLabel ?? `${label}: ${value}`}
      style={{
        flexBasis: '48%',
        minWidth: 150,
        minHeight: 104,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.card,
        padding: spacing.md,
        justifyContent: 'space-between',
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '600' }}>{label}</Text>
        <Ionicons name={icon} size={18} color={colors.primary} />
      </View>
      <Text numberOfLines={2} style={{ color: colors.textPrimary, fontSize: 20, fontWeight: '700', marginTop: spacing.sm }}>
        {value}
      </Text>
    </View>
  );
};
