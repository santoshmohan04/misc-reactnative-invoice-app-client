import React from 'react';
import { Text, View } from 'react-native';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';

export const AppErrorMessage: React.FC<{ message?: string | null }> = ({ message }) => {
  const { colors } = useAppTheme();
  if (!message) return null;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{
        borderLeftWidth: 4,
        borderLeftColor: colors.error,
        backgroundColor: colors.surfaceSecondary,
        borderRadius: radius.small,
        padding: spacing.sm,
        marginBottom: spacing.md,
      }}
    >
      <Text style={{ color: colors.error, fontSize: 13, fontWeight: '600' }}>{message}</Text>
    </View>
  );
};
