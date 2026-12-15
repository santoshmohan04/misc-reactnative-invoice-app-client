import React from 'react';
import { View, type ViewProps } from 'react-native';
import { useAppTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';

export const AppCard: React.FC<ViewProps & { bordered?: boolean }> = ({
  bordered = true,
  style,
  children,
  ...props
}) => {
  const { colors } = useAppTheme();
  return (
    <View
      {...props}
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: radius.card,
          borderWidth: bordered ? 1 : 0,
          borderColor: colors.border,
          padding: spacing.lg,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
};
