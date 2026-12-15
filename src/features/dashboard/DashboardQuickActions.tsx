import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';

interface QuickAction {
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
}

export const DashboardQuickActions: React.FC<{ actions: QuickAction[] }> = ({ actions }) => {
  const { colors } = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
      {actions.map((action) => (
        <Pressable
          key={action.label}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          onPress={action.onPress}
          style={({ pressed }) => ({
            flexBasis: '48%',
            minWidth: 150,
            minHeight: 72,
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.card,
            paddingHorizontal: spacing.md,
            opacity: pressed ? 0.82 : 1,
          })}
        >
          <View style={{
            width: 40,
            height: 40,
            borderRadius: radius.pill,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.surfaceSecondary,
          }}>
            <Ionicons name={action.icon} size={20} color={colors.primary} />
          </View>
          <Text numberOfLines={2} style={{ flex: 1, color: colors.textPrimary, fontSize: 14, fontWeight: '600' }}>
            {action.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
};
